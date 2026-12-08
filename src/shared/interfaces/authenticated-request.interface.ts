import type { UserRole } from '../decorators/roles.decorator.js';

export interface AuthenticatedRequest {
  user?: { userId?: string; email?: string; role?: UserRole };
}
