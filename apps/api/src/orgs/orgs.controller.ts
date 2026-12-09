import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { OrganizationDto } from '@younizify/shared';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { UpdateOrgDto } from './dto/orgs.dto';
import { OrgsService } from './orgs.service';

/**
 * Lite gives each account one organization, created at sign-up.
 * The paid editions add creating more, invites, members and roles.
 */
@ApiTags('organizations')
@ApiBearerAuth()
@Controller('orgs')
export class OrgsController {
  constructor(private readonly orgs: OrgsService) {}

  @RequirePermissions('org:read')
  @Get(':orgId')
  get(@Param('orgId') orgId: string): Promise<OrganizationDto> {
    return this.orgs.get(orgId);
  }

  @RequirePermissions('org:update')
  @Patch(':orgId')
  update(@Param('orgId') orgId: string, @Body() dto: UpdateOrgDto): Promise<OrganizationDto> {
    return this.orgs.rename(orgId, dto.name);
  }
}
