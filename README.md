# AI Gateway Lite

> A compact, production-shaped LLM gateway: **OpenAI-compatible API · multi-provider routing · token metering & billing · observability · admin console**.

[![CI](https://github.com/bibigen/ai-gateway-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/bibigen/ai-gateway-lite/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933)
![License](https://img.shields.io/badge/license-MIT-blue)
![Stack](https://img.shields.io/badge/NestJS%20%2B%20Vue3%20%2B%20TypeScript-5C6BC0)

A small but complete full-stack system for teams that call multiple LLM providers. It exposes **one stable OpenAI-compatible endpoint**, hides upstream protocol differences, routes by weight with automatic failover, counts tokens, charges by model price, and records every request for debugging and cost analysis.

Its size is deliberate: ~30 source files, one process, one SQLite file, no Redis / no Kafka / no native build. You can read the whole codebase in an afternoon — and still demo a real platform.

---

## Why this exists

| Problem | This project's answer |
| --- | --- |
| Every provider has a different SDK and protocol | One `/v1/chat/completions`, adapters translate Claude / Qwen / OpenAI |
| One provider outage breaks the product | Priority groups + weighted routing + automatic failover chain |
| Nobody knows where the AI budget went | Per-request token metering, integer micro-yuan pricing, usage dashboard |
| "It worked yesterday" debugging | Request log with channel, latency, status, error and request preview |
| Client code must change to switch models | OpenAI SDK compatible — point `baseURL` at the gateway, done |

---

## Features

**Backend (NestJS 11 + TypeORM + sql.js/SQLite + JWT)**

- OpenAI-compatible `POST /v1/chat/completions` and `GET /v1/models`
- True streaming SSE forwarding (no buffering of the whole response), with usage collected on the side
- Provider adapters: `openai-compatible` (OpenAI / Qwen compatible mode / Ollama / relays), `anthropic` (Claude), `mock` (offline demo)
- Weighted routing inside a priority group (Efraimidis–Spirakis weighted shuffle), failover across the ordered candidate chain
- API Key auth with SHA-256 hashing (plaintext shown only once), separate JWT auth for the console
- Integer micro-yuan billing: `ceil(prompt * price_in + completion * price_out)`, conditional balance update inside a transaction
- Request logs + overview statistics (trend, by-model, by-channel, success rate, average latency)
- Global validation pipe, unified exception filter, timeout via `AbortController`

**Frontend (Vue 3 + Vite 5 + Element Plus + ECharts)**

- Overview dashboard, channel management, API Key management, model pricing, paginated logs, and a live playground that reads SSE with native `fetch`

**Engineering**

- npm workspaces monorepo, TypeScript strict on both sides, GitHub Actions CI, multi-stage Dockerfile, docker-compose, bilingual README, MIT license, `.env.example`

---

## Screenshots

**Overview dashboard** — live call volume, token usage, cost, success rate and per-channel distribution, all computed from real request logs.

![Overview dashboard](docs/screenshots/dashboard.png)

**Live playground** — a real SSE stream through the gateway, showing `request-id` and latency. The bundled Mock channel means this works with no upstream API key.

![Live playground](docs/screenshots/playground.png)

<details>
<summary>More screenshots: call logs and channel management</summary>

![Call logs](docs/screenshots/logs.png)

![Channel management](docs/screenshots/channels.png)

</details>

---

## Architecture

```mermaid
flowchart LR
  C[Business app / OpenAI SDK] -->|Bearer sk-...| G[ApiKeyGuard]
  G --> GC[GatewayController /v1/**]
  GC --> GS[GatewayService orchestration]
  GS --> R[RouterService: priority + weight + failover]
  R --> F[ProviderFactory]
  F --> A1[OpenAI-compatible]
  F --> A2[Anthropic]
  F --> A3[Mock offline]
  GS --> S[pipeSse: streaming + usage collection]
  GS --> M[MeteringService: transaction = charge + log]
  M --> DB[(sql.js / SQLite file)]
  UI[Vue 3 admin console] -->|JWT| AC[AdminController /api/admin/**]
  AC --> DB
  AC --> GS
```

See [docs/architecture.md](docs/architecture.md) for the request lifecycle and design decisions, and [docs/api.md](docs/api.md) for the full API reference.

---

## Quick start

Requirements: **Node.js >= 20** (no database server, no native compilation, no API key needed for the demo).

```bash
git clone https://github.com/bibigen/ai-gateway-lite.git
cd ai-gateway-lite
npm install
npm run seed        # creates demo channel, prices and an API Key (printed once)
npm run build       # compiles server + web
npm run start       # http://localhost:3000
```

Console: <http://localhost:3000> → `admin` / `admin123`.
The demo API Key is printed by `npm run seed`; paste it into **在线调试 / Playground**.

Development mode (two processes, Vite proxies `/v1` and `/api` to NestJS):

```bash
npm run dev         # server on :3000, web on :5173
```

One command with Docker:

```bash
docker compose up --build      # seeds automatically on first start
```

---

## Try the API

```bash
export KEY="sk-...your demo key..."

curl http://localhost:3000/v1/models -H "Authorization: Bearer $KEY"

# non-streaming
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}]}'

# streaming (SSE)
curl -N -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"Hello"}],"stream":true}'
```

Use it from an existing OpenAI SDK — no application code changes:

```python
from openai import OpenAI
client = OpenAI(base_url="http://localhost:3000/v1", api_key="sk-...")
print(client.chat.completions.create(model="gpt-4o-mini",
      messages=[{"role": "user", "content": "hi"}]).choices[0].message.content)
```

```ts
import OpenAI from 'openai'
const client = new OpenAI({ baseURL: 'http://localhost:3000/v1', apiKey: 'sk-...' })
const r = await client.chat.completions.create({
  model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }],
})
```

To connect a real provider, open **渠道管理**, enable a sample channel, fill in the upstream key, and the same request goes to the real API without changing client code.

---

## Configuration

Copy `.env.example` to `.env` (repo root or `server/`).

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port, serves both API and the built console |
| `JWT_SECRET` | dev-only | Signing secret for console tokens — **change in production** |
| `ADMIN_USER` / `ADMIN_PASSWORD` | `admin` / `admin123` | Console login |
| `REQUEST_TIMEOUT_MS` | `60000` | Per-upstream timeout, enforced with `AbortController` |
| `DB_PATH` | `server/data/gateway.sqlite` | SQLite file location |
| `WEB_DIST` | `../web/dist` | Built console directory |

---

## Project layout

```
ai-gateway-lite/
├── server/src/
│   ├── main.ts / app.module.ts / config.ts / entities.ts
│   ├── common/          # API Key guard, JWT guard, exception filter, @Public
│   ├── providers/       # adapter interface + OpenAI / Anthropic / Mock + factory
│   ├── gateway/         # controller, orchestration service, router, metering, SSE, DTO
│   ├── admin/           # console auth, CRUD, statistics
│   └── seed.ts          # idempotent demo data
├── web/src/
│   ├── api/ router/ layout/ views/   # Vue 3 + Element Plus + ECharts
│   └── ...
├── docs/                # architecture & API reference
├── .github/workflows/   # CI
├── Dockerfile / docker-compose.yml
└── README.md / README.zh-CN.md
```

---

## Tech stack & design decisions

| Choice | Reason |
| --- | --- |
| NestJS modules + DI | Guard / pipe / filter / interceptor boundaries map cleanly to gateway concerns |
| `sql.js` (WASM SQLite) | Zero native build; a clone runs on Windows, macOS, Linux and Alpine alike |
| Integer micro-yuan | Floating point money accumulates errors; integer arithmetic + `ceil` does not |
| `fetch` + Web `Response` | One uniform contract for all adapters, including streaming |
| Conditional `UPDATE` in a transaction | Prevents negative balance under concurrent requests |
| Vite proxy in dev / static hosting in prod | One origin in both modes, no CORS surprises |
| Mock provider | A reviewer can verify the entire chain without owning any API key |

**Honest limitations (scope, not bugs):** `synchronize: true` instead of migrations; token estimation falls back to `chars / 4` when the upstream omits `usage`; `sql.js` auto-saves the whole file and fits a single-process demo; statistics are computed from the latest 5000 logs in memory. A production version would add migrations, exact tokenizers, Redis rate limiting / distributed locks, SQL-side aggregation, and streaming-aware error recovery.

---

## Roadmap

- [ ] Exact token counting with a tokenizer per provider
- [ ] Rate limiting (per-Key QPM/TPM) and quota alerts
- [ ] TypeORM migrations instead of `synchronize`
- [ ] SQL-side aggregation for statistics
- [ ] Docker healthcheck + more integration tests

## License

[MIT](LICENSE)

> Chinese documentation: [README.zh-CN.md](README.zh-CN.md)
