import { Injectable, Logger } from '@nestjs/common'
import { ChatPayload, ProviderAdapter } from './provider.interface'
import { OpenAICompatibleProvider } from './openai-compatible.provider'
import { AnthropicProvider } from './anthropic.provider'
import { MockProvider } from './mock.provider'
import { Channel } from '../entities'

/** 新增一个供应商 = 新增一个适配器 + 这里注册一行，网关主体零改动（开闭原则） */
@Injectable()
export class ProviderFactory {
  private readonly logger = new Logger('ProviderFactory')
  private readonly adapters: Record<string, ProviderAdapter> = {
    'openai-compatible': new OpenAICompatibleProvider(),
    anthropic: new AnthropicProvider(),
    mock: new MockProvider(),
  }

  get(provider: string): ProviderAdapter {
    const adapter = this.adapters[provider]
    if (!adapter) {
      this.logger.warn(`未知 provider=${provider}，回退到 openai-compatible`)
      return this.adapters['openai-compatible']
    }
    return adapter
  }

  request(channel: Channel, payload: ChatPayload, signal: AbortSignal): Promise<Response> {
    return this.get(channel.provider).request(channel, payload, signal)
  }
}
