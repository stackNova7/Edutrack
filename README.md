# EduTrack

A workspace for students to plan their day, manage tasks and coursework, keep track of deadlines, build habits and see how they are progressing.

Status: **Phase 0, project setup.** The API answers a health check; features arrive phase by phase (see [PLAN.md](PLAN.md)).

## Stack

| Part     | Tools                                                  |
| -------- | ------------------------------------------------------ |
| Client   | React 19, TypeScript, Vite                             |
| API      | Node.js, Express 5, TypeScript, Zod, Pino              |
| Database | PostgreSQL 17 (Docker for local development), Prisma 7 |
| Quality  | ESLint (type-aware), Prettier, Vitest + Supertest      |

## Requirements

- Node.js 22.12 or newer (24 LTS recommended, see `.nvmrc`)
- Docker Desktop, running

## Getting started

```powershell
npm install
Copy-Item server/.env.example server/.env
npm run db:up
npm run dev
```

- Web client: http://localhost:5173
- API: http://localhost:4000, health check at http://localhost:4000/api/health

In development the client calls `/api/...` and Vite forwards those requests to the API.

## Scripts

Run from the repository root.

| Command             | What it does                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `npm run dev`       | Starts the API and the client together, reloading on changes     |
| `npm run db:up`     | Starts Postgres in Docker and waits until it is ready            |
| `npm run db:down`   | Stops Postgres (data is kept in the `db-data` volume)            |
| `npm test`          | Runs the API tests against the separate `edutrack_test` database |
| `npm run lint`      | Lints the client and the API                                     |
| `npm run typecheck` | Type-checks the client and the API                               |
| `npm run build`     | Builds both for production                                       |
| `npm run format`    | Formats the code with Prettier                                   |

Database commands (run with `-w server`): `db:generate` rebuilds the Prisma client, `db:migrate` creates and applies a migration, `db:studio` opens Prisma Studio.

## Layout

```
client/              React app (Vite)
server/
  prisma/            schema.prisma and migrations
  src/
    config/          environment variables, validated at startup
    lib/             logger and database client
    middleware/      error handling
    modules/         one folder per feature (health now; auth, tasks... next)
    utils/
  tests/             API tests
docker/              Postgres init scripts (creates the test database)
docker-compose.yml   local Postgres
```

## Conventions

- Every API error has the same shape: `{ "error": { "code", "message", "details?" } }`.
- Secrets live in `server/.env`, which Git ignores. Only `.env.example` is committed.
- The local database listens on `127.0.0.1:5432` only, with development-only credentials.
