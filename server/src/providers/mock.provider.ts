import {
  ChatPayload,
  ProviderAdapter,
  estimateTokens,
  jsonResponse,
  messagesToText,
  nowSeconds,
  sseHeaders,
} from './provider.interface'

/**
 * 零配置演示渠道：不联网、不需要任何 API Key，
 * 但会真实产生 SSE 分片，用于验证「鉴权 → 路由 → 流式转发 → 计量计费 → 日志」全链路。
 */
export class MockProvider implements ProviderAdapter {
  async request(_channel: unknown, payload: ChatPayload, signal: AbortSignal): Promise<Response> {
    const last = [...(payload.messages ?? [])].reverse().find((m) => m.role === 'user')
    const question = (last?.content ?? '').slice(0, 60)
    const answer =
      `【本地 Mock 渠道】已收到你的问题：「${question}」。` +
      `这条回复不需要任何 API Key，用来验证网关的鉴权、加权路由、SSE 流式转发、` +
      `Token 计量计费与调用日志是否全链路打通。把渠道换成真实供应商即可对接生产模型。`
    const promptTokens = estimateTokens(messagesToText(payload.messages))
    const completionTokens = estimateTokens(answer)
    const id = `chatcmpl-mock-${Date.now()}`

    if (!payload.stream) {
      return jsonResponse({
        id,
        object: 'chat.completion',
        created: nowSeconds(),
        model: payload.model,
        choices: [{ index: 0, message: { role: 'assistant', content: answer }, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          total_tokens: promptTokens + completionTokens,
        },
      })
    }

    const enc = new TextEncoder()
    const pieces = answer.match(/.{1,12}/gs) ?? []
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        for (const piece of pieces) {
          if (signal.aborted) break
          await new Promise((r) => setTimeout(r, 25))
          controller.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id,
                object: 'chat.completion.chunk',
                created: nowSeconds(),
                model: payload.model,
                choices: [{ index: 0, delta: { content: piece }, finish_reason: null }],
              })}\n\n`,
            ),
          )
        }
        controller.enqueue(
          enc.encode(
            `data: ${JSON.stringify({
              id,
              object: 'chat.completion.chunk',
              created: nowSeconds(),
              model: payload.model,
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
              usage: {
                prompt_tokens: promptTokens,
                completion_tokens: completionTokens,
                total_tokens: promptTokens + completionTokens,
              },
            })}\n\n`,
          ),
        )
        controller.enqueue(enc.encode('data: [DONE]\n\n'))
        controller.close()
      },
    })
    return new Response(stream, { status: 200, headers: sseHeaders })
  }
}
