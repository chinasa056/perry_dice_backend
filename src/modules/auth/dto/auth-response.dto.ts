export class AuthUserDto {
  id: string;
  email: string;
  role: string;
}

export class AuthResponseDto {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: AuthUserDto;
}
