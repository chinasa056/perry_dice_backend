import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto<T = unknown> {
  @ApiProperty({ enum: [true] })
  success: true;
  @ApiProperty({ example: 'Request successful' })
  message: string;
  @ApiProperty({ type: Object })
  data: T;
  @ApiProperty({ format: 'date-time' })
  timestamp: string;
  @ApiProperty({ example: '/api/example' })
  path: string;
}

export class ApiErrorBodyDto {
  @ApiProperty()
  statusCode: number;
  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];
  @ApiProperty()
  error: string;
}

export class ApiErrorResponseDto {
  @ApiProperty({ enum: [false] })
  success: false;
  @ApiProperty({ type: ApiErrorBodyDto })
  error: ApiErrorBodyDto;
  @ApiProperty({ format: 'date-time' })
  timestamp: string;
  @ApiProperty({ example: '/api/example' })
  path: string;
}
