import { ApiResponseDto } from '../../../shared/interfaces/api-response.dto.js';

export class AuthenticatedUserDto {
  @ApiProperty()
  userId: string;
  @ApiProperty({ example: 'player@example.com' })
  email: string;
  @ApiProperty({ example: 'USER' })
  role: string;
}

export class MeApiResponseDto extends ApiResponseDto<AuthenticatedUserDto> {
  @ApiProperty({ type: AuthenticatedUserDto })
  declare data: AuthenticatedUserDto;
}
import { ApiProperty } from '@nestjs/swagger';
