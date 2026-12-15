import sqlite3
import time

from sqlalchemy import text

from app.database import engine
from conftest import cadastrar_bike, registrar

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


# ---------- RF01 + LGPD ----------
def test_consulta_publica_sem_login_nao_vaza_dados_do_dono(client):
    h = registrar(client)
    assert cadastrar_bike(client, h, detalhes_visuais="Cesto na frente").status_code == 201
    r = client.get("/api/consulta/bk123 456 789")  # normaliza maiúsculas/espaços
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["status"] == "REGULAR" and corpo["numero_quadro"] == "BK123456789"
    texto = r.text.lower()
    for proibido in ("ana", "exemplo.com", "email", "senha", "nome", "usuario"):
        assert proibido not in texto
    assert len(r.content) < 2048


def test_consulta_chassi_inexistente_404(client):
    assert client.get("/api/consulta/NAOEXISTE1").status_code == 404


def test_normalizacao_e_unicidade_do_chassi(client):
    h = registrar(client)
    assert cadastrar_bike(client, h, chassi=" bk 123456789 ").status_code == 201
    h2 = registrar(client, email="bia@exemplo.com", nome="Bia Lima")
    assert cadastrar_bike(client, h2, chassi="BK123456789").status_code == 409
    assert cadastrar_bike(client, h, chassi="bk123456789").status_code == 409


# ---------- RNF02 / OWASP A03 ----------
def test_injecao_sql_no_chassi_e_rejeitada(client):
    h = registrar(client)
    cadastrar_bike(client, h)
    for payload in ["' OR 1=1 --", "x'; DROP TABLE bicicleta;--", "1 OR 1=1"]:
        r = client.get(f"/api/consulta/{payload}")
        assert r.status_code in (404, 422)
        assert "Chassi inválido" in r.text or r.status_code == 404
    assert client.get("/api/consulta/BK123456789").status_code == 200  # tabela intacta


def test_xss_armazenado_e_rejeitado(client):
    h = registrar(client)
    r = cadastrar_bike(client, h, detalhes_visuais="<script>alert('XSS')</script>")
    assert r.status_code == 422
    r = client.post("/api/auth/registro", json={"nome": "<b>x</b>", "email": "x@e.com", "senha": "abcd1234"})
    assert r.status_code == 422


def test_cabecalhos_de_seguranca(client):
    r = client.get("/")
    assert "default-src 'self'" in r.headers["content-security-policy"]
    assert r.headers["x-content-type-options"] == "nosniff"


# ---------- RF02 / RNF01 ----------
def test_senha_armazenada_como_bcrypt_custo_12(client):
    registrar(client, senha="minhasenha1")
    with engine.connect() as c:
        h = c.execute(text("select senha_hash from usuario")).scalar()
    assert h.startswith("$2b$12$") and "minhasenha1" not in h


def test_politica_de_senha_e_email_duplicado(client):
    assert client.post("/api/auth/registro", json={"nome": "Ana", "email": "a@e.com", "senha": "curta1"}).status_code == 422
    assert client.post("/api/auth/registro", json={"nome": "Ana", "email": "a@e.com", "senha": "somenteletras"}).status_code == 422
    registrar(client)
    r = client.post("/api/auth/registro", json={"nome": "Outra", "email": "ANA@exemplo.com", "senha": "senha1234"})
    assert r.status_code == 409


def test_login_mensagem_generica_e_rate_limit(client):
    registrar(client)
    ok = client.post("/api/auth/login", json={"email": "ana@exemplo.com", "senha": "senha1234"})
    assert ok.status_code == 200
    r1 = client.post("/api/auth/login", json={"email": "ana@exemplo.com", "senha": "errada123"})
    r2 = client.post("/api/auth/login", json={"email": "nao@existe.com", "senha": "errada123"})
    assert r1.status_code == r2.status_code == 401
    assert r1.json()["detail"] == r2.json()["detail"] == "E-mail ou senha inválidos"
    for _ in range(6):
        client.post("/api/auth/login", json={"email": "ana@exemplo.com", "senha": "errada123"})
    assert client.post("/api/auth/login", json={"email": "ana@exemplo.com", "senha": "senha1234"}).status_code == 429


def test_rotas_protegidas_exigem_token(client):
    assert client.get("/api/me/bicicletas").status_code == 401
    assert client.get("/api/me/bicicletas", headers={"Authorization": "Bearer lixo"}).status_code == 401


# ---------- RF03/RF04/RF05/RF06/RF07 ----------
def test_ciclo_completo_alerta_avistamento_historico(client):
    h = registrar(client)
    bike = cadastrar_bike(client, h).json()
    assert bike["status"] == "REGULAR"

    r = client.post(f"/api/me/bicicletas/{bike['id']}/alerta", headers=h,
                    json={"bairro": "Fazenda", "relato_curto": "Levada na frente do mercado"})
    assert r.status_code == 201 and r.json()["status"] == "ALERTA_ATIVO"
    assert client.post(f"/api/me/bicicletas/{bike['id']}/alerta", headers=h, json={"bairro": "Centro"}).status_code == 409

    pub = client.get("/api/consulta/BK123456789").json()
    assert pub["status"] == "ALERTA_ATIVO" and pub["alerta_bairro"] == "Fazenda" and pub["alerta_desde"].endswith("Z")

    # avistamento anônimo, sem login, com foto
    r = client.post("/api/consulta/BK123456789/avistamentos", data={"observacao": "Vi no Centro", "local_referencia": "Praça"},
                    files={"foto": ("a.png", PNG, "image/png")})
    assert r.status_code == 201
    # foto inválida (assinatura falsa) é rejeitada
    r = client.post("/api/consulta/BK123456789/avistamentos", files={"foto": ("a.png", b"GIF89a....", "image/png")})
    assert r.status_code == 422

    hist = client.get("/api/me/historico", headers=h).json()
    assert len(hist) == 1 and hist[0]["ativo"] and len(hist[0]["avistamentos"]) == 1

    r = client.post(f"/api/me/bicicletas/{bike['id']}/alerta/encerrar", headers=h)
    assert r.status_code == 200 and r.json()["status"] == "REGULAR"
    assert client.get("/api/consulta/BK123456789").json()["status"] == "REGULAR"
    # sem alerta ativo não há avistamento
    assert client.post("/api/consulta/BK123456789/avistamentos", data={"observacao": "x"}).status_code == 409
    # histórico preservado (sem exclusão física)
    hist = client.get("/api/me/historico", headers=h).json()
    assert len(hist) == 1 and not hist[0]["ativo"] and hist[0]["encerrado_em"]


# ---------- OWASP A01 (IDOR) ----------
def test_idor_nao_permite_mexer_em_bike_alheia(client):
    dono = registrar(client)
    bike = cadastrar_bike(client, dono).json()
    intruso = registrar(client, email="mal@exemplo.com", nome="Mal Intencionado")
    assert client.post(f"/api/me/bicicletas/{bike['id']}/alerta", headers=intruso, json={"bairro": "Centro"}).status_code == 404
    assert client.post(f"/api/me/bicicletas/{bike['id']}/alerta/encerrar", headers=intruso).status_code == 404
    assert client.post(f"/api/me/bicicletas/{bike['id']}/foto", headers=intruso,
                       files={"foto": ("a.png", PNG, "image/png")}).status_code == 404
    assert client.get("/api/me/bicicletas", headers=intruso).json() == []
    assert client.get("/api/me/historico", headers=intruso).json() == []


def test_desempenho_consulta_local(client):
    h = registrar(client)
    cadastrar_bike(client, h)
    client.get("/api/consulta/BK123456789")  # aquecimento
    tempos = []
    for _ in range(5):
        t = time.perf_counter()
        assert client.get("/api/consulta/BK123456789").status_code == 200
        tempos.append(time.perf_counter() - t)
    assert sorted(tempos)[2] < 1.5


# ---------- Geolocalização opcional (apenas o proprietário vê) ----------
def test_alerta_com_geolocalizacao_visivel_so_ao_dono(client):
    h = registrar(client)
    bike = cadastrar_bike(client, h).json()
    r = client.post(f"/api/me/bicicletas/{bike['id']}/alerta", headers=h,
                    json={"bairro": "Fazenda", "latitude": -26.9078, "longitude": -48.6619})
    assert r.status_code == 201
    assert r.json()["alerta_ativo"]["latitude"] == -26.9078
    publico = client.get("/api/consulta/BK123456789").text
    assert "-26.9" not in publico and "latitude" not in publico and "longitude" not in publico


def test_geolocalizacao_invalida_e_rejeitada(client):
    h = registrar(client)
    bike = cadastrar_bike(client, h).json()
    url = f"/api/me/bicicletas/{bike['id']}/alerta"
    assert client.post(url, headers=h, json={"bairro": "Centro", "latitude": 95, "longitude": 0}).status_code == 422
    assert client.post(url, headers=h, json={"bairro": "Centro", "latitude": -26.9}).status_code == 422
    assert client.post(url, headers=h, json={"bairro": "Centro"}).status_code == 201


# ---------- Cobertura de bordas ----------
def test_foto_do_proprietario_e_limite_de_tamanho(client):
    h = registrar(client)
    bike = cadastrar_bike(client, h).json()
    r = client.post(f"/api/me/bicicletas/{bike['id']}/foto", headers=h, files={"foto": ("a.png", PNG, "image/png")})
    assert r.status_code == 200 and r.json()["foto_url"].startswith("/uploads/")
    grande = b"\xff\xd8\xff" + b"0" * (2 * 1024 * 1024 + 10)
    r = client.post(f"/api/me/bicicletas/{bike['id']}/foto", headers=h, files={"foto": ("a.jpg", grande, "image/jpeg")})
    assert r.status_code == 413


def test_encerrar_sem_alerta_e_chassi_invalido_no_cadastro(client):
    h = registrar(client)
    bike = cadastrar_bike(client, h).json()
    assert client.post(f"/api/me/bicicletas/{bike['id']}/alerta/encerrar", headers=h).status_code == 409
    assert cadastrar_bike(client, h, chassi="AB").status_code == 422
    assert cadastrar_bike(client, h, chassi="AB-123/456").status_code == 422


def test_mensagem_de_validacao_orientativa(client):
    r = client.get("/api/consulta/AB")
    assert r.status_code == 422
    assert r.json()["detail"] == "Chassi inválido: informe apenas letras e números sem espaços"


def test_assets_estaticos_acessiveis(client):
    for rota in ("/css/app.css", "/js/app.js", "/static/css/app.css", "/static/js/app.js"):
        r = client.get(rota)
        assert r.status_code == 200, rota


def test_denuncia_sem_conta_cria_alerta_e_rejeita_duplicidade_e_xss(client):
    r = client.post("/api/denuncia", data={
        "numero_quadro": "bk 99887766",
        "tipo": "FURTO",
        "marca": "Caloi",
        "modelo": "Explorer",
        "cor": "Azul",
        "bairro": "Centro",
        "detalhes_visuais": "Bagageiro traseiro",
    })
    assert r.status_code == 201
    pub = client.get("/api/consulta/BK99887766")
    assert pub.status_code == 200
    assert pub.json()["status"] == "ALERTA_ATIVO"
    assert pub.json()["alerta_bairro"] == "Centro"
    # duplicado com alerta ativo -> 409
    assert client.post("/api/denuncia", data={"numero_quadro": "BK99887766", "tipo": "ROUBO", "bairro": "Centro"}).status_code == 409
    # XSS rejeitado -> 422
    assert client.post("/api/denuncia", data={"numero_quadro": "BK11223344", "tipo": "FURTO", "bairro": "<script>"}).status_code == 422

