# API REST

Base: `http://localhost:8000`. Documentação interativa (Swagger): `/docs`. Respostas em JSON.
Erros de validação seguem `{"detail": "mensagem orientativa", "erros": ["..."]}`.

## Resumo

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/api/consulta/{chassi}` | público | RF01 — situação da bicicleta |
| POST | `/api/consulta/{chassi}/avistamentos` | público | RF06 — avistamento anônimo (multipart) |
| POST | `/api/auth/registro` | público | RF02 — criar conta |
| POST | `/api/auth/login` | público | RF02 — entrar |
| GET | `/api/me/bicicletas` | token | Minhas bicicletas |
| POST | `/api/me/bicicletas` | token | RF03 — cadastrar bicicleta |
| POST | `/api/me/bicicletas/{id}/foto` | token | Enviar foto (multipart) |
| POST | `/api/me/bicicletas/{id}/alerta` | token | RF04 — acionar alerta |
| POST | `/api/me/bicicletas/{id}/alerta/encerrar` | token | RF05 — encerrar alerta |
| GET | `/api/me/historico` | token | RF07 — alertas e avistamentos |
| GET | `/api/saude` | público | Verificação de funcionamento |

Autenticação: cabeçalho `Authorization: Bearer <access_token>` (token válido por 60 minutos).

## Consulta pública

```bash
curl http://localhost:8000/api/consulta/BK987654321
```
```json
{
  "numero_quadro": "BK987654321", "marca": "Trek", "modelo": "Marlin", "cor": "Azul",
  "detalhes_visuais": null, "foto_url": null, "status": "ALERTA_ATIVO",
  "alerta_id": 1, "alerta_desde": "2026-11-20T23:19:04.120000Z", "alerta_bairro": "Fazenda"
}
```

O chassi é normalizado (`bk 987654321` → `BK987654321`). A resposta **nunca** inclui dados do proprietário nem coordenadas.

## Avistamento anônimo

```bash
curl -F "observacao=Vi na Praça Vidal Ramos" -F "local_referencia=Centro" -F "foto=@foto.jpg" \
  http://localhost:8000/api/consulta/BK987654321/avistamentos
```
Campos opcionais: `observacao` (até 300), `local_referencia` (até 120), `foto` (JPEG/PNG/WebP até 2 MB). Resposta `201`.

## Autenticação

```bash
curl -X POST localhost:8000/api/auth/registro -H 'Content-Type: application/json' \
  -d '{"nome":"Ana Souza","email":"ana@exemplo.com","senha":"senha1234"}'
# {"access_token":"...","token_type":"bearer","nome":"Ana Souza"}
```
Senha: 8 a 72 caracteres, combinando letras e números. `login` recebe `{"email","senha"}`.

## Bicicletas e alertas

```bash
curl -X POST localhost:8000/api/me/bicicletas -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"numero_quadro":"BK123456789","marca":"Caloi","modelo":"Elite","cor":"Preta","detalhes_visuais":"Cesto na frente"}'

curl -X POST localhost:8000/api/me/bicicletas/1/alerta -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"bairro":"Fazenda","local_referencia":"Em frente ao mercado","relato_curto":"Levada às 15h","latitude":-26.9078,"longitude":-48.6619}'
```

`latitude` e `longitude` são opcionais, mas devem vir juntas (−90 a 90 e −180 a 180). Textos livres não aceitam `<` nem `>`.

## Códigos de resposta

| Código | Quando |
|---|---|
| 200 / 201 | Sucesso |
| 401 | Token ausente/expirado, ou e-mail/senha inválidos (mensagem sempre genérica) |
| 404 | Chassi sem registro, ou bicicleta que não pertence ao usuário |
| 409 | Chassi ou e-mail já cadastrado; alerta já ativo; sem alerta ativo para encerrar/avistar |
| 413 | Foto acima de 2 MB |
| 422 | Dados inválidos, ex.: `Chassi inválido: informe apenas letras e números sem espaços` |
| 429 | Mais de 5 tentativas de login em 1 minuto (cabeçalho `Retry-After`) |
