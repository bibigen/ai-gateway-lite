# AI Gateway Lite · 中文说明

> 一个**体量小但形态完整**的企业级 LLM 统一接入网关：OpenAI 兼容协议、多渠道路由、Token 计量计费、调用可观测、管理控制台。

[English README](README.md) · [架构设计](docs/architecture.md) · [API 文档](docs/api.md)

## 一句话定位

把「多家大模型供应商」收敛成**一个稳定接口**：业务方只对接 `/v1/chat/completions`，渠道、协议、模型切换、计费、排障都在网关侧完成。整个项目约 30 个源码文件、单进程、一个 SQLite 文件，不依赖 Redis / Kafka / 原生编译，一个下午能读完，但演示的是一套真实平台。

## 功能清单

| 层 | 能力 |
| --- | --- |
| 网关协议 | `POST /v1/chat/completions`、`GET /v1/models`，兼容 OpenAI SDK |
| 协议适配 | `openai-compatible`（OpenAI / 通义千问兼容模式 / Ollama / 中转站）、`anthropic`（Claude）、`mock`（离线演示） |
| 路由 | 优先级分组 + 组内加权随机 + 失败自动降级到下一个候选渠道 |
| 鉴权 | 网关侧 `sk-` API Key（只存 SHA-256 哈希）；控制台侧 JWT；两套凭证互不干扰 |
| 计量计费 | 整数「微元」计价（1 元 = 1,000,000 微元），事务内条件扣额度 + 写审计日志 |
| 流式 | 真 SSE 逐帧透传，不缓冲整段响应；旁路累计内容与 usage |
| 可观测 | 每次调用记录渠道、模型、Token、费用、延迟、状态、错误、脱敏请求摘要 |
| 控制台 | 总览看板（ECharts）、渠道管理、API Key、模型单价、调用日志分页、在线调试台 |
| 工程化 | npm workspaces、双端 TS 严格检查、GitHub Actions CI、多阶段 Dockerfile、docker-compose、中英 README、MIT |

## 运行效果

**总览看板**：调用量、Token、费用、成功率与渠道分布，全部由真实调用日志算出。

![总览看板](docs/screenshots/dashboard.png)

**在线调试台**：一次真实的 SSE 流式请求，带 `request-id` 与耗时；内置 Mock 渠道，不需要任何上游 API Key 就能演示全链路。

![在线调试台](docs/screenshots/playground.png)

<details>
<summary>更多截图：调用日志、渠道管理</summary>

![调用日志](docs/screenshots/logs.png)

![渠道管理](docs/screenshots/channels.png)

</details>

## 快速开始

要求：Node.js >= 20。无需数据库服务、无需原生编译、**无需任何 API Key** 即可跑通演示。

```bash
npm install
npm run seed        # 灌入演示渠道 / 单价 / API Key，明文 Key 只打印这一次
npm run build       # 编译 server 与 web
npm run start       # http://localhost:3000
```

控制台 <http://localhost:3000>，账号 `admin` / `admin123`。把 `npm run seed` 打印的 Key 填进「在线调试」页即可发请求。

开发模式（Vite 把 `/v1`、`/api` 代理到 NestJS）：

```bash
npm run dev         # server :3000，web :5173
```

Docker 一键起（首次启动自动 seed）：

```bash
docker compose up --build
```

## 试一下

```bash
KEY="sk-你的演示Key"

curl http://localhost:3000/v1/models -H "Authorization: Bearer $KEY"

curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"你好"}]}'

# 流式
curl -N -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"你好"}],"stream":true}'
```

接真实模型：在「渠道管理」里启用示例渠道、填上上游 Key，**客户端代码一行都不用改**。

## 配置

复制 `.env.example` 为 `.env`（放仓库根目录或 `server/` 均可）。

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 单端口同时提供 API 与前端构建产物 |
| `JWT_SECRET` | 开发用值 | 控制台 Token 签名密钥，生产必须改 |
| `ADMIN_USER` / `ADMIN_PASSWORD` | `admin` / `admin123` | 控制台登录 |
| `REQUEST_TIMEOUT_MS` | `60000` | 上游超时，用 `AbortController` 强制中断 |
| `DB_PATH` | `server/data/gateway.sqlite` | SQLite 文件位置 |
| `WEB_DIST` | `../web/dist` | 前端构建产物目录 |

## 目录结构

```
server/src/
  main.ts / app.module.ts / config.ts / entities.ts
  common/       ApiKeyGuard、JwtAuthGuard、异常过滤器、@Public
  providers/    适配器接口 + OpenAI / Anthropic / Mock + 工厂
  gateway/      controller、编排 service、路由、计量、SSE、DTO
  admin/        控制台登录、CRUD、统计
  seed.ts       幂等演示数据
web/src/
  api/ router/ layout/ views/     Vue3 + Element Plus + ECharts
docs/           架构设计、API 文档
```

## 已知取舍（范围控制，不是 bug）

- `synchronize: true` 自动建表，未上 migration；
- 上游不给 `usage` 时用 `字符数 / 4` 估算 token；
- `sql.js` 每次写入自动落盘整个文件，适合单进程演示；
- 统计取最近 5000 条日志在内存聚合，生产应下推到 SQL；
- 流式响应一旦开始，中途失败只能结束流并靠日志记录，无法再改 HTTP 状态码。

生产化路径：migration、精确 tokenizer、Redis 限流 / 分布式锁、SQL 侧聚合、流式错误恢复。

## License

[MIT](LICENSE)
