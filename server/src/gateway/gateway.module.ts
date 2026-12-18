import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ApiKeyGuard } from '../common/api-key.guard'
import { ApiKey, Channel, ModelPrice, RequestLog } from '../entities'
import { ProviderFactory } from '../providers/provider.factory'
import { GatewayController } from './gateway.controller'
import { GatewayService } from './gateway.service'
import { MeteringService } from './metering.service'
import { RouterService } from './router.service'

@Module({
  imports: [TypeOrmModule.forFeature([Channel, ApiKey, ModelPrice, RequestLog])],
  controllers: [GatewayController],
  providers: [ApiKeyGuard, ProviderFactory, RouterService, MeteringService, GatewayService],
  exports: [RouterService, MeteringService, ProviderFactory],
})
export class GatewayModule {}
