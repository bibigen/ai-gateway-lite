import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'

/** 统一错误结构，保证网关接口与管理接口返回同样的 JSON 形状 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter')

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const res = ctx.getResponse()
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR
    const message =
      exception instanceof HttpException
        ? exception.message
        : exception instanceof Error
          ? exception.message
          : 'internal error'

    if (status >= 500) this.logger.error(message)
    if (res.headersSent) return

    res.status(status).json({
      error: { message, statusCode: status, requestId: ctx.getRequest().headers['x-request-id'] ?? '' },
    })
  }
}
