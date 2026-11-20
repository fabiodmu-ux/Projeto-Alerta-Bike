"""Área autenticada: bicicletas (RF03), alertas (RF04/RF05) e histórico/avistamentos (RF07)."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import STATUS_ALERTA, STATUS_REGULAR, Alerta, Bicicleta, Usuario
from ..schemas import (AlertaIn, AlertaOut, BicicletaIn, BicicletaOut, HistoricoItemOut,
                       AvistamentoOut)
from ..security import usuario_atual
from ..uploads import salvar_foto

router = APIRouter(prefix="/api/me", tags=["Proprietário (autenticado)"])


def _bike_do_dono(db: Session, bike_id: int, usuario: Usuario) -> Bicicleta:
    """Controle de titularidade (anti-IDOR): bicicleta alheia = 404, sem revelar existência."""
    bike = db.get(Bicicleta, bike_id)
    if bike is None or bike.usuario_id != usuario.id:
        raise HTTPException(404, "Bicicleta não encontrada.")
    return bike


def _alerta_out(alerta: Alerta) -> AlertaOut:
    out = AlertaOut.model_validate(alerta)
    out.total_avistamentos = len(alerta.avistamentos)
    return out


def _bike_out(bike: Bicicleta) -> BicicletaOut:
    out = BicicletaOut.model_validate(bike)
    ativo = next((a for a in bike.alertas if a.ativo), None)
    out.alerta_ativo = _alerta_out(ativo) if ativo else None
    return out


@router.get("/bicicletas", response_model=list[BicicletaOut])
def listar(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    bikes = db.scalars(select(Bicicleta).where(Bicicleta.usuario_id == usuario.id).order_by(Bicicleta.id)).all()
    return [_bike_out(b) for b in bikes]


@router.post("/bicicletas", response_model=BicicletaOut, status_code=201)
def cadastrar(dados: BicicletaIn, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    if db.scalars(select(Bicicleta).where(Bicicleta.numero_quadro == dados.numero_quadro)).first():
        raise HTTPException(409, "Este chassi já está cadastrado no Alerta Bike.")
    bike = Bicicleta(usuario_id=usuario.id, status=STATUS_REGULAR, **dados.model_dump())
    db.add(bike)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Este chassi já está cadastrado no Alerta Bike.")
    db.refresh(bike)
    return _bike_out(bike)


@router.post("/bicicletas/{bike_id}/foto", response_model=BicicletaOut)
async def enviar_foto(bike_id: int, foto: UploadFile = File(...), db: Session = Depends(get_db),
                      usuario: Usuario = Depends(usuario_atual)):
    bike = _bike_do_dono(db, bike_id, usuario)
    bike.foto_url = await salvar_foto(foto)
    db.commit()
    db.refresh(bike)
    return _bike_out(bike)


@router.post("/bicicletas/{bike_id}/alerta", response_model=BicicletaOut, status_code=201)
def acionar_alerta(bike_id: int, dados: AlertaIn, db: Session = Depends(get_db),
                   usuario: Usuario = Depends(usuario_atual)):
    bike = _bike_do_dono(db, bike_id, usuario)
    if bike.status == STATUS_ALERTA:
        raise HTTPException(409, "Esta bicicleta já possui um alerta ativo.")
    db.add(Alerta(bicicleta_id=bike.id, ativo=True, **dados.model_dump()))
    bike.status = STATUS_ALERTA
    db.commit()
    db.refresh(bike)
    return _bike_out(bike)


@router.post("/bicicletas/{bike_id}/alerta/encerrar", response_model=BicicletaOut)
def encerrar_alerta(bike_id: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    bike = _bike_do_dono(db, bike_id, usuario)
    abertos = [a for a in bike.alertas if a.ativo]
    if not abertos:
        raise HTTPException(409, "Esta bicicleta não possui alerta ativo.")
    agora = datetime.now(timezone.utc).replace(tzinfo=None)
    for a in abertos:  # nunca exclui: preserva o histórico
        a.ativo = False
        a.encerrado_em = agora
    bike.status = STATUS_REGULAR
    db.commit()
    db.refresh(bike)
    return _bike_out(bike)


@router.get("/historico", response_model=list[HistoricoItemOut])
def historico(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    alertas = db.scalars(
        select(Alerta).join(Bicicleta).where(Bicicleta.usuario_id == usuario.id).order_by(Alerta.id.desc())
    ).all()
    return [
        HistoricoItemOut(
            alerta_id=a.id, numero_quadro=a.bicicleta.numero_quadro, marca=a.bicicleta.marca,
            modelo=a.bicicleta.modelo, ativo=a.ativo, bairro=a.bairro,
            criado_em=a.criado_em.isoformat() + "Z",
            encerrado_em=(a.encerrado_em.isoformat() + "Z") if a.encerrado_em else None,
            avistamentos=[AvistamentoOut.model_validate(v) for v in a.avistamentos],
        )
        for a in alertas
    ]
