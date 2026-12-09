import { Injectable, NotFoundException } from '@nestjs/common';
import type { OrganizationDto } from '@younizify/shared';
import { uniqueSlug } from '../common/slug';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrgsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Creates an organization with `userId` as its owner. Runs inside the caller's transaction. */
  async createWithOwner(tx: Prisma.TransactionClient, userId: string, name: string) {
    return tx.organization.create({
      data: {
        name: name.slice(0, 100),
        slug: uniqueSlug(name),
        memberships: { create: { userId, role: 'OWNER' } },
      },
    });
  }

  async get(orgId: string): Promise<OrganizationDto> {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');
    return toDto(org);
  }

  async rename(orgId: string, name: string): Promise<OrganizationDto> {
    const org = await this.prisma.organization.update({ where: { id: orgId }, data: { name } });
    return toDto(org);
  }
}

function toDto(org: { id: string; name: string; slug: string; createdAt: Date }): OrganizationDto {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    logoUrl: null,
    createdAt: org.createdAt.toISOString(),
  };
}
