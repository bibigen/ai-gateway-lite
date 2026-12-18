import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { JwtAuthGuard } from '../common/jwt-auth.guard'
import { Public } from '../common/public.decorator'
import { RouterService } from '../gateway/router.service'
import { AdminService, LogQuery } from './admin.service'
import { AuthService } from './auth.service'
import { CreateApiKeyDto, CreateChannelDto, LoginDto, UpsertPriceDto } from './dto'

@Controller('api')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly auth: AuthService,
    private readonly router: RouterService,
  ) {}

  @Public() @Post('auth/login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto)
  }

  @Public() @Get('health')
  health() {
    return { status: 'ok', service: 'ai-gateway-lite', time: new Date().toISOString() }
  }

  @Get('admin/overview')
  overview() {
    return this.admin.overview()
  }

  @Get('admin/models')
  models() {
    return this.router.models()
  }

  @Get('admin/channels')
  channels() {
    return this.admin.listChannels()
  }

  @Post('admin/channels')
  createChannel(@Body() dto: CreateChannelDto) {
    return this.admin.createChannel(dto)
  }

  @Patch('admin/channels/:id')
  toggleChannel(@Param('id', ParseIntPipe) id: number, @Body('enabled') enabled: boolean) {
    return this.admin.toggleChannel(id, !!enabled)
  }

  @Delete('admin/channels/:id')
  removeChannel(@Param('id', ParseIntPipe) id: number) {
    return this.admin.removeChannel(id)
  }

  @Get('admin/api-keys')
  keys() {
    return this.admin.listKeys()
  }

  @Post('admin/api-keys')
  createKey(@Body() dto: CreateApiKeyDto) {
    return this.admin.createKey(dto)
  }

  @Delete('admin/api-keys/:id')
  removeKey(@Param('id', ParseIntPipe) id: number) {
    return this.admin.removeKey(id)
  }

  @Get('admin/model-prices')
  prices() {
    return this.admin.listPrices()
  }

  @Put('admin/model-prices')
  upsertPrice(@Body() dto: UpsertPriceDto) {
    return this.admin.upsertPrice(dto)
  }

  @Get('admin/logs')
  logs(@Query() q: LogQuery) {
    return this.admin.listLogs(q)
  }
}
