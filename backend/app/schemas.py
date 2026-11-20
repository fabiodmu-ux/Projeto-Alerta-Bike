"""Contratos de entrada/saída (Pydantic). Também funcionam como filtro de privacidade (LGPD)."""
import re
from datetime import datetime

from pydantic import (BaseModel, ConfigDict, EmailStr, Field, field_serializer, field_validator,
                      model_validator)

CHASSI_RE = re.compile(r"^[A-Z0-9]{4,30}$")
MSG_CHASSI = "Chassi inválido: informe apenas letras e números sem espaços"
_TAGS_RE = re.compile(r"[<>]")


def normalizar_chassi(valor: str) -> str:
    """Maiúsculas e sem espaços (evita duplicidades por formatação)."""
    return re.sub(r"\s+", "", valor or "").upper()


def _texto_seguro(v: str | None) -> str | None:
    if v is None:
        return None
    v = v.strip()
    if _TAGS_RE.search(v):
        raise ValueError("Texto contém caracteres não permitidos (< ou >)")
    return v or None


def _iso_utc(dt: datetime | None) -> str | None:
    return dt.isoformat() + "Z" if dt else None


# ---------- Autenticação ----------
class RegistroIn(BaseModel):
    nome: str = Field(min_length=2, max_length=120)
    email: EmailStr
    senha: str = Field(min_length=8, max_length=72)

    @field_validator("nome")
    @classmethod
    def _nome(cls, v):
        v = _texto_seguro(v)
        if not v:
            raise ValueError("Informe o nome completo")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        return v.lower()

    @field_validator("senha")
    @classmethod
    def _senha(cls, v):
        if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
            raise ValueError("A senha deve combinar letras e números (mínimo 8 caracteres)")
        return v


class LoginIn(BaseModel):
    email: EmailStr
    senha: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        return v.lower()


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    nome: str


# ---------- Bicicletas ----------
class BicicletaIn(BaseModel):
    numero_quadro: str = Field(min_length=1, max_length=40)
    marca: str = Field(min_length=1, max_length=60)
    modelo: str = Field(min_length=1, max_length=60)
    cor: str = Field(min_length=1, max_length=40)
    detalhes_visuais: str | None = Field(default=None, max_length=300)

    @field_validator("numero_quadro")
    @classmethod
    def _chassi(cls, v):
        v = normalizar_chassi(v)
        if not CHASSI_RE.match(v):
            raise ValueError(MSG_CHASSI)
        return v

    @field_validator("marca", "modelo", "cor", "detalhes_visuais")
    @classmethod
    def _txt(cls, v):
        return _texto_seguro(v)


class AlertaIn(BaseModel):
    bairro: str = Field(min_length=2, max_length=80)
    local_referencia: str | None = Field(default=None, max_length=120)
    relato_curto: str | None = Field(default=None, max_length=300)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    @field_validator("bairro", "local_referencia", "relato_curto")
    @classmethod
    def _txt(cls, v):
        return _texto_seguro(v)

    @model_validator(mode="after")
    def _coordenadas_juntas(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Informe latitude e longitude juntas ou nenhuma das duas")
        return self


class AlertaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    ativo: bool
    bairro: str
    local_referencia: str | None = None
    relato_curto: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    criado_em: datetime
    encerrado_em: datetime | None = None
    total_avistamentos: int = 0

    @field_serializer("criado_em", "encerrado_em")
    def _ser(self, dt):
        return _iso_utc(dt)


class BicicletaOut(BaseModel):
    """Visão do PROPRIETÁRIO (autenticado)."""
    model_config = ConfigDict(from_attributes=True)
    id: int
    numero_quadro: str
    marca: str
    modelo: str
    cor: str
    detalhes_visuais: str | None = None
    foto_url: str | None = None
    status: str
    alerta_ativo: AlertaOut | None = None


# ---------- Consulta pública (Zero-Login) ----------
class ConsultaPublicaOut(BaseModel):
    """Whitelist de campos públicos: NUNCA inclui dados do Usuario."""
    numero_quadro: str
    marca: str
    modelo: str
    cor: str
    detalhes_visuais: str | None = None
    foto_url: str | None = None
    status: str
    alerta_id: int | None = None
    alerta_desde: str | None = None
    alerta_bairro: str | None = None


# ---------- Avistamentos / histórico ----------
class AvistamentoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    observacao: str | None = None
    local_referencia: str | None = None
    foto_url: str | None = None
    criado_em: datetime

    @field_serializer("criado_em")
    def _ser(self, dt):
        return _iso_utc(dt)


class HistoricoItemOut(BaseModel):
    alerta_id: int
    numero_quadro: str
    marca: str
    modelo: str
    ativo: bool
    bairro: str
    criado_em: str
    encerrado_em: str | None = None
    avistamentos: list[AvistamentoOut] = []
