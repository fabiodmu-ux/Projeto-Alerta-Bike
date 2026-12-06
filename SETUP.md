# Instalação e execução

## Pré-requisitos

- Python 3.12 ou superior (marque *Add Python to PATH* no Windows)
- Git
- Um navegador moderno (Chrome, Edge, Firefox ou Safari)

## Passo a passo

```bash
git clone https://github.com/fabiodmu-ux/projeto-alerta-bike.git
cd projeto-alerta-bike/backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Defina a chave secreta (assina os tokens de login):

```bash
export SECRET_KEY="$(python -c 'import secrets;print(secrets.token_urlsafe(64))')"
# PowerShell: $env:SECRET_KEY = "cole-aqui-uma-chave-longa-e-aleatoria"
```

Suba o servidor e abra <http://localhost:8000>:

```bash
uvicorn app.main:app --port 8000          # desenvolvimento: acrescente --reload
```

O banco SQLite (`backend/alerta_bike.db`) e a pasta de fotos (`backend/uploads/`) são criados automaticamente. Para inspecionar o banco, abra o arquivo no DBeaver ou no SQLiteStudio.

## Variáveis de ambiente (`backend/.env.example`)

| Variável | Padrão | Função |
|---|---|---|
| `SECRET_KEY` | aleatória a cada início | Assinatura dos tokens JWT. **Defina em produção**; sem ela os logins caem a cada reinício |
| `DATABASE_URL` | `sqlite:///backend/alerta_bike.db` | Banco de dados |
| `UPLOAD_DIR` | `backend/uploads` | Fotos de bicicletas e avistamentos |
| `ALLOWED_ORIGINS` | vazio | Origens CORS separadas por vírgula (só necessário se o front ficar em outro domínio) |
| `BCRYPT_ROUNDS` | `12` | Custo do hash (mínimo exigido: 12) |

## Testes e cobertura

```bash
cd backend
pip install pytest-cov
python -m pytest -q --cov=app --cov-report=term-missing tests
```

## Problemas comuns

- **`ModuleNotFoundError: app`** — rode o `uvicorn` de dentro da pasta `backend`.
- **Sessão expira sozinha** — `SECRET_KEY` não definida: o servidor foi reiniciado e gerou outra chave.
- **Geolocalização não funciona** — o navegador só libera a localização em `localhost` ou HTTPS e exige permissão do usuário.
- **Erro de `bcrypt`/`passlib`** — use as versões de `requirements.txt` (`bcrypt<4.1`).
