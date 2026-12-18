import type { Response } from 'express'

export interface SseStats {
  content: string
  promptTokens: number
  completionTokens: number
  usageSeen: boolean
}

/**
 * 边转发 SSE 边在旁路累计内容/usage：
 * 不缓冲整个响应体，首个 token 的延迟与上游一致（真正的流式，不是假流式）。
 */
export async function pipeSse(body: ReadableStream<Uint8Array> | null, res: Response): Promise<SseStats> {
  const stats: SseStats = { content: '', promptTokens: 0, completionTokens: 0, usageSeen: false }
  if (!body) return stats

  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let idx: number
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx)
      buffer = buffer.slice(idx + 1)
      res.write(line + '\n')

      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const data = trimmed.slice(5).trim()
      if (!data || data === '[DONE]') continue
      try {
        const chunk = JSON.parse(data)
        const delta = chunk?.choices?.[0]?.delta?.content
        if (typeof delta === 'string') stats.content += delta
        if (chunk?.usage) {
          stats.promptTokens = Number(chunk.usage.prompt_tokens ?? 0)
          stats.completionTokens = Number(chunk.usage.completion_tokens ?? 0)
          stats.usageSeen = true
        }
      } catch {
        /* 单帧解析失败不影响转发 */
      }
    }
  }
  if (buffer) res.write(buffer)
  return stats
}
