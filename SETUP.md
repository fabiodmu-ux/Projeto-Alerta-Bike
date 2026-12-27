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
| `DATABASE_URL` | `sqlite:///backend/alerta_bike.db` | Banco de dados. Local: SQLite. **Produção: PostgreSQL** (veja abaixo) |
| `UPLOAD_DIR` | `backend/uploads` | Fotos de bicicletas e avistamentos |
| `ALLOWED_ORIGINS` | vazio | Origens CORS separadas por vírgula (só necessário se o front ficar em outro domínio) |
| `BCRYPT_ROUNDS` | `12` | Custo do hash (mínimo exigido: 12) |

## Banco de dados em produção (PostgreSQL)

Em produção **não use SQLite**: no Render (e em quase toda hospedagem) o disco é temporário, então o arquivo `alerta_bike.db` some a cada deploy ou reinício, junto com usuários e bicicletas cadastrados. O banco de produção é um **PostgreSQL gerenciado** — o código já aceita os dois, a escolha é só a variável `DATABASE_URL`.

### Passo a passo (Neon ou Supabase, plano grátis para começar)

1. Crie uma conta em [neon.tech](https://neon.tech) ou [supabase.com](https://supabase.com) e crie um projeto/banco novo (região mais perto do Brasil, se houver opção).
2. No painel do banco, copie a **connection string** (algo como `postgresql://usuario:senha@host/nome_do_banco?sslmode=require`). Guarde como segredo: ela contém a senha do banco.
3. No Render, abra o serviço `alerta-bike-api` → **Environment** → adicione/edite `DATABASE_URL` colando a connection string. Faça o mesmo com `SECRET_KEY` (chave longa e aleatória), se ainda não fez.
4. Faça um novo deploy (Manual Deploy → Deploy latest commit). Na primeira subida, as tabelas são criadas automaticamente no PostgreSQL.
5. Teste o fluxo real: cadastrar usuário, registrar bicicleta, consultar o chassi. Depois reinicie o serviço no Render e confira se os dados continuam lá — é a prova de que o banco é permanente.

Notas:

- A URL pode vir como `postgres://` ou `postgresql://`; o backend normaliza para o driver psycopg sozinho.
- Nunca cole a connection string no código, no GitHub ou em prints públicos. Se vazar, troque a senha do banco no painel do provedor.
- Desenvolvimento local e testes continuam em SQLite, sem precisar instalar PostgreSQL na sua máquina.
- Quando o plano grátis ficar pequeno, o upgrade é no provedor do banco (Neon/Supabase) ou migrar para o PostgreSQL do próprio Render — sem mudar código, só a `DATABASE_URL`.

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
