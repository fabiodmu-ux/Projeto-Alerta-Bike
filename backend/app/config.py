"""Configuração por variáveis de ambiente (RNF03 - portabilidade)."""
import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# Em produção, SECRET_KEY deve vir do ambiente. Em desenvolvimento geramos uma
# chave efêmera (os tokens deixam de valer a cada reinício).
SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(64)
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = 60

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'alerta_bike.db'}")
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
FRONTEND_DIR = BASE_DIR.parent / "frontend"

BCRYPT_ROUNDS = int(os.getenv("BCRYPT_ROUNDS", "12"))  # RNF01: mínimo 12
MAX_UPLOAD_BYTES = 2 * 1024 * 1024
LOGIN_MAX_FAILURES = 5
LOGIN_WINDOW_SECONDS = 60
