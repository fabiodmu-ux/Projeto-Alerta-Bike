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
@router.post("/denuncia", status_code=201)
async def registrar_denuncia(
    numero_quadro: str = Form(...),
    tipo: str = Form(...),  # FURTO ou ROUBO
    marca: str = Form(default="", max_length=60),
    modelo: str = Form(default="", max_length=60),
    cor: str = Form(default="", max_length=40),
    bairro: str = Form(default="", max_length=120),
    detalhes_visuais: str | None = Form(default=None, max_length=300),
    contato: str | None = Form(default=None, max_length=120),
    foto: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
):
    chassi = chassi_valido(numero_quadro)
    tipo_norm = tipo.strip().upper()
    if tipo_norm not in ("FURTO", "ROUBO"):
        raise HTTPException(422, "Tipo deve ser FURTO ou ROUBO.")
    for campo in (marca, modelo, cor, bairro, detalhes_visuais, contato):
        if campo and ("<" in campo or ">" in campo):
            raise HTTPException(422, "Texto contém caracteres não permitidos (< ou >)")

    # 1. Bike já existe? Se não, cria como ALERTA
    bike = db.scalars(select(Bicicleta).where(Bicicleta.numero_quadro == chassi)).first()
    if bike is None:
        foto_url = await salvar_foto(foto)
        bike = Bicicleta(
            numero_quadro=chassi,
            marca=marca.strip() or "Não informada",
            modelo=modelo.strip() or "Não informado",
            cor=cor.strip() or "Não informada",
            detalhes_visuais=(detalhes_visuais or "").strip() or None,
            foto_url=foto_url,
            status=STATUS_ALERTA,
        )
        db.add(bike)
        db.flush()
    else:
        if _alerta_aberto(db, bike.id):
            raise HTTPException(409, "Esta bicicleta já possui um alerta ativo.")
        bike.status = STATUS_ALERTA

    # 2. Cria o alerta
    relato = f"{tipo_norm} | Contato: {(contato or '').strip() or 'não informado'} | Detalhes: {(detalhes_visuais or '').strip()}".strip()
    db.add(Alerta(
        bicicleta_id=bike.id,
        ativo=True,
        bairro=(bairro.strip() or "Itajaí")[:80],
        relato_curto=relato[:300],
    ))
    db.commit()
    return {"mensagem": f"{tipo_norm} registrado! A bike já aparece com alerta ativo na consulta."}