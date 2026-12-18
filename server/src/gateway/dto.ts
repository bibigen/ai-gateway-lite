import { Type } from 'class-transformer'
import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'

export class MessageDto {
  @IsString() @IsNotEmpty() role: string
  @IsString() content: string
}

/** OpenAI 兼容入参，由全局 ValidationPipe 做白名单校验与类型转换 */
export class ChatCompletionDto {
  @IsString() @IsNotEmpty() model: string

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MessageDto)
  messages: MessageDto[]

  @IsOptional() @IsBoolean() stream?: boolean
  @IsOptional() @IsNumber() temperature?: number
  @IsOptional() @IsNumber() max_tokens?: number
}
