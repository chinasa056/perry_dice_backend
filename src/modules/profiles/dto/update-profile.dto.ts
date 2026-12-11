import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { AVATAR_COLOURS } from '../profile.constants.js';

@ValidatorConstraint({ name: 'unicodeLength', async: false })
class UnicodeLengthConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') return false;
    const length = Array.from(value).length;
    return length >= 2 && length <= 30;
  }
  defaultMessage() {
    return 'displayName must contain between 2 and 30 characters';
  }
}

@ValidatorConstraint({ name: 'safeDisplayName', async: false })
class SafeDisplayNameConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') return false;
    return Array.from(value).every((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return (
        character !== '<' &&
        character !== '>' &&
        codePoint > 31 &&
        codePoint !== 127
      );
    });
  }
  defaultMessage() {
    return 'displayName contains unsupported characters';
  }
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 30, example: 'DiceStar' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : (value as unknown),
  )
  @Validate(UnicodeLengthConstraint)
  @Validate(SafeDisplayNameConstraint)
  displayName?: string;

  @ApiPropertyOptional({
    enum: [...AVATAR_COLOURS, null],
    nullable: true,
    example: 'violet',
  })
  @IsOptional()
  @IsIn(AVATAR_COLOURS)
  avatarColour?: (typeof AVATAR_COLOURS)[number] | null;
}
