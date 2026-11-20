# Contribuindo

## Ambiente

Siga o [SETUP.md](SETUP.md). Antes de abrir um PR, rode os testes e o front-end localmente:

```bash
cd backend && python -m pytest -q --cov=app --cov-fail-under=80 tests
node --check ../frontend/js/app.js
```

## Fluxo de trabalho

1. Crie uma branch a partir de `main`: `feat/…`, `fix/…`, `docs/…` ou `test/…`.
2. Faça **commits pequenos e com uma única finalidade**, no formato [Conventional Commits](https://www.conventionalcommits.org/pt-br/): `tipo(escopo): resumo no imperativo`, seguido de um corpo que explica o *porquê*.
   Tipos: `feat`, `fix`, `test`, `docs`, `ci`, `refactor`, `chore`.
3. Abra um Pull Request usando o modelo em [`docs/PULL_REQUEST.md`](docs/PULL_REQUEST.md).
4. Faça a **auto-revisão** no próprio PR: comente no código pelo menos um ponto de arquitetura/refatoração e um de qualidade/segurança.
5. Espere o CI ficar verde antes de mesclar.

## Padrões do projeto

- **Back-end:** toda entrada passa por um schema Pydantic; consultas só pelo ORM (nada de SQL montado por texto); toda rota autenticada que recebe um `id` confere a titularidade do recurso.
- **Front-end:** texto vindo da API entra no DOM só por `textContent`; sem `innerHTML`, scripts ou estilos inline (a CSP bloqueia).
- **Privacidade:** a resposta pública é montada campo a campo; nunca devolva o modelo `Usuario` nem coordenadas.
- **Acessibilidade (RNF04):** contraste ≥ 4,5:1, alvos ≥ 48 px, estado indicado por cor + ícone + texto, rótulos associados aos campos. Rode o axe em 360 px antes de alterar telas.
- **Testes:** toda correção de bug ganha um teste que a reproduz; mantenha a cobertura acima de 80%.

## Reportar bugs e sugerir melhorias

Abra uma [issue](https://github.com/fabiodmu-ux/projeto-alerta-bike/issues) com: passos para reproduzir, comportamento esperado e observado, navegador/sistema e, se possível, uma captura de tela.
