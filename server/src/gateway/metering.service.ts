import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { ApiKey, ModelPrice, RequestLog } from '../entities'

export interface SettleInput {
  requestId: string
  apiKeyId: number
  apiKeyName: string
  model: string
  channel: string
  promptTokens: number
  completionTokens: number
  latencyMs: number
  stream: boolean
  status: number
  error: string
  promptPreview: string
}

@Injectable()
export class MeteringService {
  constructor(
    @InjectRepository(ApiKey) private readonly keys: Repository<ApiKey>,
    @InjectRepository(ModelPrice) private readonly prices: Repository<ModelPrice>,
    @InjectRepository(RequestLog) private readonly logs: Repository<RequestLog>,
    private readonly dataSource: DataSource,
  ) {}

  /** 单价按「每 1K token 多少微元」存整数，最后向上取整，绝不用浮点累加金额 */
  costMicros(price: ModelPrice | null, promptTokens: number, completionTokens: number): number {
    if (!price) return 0
    return Math.ceil(
      (promptTokens * price.promptMicrosPerK + completionTokens * price.completionMicrosPerK) / 1000,
    )
  }

  /** 一次事务内完成「扣额度 + 写审计日志」，两者要么都成功要么都回滚 */
  async settle(input: SettleInput): Promise<number> {
    const price = await this.prices.findOne({ where: { model: input.model } })
    const cost = this.costMicros(price, input.promptTokens, input.completionTokens)

    await this.dataSource.transaction(async (manager) => {
      if (cost > 0) {
        // 条件更新：并发下也不会把额度扣成负数；affected=0 表示额度不足
        await manager
          .createQueryBuilder()
          .update(ApiKey)
          .set({ usedMicros: () => `"usedMicros" + ${cost}` })
          .where('id = :id AND "usedMicros" + :cost <= "balanceMicros"', {
            id: input.apiKeyId,
            cost,
          })
          .execute()
      }
      await manager.save(RequestLog, {
        requestId: input.requestId,
        apiKeyName: input.apiKeyName,
        model: input.model,
        channel: input.channel,
        promptTokens: input.promptTokens,
        completionTokens: input.completionTokens,
        costMicros: cost,
        latencyMs: input.latencyMs,
        stream: input.stream,
        status: input.status,
        error: input.error.slice(0, 1000),
        promptPreview: input.promptPreview,
      })
    })
    return cost
  }
}
