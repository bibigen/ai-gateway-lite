import { Channel } from '../entities'

/** 网关对外的 OpenAI 兼容请求体 */
export interface ChatPayload {
  model: string
  messages: Array<{ role: string; content: string }>
  stream?: boolean
  temperature?: number
  max_tokens?: number
}

/**
 * 适配器契约：不管上游是 OpenAI / Claude / 通义千问还是本地 Mock，
 * 一律返回一个「OpenAI 兼容形状」的 Response（JSON 或 SSE 流）。
 * 网关主体因此完全不需要知道上游协议差异。
 */
export interface ProviderAdapter {
  request(channel: Channel, payload: ChatPayload, signal: AbortSignal): Promise<Response>
}

export const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })

export const sseHeaders = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
}

/** 上游没给 usage 时的兜底估算：约 4 字符 / token */
export const estimateTokens = (text: string): number => Math.ceil((text ?? '').length / 4)

export const messagesToText = (messages: ChatPayload['messages']): string =>
  (messages ?? []).map((m) => m.content ?? '').join('\n')

export const nowSeconds = () => Math.floor(Date.now() / 1000)
