from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.database import Base, _create_engine, get_db, normalize_database_url
from app.routers.auth import router as auth_router


def test_registro_com_sqlite_em_memoria_compartilha_banco_com_worker():
    test_engine = _create_engine("sqlite://")
    Base.metadata.create_all(test_engine)
    test_session = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)

    def get_test_db():
        with test_session() as db:
            yield db

    app = FastAPI()
    app.include_router(auth_router)
    app.dependency_overrides[get_db] = get_test_db

    try:
        with TestClient(app) as client:
            response = client.post(
                "/api/auth/registro",
                json={
                    "nome": "Teste",
                    "email": "memoria@exemplo.com",
                    "senha": "senha1234",
                },
            )

        assert response.status_code == 201
        assert response.json()["nome"] == "Teste"
    finally:
        Base.metadata.drop_all(test_engine)
        test_engine.dispose()


def test_normaliza_url_postgres_para_driver_psycopg():
    # Provedores (Neon, Supabase, Render, Heroku) entregam postgres:// ou
    # postgresql://; o SQLAlchemy precisa do driver explícito.
    assert normalize_database_url(
        "postgres://usuario:senha@host:5432/banco?sslmode=require"
    ) == "postgresql+psycopg://usuario:senha@host:5432/banco?sslmode=require"
    assert normalize_database_url(
        "postgresql://usuario:senha@host/banco"
    ) == "postgresql+psycopg://usuario:senha@host/banco"


def test_normalizacao_nao_mexe_em_sqlite_nem_em_url_ja_com_driver():
    assert normalize_database_url("sqlite:///./alerta_bike.db") == "sqlite:///./alerta_bike.db"
    assert normalize_database_url(
        "postgresql+psycopg://usuario:senha@host/banco"
    ) == "postgresql+psycopg://usuario:senha@host/banco"
