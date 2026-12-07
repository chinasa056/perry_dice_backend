import { ApiResponseDto } from '../../../shared/interfaces/api-response.dto.js';

export class AuthenticatedUserDto {
  userId: string;
  email: string;
  role: string;
}

export class MeApiResponseDto extends ApiResponseDto<AuthenticatedUserDto> {
  data: AuthenticatedUserDto;
}
