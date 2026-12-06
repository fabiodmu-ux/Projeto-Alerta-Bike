import os
import sys
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/teste.db"
os.environ["UPLOAD_DIR"] = f"{_tmp}/uploads"
os.environ["SECRET_KEY"] = "chave-de-teste-" + "x" * 64
os.environ["BCRYPT_ROUNDS"] = "12"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app
from app.security import limpar_falhas


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    limpar_falhas()
    with TestClient(app) as c:
        yield c


def registrar(client, email="ana@exemplo.com", nome="Ana Souza", senha="senha1234"):
    r = client.post("/api/auth/registro", json={"nome": nome, "email": email, "senha": senha})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def cadastrar_bike(client, headers, chassi="BK123456789", **extra):
    corpo = {"numero_quadro": chassi, "marca": "Caloi", "modelo": "Elite", "cor": "Preta"}
    corpo.update(extra)
    return client.post("/api/me/bicicletas", json=corpo, headers=headers)
