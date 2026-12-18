# Alerta Bike - project instructions

## Project context

- This repository is an MVP for bicycle theft prevention and origin/provenance checks in the Itajai-SC region.
- Keep user-facing text in Portuguese (pt-BR), consistent with the existing documentation and API domain language.
- Treat this as a work-in-progress codebase: only `backend/src/server.js` and documentation are substantially present. Do not assume that directories or files described in the docs already exist.
- The tracked `frontend` entry is empty and `index.html` contains an external raw GitHub URL. Do not turn that URL into API data or media paths unless the task explicitly requires it.

## Repository layout

- `backend/src/server.js`: current Express API entrypoint.
- `backend/.env.example`: backend environment variable names.
- `backend/src/routes`, `controllers`, `services`, `middleware`, `models`, `utils`, and `config`: referenced by architecture/docs or imports; create them only when implementing the requested backend feature and follow existing patterns once they exist.
- `frontend`: intended presentation layer; currently empty.
- `API.md`: REST endpoint contract.
- `ARCHITECTURE.md`: intended system architecture.
- `SETUP.md`, `README.md`, and `USER_GUIDE.md`: setup and product documentation.
- `.github/workflows/ci.yml`: repository validation workflow. Review syntax carefully before relying on it; it currently contains malformed indentation.

## Technology and implementation rules

- Prefer the implementation represented by current code: Node.js and Express.
- The README still mentions Python/FastAPI, while `server.js` and setup documentation describe Node/Express/PostgreSQL/Redis. Do not mix runtimes or databases in a single implementation unless a user explicitly requests migration.
- Use CommonJS (`require`/`module.exports`) and the existing Express middleware conventions.
- Keep API handlers under route modules and use middleware for cross-cutting concerns. Do not place database or third-party integration logic directly in `server.js`.
- Preserve the API prefix configured by `API_PREFIX`, defaulting to `/api/v1`.
- Preserve success and error response shapes documented in `API.md`:
  - success: `{ "success": true, "data": {}, "message": "..." }`
  - error: `{ "success": false, "error": { "code": "...", "message": "...", "details": [] } }`
- Mask or omit secrets and personal data in logs and responses.
- Never commit real credentials, JWT secrets, Gov.br secrets, SMTP passwords, SMS keys, or database passwords. Use environment variables and `.env.example` placeholders.
- Do not log complete CPF, chassis/serial numbers, authentication tokens, request bodies containing passwords, or arbitrary personal identifiers.

## Security and domain expectations

- Validate request input before data access or external calls.
- Apply authentication and authorization consistently to protected bike, alert, and user operations.
- Treat chassis/serial numbers and bicycle location data as sensitive. Avoid unnecessary exposure and do not include them in URLs or logs.
- For geolocation and real-time features, handle missing permissions and unavailable providers gracefully.
- Integrate Gov.br, email/SMS, Redis, PostgreSQL, and Google Maps only behind configuration and service boundaries; keep local behavior testable without live providers.
- Apply Helmet, CORS, body-size limits, and centralized error handling without weakening them.

## Testing and verification

- There is currently no package manifest, test suite, or confirmed package-lock in the repository. Do not report `npm test`, migrations, or Docker commands as available unless they are added and verified.
- Before adding a backend feature, check for an existing package manifest and test setup. If none exists, add only the tooling strictly needed for the change, and document the commands.
- For backend changes, validate the entrypoint and affected modules with the smallest available Node syntax/test command.
- For API changes, update `API.md` and keep routes aligned with `/api/v1`.
- For architecture or setup changes, update `ARCHITECTURE.md` and `SETUP.md` as applicable.
- For workflow edits, keep YAML indentation valid and use a minimal job that the repository can actually execute.
- Never claim a test or build passed unless it was run in the current environment.

## Change discipline

- Make precise changes; do not implement unrelated planned features or create a complete framework when a focused fix is requested.
- Follow existing naming and module structure when present. Use clear Portuguese or English names consistently with the surrounding module.
- Update documentation only for behavior or contracts that change.
- Use `git diff --check` and inspect the final diff before finishing.
