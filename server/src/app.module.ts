import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { JwtModule } from '@nestjs/jwt'
import { config } from './config'
import { ApiKey, Channel, ModelPrice, RequestLog } from './entities'
import { GatewayModule } from './gateway/gateway.module'
import { AdminModule } from './admin/admin.module'

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqljs',
      location: config.dbPath,
      autoSave: true,
      entities: [Channel, ApiKey, ModelPrice, RequestLog],
      // 演示项目用 synchronize 自动建表；生产应换成 migration
      synchronize: true,
      logging: false,
    }),
    JwtModule.register({
      global: true,
      secret: config.jwtSecret,
      signOptions: { expiresIn: '12h' },
    }),
    GatewayModule,
    AdminModule,
  ],
})
export class AppModule {}
