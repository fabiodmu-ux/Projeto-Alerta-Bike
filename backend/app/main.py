"""Alerta Bike - API (FastAPI) + entrega da interface web mobile-first."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import config
from .database import Base, engine
from .routers import auth, proprietario, publico


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(engine)  # criação automática das tabelas (RNF03)
    config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(title="Alerta Bike", version="1.0.0",
              description="Consulta pública de procedência de bicicletas por chassi - Itajaí/SC",
              lifespan=lifespan)

app.add_middleware(GZipMiddleware, minimum_size=500)
if config.ALLOWED_ORIGINS:
    app.add_middleware(CORSMiddleware, allow_origins=config.ALLOWED_ORIGINS,
                       # Deploy previews do Netlify têm subdomínio próprio por PR.
                       allow_origin_regex=r"https://[a-z0-9-]+--projeto-alerta-bike\.netlify\.app",
                       allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])

CSP = ("default-src 'self'; connect-src 'self' https://alerta-bike-api.onrender.com; "
       "img-src 'self' data: https://alerta-bike-api.onrender.com; style-src 'self'; script-src 'self'; "
       "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'")
# A documentação interativa (/docs) precisa de CDN; relaxamos o CSP só nela.
_DOCS = ("/docs", "/redoc", "/openapi.json")


@app.middleware("http")
async def cabecalhos_seguranca(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Referrer-Policy"] = "no-referrer"
    if not request.url.path.startswith(_DOCS):
        resp.headers["Content-Security-Policy"] = CSP
    if request.url.path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


@app.exception_handler(RequestValidationError)
async def erro_validacao(_request: Request, exc: RequestValidationError):
    """Mensagem única e orientativa (causa + correção), sem eco de dados enviados."""
    msgs = []
    for e in exc.errors():
        msg = str(e.get("msg", "Valor inválido"))
        if msg.startswith("Value error, "):
            msg = msg[len("Value error, "):]
        msgs.append(msg)
    return JSONResponse(status_code=422, content={"detail": msgs[0] if msgs else "Dados inválidos",
                                                  "erros": msgs})


app.include_router(publico.router)
app.include_router(auth.router)
app.include_router(proprietario.router)


@app.get("/api/saude", tags=["Infra"])
def saude():
    return {"status": "ok"}


config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=config.UPLOAD_DIR), name="uploads")
app.mount("/static", StaticFiles(directory=config.FRONTEND_DIR), name="static")
app.mount("/css", StaticFiles(directory=config.FRONTEND_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=config.FRONTEND_DIR / "js"), name="js")


@app.get("/", include_in_schema=False)
def raiz():
    return FileResponse(config.FRONTEND_DIR / "index.html")
