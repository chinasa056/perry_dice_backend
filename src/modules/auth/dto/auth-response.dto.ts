import { ApiProperty } from '@nestjs/swagger';

export class AuthUserDto {
  @ApiProperty()
  id: string;
  @ApiProperty({ example: 'player@example.com' })
  email: string;
  @ApiProperty({ example: 'USER' })
  role: string;
}

export class AuthResponseDto {
  @ApiProperty()
  accessToken: string;
  @ApiProperty({ enum: ['Bearer'] })
  tokenType: 'Bearer';
  @ApiProperty({ example: '15m' })
  expiresIn: string;
  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}
