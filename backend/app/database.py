"""Camada de persistência: PostgreSQL em produção, SQLite em desenvolvimento/testes.

A escolha é feita pela variável DATABASE_URL:
- Produção: connection string do PostgreSQL gerenciado (Neon, Supabase ou
  Render), ex.: postgresql://usuario:senha@host/banco?sslmode=require
- Desenvolvimento/testes: sqlite:///./alerta_bike.db (padrão local, com WAL
  e chaves estrangeiras ativas).

Provedores costumam entregar a URL como "postgres://" ou "postgresql://";
ambas são normalizadas para o driver psycopg (postgresql+psycopg://).
"""
from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import StaticPool

from .config import DATABASE_URL


def normalize_database_url(database_url: str) -> str:
    """Normaliza a URL para o driver instalado, sem tocar nos demais parâmetros."""
    if database_url.startswith("postgres://"):
        return "postgresql+psycopg://" + database_url[len("postgres://"):]
    if database_url.startswith("postgresql://"):
        return "postgresql+psycopg://" + database_url[len("postgresql://"):]
    return database_url


def _create_engine(database_url: str):
    url = make_url(normalize_database_url(database_url))
    options = {"pool_pre_ping": True}
    if url.get_backend_name() == "sqlite":
        options["connect_args"] = {"check_same_thread": False}
        if url.database in (None, "", ":memory:"):
            options["poolclass"] = StaticPool
    else:
        # PostgreSQL gerenciado pode encerrar conexões ociosas; reciclar
        # antes disso evita erro na primeira consulta após um período parado.
        options["pool_recycle"] = 1800
    return create_engine(url, **options)


engine = _create_engine(DATABASE_URL)


@event.listens_for(engine, "connect")
def _sqlite_pragmas(dbapi_connection, _record):
    if engine.url.get_backend_name() == "sqlite":
        cur = dbapi_connection.cursor()
        cur.execute("PRAGMA foreign_keys = ON")
        cur.execute("PRAGMA journal_mode = WAL")
        cur.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
