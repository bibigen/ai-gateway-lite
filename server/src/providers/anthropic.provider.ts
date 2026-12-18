import {
  ChatPayload,
  ProviderAdapter,
  jsonResponse,
  nowSeconds,
  sseHeaders,
} from './provider.interface'

/** Claude：/v1/messages + x-api-key，并把响应翻译回 OpenAI 兼容形状 */
export class AnthropicProvider implements ProviderAdapter {
  async request(channel: { baseUrl: string; apiKey: string }, payload: ChatPayload, signal: AbortSignal) {
    const system = (payload.messages ?? [])
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n')
    const messages = (payload.messages ?? [])
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))

    const upstream = await fetch(`${channel.baseUrl.replace(/\/+$/, '')}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': channel.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: payload.model,
        max_tokens: payload.max_tokens ?? 1024,
        system,
        messages,
        stream: !!payload.stream,
      }),
      signal,
    })

    // 非 2xx 直接透传，交给网关做降级与日志
    if (!upstream.ok || !upstream.body) return upstream

    if (!payload.stream) {
      const j: any = await upstream.json()
      return jsonResponse({
        id: j.id ?? `chatcmpl-${Date.now()}`,
        object: 'chat.completion',
        created: nowSeconds(),
        model: payload.model,
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: j.content?.[0]?.text ?? '' },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: j.usage?.input_tokens ?? 0,
          completion_tokens: j.usage?.output_tokens ?? 0,
          total_tokens: (j.usage?.input_tokens ?? 0) + (j.usage?.output_tokens ?? 0),
        },
      })
    }

    return new Response(translateStream(upstream.body, payload.model), {
      status: 200,
      headers: sseHeaders,
    })
  }
}

/** Anthropic event: 流 → OpenAI data: 流 */
function translateStream(body: ReadableStream<Uint8Array>, model: string): ReadableStream<Uint8Array> {
  const enc = new TextEncoder()
  const dec = new TextDecoder()
  const id = `chatcmpl-${Date.now()}`
  const chunk = (delta: Record<string, unknown>, finish: string | null = null) =>
    `data: ${JSON.stringify({
      id,
      object: 'chat.completion.chunk',
      created: nowSeconds(),
      model,
      choices: [{ index: 0, delta, finish_reason: finish }],
    })}\n\n`

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = body.getReader()
      let buffer = ''
      let event = ''
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += dec.decode(value, { stream: true })
          let idx: number
          while ((idx = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, idx).replace(/\r$/, '')
            buffer = buffer.slice(idx + 1)
            if (line.startsWith('event:')) event = line.slice(6).trim()
            else if (line.startsWith('data:')) {
              const data = line.slice(5).trim()
              if (event === 'content_block_delta' && data) {
                try {
                  const text = JSON.parse(data)?.delta?.text ?? ''
                  if (text) controller.enqueue(enc.encode(chunk({ content: text })))
                } catch {
                  /* 忽略格式异常的单帧 */
                }
              }
              event = ''
            }
          }
        }
        controller.enqueue(enc.encode(chunk({}, 'stop')))
        controller.enqueue(enc.encode('data: [DONE]\n\n'))
      } finally {
        controller.close()
      }
    },
  })
}
