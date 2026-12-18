import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { JwtAuthGuard } from '../common/jwt-auth.guard'
import { ApiKey, Channel, ModelPrice, RequestLog } from '../entities'
import { GatewayModule } from '../gateway/gateway.module'
import { AdminController } from './admin.controller'
import { AdminService } from './admin.service'
import { AuthService } from './auth.service'

@Module({
  imports: [TypeOrmModule.forFeature([Channel, ApiKey, ModelPrice, RequestLog]), GatewayModule],
  controllers: [AdminController],
  providers: [JwtAuthGuard, AuthService, AdminService],
})
export class AdminModule {}
