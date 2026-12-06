# Yuktara Backend

The Yuktara backend is a NestJS 12 REST API built with Express, TypeScript,
Prisma 7, and PostgreSQL. It owns domain validation, authentication,
authorization, transactional writes, matching, allocation, notifications, and
audit behavior.

## Requirements

- Node.js `22.22.3` or newer within major version 22
- npm
- PostgreSQL
- A configured `backend/.env` file

## Local setup

```powershell
cd D:\tcsxploreproject\yuktara\backend
Copy-Item .env.example .env
npm ci
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npm run dev
```

The API listens on `0.0.0.0`, uses the global `/api` prefix, and defaults to
port `4000`. The public health probe is `GET /api/health`.

The Vite frontend development server proxies `/api` to
`http://127.0.0.1:4000` by default.

## Package scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start NestJS in watch mode |
| `npm run build` | Compile the production backend to `dist/` |
| `npm start` | Run the compiled backend with `node dist/main.js` |
| `npm test` | Run standard Jest tests and the OpenAPI integration suite |
| `npm run test:unit` | Run standard Jest tests only |
| `npm run test:openapi` | Run the OpenAPI integration suite |
| `npm run test:rbac` | Run the dedicated HTTP RBAC authorization suite |
| `npm run test:security` | Build and run the authentication/security suite |
| `npm run auth:bootstrap-admin` | Explicitly create/update the administrator account |

## Environment variables

The supported template is `backend/.env.example`. Runtime configuration is
validated before the Nest application starts.

| Variable | Requirement |
|---|---|
| `DATABASE_URL` | Required PostgreSQL connection URL |
| `JWT_ACCESS_SECRET` | Required; minimum 32 characters |
| `JWT_ACCESS_TTL_SECONDS` | Optional; defaults to `900` |
| `JWT_REFRESH_TTL_DAYS` | Optional; defaults to `7` |
| `REFRESH_COOKIE_NAME` | Optional; defaults to `yuktara_refresh` |
| `CORS_ORIGINS` | Required only for cross-origin browser access |
| `COOKIE_SECURE` | Must be `true` in production |
| `TRUST_PROXY_HOPS` | Exact trusted proxy-hop count; defaults to `0` |
| `PORT` | Optional; defaults to `4000` |
| `NODE_ENV` | Set to `production` in a production deployment |
| `SWAGGER_ENABLED` | Swagger UI control; disabled by default in production |
| `SWAGGER_PATH` | Swagger route; defaults to `api/docs` |

Do not commit `.env` files or expose secret values.

## Database

- Prisma schema: `prisma/schema.prisma`
- Prisma configuration: `prisma.config.ts`
- Migration history: `prisma/migrations/`
- Runtime client: `src/prisma/prisma.service.ts`

Application startup never applies migrations. See the
[database guide](../docs/DATABASE.md) for baseline handling, migration
deployment, data-dependent risks, and recovery.

## API and security

The API is REST/JSON under `/api`. Authentication login, refresh, logout, and
the health probe are public. Other endpoints require a JWT bearer token and
the declared permission.

The runtime OpenAPI document is available through Swagger UI outside
production. Its default local route is `/api/docs`, with the raw document at
`/api/docs-json`.

See:

- [Architecture](../ARCHITECTURE.md)
- [Security guide](../docs/SECURITY.md)
- [Deployment plan](../docs/DEPLOYMENT.md)
- [Database guide](../docs/DATABASE.md)
- [Project README](../README.md)

## Tests

```powershell
npm run test:unit -- --runInBand
npm run test:openapi
npm run test:rbac
npm run test:security
```

The database integration suites require `RUN_DB_INTEGRATION=1` and a
disposable PostgreSQL database. They create persistent data and must not run
against a shared or production database.

## Deployment status

No Dockerfile, infrastructure-as-code, or deployment workflow is currently
committed. The backend production build and runtime contract are implemented;
the AWS staging topology is planned in
[docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).
