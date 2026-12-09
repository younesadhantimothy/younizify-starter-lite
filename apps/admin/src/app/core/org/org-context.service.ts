import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { hasPermission, type MembershipSummary, type Permission } from '@younizify/shared';
import { AuthService } from '../auth/auth.service';

const STORAGE_KEY = 'yz.currentOrg';

/**
 * The organization the user is working in, and their role there. Every
 * permission check in the UI goes through `can()`, which reads the same
 * role matrix the API enforces.
 */
@Injectable({ providedIn: 'root' })
export class OrgContext {
  private readonly auth = inject(AuthService);
  private readonly selectedId = signal<string | null>(localStorage.getItem(STORAGE_KEY));

  readonly memberships = computed<MembershipSummary[]>(() => this.auth.user()?.memberships ?? []);
  readonly current = computed<MembershipSummary | null>(() => {
    const list = this.memberships();
    return list.find((m) => m.organizationId === this.selectedId()) ?? list[0] ?? null;
  });
  readonly orgId = computed(() => this.current()?.organizationId ?? null);
  readonly role = computed(() => this.current()?.role ?? null);

  constructor() {
    effect(() => {
      const id = this.orgId();
      if (id) localStorage.setItem(STORAGE_KEY, id);
    });
  }

  can(permission: Permission): boolean {
    return hasPermission(this.role(), permission);
  }

  select(orgId: string) {
    this.selectedId.set(orgId);
  }
}
