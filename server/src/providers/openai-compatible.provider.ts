import { ChatPayload, ProviderAdapter } from './provider.interface'

/** OpenAI / 通义千问兼容模式 / Ollama / 各类中转站：同一套 /chat/completions 协议 */
export class OpenAICompatibleProvider implements ProviderAdapter {
  async request(channel: { baseUrl: string; apiKey: string }, payload: ChatPayload, signal: AbortSignal) {
    const url = `${channel.baseUrl.replace(/\/+$/, '')}/chat/completions`
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${channel.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal,
    })
  }
}
