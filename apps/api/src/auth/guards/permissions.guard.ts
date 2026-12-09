import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasAllPermissions, Permission } from '@younizify/shared';
import { AppRequest } from '../../common/request';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';

/** Checks the route's required permissions against the caller's org role. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
        ctx.getHandler(),
        ctx.getClass(),
      ]) ?? [];
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.membership) throw new ForbiddenException();
    if (!hasAllPermissions(req.membership.role, required)) {
      throw new ForbiddenException('You do not have permission to do this');
    }
    return true;
  }
}
