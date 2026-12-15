"""Entidades: Usuario, Bicicleta, Alerta e Avistamento (modelo relacional normalizado)."""
from datetime import datetime, timezone

from sqlalchemy import (Boolean, CheckConstraint, DateTime, Float, ForeignKey, Integer,
                        String, Text, UniqueConstraint)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

STATUS_REGULAR = "REGULAR"
STATUS_ALERTA = "ALERTA_ATIVO"


def _agora() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)  # UTC ingênuo no SQLite


class Usuario(Base):
    __tablename__ = "usuario"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False, unique=True, index=True)
    senha_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_agora)

    bicicletas: Mapped[list["Bicicleta"]] = relationship(back_populates="usuario")


class Bicicleta(Base):
    __tablename__ = "bicicleta"
    __table_args__ = (
        UniqueConstraint("numero_quadro", name="uq_bicicleta_numero_quadro"),
        CheckConstraint(f"status IN ('{STATUS_REGULAR}', '{STATUS_ALERTA}')", name="ck_bicicleta_status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuario.id"), nullable=True, index=True)
    numero_quadro: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    marca: Mapped[str] = mapped_column(String(60), nullable=False)
    modelo: Mapped[str] = mapped_column(String(60), nullable=False)
    cor: Mapped[str] = mapped_column(String(40), nullable=False)
    detalhes_visuais: Mapped[str | None] = mapped_column(String(300))
    foto_url: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(20), nullable=False, default=STATUS_REGULAR)

    usuario: Mapped[Usuario | None] = relationship(back_populates="bicicletas")
    alertas: Mapped[list["Alerta"]] = relationship(back_populates="bicicleta", order_by="Alerta.id.desc()")


class Alerta(Base):
    __tablename__ = "alerta"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    bicicleta_id: Mapped[int] = mapped_column(ForeignKey("bicicleta.id"), nullable=False, index=True)
    ativo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    bairro: Mapped[str] = mapped_column(String(80), nullable=False)
    local_referencia: Mapped[str | None] = mapped_column(String(120))
    relato_curto: Mapped[str | None] = mapped_column(String(300))
    latitude: Mapped[float | None] = mapped_column(Float)   # geolocalização opcional (só o dono vê)
    longitude: Mapped[float | None] = mapped_column(Float)
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_agora)
    encerrado_em: Mapped[datetime | None] = mapped_column(DateTime)

    bicicleta: Mapped[Bicicleta] = relationship(back_populates="alertas")
    avistamentos: Mapped[list["Avistamento"]] = relationship(back_populates="alerta", order_by="Avistamento.id.desc()")


class Avistamento(Base):
    """Relato anônimo: não guarda nenhum dado de quem enviou (Privacy by Design)."""
    __tablename__ = "avistamento"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    alerta_id: Mapped[int] = mapped_column(ForeignKey("alerta.id"), nullable=False, index=True)
    observacao: Mapped[str | None] = mapped_column(Text)
    local_referencia: Mapped[str | None] = mapped_column(String(120))
    foto_url: Mapped[str | None] = mapped_column(String(200))
    criado_em: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_agora)

    alerta: Mapped[Alerta] = relationship(back_populates="avistamentos")
