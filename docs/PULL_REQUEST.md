# Pull Request: MVP Alerta Bike em Python/FastAPI (branch `feat/mvp-fastapi-itajai` → `main`)

## O que muda

- Remove o esqueleto Node/Express incompleto (importava rotas inexistentes) e o placeholder `frontend` de 84 bytes.
- Adiciona o back-end FastAPI (RF01–RF07) e a interface mobile-first com as três telas do protótipo.
- Adiciona geolocalização opcional nos alertas, visível só ao proprietário.
- Compartilha a conexão SQLite em memória entre threads do FastAPI e orienta o proprietário sobre o registro do BO no fluxo de alerta.
- Adiciona 19 testes (cobertura de 97%) e um CI que roda testes, `pip-audit` e verificações do frontend.
- Reescreve a documentação, que descrevia outro sistema.

## Como testar

```bash
cd backend && pip install -r requirements.txt && python -m pytest -q --cov=app tests
SECRET_KEY=teste uvicorn app.main:app --port 8000     # abrir http://localhost:8000
```

## Evidências

Testes, cobertura, CI local, capturas e auditoria de acessibilidade estão em [`docs/EVIDENCIAS.md`](EVIDENCIAS.md).

## Checklist

- [x] Testes passando e cobertura ≥ 80%
- [x] Sem dados do proprietário nem coordenadas na consulta pública (teste automatizado)
- [x] axe-core: 0 violações em 360 px; alvos de toque ≥ 48 px
- [x] Documentação atualizada
- [ ] CI verde no GitHub (conferir após o push)

---

## Comentários de auto-revisão (postar no PR, na linha indicada)

**1. Arquitetura/refatoração — `backend/app/routers/proprietario.py` (`historico`) e `publico.py` (`consultar`)**
A conversão de data para ISO com sufixo `Z` aparece em três lugares (`schemas._iso_utc`, `publico.consultar` e `proprietario.historico`), e `_alerta_aberto` (consulta SQL) coexiste com a busca em `bike.alertas` no proprietário. Proposta: extrair um helper único de serialização de datas e uma função de domínio `alerta_aberto(bike)`, para que a regra "um alerta ativo por bicicleta" viva em um só lugar. Não faço neste PR para manter o diff revisável; fica registrado como dívida técnica.

**2. Qualidade/desempenho — `proprietario.listar`**
A listagem faz carga preguiçosa de `alertas` e `avistamentos` por bicicleta (padrão N+1). Para o MVP, com poucas bicicletas por usuário, é aceitável, mas pode ser resolvido com `selectinload(Bicicleta.alertas).selectinload(Alerta.avistamentos)`. Medir antes de otimizar.

**3. Segurança — `backend/app/security.py` (rate limit) e `publico.consultar`**
(a) O limite de tentativas usa `request.client.host`. Atrás de um proxy reverso todos os usuários compartilhariam o mesmo IP e um atacante poderia bloquear o login de todos; em produção é preciso configurar `--proxy-headers`/`X-Forwarded-For` confiável. (b) A consulta pública não tem limite de taxa, o que permite varrer chassis por enumeração. Mitigação sugerida: limite por IP na rota `/api/consulta/*` ou um proxy com rate limit. Ambos estão documentados em `ARCHITECTURE.md` como limites do MVP.

**4. Segurança — `backend/app/uploads.py`**
A validação confere a assinatura real do arquivo (JPEG/PNG/WebP) e gera nome aleatório, o que evita executar conteúdo enviado com extensão falsa e path traversal. Ficou de fora a reencodificação da imagem (que removeria metadados EXIF, inclusive GPS embutido em fotos de avistamento). Recomendo incluir antes de produção.
