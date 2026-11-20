"""Cadastro e login do proprietário (RF02)."""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Usuario
from ..schemas import LoginIn, RegistroIn, TokenOut
from ..security import (criar_token, hash_senha, registrar_falha, verificar_bloqueio,
                        verificar_senha)

router = APIRouter(prefix="/api/auth", tags=["Autenticação"])


@router.post("/registro", response_model=TokenOut, status_code=201)
def registrar(dados: RegistroIn, db: Session = Depends(get_db)):
    if db.scalars(select(Usuario).where(Usuario.email == dados.email)).first():
        raise HTTPException(409, "Este e-mail já está cadastrado.")
    usuario = Usuario(nome=dados.nome, email=dados.email, senha_hash=hash_senha(dados.senha))
    db.add(usuario)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Este e-mail já está cadastrado.")
    return TokenOut(access_token=criar_token(usuario.id), nome=usuario.nome)


@router.post("/login", response_model=TokenOut)
def login(dados: LoginIn, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "desconhecido"
    verificar_bloqueio(ip, dados.email)
    usuario = db.scalars(select(Usuario).where(Usuario.email == dados.email)).first()
    if not verificar_senha(dados.senha, usuario.senha_hash if usuario else None):
        registrar_falha(ip, dados.email)
        raise HTTPException(401, "E-mail ou senha inválidos")  # mensagem sempre genérica
    return TokenOut(access_token=criar_token(usuario.id), nome=usuario.nome)
