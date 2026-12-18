import { Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { config } from '../config'
import { LoginDto } from './dto'

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService) {}

  login(dto: LoginDto) {
    if (dto.username !== config.adminUser || dto.password !== config.adminPassword)
      throw new UnauthorizedException('账号或密码错误')
    return { token: this.jwt.sign({ sub: dto.username, role: 'admin' }), expiresIn: 12 * 3600 }
  }
}
