import { randomBytes } from 'node:crypto'
import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { hashKey } from '../common/api-key.guard'
import { ApiKey, Channel, ModelPrice, RequestLog } from '../entities'
import { MICROS_PER_YUAN } from '../config'
import { CreateApiKeyDto, CreateChannelDto, UpsertPriceDto } from './dto'

export interface LogQuery {
  page?: string
  size?: string
  model?: string
  status?: string
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Channel) private readonly channels: Repository<Channel>,
    @InjectRepository(ApiKey) private readonly keys: Repository<ApiKey>,
    @InjectRepository(ModelPrice) private readonly prices: Repository<ModelPrice>,
    @InjectRepository(RequestLog) private readonly logs: Repository<RequestLog>,
  ) {}

  // ---------- 渠道 ----------
  listChannels() {
    return this.channels.find({ order: { priority: 'DESC', id: 'ASC' } })
  }

  createChannel(dto: CreateChannelDto) {
    return this.channels.save({
      name: dto.name,
      provider: dto.provider ?? 'openai-compatible',
      baseUrl: dto.baseUrl ?? '',
      apiKey: dto.apiKey ?? '',
      models: dto.models ?? [],
      weight: dto.weight ?? 1,
      priority: dto.priority ?? 0,
      enabled: dto.enabled ?? true,
    })
  }

  async toggleChannel(id: number, enabled: boolean) {
    const channel = await this.channels.findOneBy({ id })
    if (!channel) throw new NotFoundException('渠道不存在')
    channel.enabled = enabled
    return this.channels.save(channel)
  }

  async removeChannel(id: number) {
    const channel = await this.channels.findOneBy({ id })
    if (!channel) throw new NotFoundException('渠道不存在')
    await this.channels.remove(channel)
    return { ok: true }
  }

  // ---------- API Key ----------
  async listKeys() {
    const keys = await this.keys.find({ order: { id: 'DESC' } })
    return keys.map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      balanceMicros: k.balanceMicros,
      usedMicros: k.usedMicros,
      balanceYuan: k.balanceMicros / MICROS_PER_YUAN,
      usedYuan: k.usedMicros / MICROS_PER_YUAN,
      enabled: k.enabled,
      createdAt: k.createdAt,
    }))
  }

  async createKey(dto: CreateApiKeyDto) {
    const raw = `sk-${randomBytes(24).toString('hex')}`
    const key = await this.keys.save({
      name: dto.name,
      keyHash: hashKey(raw),
      keyPrefix: raw.slice(0, 12),
      balanceMicros: dto.balanceMicros ?? 10_000_000,
      usedMicros: 0,
      enabled: true,
    })
    // 明文只在创建时返回一次，之后数据库只有哈希
    return { id: key.id, key: raw, name: key.name }
  }

  async removeKey(id: number) {
    const key = await this.keys.findOneBy({ id })
    if (!key) throw new NotFoundException('Key 不存在')
    await this.keys.remove(key)
    return { ok: true }
  }

  // ---------- 单价 ----------
  listPrices() {
    return this.prices.find({ order: { model: 'ASC' } })
  }

  async upsertPrice(dto: UpsertPriceDto) {
    let price = await this.prices.findOneBy({ model: dto.model })
    if (!price) price = this.prices.create({ model: dto.model })
    price.promptMicrosPerK = dto.promptMicrosPerK
    price.completionMicrosPerK = dto.completionMicrosPerK
    return this.prices.save(price)
  }

  // ---------- 日志与统计 ----------
  async listLogs(q: LogQuery) {
    const page = Math.max(1, Number(q.page ?? 1))
    const size = Math.min(100, Math.max(1, Number(q.size ?? 20)))
    const where: any = {}
    if (q.model) where.model = q.model
    if (q.status) where.status = Number(q.status)
    const [items, total] = await this.logs.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * size,
      take: size,
    })
    return { total, page, size, items }
  }

  async overview() {
    const logs = await this.logs.find({ order: { id: 'DESC' }, take: 5000 })
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const today = logs.filter((l) => new Date(l.createdAt) >= startOfToday)
    const success = (arr: RequestLog[]) => arr.filter((l) => l.status === 200).length
    const sum = (arr: RequestLog[], pick: (l: RequestLog) => number) =>
      arr.reduce((s, l) => s + pick(l), 0)
    const tokens = (l: RequestLog) => l.promptTokens + l.completionTokens

    const trend: Array<{ date: string; calls: number; tokens: number; costYuan: number }> = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfToday)
      d.setDate(d.getDate() - i)
      const next = new Date(d)
      next.setDate(next.getDate() + 1)
      const day = logs.filter((l) => {
        const t = new Date(l.createdAt)
        return t >= d && t < next
      })
      trend.push({
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        calls: day.length,
        tokens: sum(day, tokens),
        costYuan: sum(day, (l) => l.costMicros) / MICROS_PER_YUAN,
      })
    }

    const group = (pick: (l: RequestLog) => string) => {
      const map = new Map<string, { name: string; calls: number; tokens: number; costYuan: number }>()
      for (const l of logs) {
        const name = pick(l) || '-'
        const item = map.get(name) ?? { name, calls: 0, tokens: 0, costYuan: 0 }
        item.calls += 1
        item.tokens += tokens(l)
        item.costYuan += l.costMicros / MICROS_PER_YUAN
        map.set(name, item)
      }
      return [...map.values()].sort((a, b) => b.calls - a.calls)
    }

    return {
      total: {
        calls: logs.length,
        todayCalls: today.length,
        tokens: sum(logs, tokens),
        todayTokens: sum(today, tokens),
        costYuan: sum(logs, (l) => l.costMicros) / MICROS_PER_YUAN,
        todayCostYuan: sum(today, (l) => l.costMicros) / MICROS_PER_YUAN,
        successRate: logs.length ? success(logs) / logs.length : 1,
        avgLatencyMs: logs.length ? Math.round(sum(logs, (l) => l.latencyMs) / logs.length) : 0,
      },
      trend,
      byModel: group((l) => l.model),
      byChannel: group((l) => l.channel),
      recentFailures: logs.filter((l) => l.status !== 200).slice(0, 10),
    }
  }
}
