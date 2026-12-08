import { ApiResponseDto } from '../../../shared/interfaces/api-response.dto.js';
import { AuthResponseDto } from './auth-response.dto.js';

export class AuthApiResponseDto extends ApiResponseDto<AuthResponseDto> {
  @ApiProperty({ type: AuthResponseDto })
  declare data: AuthResponseDto;
}
import { ApiProperty } from '@nestjs/swagger';
