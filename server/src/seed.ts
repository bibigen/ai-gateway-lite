import 'reflect-metadata'
import { randomBytes } from 'node:crypto'
import { DataSource } from 'typeorm'
import { config } from './config'
import { ApiKey, Channel, ModelPrice, RequestLog } from './entities'
import { hashKey } from './common/api-key.guard'

/** 首次启动灌入可演示的数据；重复执行幂等 */
async function seed() {
  const ds = new DataSource({
    type: 'sqljs',
    location: config.dbPath,
    autoSave: true,
    entities: [Channel, ApiKey, ModelPrice, RequestLog],
    synchronize: true,
  })
  await ds.initialize()
  const channels = ds.getRepository(Channel)
  const keys = ds.getRepository(ApiKey)
  const prices = ds.getRepository(ModelPrice)

  if ((await channels.count()) === 0) {
    await channels.save([
      {
        name: '本地 Mock（零配置可跑）',
        provider: 'mock',
        baseUrl: 'http://127.0.0.1',
        apiKey: '',
        models: ['gpt-4o-mini', 'qwen-plus', 'claude-3-5-sonnet', 'mock-demo'],
        weight: 1,
        priority: 0,
        enabled: true,
      },
      {
        name: 'OpenAI 官方（示例，填 Key 后启用）',
        provider: 'openai-compatible',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: '',
        models: ['gpt-4o-mini'],
        weight: 3,
        priority: 10,
        enabled: false,
      },
      {
        name: '通义千问兼容模式（示例）',
        provider: 'openai-compatible',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        apiKey: '',
        models: ['qwen-plus'],
        weight: 2,
        priority: 5,
        enabled: false,
      },
      {
        name: 'Claude（示例）',
        provider: 'anthropic',
        baseUrl: 'https://api.anthropic.com',
        apiKey: '',
        models: ['claude-3-5-sonnet'],
        weight: 1,
        priority: 5,
        enabled: false,
      },
    ])
  }

  if ((await prices.count()) === 0) {
    await prices.save([
      { model: 'gpt-4o-mini', promptMicrosPerK: 1000, completionMicrosPerK: 4000 },
      { model: 'qwen-plus', promptMicrosPerK: 800, completionMicrosPerK: 2000 },
      { model: 'claude-3-5-sonnet', promptMicrosPerK: 12000, completionMicrosPerK: 60000 },
      { model: 'mock-demo', promptMicrosPerK: 100, completionMicrosPerK: 100 },
    ])
  }

  let demoKey = await keys.findOne({ where: { name: '演示用 Key' } })
  if (!demoKey) {
    const raw = `sk-${randomBytes(24).toString('hex')}`
    demoKey = await keys.save({
      name: '演示用 Key',
      keyHash: hashKey(raw),
      keyPrefix: raw.slice(0, 12),
      balanceMicros: 100_000_000,
      usedMicros: 0,
      enabled: true,
    })
    console.log('\n  演示 API Key（只显示这一次）:', raw)
  } else {
    console.log('\n  演示 API Key 已存在，前缀:', demoKey.keyPrefix)
  }

  console.log('  控制台账号:', config.adminUser, '/', config.adminPassword)
  console.log('  数据库:', config.dbPath, '\n')
  await ds.destroy()
}

void seed()
