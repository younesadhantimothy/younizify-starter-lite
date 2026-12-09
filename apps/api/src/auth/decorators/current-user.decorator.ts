import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AppRequest, RequestMembership, RequestUser } from '../../common/request';

/** The signed-in user (set by JwtAuthGuard). */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): RequestUser =>
    ctx.switchToHttp().getRequest<AppRequest>().user as RequestUser,
);

/** The caller's membership in the org from the route (set by OrgMemberGuard). */
export const CurrentMembership = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): RequestMembership =>
    ctx.switchToHttp().getRequest<AppRequest>().membership as RequestMembership,
);
