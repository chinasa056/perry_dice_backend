export class ApiResponseDto<T = unknown> {
  success: true;
  message: string;
  data: T;
  timestamp: string;
  path: string;
}

export class ApiErrorBodyDto {
  statusCode: number;
  message: string | string[];
  error: string;
}

export class ApiErrorResponseDto {
  success: false;
  error: ApiErrorBodyDto;
  timestamp: string;
  path: string;
}
