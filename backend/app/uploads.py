"""Upload seguro de fotos (JPEG/PNG/WebP) validando assinatura real do arquivo."""
import secrets

from fastapi import HTTPException, UploadFile

from . import config

_ASSINATURAS = [
    (b"\xff\xd8\xff", ".jpg"),
    (b"\x89PNG\r\n\x1a\n", ".png"),
]


def _extensao(cabecalho: bytes) -> str | None:
    for assinatura, ext in _ASSINATURAS:
        if cabecalho.startswith(assinatura):
            return ext
    if cabecalho[:4] == b"RIFF" and cabecalho[8:12] == b"WEBP":
        return ".webp"
    return None


async def salvar_foto(arquivo: UploadFile | None) -> str | None:
    if arquivo is None or not arquivo.filename:
        return None
    dados = await arquivo.read(config.MAX_UPLOAD_BYTES + 1)
    if len(dados) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(413, "A foto deve ter no máximo 2 MB.")
    if not dados:
        return None
    ext = _extensao(dados[:16])
    if ext is None:
        raise HTTPException(422, "Formato de foto inválido: envie JPEG, PNG ou WebP.")
    config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    nome = secrets.token_hex(16) + ext  # nome aleatório: nunca usa o nome enviado
    (config.UPLOAD_DIR / nome).write_bytes(dados)
    return f"/uploads/{nome}"
