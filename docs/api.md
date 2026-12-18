# API 参考

基址：`http://localhost:3000`。所有错误统一为：

```json
{ "error": { "message": "...", "statusCode": 401, "requestId": "" } }
```

## 一、网关接口（`Authorization: Bearer sk-...`）

### POST /v1/chat/completions

OpenAI 兼容。请求体：

```json
{
  "model": "gpt-4o-mini",
  "messages": [{ "role": "user", "content": "你好" }],
  "stream": false,
  "temperature": 0.7,
  "max_tokens": 1024
}
```

- `stream: false` → 返回 `application/json`，形状为 `chat.completion`，含 `usage`
- `stream: true` → 返回 `text/event-stream`，逐帧 `data: {...}\n\n`，结尾 `data: [DONE]`
- 响应头 `X-Request-Id` 与 `request_logs.requestId` 一致

### GET /v1/models

返回所有启用渠道支持的模型去重列表：

```json
{ "object": "list", "data": [{ "id": "gpt-4o-mini", "object": "model", "owned_by": "ai-gateway-lite" }] }
```

## 二、管理接口（`Authorization: Bearer <JWT>`）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/login` | 公开；`{username,password}` → `{token,expiresIn}` |
| GET | `/api/health` | 公开；健康检查 |
| GET | `/api/admin/overview` | 总览：调用/Token/费用/成功率/延迟、7 日趋势、按模型与渠道分布、最近失败 |
| GET | `/api/admin/models` | 可用模型名数组 |
| GET | `/api/admin/channels` | 渠道列表 |
| POST | `/api/admin/channels` | 新增渠道 |
| PATCH | `/api/admin/channels/:id` | `{enabled}` 启停 |
| DELETE | `/api/admin/channels/:id` | 删除渠道 |
| GET | `/api/admin/api-keys` | Key 列表（含已用/额度，单位元） |
| POST | `/api/admin/api-keys` | 创建，`{name,balanceMicros}`，**明文 Key 只返回一次** |
| DELETE | `/api/admin/api-keys/:id` | 删除 |
| GET | `/api/admin/model-prices` | 单价列表 |
| PUT | `/api/admin/model-prices` | 新增/修改单价 `{model,promptMicrosPerK,completionMicrosPerK}` |
| GET | `/api/admin/logs?page=1&size=20&model=&status=` | 分页日志 |

### 渠道对象

```json
{
  "name": "OpenAI 官方",
  "provider": "openai-compatible | anthropic | mock",
  "baseUrl": "https://api.openai.com/v1",
  "apiKey": "...",
  "models": ["gpt-4o-mini"],
  "weight": 3,
  "priority": 10,
  "enabled": true
}
```

`provider` 与 `baseUrl` 对照：

| provider | baseUrl 示例 | 上游路径 |
| --- | --- | --- |
| `openai-compatible` | `https://api.openai.com/v1` | `/chat/completions` |
| `openai-compatible` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `/chat/completions` |
| `openai-compatible` | `http://127.0.0.1:11434/v1`（Ollama） | `/chat/completions` |
| `anthropic` | `https://api.anthropic.com` | `/v1/messages`（自动翻译协议） |
| `mock` | 任意 | 不发网络请求 |

### 计费口径

`costMicros = ceil((promptTokens * promptMicrosPerK + completionTokens * completionMicrosPerK) / 1000)`，其中 `1 元 = 1,000,000 微元`。

## 三、典型状态码

| 码 | 含义 |
| --- | --- |
| 400 | 入参校验失败 / 模型无可用渠道 |
| 401 | 缺少或无效的 API Key / JWT |
| 403 | 额度已用尽 |
| 502 | 所有渠道均不可用（含超时、上游非 2xx） |
