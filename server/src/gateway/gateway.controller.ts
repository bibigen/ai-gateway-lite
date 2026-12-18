import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common'
import type { Response } from 'express'
import { ApiKeyGuard } from '../common/api-key.guard'
import { ApiKey } from '../entities'
import { ChatCompletionDto } from './dto'
import { GatewayService } from './gateway.service'
import { RouterService } from './router.service'

@Controller('v1')
@UseGuards(ApiKeyGuard)
export class GatewayController {
  constructor(
    private readonly gateway: GatewayService,
    private readonly router: RouterService,
  ) {}

  /** 与 OpenAI SDK 完全兼容：把 baseURL 指到这里即可零改动接入 */
  @Post('chat/completions')
  async chat(@Body() dto: ChatCompletionDto, @Req() req: any, @Res() res: Response) {
    await this.gateway.handle(dto, req.apiKey as ApiKey, res)
  }

  @Get('models')
  async models() {
    const models = await this.router.models()
    return { object: 'list', data: models.map((id) => ({ id, object: 'model', owned_by: 'ai-gateway-lite' })) }
  }
}
