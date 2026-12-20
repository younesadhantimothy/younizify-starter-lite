import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { Permission } from '@younizify/shared';
import { map } from 'rxjs';
import { BRAND } from '../brand';
import { AppearanceMenu } from './appearance-menu';
import { AuthService } from '../core/auth/auth.service';
import { OrgContext } from '../core/org/org-context.service';
import { UPGRADE_URL } from '../core/upgrade';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  permission?: Permission;
}

@Component({
  selector: 'yz-shell',
  imports: [
    AppearanceMenu,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
  ],
  template: `
    <mat-sidenav-container class="container">
      <mat-sidenav
        #drawer
        [mode]="isHandset() ? 'over' : 'side'"
        [opened]="!isHandset()"
        class="sidenav"
      >
        <div class="brand">
          @if (brand.logoUrl) {
            <img class="brand-logo" [src]="brand.logoUrl" alt="" />
          }
          <span>{{ brand.name }}</span>
        </div>

        <div class="org-name-row">
          <mat-icon>apartment</mat-icon>
          <span class="org-name">{{ org.current()?.organizationName ?? 'No organization' }}</span>
        </div>

        <mat-nav-list>
          @for (item of nav(); track item.link) {
            <a
              mat-list-item
              [routerLink]="item.link"
              routerLinkActive
              #rla="routerLinkActive"
              [activated]="rla.isActive"
              [routerLinkActiveOptions]="{ exact: item.link === '/' }"
              (click)="isHandset() && drawer.close()"
            >
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>

        <a class="upgrade" mat-stroked-button [href]="upgradeUrl" target="_blank" rel="noopener">
          <mat-icon>rocket_launch</mat-icon>
          Get the full kit
        </a>
      </mat-sidenav>

      <mat-sidenav-content>
        <mat-toolbar class="toolbar">
          @if (isHandset()) {
            <button mat-icon-button (click)="drawer.toggle()" aria-label="Toggle menu">
              <mat-icon>menu</mat-icon>
            </button>
          }
          <span class="spacer"></span>
          <yz-appearance-menu />
          <button mat-button [matMenuTriggerFor]="userMenu" class="user-button">
            <mat-icon>account_circle</mat-icon>
            {{ auth.user()?.name }}
          </button>
          <mat-menu #userMenu="matMenu">
            <div class="menu-email muted">{{ auth.user()?.email }}</div>
            <a mat-menu-item routerLink="/account">
              <mat-icon>manage_accounts</mat-icon>
              <span>Account</span>
            </a>
            <button mat-menu-item (click)="logout()">
              <mat-icon>logout</mat-icon>
              <span>Sign out</span>
            </button>
          </mat-menu>
        </mat-toolbar>

        <main>
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    .container {
      height: 100vh;
    }
    .sidenav {
      width: 260px;
      padding: 8px;
      box-sizing: border-box;
    }
    .sidenav ::ng-deep .mat-drawer-inner-container {
      display: flex;
      flex-direction: column;
    }
    .upgrade {
      margin: auto 8px 8px;
    }
    .org-name-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 16px 16px;
      color: var(--mat-sys-on-surface-variant);
    }
    .brand {
      font: var(--mat-sys-title-large);
      padding: 16px 16px 8px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-logo {
      width: 32px;
      height: 32px;
      border-radius: var(--mat-sys-corner-small);
      object-fit: contain;
    }
    .user-button {
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .org-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 160px;
      display: inline-block;
      vertical-align: middle;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
      background: var(--mat-sys-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .spacer {
      flex: 1;
    }
    .menu-email {
      padding: 8px 16px;
      font: var(--mat-sys-body-small);
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly org = inject(OrgContext);
  protected readonly brand = BRAND;
  protected readonly upgradeUrl = UPGRADE_URL;

  protected readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe(Breakpoints.Handset)
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  private readonly allNav: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', link: '/' },
    {
      label: 'Organization',
      icon: 'settings',
      link: '/settings/organization',
      permission: 'org:read',
    },
    { label: 'Account', icon: 'person', link: '/account' },
  ];

  protected readonly nav = computed(() => {
    this.org.role(); // re-filter when the role changes
    return this.allNav.filter((i) => !i.permission || this.org.can(i.permission));
  });

  logout() {
    this.auth.logout().subscribe();
  }
}
