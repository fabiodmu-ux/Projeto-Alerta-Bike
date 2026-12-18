# Project instructions

## Repository reality

- Treat this repository as an MVP prototype, not as the full architecture described by its documentation.
- The main implementation is `index.html`: a Portuguese, mobile-first static page with inline CSS and vanilla JavaScript. It provides navigation, a chassis lookup demo, and an emergency-geolocation demo.
- `frontend` is currently only a directory-layout placeholder.
- `backend/src/server.js` is the only backend source file. It imports Express, CORS, Helmet, middleware, routes, and a logger that are not present in the repository, and there is no package manifest or lockfile.
- Documentation under `README.md`, `API.md`, `ARCHITECTURE.md`, `SETUP.md`, and `USER_GUIDE.md` describes target or planned behavior. Do not assume Docker, PostgreSQL, Redis, FastAPI, Bootstrap, React, migrations, route modules, or npm scripts exist unless you add and verify them.
- Keep documented intent separate from implemented behavior in code comments and final summaries.

## Working conventions

- Make the smallest complete change that satisfies the request and preserve unrelated work.
- Use Portuguese for user-facing text and repository documentation unless an existing file or the request specifies otherwise.
- Keep code identifiers clear and consistent. Prefer English only when adding a module or following an existing English API/type convention.
- Use Conventional Commit subjects: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, or `chore:`.
- Never commit secrets or real credentials. Keep placeholders in `backend/.env.example` and illustrative values only.
- Do not add dependencies or lockfiles unless a dependency manifest is introduced or the requested change explicitly requires dependencies.

## Frontend

- For changes to `index.html`, preserve the existing semantic HTML, inline CSS, and vanilla JavaScript structure unless the request explicitly introduces a build system or framework.
- Keep UI mobile-first and accessible: use visible labels, keyboard-operable controls, sufficient contrast, logical focus behavior, and `role="status"`/`aria-live` for dynamic feedback.
- Preserve Portuguese labels and messages, especially for validation and geolocation errors.
- Use geolocation only from a clear user action. Preserve the loading, success, denial, and unsupported-browser states, and do not claim that an alert was sent to a backend unless request integration has been implemented.
- Do not store tokens or sensitive owner/bike data in `localStorage`. Do not add API keys or OAuth secrets to the frontend.

## Backend

- The existing implementation uses CommonJS Node.js: use `require(...)` and `module.exports`, matching `backend/src/server.js`.
- Preserve the configurable `API_PREFIX` and the existing `/health` endpoint. The default prefix is `/api/v1`.
- Follow the contract in `API.md`: success responses use `success`, `data`, and `message`; error responses use `success`, `error.code`, `error.message`, and `error.details`.
- If you add routes or middleware, use `backend/src/routes`, `backend/src/middleware`, `backend/src/controllers`, and `backend/src/utils` consistently, and add the corresponding package manifest and dependencies.
- Validate and sanitize input. Never log passwords, tokens, CPF, chassis numbers, API keys, or other sensitive owner data.
- Use parameterized database access if persistence is introduced. Do not interpolate SQL or store CPF/chassis values without a justified privacy and authorization requirement.

## Documentation and validation

- Update directly related documentation after behavior or API changes: `API.md` for endpoints and `ARCHITECTURE.md` for structural changes.
- `.github/workflows/ci.yml` has malformed indentation and currently cannot represent a complete build or test suite; do not assume or claim CI coverage.
- Before running validation, inspect for package manifests and test directories. There is currently no known npm/test command.
- At minimum, syntax-check changed JavaScript. For `backend/src/server.js`, run `node --check backend/src/server.js`.
- For inline JavaScript in `index.html`, extract it and run it through `node --check` or use an available HTML/JavaScript runner; do not report a passing page check unless the relevant syntax check was actually run.
