# Evidências do projeto

Tudo abaixo foi gerado a partir do código desta branch. Itens marcados com 📌 dependem de uma ação sua no GitHub ou com pessoas e **não** foram simulados.

## 1. Histórico de commits (branch local `feat/mvp-fastapi-itajai`)

Os SHAs abaixo foram conferidos no histórico local. A branch ainda não está publicada no GitHub.

| SHA | Mensagem | Data e hora (UTC−03) |
|---|---|---|
| `6ec9ea3bf730050b61d5b166e298e5035045ca67` | chore: remove esqueleto Node/Express incompleto e placeholder do frontend | 20/11/2026 20:16:19 |
| `f1afa83071f0987505be12090b166677bc078978` | feat(backend): API FastAPI com consulta pública, alertas e avistamentos | 20/11/2026 20:16:19 |
| `f4ce616f8a91c7d612a8b17913b83c77eacf44de` | feat(frontend): interface mobile-first com as três telas do protótipo | 20/11/2026 20:16:19 |
| `62199b57758d513e93dc4d802ec3e820097ccb45` | test: suíte pytest para RF01-RF07, LGPD, injeção, XSS e IDOR | 20/11/2026 20:16:19 |
| `b4f103ec1195ddaaa8d6d4b5f81d015170affc23` | feat: alertas com geolocalização opcional e sinalização multimodal (RNF04) | 20/11/2026 20:17:23 |
| `26b286fc3b552367b9e79ea568975065a0f2d3d8` | ci: pipeline com pytest (cobertura mínima 80%), pip-audit e verificações do frontend | 20/11/2026 20:18:03 |
| `aed276ff2bca897e3a48c796c5994b0ad2bd0047` | fix(a11y): campo de chassi com 48 px de altura e evidências de acessibilidade | 20/11/2026 20:19:43 |
| `0a240322c33b859312db289c43e1ea611793c21d` | docs: reescreve README, SETUP, ARCHITECTURE, API, USER_GUIDE e CONTRIBUTING | 20/11/2026 20:21:37 |

Para conferir: `git log --format="%H %s %cI" d67e5f7..HEAD`. O commit que adiciona este arquivo não aparece na tabela.

## 2. Pull Request

📌 **Pendente:** ainda não há PR para `feat/mvp-fastapi-itajai`; essa branch não aparece entre as branches publicadas, e os PRs existentes (#1 e #2) são anteriores e não correspondem a ela. Os quatro textos de auto-revisão em [PULL_REQUEST.md](PULL_REQUEST.md) são rascunhos, não comentários publicados. Depois de publicar a branch, abra o PR para `main`, publique pelo menos os comentários de arquitetura/refatoração e qualidade/segurança e anexe aqui o link e a captura. O ambiente atual não tem Git instalado e a página do GitHub está sem sessão autenticada.

## 3. Testes automatizados e cobertura

Reexecução local em **06/12/2026** (Python 3.12.10): **19 testes passaram**, cobertura total exata de **97,04%** (mínimo exigido no CI: 80%). A execução gerou um aviso de depreciação do `starlette.testclient` com `httpx`; não afetou os resultados.

![Terminal com pytest e cobertura](evidencias/pytest-cobertura.png)

Log atualizado da reexecução: [pytest-cobertura.txt](evidencias/pytest-cobertura.txt). A captura PNG existente é de uma execução anterior em Linux/Python 3.13: mostra 18 testes e 96,98%; a execução atual, com o teste de regressão do SQLite em memória, está registrada no log. Os testes cobrem consulta pública sem vazamento de dados (LGPD), unicidade e normalização do chassi, SQL injection, XSS, IDOR, bcrypt custo 12, limite de tentativas de login, ciclo alerta → avistamento → encerramento → histórico, geolocalização, upload e registro com banco em memória compartilhado entre threads.

**Diagnóstico do cadastro:** ao reproduzir com `DATABASE_URL=sqlite://`, `POST /api/auth/registro` retornou 500. O log do Uvicorn mostrou `sqlalchemy.exc.OperationalError: (sqlite3.OperationalError) no such table: usuario` na consulta inicial do e-mail. A conexão SQLite em memória não era compartilhada entre a thread de inicialização e a thread da requisição. `backend/app/database.py` agora usa `StaticPool` para URLs SQLite em memória; o teste de regressão `test_registro_com_sqlite_em_memoria_compartilha_banco_com_worker` passou e uma nova tentativa de cadastro retornou 201.

## 4. Pipeline de CI

Arquivo: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). O CI valida a cada push e PR: (1) **testes com cobertura mínima de 80%**, (2) **auditoria de vulnerabilidades** das dependências (`pip-audit`), (3) sintaxe do JavaScript, (4) ausência de scripts/estilos inline e de `innerHTML` (compatibilidade com a CSP e proteção contra XSS).

Na reexecução local, testes/cobertura passaram, `pip-audit -r backend/requirements.txt` não encontrou vulnerabilidades e as verificações de código inline/`innerHTML` passaram. A alteração JavaScript também foi carregada e exercitada no navegador; Node.js não está instalado para repetir especificamente `node --check frontend/js/app.js`. O arquivo [ci-local.txt](evidencias/ci-local.txt) registra uma execução anterior; não é uma execução desta revalidação.

📌 **Pendente:** a branch local não foi publicada, portanto seu workflow ainda não rodou no GitHub e não há captura de status verde para ela. A execução pública mais recente consultada foi no `main` (`743986342321f1691f66ee18539526942e618b9e`) e terminou em falha: [run 7](https://github.com/fabiodmu-ux/Projeto-Alerta-Bike/actions/runs/45446263748). Após publicar a branch e obter sucesso, anexe a captura. Legenda: *"CI executa testes com cobertura ≥ 80%, auditoria de dependências e checagens de segurança do front-end."*

## 5. MVP em funcionamento (360 px)

| Tela 1 — Consulta pública | Tela 2 — Minha Área | Tela 3 — Resultado (alerta ativo) | Tela 4 — Denúncia sem conta |
|---|---|---|---|
| ![](evidencias/01-tela1-consulta.png) | ![](evidencias/02-tela2-minha-area.png) | ![](evidencias/03b-tela3-resultado-alerta-ativo.png) | ![](evidencias/07-tela4-denuncia-sem-conta.png) |

Também: [resultado REGULAR](evidencias/03a-tela3-resultado-regular.png) · [alerta com geolocalização](evidencias/06-alerta-com-geolocalizacao.png).

## 6. Acessibilidade e conexão com o ODS 11

**Recurso em funcionamento:** o estado da bicicleta é indicado por **cor + ícone + texto** (`REGULAR` com escudo, `ALERTA ATIVO` com triângulo). Na captura abaixo, a tela está com daltonismo total emulado (achromatopsia) e o estado continua inequívoco.

![Escala de cinza](evidencias/04-acessibilidade-escala-de-cinza.png)

| Verificação (RNF04) | Resultado |
|---|---|
| axe-core, regras WCAG 2.0/2.1 A e AA, 360 px | **0 violações** nas telas 1, 2 e 3 (regular e alerta) — [relatório](evidencias/relatorio-axe.json) |
| Alvos de toque ≥ 48 × 48 px | Nenhum elemento abaixo disso após a correção do campo de chassi (era 44 px) |
| Foco visível por teclado | [captura](evidencias/05-acessibilidade-foco-teclado.png) |
| `aria-live="polite"` no resultado, rótulos associados, `alt` nas fotos | Presentes (`frontend/index.html`, `app.js`) |

**Conexão com o ODS 11 (Meta 11.2 — transporte seguro e acessível):** o sistema é usado na rua, sob sol forte, com uma mão e logo após um furto. Interfaces de baixo contraste, botões pequenos ou alertas só por cor excluem ciclistas com baixa visão ou daltonismo e atrasam o acionamento do alerta, o que facilita a revenda da bicicleta. Cada requisito do RNF04 remove uma dessas barreiras e torna a bicicleta uma opção de deslocamento mais segura em Itajaí.

Observação: o Lighthouse/axe DevTools (extensão do navegador) não foi usado; a auditoria foi feita com a mesma engine (axe-core) via automação. Se o avaliador exigir a extensão, repita a medição no Chrome.

## 7. Rodadas de validação com a comunidade

As rodadas de **25/11/2026** e **28/11/2026**, mais a sessão adicional de **03/12/2026**, estão registradas em [VALIDACOES.md](VALIDACOES.md). As métricas quantitativas que não foram fornecidas permanecem identificadas como não registradas. O ajuste no fluxo de alerta foi feito a partir do relato de dificuldade para registrar o BO.
