# 🚲 Alerta Bike

MVP de prevenção a furtos e receptação de bicicletas em **Itajaí/SC**, vinculado ao **ODS 11 — Cidades e Comunidades Sustentáveis (Meta 11.2)**.

Qualquer pessoa consulta a situação de uma bicicleta pelo **número do quadro (chassi)**, sem login. O proprietário cadastra suas bicicletas, aciona e encerra alertas de furto (com geolocalização opcional) e recebe avistamentos anônimos da comunidade.

| Tela 1 — Consulta pública | Tela 2 — Minha Área | Tela 3 — Resultado e avistamento | Tela 4 — Denúncia sem conta |
|---|---|---|---|
| ![](docs/evidencias/01-tela1-consulta.png) | ![](docs/evidencias/02-tela2-minha-area.png) | ![](docs/evidencias/03b-tela3-resultado-alerta-ativo.png) | ![](docs/evidencias/07-tela4-denuncia-sem-conta.png) |

## Stack

- **Back-end:** Python 3.12, FastAPI, Pydantic, SQLAlchemy, Passlib (bcrypt), PyJWT
- **Banco:** SQLite (arquivo local, criado automaticamente)
- **Front-end:** HTML5, CSS3 e JavaScript ES6+ sem frameworks, mobile-first (a partir de 360 px)
- **Qualidade:** pytest + pytest-cov (cobertura de 97%), GitHub Actions, axe-core

## Executar

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export SECRET_KEY="$(python -c 'import secrets;print(secrets.token_urlsafe(64))')"   # Windows (PowerShell): $env:SECRET_KEY="uma-chave-longa-e-aleatoria"
uvicorn app.main:app --port 8000
```

Abra <http://localhost:8000>. Documentação interativa da API: <http://localhost:8000/docs>.
Mais detalhes (Windows, variáveis, problemas comuns) em [SETUP.md](SETUP.md).

## Testes

```bash
cd backend
python -m pytest -q --cov=app --cov-report=term-missing tests
```

## Requisitos atendidos

| Requisito | Situação |
|---|---|
| RF01 Consulta pública Zero-Login por chassi | ✅ |
| RF02 Cadastro e login do proprietário | ✅ |
| RF03 Cadastro de bicicleta (chassi único) | ✅ |
| RF04 Acionar alerta (bairro, referência, relato, geolocalização opcional) | ✅ |
| RF05 Encerrar alerta (histórico preservado) | ✅ |
| RF06 Avistamento anônimo com foto opcional | ✅ |
| RF07 Histórico de alertas e avistamentos | ✅ |
| RF08 Card gráfico compartilhável | ⏳ fora do MVP (há compartilhamento do link da consulta) |
| RNF01 bcrypt custo 12, JWT, limite de tentativas | ✅ |
| RNF02 LGPD e proteção contra injeção/XSS/IDOR | ✅ ([testes](backend/tests/test_alerta_bike.py)) |
| RNF03 Resposta < 1,5 s em 4G | ⚠️ validado só localmente; medição em 4G pendente |
| RNF04 Acessibilidade WCAG 2.1 AA | ✅ axe: 0 violações ([relatório](docs/evidencias/relatorio-axe.json)) |

## Documentação

- [ARCHITECTURE.md](ARCHITECTURE.md) — camadas, modelo de dados, decisões de segurança
- [API.md](API.md) — endpoints, exemplos e códigos de erro
- [SETUP.md](SETUP.md) — instalação detalhada e solução de problemas
- [USER_GUIDE.md](USER_GUIDE.md) — manual do usuário
- [CONTRIBUTING.md](CONTRIBUTING.md) — fluxo de commits, PR e revisão
- [docs/EVIDENCIAS.md](docs/EVIDENCIAS.md) — commits, PR, testes, CI, capturas, validações
- [Bike Segura.pdf](Bike%20Segura.pdf) — material de apoio do projeto

## Privacidade (LGPD)

Coletamos apenas nome, e-mail e senha (armazenada com hash bcrypt). A consulta pública **nunca** expõe dados do proprietário nem coordenadas do alerta. O avistamento é anônimo: não registra IP, nome nem contato.

## Licença

Veja [LICENSE](LICENSE).
