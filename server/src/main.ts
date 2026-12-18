import 'reflect-metadata'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Logger, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { config } from './config'
import { AllExceptionsFilter } from './common/all-exceptions.filter'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
  app.useGlobalFilters(new AllExceptionsFilter())
  app.enableCors()

  // 单进程同时托管 API 与前端构建产物：一条 docker-compose 就能跑起来
  if (existsSync(config.webDist)) {
    app.useStaticAssets(config.webDist, { index: false })
    app.use((req: any, res: any, next: any) => {
      if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/v1')) {
        return res.sendFile(join(config.webDist, 'index.html'))
      }
      next()
    })
  }

  await app.listen(config.port)
  Logger.log(`AI Gateway Lite ready at http://localhost:${config.port}`, 'Bootstrap')
}

void bootstrap()
