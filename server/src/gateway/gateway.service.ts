import { randomUUID } from 'node:crypto'
import type { Response } from 'express'
import { BadGatewayException, BadRequestException, Injectable, Logger } from '@nestjs/common'
import { ApiKey } from '../entities'
import { config } from '../config'
import { ProviderFactory } from '../providers/provider.factory'
import { ChatPayload, estimateTokens, messagesToText } from '../providers/provider.interface'
import { ChatCompletionDto } from './dto'
import { MeteringService } from './metering.service'
import { RouterService } from './router.service'
import { pipeSse } from './sse'

/** 网关编排核心：鉴权(Guard) → 选路 → 转发 → 流式处理 → 计量计费 → 落日志 */
@Injectable()
export class GatewayService {
  private readonly logger = new Logger('GatewayService')

  constructor(
    private readonly router: RouterService,
    private readonly factory: ProviderFactory,
    private readonly metering: MeteringService,
  ) {}

  async handle(dto: ChatCompletionDto, apiKey: ApiKey, res: Response): Promise<void> {
    const requestId = randomUUID()
    const started = Date.now()
    const promptText = messagesToText(dto.messages)
    const payload: ChatPayload = {
      model: dto.model,
      messages: dto.messages,
      stream: !!dto.stream,
      temperature: dto.temperature,
      max_tokens: dto.max_tokens,
    }

    const candidates = await this.router.select(dto.model)
    if (!candidates.length)
      throw new BadRequestException(`模型 ${dto.model} 没有可用渠道，请先在控制台配置渠道`)

    const base = {
      requestId,
      apiKeyId: apiKey.id,
      apiKeyName: apiKey.name,
      model: dto.model,
      latencyMs: 0,
      stream: !!dto.stream,
      promptPreview: promptText.slice(0, 200),
    }
    let lastError = ''

    for (const channel of candidates) {
      const abort = new AbortController()
      const timer = setTimeout(() => abort.abort(), config.requestTimeoutMs)
      try {
        const upstream = await this.factory.request(channel, payload, abort.signal)
        if (!upstream.ok) {
          lastError = `${channel.name}: HTTP ${upstream.status} ${(await upstream.text()).slice(0, 300)}`
          this.logger.warn(`[${requestId}] 渠道失败，降级：${lastError}`)
          continue
        }

        let promptTokens = estimateTokens(promptText)
        let completionTokens = 0

        if (dto.stream) {
          res.status(200)
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
          res.setHeader('Cache-Control', 'no-cache, no-transform')
          res.setHeader('Connection', 'keep-alive')
          res.setHeader('X-Accel-Buffering', 'no')
          res.setHeader('X-Request-Id', requestId)
          res.flushHeaders?.()

          const stats = await pipeSse(upstream.body, res)
          completionTokens = stats.usageSeen ? stats.completionTokens : estimateTokens(stats.content)
          if (stats.usageSeen) promptTokens = stats.promptTokens
          res.end()
        } else {
          const json: any = await upstream.json()
          res.setHeader('X-Request-Id', requestId)
          res.status(200).json(json)
          if (json?.usage) {
            promptTokens = Number(json.usage.prompt_tokens ?? promptTokens)
            completionTokens = Number(json.usage.completion_tokens ?? 0)
          } else {
            completionTokens = estimateTokens(json?.choices?.[0]?.message?.content ?? '')
          }
        }

        await this.metering.settle({
          ...base,
          channel: channel.name,
          promptTokens,
          completionTokens,
          latencyMs: Date.now() - started,
          status: 200,
          error: '',
        })
        return
      } catch (err) {
        lastError = `${channel.name}: ${err instanceof Error ? err.message : String(err)}`
        this.logger.warn(`[${requestId}] 渠道异常，降级：${lastError}`)
        if (res.headersSent) {
          res.end()
          break // 响应已开始，不能再用 HTTP 错误码，只能靠日志记录失败
        }
      } finally {
        clearTimeout(timer)
      }
    }

    await this.metering.settle({
      ...base,
      channel: '',
      promptTokens: estimateTokens(promptText),
      completionTokens: 0,
      latencyMs: Date.now() - started,
      status: 502,
      error: lastError,
    })
    if (!res.headersSent) throw new BadGatewayException(`所有渠道均不可用：${lastError}`)
  }
}
