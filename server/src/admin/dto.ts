import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator'

export class LoginDto {
  @IsString() @IsNotEmpty() username: string
  @IsString() @IsNotEmpty() password: string
}

export class CreateChannelDto {
  @IsString() @IsNotEmpty() name: string
  @IsOptional() @IsString() provider?: string
  @IsOptional() @IsString() baseUrl?: string
  @IsOptional() @IsString() apiKey?: string
  @IsOptional() @IsArray() models?: string[]
  @IsOptional() @IsNumber() weight?: number
  @IsOptional() @IsNumber() priority?: number
  @IsOptional() @IsBoolean() enabled?: boolean
}

export class CreateApiKeyDto {
  @IsString() @IsNotEmpty() name: string
  @IsOptional() @IsNumber() balanceMicros?: number
}

export class UpsertPriceDto {
  @IsString() @IsNotEmpty() model: string
  @IsNumber() promptMicrosPerK: number
  @IsNumber() completionMicrosPerK: number
}
