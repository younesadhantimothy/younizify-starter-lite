import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { Permission } from '@younizify/shared';
import { OrgContext } from '../org/org-context.service';
import { AuthService } from './auth.service';

/** Signed-in users only. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
};

/** Signed-out users only (login, register). */
export const guestGuard: CanActivateFn = () =>
  inject(AuthService).isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;

/**
 * Requires every listed permission in the current organization. This only
 * hides UI; the API enforces the same rules on every request.
 */
export const permissionGuard =
  (...permissions: Permission[]): CanActivateFn =>
  () => {
    const org = inject(OrgContext);
    return permissions.every((p) => org.can(p)) || inject(Router).createUrlTree(['/forbidden']);
  };
