# 架构设计

## 1. 分层

```
客户端（业务系统 / OpenAI SDK / 控制台）
   │
   ├── /v1/**   → ApiKeyGuard → GatewayController → GatewayService
   │                                  ├─ RouterService（选路）
   │                                  ├─ ProviderFactory → 适配器 → 上游
   │                                  ├─ pipeSse（流式透传 + 旁路计量）
   │                                  └─ MeteringService（事务：扣费 + 日志）
   │
   └── /api/**  → JwtAuthGuard → AdminController → AdminService → 数据库
```

两套凭证刻意分开：网关接口对外（API Key），管理接口对内（JWT）。Guard 挂在 Controller 类上而不是全局注册，避免一条规则管两种场景。

## 2. 一次请求的完整生命周期

1. **鉴权**：`ApiKeyGuard` 从 `Authorization: Bearer sk-...` 取 Key，算 SHA-256 后查 `api_keys`，顺带检查 `usedMicros < balanceMicros`。
2. **校验**：全局 `ValidationPipe({whitelist, transform})` + `ChatCompletionDto` 的 class-validator 装饰器，剥掉多余字段、校验 `model` / `messages`。
3. **选路**：`RouterService.select(model)` 取启用渠道，过滤 `models` 命中的，按 `priority` 分组降序，组内用加权洗牌得到「首选 + 降级链」。
4. **转发**：`ProviderFactory` 按 `channel.provider` 选适配器，统一返回 OpenAI 兼容形状的 `Response`（JSON 或 SSE 流）。超时用 `AbortController` 控制。
5. **响应**：非流式直接 `res.json`；流式设好 SSE 头后由 `pipeSse` 逐行转发，同时解析 `data:` 帧累计文本与 `usage`。
6. **结算**：`MeteringService.settle()` 在一个 TypeORM 事务里做「条件更新额度」+「写 `request_logs`」，原子完成。
7. **失败**：任一渠道非 2xx 或抛异常 → 记录原因 → 尝试下一个渠道；全挂则写 502 日志并抛 `BadGatewayException`。

## 3. 关键决策

| 决策 | 取舍 |
| --- | --- |
| 适配器统一返回 `Response` | 网关主体完全不感知上游协议；Claude 的 `event:` 流在适配器内翻译成 `data:` 流 |
| `fetch` 而非各家 SDK | 少依赖、流式处理一致、超时可控 |
| `sql.js`（WASM） | 零原生编译，任何平台 `npm install` 就能跑；代价是整文件落盘 |
| 金额用整数微元 | 避免浮点累加误差；`ceil` 保证不少收 |
| 条件更新 `usedMicros + cost <= balanceMicros` | 并发下不会把额度扣成负数 |
| 加权洗牌 `random() ** (1/weight)` | 一次得到完整有序候选链，既是负载分担也是降级顺序 |
| Mock 渠道 | 无 Key 也能验证全链路，评审者 3 分钟能看到效果 |
| 开发 Vite 代理 / 生产静态托管 | 始终单源，规避 CORS 与双端口配置 |

## 4. 数据模型

| 表 | 作用 | 关键字段 |
| --- | --- | --- |
| `channels` | 上游渠道 | `provider`、`baseUrl`、`apiKey`、`models`(JSON)、`weight`、`priority`、`enabled` |
| `api_keys` | 对外凭证 | `keyHash`、`keyPrefix`、`balanceMicros`、`usedMicros` |
| `model_prices` | 模型单价 | `promptMicrosPerK`、`completionMicrosPerK`（每 1K token 微元） |
| `request_logs` | 审计与统计 | `requestId`、`channel`、`promptTokens`、`completionTokens`、`costMicros`、`latencyMs`、`status`、`error` |

`requestId` 用 `randomUUID()`，同时写进响应头 `X-Request-Id`，日志与客户端可对齐——这是排查线上问题最实用的一根线。

## 5. 生产化改造清单

- TypeORM migration 替代 `synchronize`；
- 精确 tokenizer（tiktoken / 各厂商计数接口）替代字符估算；
- Redis 做 QPM/TPM 限流、分布式锁与幂等；
- 统计下推到 SQL 聚合，日志分区与归档；
- 流式中途失败的重试/续传策略、上游健康检查与熔断；
- 密钥托管（KMS / 环境变量注入），日志脱敏与审计合规。
