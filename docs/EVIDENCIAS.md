# Evidências do projeto

Tudo abaixo foi gerado a partir do código desta branch. Itens marcados com 📌 dependem de uma ação sua no GitHub ou com pessoas e **não** foram simulados.

## 1. Histórico de commits (branch `feat/mvp-fastapi-itajai`)

| SHA | Mensagem | Data |
|---|---|---|
| `6ec9ea3` | chore: remove esqueleto Node/Express incompleto e placeholder do frontend | 20/11/2026 20:16 |
| `f1afa83` | feat(backend): API FastAPI com consulta pública, alertas e avistamentos | 20/11/2026 20:16 |
| `f4ce616` | feat(frontend): interface mobile-first com as três telas do protótipo | 20/11/2026 20:16 |
| `62199b5` | test: suíte pytest para RF01-RF07, LGPD, injeção, XSS e IDOR | 20/11/2026 20:16 |
| `b4f103e` | feat: alertas com geolocalização opcional e sinalização multimodal (RNF04) | 20/11/2026 20:17 |
| `26b286f` | ci: pipeline com pytest (cobertura mínima 80%), pip-audit e verificações do frontend | 20/11/2026 20:18 |
| `aed276f` | fix(a11y): campo de chassi com 48 px de altura e evidências de acessibilidade | 20/11/2026 20:19 |
| `0a24032` | docs: reescreve README, SETUP, ARCHITECTURE, API, USER_GUIDE e CONTRIBUTING | 20/11/2026 20:21 |

Para conferir: `git log --oneline --date=short d67e5f7..HEAD`. Os horários são do ambiente onde os commits foram criados. O commit que adiciona este arquivo não aparece na tabela.

## 2. Pull Request

📌 Abra o PR no GitHub (`feat/mvp-fastapi-itajai` → `main`), cole a descrição de [PULL_REQUEST.md](PULL_REQUEST.md) e publique os 4 comentários de auto-revisão nas linhas indicadas (2 de arquitetura/qualidade e 2 de segurança). Anexe aqui o link e a captura do PR.

## 3. Testes automatizados e cobertura

18 testes passando, **cobertura de 97%** (mínimo exigido no CI: 80%).

![Terminal com pytest e cobertura](evidencias/pytest-cobertura.png)

Log completo: [pytest-cobertura.txt](evidencias/pytest-cobertura.txt). O que os testes cobrem: consulta pública sem vazamento de dados (LGPD), unicidade e normalização do chassi, SQL injection, XSS, IDOR, bcrypt custo 12, limite de tentativas de login, ciclo alerta → avistamento → encerramento → histórico, geolocalização e upload.

## 4. Pipeline de CI

Arquivo: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). O CI valida a cada push e PR: (1) **testes com cobertura mínima de 80%**, (2) **auditoria de vulnerabilidades** das dependências (`pip-audit`), (3) sintaxe do JavaScript, (4) ausência de scripts/estilos inline e de `innerHTML` (compatibilidade com a CSP e proteção contra XSS).

Os mesmos passos foram executados localmente com sucesso: [ci-local.txt](evidencias/ci-local.txt).

📌 Depois do push, abra a aba **Actions** do GitHub, espere o status verde e anexe a captura aqui. Sugestão de legenda: *"CI executa testes com cobertura ≥ 80%, auditoria de dependências e checagens de segurança do front-end."*

## 5. MVP em funcionamento (360 px)

| Tela 1 — Consulta pública | Tela 2 — Minha Área | Tela 3 — Resultado (alerta ativo) |
|---|---|---|
| ![](evidencias/01-tela1-consulta.png) | ![](evidencias/02-tela2-minha-area.png) | ![](evidencias/03b-tela3-resultado-alerta-ativo.png) |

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

📌 Preencha [VALIDACOES.md](VALIDACOES.md) com as duas rodadas reais (data, participantes, feedback) e um ajuste técnico concreto derivado de um feedback. Nenhum dado de validação foi inventado.
