import { createHash } from 'node:crypto'
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { ApiKey } from '../entities'

export const hashKey = (raw: string) => createHash('sha256').update(raw).digest('hex')

/** 网关端：/v1/** 用 sk- 开头的 API Key 鉴权，哈希比对而非明文存储 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(@InjectRepository(ApiKey) private readonly keys: Repository<ApiKey>) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest()
    const auth: string = req.headers.authorization ?? ''
    const raw = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
    if (!raw.startsWith('sk-')) throw new UnauthorizedException('需要 sk- 开头的 API Key')

    const key = await this.keys.findOne({ where: { keyHash: hashKey(raw), enabled: true } })
    if (!key) throw new UnauthorizedException('API Key 无效或已禁用')
    if (key.usedMicros >= key.balanceMicros)
      throw new ForbiddenException('额度已用尽，请充值后再调用')

    req.apiKey = key
    return true
  }
}
