"""Rotas públicas Zero-Login: consulta por chassi (RF01) e avistamento anônimo (RF06)."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import STATUS_ALERTA, Alerta, Avistamento, Bicicleta
from ..schemas import CHASSI_RE, MSG_CHASSI, ConsultaPublicaOut, normalizar_chassi
from ..uploads import salvar_foto

router = APIRouter(prefix="/api", tags=["Público (Zero-Login)"])


def chassi_valido(numero_quadro: str) -> str:
    chassi = normalizar_chassi(numero_quadro)
    if not CHASSI_RE.match(chassi):
        raise HTTPException(422, MSG_CHASSI)
    return chassi


def _alerta_aberto(db: Session, bicicleta_id: int) -> Alerta | None:
    return db.scalars(
        select(Alerta).where(Alerta.bicicleta_id == bicicleta_id, Alerta.ativo.is_(True)).order_by(Alerta.id.desc())
    ).first()


@router.get("/consulta/{numero_quadro}", response_model=ConsultaPublicaOut)
def consultar(numero_quadro: str, db: Session = Depends(get_db)):
    chassi = chassi_valido(numero_quadro)
    bike = db.scalars(select(Bicicleta).where(Bicicleta.numero_quadro == chassi)).first()
    if bike is None:
        raise HTTPException(404, "Nenhum registro encontrado para este chassi.")
    alerta = _alerta_aberto(db, bike.id) if bike.status == STATUS_ALERTA else None
    # Construção explícita: só campos físicos + situação. Nenhum dado do Usuario.
    return ConsultaPublicaOut(
        numero_quadro=bike.numero_quadro, marca=bike.marca, modelo=bike.modelo, cor=bike.cor,
        detalhes_visuais=bike.detalhes_visuais, foto_url=bike.foto_url, status=bike.status,
        alerta_id=alerta.id if alerta else None,
        alerta_desde=(alerta.criado_em.isoformat() + "Z") if alerta else None,
        alerta_bairro=alerta.bairro if alerta else None,
    )


@router.post("/consulta/{numero_quadro}/avistamentos", status_code=201)
async def registrar_avistamento(
    numero_quadro: str,
    observacao: str | None = Form(default=None, max_length=300),
    local_referencia: str | None = Form(default=None, max_length=120),
    foto: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
):
    chassi = chassi_valido(numero_quadro)
    for campo in (observacao, local_referencia):
        if campo and ("<" in campo or ">" in campo):
            raise HTTPException(422, "Texto contém caracteres não permitidos (< ou >)")
    bike = db.scalars(select(Bicicleta).where(Bicicleta.numero_quadro == chassi)).first()
    alerta = _alerta_aberto(db, bike.id) if bike else None
    if alerta is None:
        raise HTTPException(409, "Esta bicicleta não possui alerta ativo no momento.")
    foto_url = await salvar_foto(foto)
    db.add(Avistamento(alerta_id=alerta.id, observacao=(observacao or "").strip() or None,
                       local_referencia=(local_referencia or "").strip() or None, foto_url=foto_url))
    db.commit()
    return {"mensagem": "Avistamento registrado com sucesso em Itajaí"}
