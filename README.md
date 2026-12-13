# TaskFlow API

A small task-management REST API (Node.js 22 + Express 5) built to demonstrate **software quality and security testing in CI/CD**:

| What | Tool | Where |
|------|------|-------|
| Unit & integration tests | Jest + Supertest (47 tests, ~97% coverage) | `tests/` |
| API tests (functional, contract, negative, security headers) | Postman collection run with **Newman** | `postman/` |
| Dynamic security testing (DAST) | **OWASP ZAP** baseline + API scan | `.github/workflows/ci-cd.yml`, `.zap/rules.tsv` |
| CI/CD on GitHub | GitHub Actions | `.github/workflows/ci-cd.yml` |
| CI/CD on GitLab | GitLab CI/CD | `.gitlab-ci.yml` |
| Hosting | Railway (deployed from the pipeline with `railway up`) | `Dockerfile` |

**Live demo:** https://api-github-production.up.railway.app (deployed by GitHub Actions) · https://api-gitlab-production.up.railway.app (deployed by GitLab CI) · **OpenAPI:** `/openapi.json` · **Health:** `/health`

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check, also returns the deployed commit |
| GET | `/openapi.json` | OpenAPI 3 definition |
| GET | `/api/tasks?status=&priority=&page=&limit=` | List tasks (filters + pagination) |
| POST | `/api/tasks` | Create a task |
| GET | `/api/tasks/{id}` | Get a task |
| PATCH | `/api/tasks/{id}` | Partially update a task |
| DELETE | `/api/tasks/{id}` | Delete a task |

Task fields: `title` (3-120 chars, required), `description` (≤500), `status` (`todo` · `in_progress` · `done`), `priority` (`low` · `medium` · `high`), `dueDate` (`YYYY-MM-DD` or `null`). Unknown fields are rejected (no mass assignment). Data is kept in memory and resets on every deploy.

## Run locally

```bash
npm ci
npm start                 # http://localhost:3000
npm test                  # Jest
npm run test:ci           # Jest + coverage + JUnit report in reports/
npm run test:api          # Newman against http://localhost:3000 (server must be running)
```

## Pipelines

**GitHub Actions** (`.github/workflows/ci-cd.yml`): `unit-tests` → `deploy` (Railway) → `api-tests` (Newman against production) → `dast` (ZAP baseline + ZAP API scan + security gate that fails on High-risk alerts).

Repository settings needed:

| Type | Name | Value |
|------|------|-------|
| Secret | `RAILWAY_TOKEN` | Railway project token |
| Variable | `RAILWAY_SERVICE_ID` | Railway service id |
| Variable | `RAILWAY_APP_URL` | `https://api-github-production.up.railway.app` |
| Variable (optional) | `ZAP_FAIL_ON` | `high` (default), `medium` or `low` |

**GitLab CI/CD** (`.gitlab-ci.yml`): `unit-tests` → `api-tests-ephemeral` (Newman against a throw-away instance inside the job) → `deploy-railway` → `verify-production` (Newman against production). Needs the CI/CD variables `RAILWAY_TOKEN` (masked), `RAILWAY_SERVICE_ID` and `RAILWAY_APP_URL`.

## Security hardening

Helmet with a deny-all CSP (`default-src 'none'; frame-ancestors 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, COOP/COEP/CORP, `Permissions-Policy`, `Cache-Control: no-store`, no `X-Powered-By`, 10 kb body limit, strict input validation, generic error messages (no stack traces) and a bounded in-memory store.

## License

MIT
