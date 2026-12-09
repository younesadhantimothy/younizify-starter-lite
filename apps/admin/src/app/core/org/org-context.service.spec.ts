import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AuthUser } from '@younizify/shared';
import { AuthService } from '../auth/auth.service';
import { CanDirective } from '../auth/can.directive';
import { OrgContext } from './org-context.service';

const user = (roles: Record<string, AuthUser['memberships'][number]['role']>): AuthUser => ({
  id: 'u1',
  email: 'a@example.com',
  name: 'A',
  emailVerified: true,
  isSuperAdmin: false,
  twoFactorEnabled: false,
  hasPassword: true,
  memberships: Object.entries(roles).map(([id, role]) => ({
    organizationId: id,
    organizationName: id,
    organizationSlug: id,
    organizationLogoUrl: null,
    role,
    planId: 'free',
  })),
  impersonator: null,
});

@Component({
  imports: [CanDirective],
  template: ` <button *yzCan="'members:invite'">Invite</button> `,
})
class Host {}

describe('OrgContext', () => {
  const current = signal<AuthUser | null>(null);

  beforeEach(() => {
    localStorage.clear();
    current.set(user({ 'org-a': 'OWNER', 'org-b': 'VIEWER' }));
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user: current } }],
    });
  });

  it('defaults to the first organization', () => {
    const org = TestBed.inject(OrgContext);
    expect(org.orgId()).toBe('org-a');
    expect(org.can('org:delete')).toBe(true);
  });

  it('follows the selected organization and its role', () => {
    const org = TestBed.inject(OrgContext);
    org.select('org-b');
    expect(org.role()).toBe('VIEWER');
    expect(org.can('members:invite')).toBe(false);
    expect(org.can('members:read')).toBe(true);
  });

  it('shows and hides *yzCan content as the role changes', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Invite');

    TestBed.inject(OrgContext).select('org-b');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).not.toContain('Invite');
  });
});
