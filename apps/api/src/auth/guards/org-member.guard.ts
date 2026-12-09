import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { isRole } from '@younizify/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AppRequest } from '../../common/request';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolves the caller's membership in the organization named by the `:orgId`
 * route param and attaches it to the request. Non-members get 404 rather than
 * 403 so org ids can't be probed.
 */
@Injectable()
export class OrgMemberGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.user) throw new UnauthorizedException();

    const orgId = req.params['orgId'];
    if (typeof orgId !== 'string' || !UUID.test(orgId))
      throw new NotFoundException('Organization not found');

    const membership = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId: req.user.id, organizationId: orgId } },
      select: { id: true, organizationId: true, role: true },
    });
    if (!membership || !isRole(membership.role))
      throw new NotFoundException('Organization not found');

    req.membership = membership;
    return true;
  }
}
