# Validação com a comunidade

> Registros abaixo resumem somente os dados fornecidos. Campos não informados não foram inferidos.

## Critérios de aceitação (do planejamento)

| Dimensão | Meta |
|---|---|
| Usabilidade | 100% das tarefas concluídas sem ajuda direta (aceita no máximo uma hesitação breve) |
| Eficiência | Tarefa central (acionar alerta) em ≤ 45 s, sem erros, com uma mão |
| Satisfação | Nota ≥ 4 (escala de 1 a 5) |
| Acessibilidade e privacidade | Zero falhas críticas |

Decisão: **Aceito** (todas as metas), **Aceito com ajustes** (tempo 46–60 s, nota 3 ou hesitação sem bloqueio) ou **Não aceito** (sucesso < 67%, tempo > 60 s ou falha crítica).

Sugestão de tarefas para o roteiro (MVP atual): (1) consultar um chassi e dizer se há alerta; (2) acionar um alerta fictício de furto; (3) registrar um avistamento em uma bicicleta com alerta.

## Rodada 1

| Campo | Registro |
|---|---|
| Data e local | 25/11/2026; local não informado |
| Participante(s) (função, sem dados pessoais) | 1 ciclista, 1 entregador e 1 representante de loja |
| Aceite do termo de consentimento | Não informado |
| Dispositivo e rede | Não informados |
| Tarefa 1 — resultado / toques / erros | Não registrado |
| Tarefa 2 — resultado / tempo (s) | Não registrado |
| Tarefa 3 — resultado / toques / erros | Não registrado |
| Nota de satisfação (1–5) | Não registrada |
| Feedback informado (resumo) | Ciclista: achou o app simples e fácil de utilizar. Entregador: achou simples e fácil; relatou dificuldade para registrar o BO após ter a bicicleta furtada. Loja: achou simples e bom para donos de bicicletas. |
| Decisão (aceito / com ajustes / não aceito) | Não avaliável pelos critérios quantitativos; feedback qualitativo recebido. |

## Rodada 2

| Campo | Registro |
|---|---|
| Data e local | 28/11/2026; local não informado |
| Participante(s) | 1 ciclista e 1 representante de oficina |
| Tarefa 1 / 2 / 3 | Resultados e tempos não registrados |
| Nota de satisfação (1–5) | Não registrada |
| Feedback informado (resumo) | Ciclista: achou simples registrar o BO e fazer a consulta. Oficina: acredita que o app pode ajudar no trabalho e achou fácil de usar. |
| Decisão | Não avaliável pelos critérios quantitativos; feedback qualitativo recebido. |

### Sessão adicional — 03/12/2026

Participantes: 1 representante de loja, 1 ciclista e 1 trabalhador. Feedback recebido: a loja achou o app fácil e intuitivo; o ciclista achou fácil de usar; o trabalhador elogiou o visual simples. Local, consentimento, tarefas, tempos e nota de satisfação não foram informados.

## Ajuste técnico feito a partir de um feedback

| Feedback específico (quem, quando) | Ajuste no código (arquivo/commit) | Como foi verificado |
|---|---|---|
| Entregador, Rodada 1 (25/11/2026): relatou dificuldade para registrar o BO após o furto. A orientação deixa explícito que o alerta do app não substitui o BO. | `frontend/js/app.js` (alteração local, ainda sem commit): incluído aviso no fluxo de alerta e link para a Delegacia Virtual de SC. | Teste no navegador: cadastro de proprietário e bicicleta concluídos; o diálogo de alerta exibiu o aviso e o link externo. API de cadastro respondeu HTTP 201. Suíte automatizada: 19 testes passaram. |

> Consentimento, métricas quantitativas e resultados das tarefas não foram fornecidos; portanto, não foram presumidos nem usados para declarar aceitação.
