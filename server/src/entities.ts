import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'

// 列类型全部显式声明，不依赖 emitDecoratorMetadata 的反射推断，
// 编译产物在任意 TS 运行器下建表行为一致。

/** 上游渠道：一个渠道对应一个供应商账号 + 一批模型 */
@Entity('channels')
export class Channel {
  @PrimaryGeneratedColumn() id: number
  @Column({ type: 'varchar', length: 64 }) name: string
  /** openai-compatible | anthropic | mock */
  @Column({ type: 'varchar', length: 32, default: 'openai-compatible' }) provider: string
  @Column({ type: 'varchar', length: 512 }) baseUrl: string
  @Column({ type: 'varchar', length: 512, default: '' }) apiKey: string
  @Column({ type: 'simple-json' }) models: string[]
  @Column({ type: 'int', default: 1 }) weight: number
  @Column({ type: 'int', default: 0 }) priority: number
  @Column({ type: 'boolean', default: true }) enabled: boolean
  @CreateDateColumn() createdAt: Date
}

/** 对外发放的凭证；只存哈希，明文仅在创建时返回一次 */
@Entity('api_keys')
export class ApiKey {
  @PrimaryGeneratedColumn() id: number
  @Column({ type: 'varchar', length: 64 }) name: string
  @Index({ unique: true }) @Column({ type: 'varchar', length: 80 }) keyHash: string
  @Column({ type: 'varchar', length: 16 }) keyPrefix: string
  /** 额度与已用，单位「微元」(1 元 = 1_000_000)，全程整数避免浮点误差 */
  @Column({ type: 'int', default: 10_000_000 }) balanceMicros: number
  @Column({ type: 'int', default: 0 }) usedMicros: number
  @Column({ type: 'boolean', default: true }) enabled: boolean
  @CreateDateColumn() createdAt: Date
}

/** 模型单价：每 1K token 多少微元 */
@Entity('model_prices')
export class ModelPrice {
  @PrimaryGeneratedColumn() id: number
  @Index({ unique: true }) @Column({ type: 'varchar', length: 64 }) model: string
  @Column({ type: 'int' }) promptMicrosPerK: number
  @Column({ type: 'int' }) completionMicrosPerK: number
}

/** 每次调用的审计日志：可观测 + 对账依据 */
@Entity('request_logs')
export class RequestLog {
  @PrimaryGeneratedColumn() id: number
  @Index() @Column({ type: 'varchar', length: 64 }) requestId: string
  @Column({ type: 'varchar', length: 64, default: '' }) apiKeyName: string
  @Column({ type: 'varchar', length: 64 }) model: string
  @Column({ type: 'varchar', length: 64, default: '' }) channel: string
  @Column({ type: 'int', default: 0 }) promptTokens: number
  @Column({ type: 'int', default: 0 }) completionTokens: number
  @Column({ type: 'int', default: 0 }) costMicros: number
  @Column({ type: 'int', default: 0 }) latencyMs: number
  @Column({ type: 'boolean', default: false }) stream: boolean
  @Column({ type: 'int' }) status: number
  @Column({ type: 'text', default: '' }) error: string
  @Column({ type: 'text', default: '' }) promptPreview: string
  @CreateDateColumn() createdAt: Date
}
