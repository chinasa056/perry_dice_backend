import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @MinLength(1)
  @Matches(/\S/)
  @MaxLength(100)
  fullName: string;

  @ApiProperty({ example: 'player@example.com', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({
    example: '+14155552671',
    description: 'International phone number',
  })
  @IsString()
  @MaxLength(32)
  phone: string;

  @ApiProperty({
    minLength: 12,
    maxLength: 128,
    example: 'correct horse battery staple',
  })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}
