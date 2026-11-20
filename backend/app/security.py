"""Hash bcrypt (Passlib), JWT (PyJWT) e limitação de taxa do login (RNF01)."""
import time
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from . import config
from .database import get_db
from .models import Usuario

pwd_context = CryptContext(schemes=["bcrypt"], bcrypt__rounds=config.BCRYPT_ROUNDS, deprecated="auto")
bearer = HTTPBearer(auto_error=False)

# Hash falso usado para igualar o tempo de resposta quando o e-mail não existe.
_DUMMY_HASH = pwd_context.hash("senha-ficticia-1")


def hash_senha(senha: str) -> str:
    return pwd_context.hash(senha)


def verificar_senha(senha: str, senha_hash: str | None) -> bool:
    return pwd_context.verify(senha, senha_hash or _DUMMY_HASH) and senha_hash is not None


def criar_token(usuario_id: int) -> str:
    agora = datetime.now(timezone.utc)
    payload = {"sub": str(usuario_id), "iat": agora, "exp": agora + timedelta(minutes=config.JWT_EXPIRE_MINUTES)}
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.JWT_ALGORITHM)


def usuario_atual(
    cred: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Usuario:
    erro = HTTPException(status.HTTP_401_UNAUTHORIZED, "Sessão inválida ou expirada. Entre novamente.",
                         headers={"WWW-Authenticate": "Bearer"})
    if cred is None:
        raise erro
    try:
        dados = jwt.decode(cred.credentials, config.SECRET_KEY, algorithms=[config.JWT_ALGORITHM])
        usuario = db.get(Usuario, int(dados["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise erro
    if usuario is None:
        raise erro
    return usuario


# ---------- Rate limiting (em memória; suficiente para o MVP) ----------
_falhas: dict[str, list[float]] = {}


def _chaves(ip: str, email: str) -> list[str]:
    return [f"ip:{ip}", f"email:{email}"]


def verificar_bloqueio(ip: str, email: str) -> None:
    agora = time.time()
    for k in _chaves(ip, email):
        recentes = [t for t in _falhas.get(k, []) if agora - t < config.LOGIN_WINDOW_SECONDS]
        _falhas[k] = recentes
        if len(recentes) >= config.LOGIN_MAX_FAILURES:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                                "Muitas tentativas. Aguarde um minuto e tente novamente.",
                                headers={"Retry-After": str(config.LOGIN_WINDOW_SECONDS)})


def registrar_falha(ip: str, email: str) -> None:
    agora = time.time()
    for k in _chaves(ip, email):
        _falhas.setdefault(k, []).append(agora)


def limpar_falhas() -> None:
    _falhas.clear()
