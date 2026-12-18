import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Channel } from '../entities'

/** 同优先级内按权重做带权洗牌（Efraimidis-Spirakis），不同优先级按 priority 降序 */
function weightedOrder(list: Channel[]): Channel[] {
  return list
    .map((c) => ({ c, key: Math.pow(Math.random(), 1 / Math.max(1, c.weight)) }))
    .sort((a, b) => b.key - a.key)
    .map((x) => x.c)
}

@Injectable()
export class RouterService {
  constructor(@InjectRepository(Channel) private readonly channels: Repository<Channel>) {}

  /** 返回「首选 + 降级顺序」的完整候选链 */
  async select(model: string): Promise<Channel[]> {
    const all = await this.channels.find({
      where: { enabled: true },
      order: { priority: 'DESC', id: 'ASC' },
    })
    const matched = all.filter((c) => Array.isArray(c.models) && c.models.includes(model))
    const groups = new Map<number, Channel[]>()
    for (const c of matched) groups.set(c.priority, [...(groups.get(c.priority) ?? []), c])

    const ordered: Channel[] = []
    for (const priority of [...groups.keys()].sort((a, b) => b - a)) {
      ordered.push(...weightedOrder(groups.get(priority)!))
    }
    return ordered
  }

  async models(): Promise<string[]> {
    const all = await this.channels.find({ where: { enabled: true } })
    return [...new Set(all.flatMap((c) => (Array.isArray(c.models) ? c.models : [])))].sort()
  }
}
