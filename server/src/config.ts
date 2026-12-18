import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

// Node 20+ 原生 .env 加载，避免额外配置依赖；根目录或 server 目录均可放 .env
const envFile = [resolve(process.cwd(), '.env'), resolve(process.cwd(), '..', '.env')].find((p) =>
  existsSync(p),
)
if (envFile) process.loadEnvFile(envFile)

const dbPath = process.env.DB_PATH ?? resolve(process.cwd(), 'data', 'gateway.sqlite')
mkdirSync(dirname(dbPath), { recursive: true })

export const config = {
  port: Number(process.env.PORT ?? 3000),
  dbPath,
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-change-me-in-production',
  adminUser: process.env.ADMIN_USER ?? 'admin',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin123',
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS ?? 60_000),
  webDist: process.env.WEB_DIST ?? resolve(process.cwd(), '..', 'web', 'dist'),
}

export const MICROS_PER_YUAN = 1_000_000
