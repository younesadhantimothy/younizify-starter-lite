import type { Request } from 'express';
import type { Role } from '@younizify/shared';

/** What JwtAuthGuard attaches to the request. */
export interface RequestUser {
  id: string;
  email: string;
  sessionId: string;
}

/** What OrgMemberGuard attaches for org-scoped routes. */
export interface RequestMembership {
  id: string;
  organizationId: string;
  role: Role;
}

export interface AppRequest extends Request {
  user?: RequestUser;
  membership?: RequestMembership;
}
