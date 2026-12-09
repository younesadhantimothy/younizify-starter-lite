import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { OrgContext } from '../core/org/org-context.service';
import { UPGRADE_URL } from '../core/upgrade';

@Component({
  selector: 'yz-dashboard',
  imports: [MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>{{ greeting() }}, {{ firstName() }}</h1>
          <p class="muted subtitle">{{ org.current()?.organizationName }}</p>
        </div>
      </div>

      @if (auth.user() && !auth.user()!.emailVerified) {
        <mat-card appearance="outlined" class="notice">
          <mat-card-content class="row-gap">
            <mat-icon>mark_email_unread</mat-icon>
            <span class="grow"
              >Please verify <strong>{{ auth.user()!.email }}</strong>. Check your inbox for the
              link.</span
            >
            <button mat-button (click)="resend()" [disabled]="resent()">
              {{ resent() ? 'Sent' : 'Resend email' }}
            </button>
          </mat-card-content>
        </mat-card>
      }

      <div class="grid">
        <a mat-stroked-button class="tile" routerLink="/settings/organization">
          <mat-icon>apartment</mat-icon>
          <span>Organization settings</span>
        </a>
        <a mat-stroked-button class="tile" routerLink="/account">
          <mat-icon>lock</mat-icon>
          <span>Password and devices</span>
        </a>
      </div>

      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-icon mat-card-avatar>rocket_launch</mat-icon>
          <mat-card-title>This is Younizify Starter Lite</mat-card-title>
          <mat-card-subtitle>Free and MIT licensed</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <p>The full kit adds what most SaaS products need next:</p>
          <ul>
            <li>Team invites, four roles and a shared permission matrix</li>
            <li>Stripe and PayMongo (GCash, Maya) billing with plans and feature gates</li>
            <li>Google and GitHub sign-in, two-factor authentication</li>
            <li>Super-admin with impersonation, audit log, API keys, uploads to S3 or R2</li>
            <li>Feature tests and a Playwright smoke test</li>
          </ul>
        </mat-card-content>
        <mat-card-actions>
          <a mat-flat-button [href]="upgradeUrl" target="_blank" rel="noopener">See the full kit</a>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: `
    .subtitle {
      margin: 4px 0 0;
    }
    .notice {
      margin-bottom: 16px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .tile {
      height: 56px;
      justify-content: flex-start;
    }
    ul {
      padding-left: 20px;
      line-height: 1.7;
    }
  `,
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  protected readonly org = inject(OrgContext);
  protected readonly resent = signal(false);
  protected readonly upgradeUrl = UPGRADE_URL;
  protected readonly firstName = computed(() => this.auth.user()?.name.split(' ')[0] ?? '');

  protected greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  resend() {
    const email = this.auth.user()?.email;
    if (email) this.auth.resendVerification(email).subscribe(() => this.resent.set(true));
  }
}
