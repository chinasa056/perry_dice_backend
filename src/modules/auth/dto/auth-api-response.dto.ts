import { ApiResponseDto } from '../../../common/dto/api-response.dto.js';
import { AuthResponseDto } from './auth-response.dto.js';

export class AuthApiResponseDto extends ApiResponseDto<AuthResponseDto> {
  data: AuthResponseDto;
}
