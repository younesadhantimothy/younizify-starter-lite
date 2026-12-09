import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import type { Permission } from '@younizify/shared';
import { OrgMemberGuard } from '../guards/org-member.guard';
import { PermissionsGuard } from '../guards/permissions.guard';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Org-scoped route protection. Resolves the caller's membership for the
 * `:orgId` route param (404 if they aren't a member) and checks every listed
 * permission against the shared role matrix (403 if any is missing).
 *
 *   @RequirePermissions('members:invite')
 *   @Post(':orgId/invitations')
 */
export const RequirePermissions = (...permissions: Permission[]) =>
  applyDecorators(
    SetMetadata(PERMISSIONS_KEY, permissions),
    UseGuards(OrgMemberGuard, PermissionsGuard),
    ApiForbiddenResponse({
      description: `Requires: ${permissions.join(', ') || 'org membership'}`,
    }),
  );
