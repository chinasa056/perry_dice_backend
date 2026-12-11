import type { UserRole } from '../decorators/roles.decorator.js';

export interface AuthenticatedRequest {
  user?: {
    userId: string;
    sessionId: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}
