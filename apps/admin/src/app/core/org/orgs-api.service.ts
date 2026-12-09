import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { OrganizationDto } from '@younizify/shared';

/** Thin client for the organization endpoints. */
@Injectable({ providedIn: 'root' })
export class OrgsApi {
  private readonly http = inject(HttpClient);

  get(orgId: string) {
    return this.http.get<OrganizationDto>(`/api/orgs/${orgId}`);
  }
  rename(orgId: string, name: string) {
    return this.http.patch<OrganizationDto>(`/api/orgs/${orgId}`, { name });
  }
}
