from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.database import Base, _create_engine, get_db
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
