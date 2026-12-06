# Arquitetura

O Alerta Bike segue o modelo **cliente-servidor em três camadas**, entregue por um único processo Python.

```mermaid
flowchart LR
  subgraph Apresentacao["1. Apresentação (frontend/)"]
    UI["HTML5 + CSS3 + JS ES6+\nmobile-first, sem frameworks"]
  end
  subgraph Negocio["2. Negócio (backend/app/)"]
    R["Routers FastAPI\npublico · auth · proprietario"]
    V["Schemas Pydantic\nvalidação e whitelist LGPD"]
    S["security.py\nbcrypt · JWT · rate limit"]
  end
  subgraph Dados["3. Persistência"]
    DB[("SQLite\nUsuario · Bicicleta · Alerta · Avistamento")]
    F[["uploads/\nfotos validadas"]]
  end
  UI -- "REST/JSON + multipart (HTTP)" --> R
  R --> V
  R --> S
  R --> DB
  R --> F
```

## Estrutura de pastas

```
backend/
  app/
    main.py            # app FastAPI, cabeçalhos de segurança (CSP), entrega do frontend
    config.py          # variáveis de ambiente
    database.py        # engine SQLite (WAL, chaves estrangeiras ativas)
    models.py          # entidades SQLAlchemy
    schemas.py         # contratos de entrada/saída e normalização do chassi
    security.py        # hash de senha, JWT, limitação de tentativas
    uploads.py         # upload com checagem da assinatura real do arquivo
    routers/
      publico.py       # consulta Zero-Login e avistamento anônimo
      auth.py          # cadastro e login
      proprietario.py  # bicicletas, alertas e histórico (autenticado)
  tests/               # pytest
frontend/
  index.html  css/app.css  js/app.js
docs/evidencias/       # capturas do MVP e relatório de acessibilidade
```

## Modelo de dados

```mermaid
erDiagram
  USUARIO ||--o{ BICICLETA : possui
  BICICLETA ||--o{ ALERTA : tem
  ALERTA ||--o{ AVISTAMENTO : recebe
  USUARIO { int id PK
            string nome
            string email UK
            string senha_hash }
  BICICLETA { int id PK
              string numero_quadro UK
              string marca
              string modelo
              string cor
              string status "REGULAR | ALERTA_ATIVO" }
  ALERTA { int id PK
           bool ativo
           string bairro
           float latitude "opcional"
           float longitude "opcional"
           datetime criado_em
           datetime encerrado_em }
  AVISTAMENTO { int id PK
                string observacao
                string local_referencia
                string foto_url
                datetime criado_em }
```

Decisões do modelo:

- `numero_quadro` é **único** e armazenado normalizado (maiúsculas, sem espaços), o que impede duplicidade por formatação.
- Encerrar um alerta **não apaga nada**: marca `ativo = false` e grava `encerrado_em`, preservando o histórico (RF05/RF07).
- `Avistamento` não tem nenhuma coluna sobre quem enviou (privacidade desde a concepção).

## Segurança (OWASP) e LGPD

| Risco | Medida | Onde |
|---|---|---|
| A01 Controle de acesso (IDOR) | Toda rota `/api/me/*` confere se a bicicleta pertence ao usuário do token; bicicleta alheia responde 404 | `proprietario._bike_do_dono` |
| A02 Falhas criptográficas | bcrypt custo 12; JWT HS256 com expiração de 60 min; `SECRET_KEY` por ambiente | `security.py`, `config.py` |
| A03 Injeção | ORM com parâmetros; chassi validado por regex `^[A-Z0-9]{4,30}$` | `schemas.py`, `publico.py` |
| A03 XSS | Texto livre rejeita `<` e `>`; o front usa `textContent` (nunca HTML); CSP `script-src 'self'` | `schemas.py`, `app.js`, `main.py` |
| A07 Autenticação | Limite de 5 falhas/min por IP e por e-mail; mensagem de erro genérica; tempo de resposta equalizado | `security.py`, `auth.py` |
| Upload | Limite de 2 MB, assinatura JPEG/PNG/WebP, nome aleatório | `uploads.py` |
| LGPD | A consulta pública monta a resposta campo a campo (marca, modelo, cor, detalhes, foto, situação); sem dados do dono e sem coordenadas | `publico.consultar` |

## Acessibilidade (RNF04 — WCAG 2.1 AA)

Conexão com o ODS 11/Meta 11.2: o sistema é usado na rua, sob sol forte, com uma mão e sob estresse pós-furto. Por isso:

1. Contraste ≥ 4,5:1 em textos e ≥ 3:1 em bordas e ícones;
2. Alvos de toque ≥ 48 × 48 px com 8 px de espaçamento;
3. Situação indicada por **cor + ícone + texto**: `REGULAR` (escudo verificado) e `ALERTA ATIVO` (triângulo), legível também em escala de cinza ([captura](docs/evidencias/04-acessibilidade-escala-de-cinza.png));
4. Rótulos associados a cada campo, foco visível, `aria-live="polite"` no resultado, `alt` nas fotos e mensagens que dizem causa e correção.

Verificação: auditoria axe-core com 0 violações em 360 px ([relatório](docs/evidencias/relatorio-axe.json)).

## Decisões e limites do MVP

- **SQLite** em vez de PostgreSQL: zero configuração e suficiente para o volume do MVP. A troca exige só alterar `DATABASE_URL` (SQLAlchemy).
- **SQLite em memória:** usa `StaticPool` para compartilhar a conexão entre as threads do FastAPI; sem isso, a inicialização e as requisições podem acessar bancos distintos. Esse modo é efêmero e não substitui o SQLite em arquivo para persistência.
- **Sem Bootstrap/CDN**: CSS e JS próprios (cerca de 36 KB no total, sem compressão), o que reduz o tempo de carregamento (RNF03) e permite uma CSP restritiva.
- **Limite de tentativas em memória**: vale para um único servidor; com várias instâncias, use Redis.
- **Fora do MVP**: card gráfico compartilhável (RF08), notificações por e-mail/SMS, login Gov.br e mapa. As coordenadas já são gravadas para uso futuro.
