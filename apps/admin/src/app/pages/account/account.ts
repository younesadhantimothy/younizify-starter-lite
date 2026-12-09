import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors';

interface SessionRow {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  current: boolean;
}

@Component({
  selector: 'yz-account',
  imports: [
    ReactiveFormsModule,
    DatePipe,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatListModule,
    MatIconModule,
  ],
  template: `
    <div class="page">
      <div class="page-header"><h1>Account</h1></div>

      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-card-title>{{ auth.user()?.name }}</mat-card-title>
          <mat-card-subtitle>
            {{ auth.user()?.email }} ·
            {{ auth.user()?.emailVerified ? 'verified' : 'not verified' }}
          </mat-card-subtitle>
        </mat-card-header>
      </mat-card>

      @if (auth.user()?.hasPassword) {
        <mat-card appearance="outlined">
          <mat-card-header><mat-card-title>Change password</mat-card-title></mat-card-header>
          <mat-card-content>
            <form [formGroup]="form" (ngSubmit)="changePassword()" class="stack narrow">
              <mat-form-field>
                <mat-label>Current password</mat-label>
                <input
                  matInput
                  type="password"
                  formControlName="currentPassword"
                  autocomplete="current-password"
                />
              </mat-form-field>
              <mat-form-field>
                <mat-label>New password</mat-label>
                <input
                  matInput
                  type="password"
                  formControlName="newPassword"
                  autocomplete="new-password"
                />
                <mat-hint>At least 8 characters. Other devices will be signed out.</mat-hint>
              </mat-form-field>
              <div>
                <button mat-flat-button type="submit" [disabled]="form.invalid">
                  Update password
                </button>
              </div>
            </form>
          </mat-card-content>
        </mat-card>
      }

      <mat-card appearance="outlined">
        <mat-card-header><mat-card-title>Where you're signed in</mat-card-title></mat-card-header>
        <mat-card-content>
          <mat-list>
            @for (s of sessions(); track s.id) {
              <mat-list-item>
                <mat-icon matListItemIcon>devices</mat-icon>
                <span matListItemTitle
                  >{{ describe(s.userAgent) }}
                  @if (s.current) {
                    · this device
                  }
                </span>
                <span matListItemLine class="muted"
                  >{{ s.ipAddress }} · last active {{ s.lastUsedAt | date: 'medium' }}</span
                >
                @if (!s.current) {
                  <button mat-button matListItemMeta (click)="revoke(s.id)">Sign out</button>
                }
              </mat-list-item>
            }
          </mat-list>
        </mat-card-content>
        <mat-card-actions>
          <button mat-stroked-button (click)="revokeOthers()" [disabled]="sessions().length < 2">
            Sign out all other devices
          </button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: `
    .narrow {
      max-width: 420px;
    }
  `,
})
export class Account implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly snack = inject(MatSnackBar);

  protected readonly sessions = signal<SessionRow[]>([]);
  protected readonly form = inject(NonNullableFormBuilder).group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
  });

  ngOnInit() {
    this.loadSessions();
  }

  changePassword() {
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.form.reset();
        this.snack.open('Password updated', 'OK', { duration: 3000 });
        this.loadSessions();
      },
      error: (err) => this.snack.open(errorMessage(err), 'OK', { duration: 5000 }),
    });
  }

  revoke(id: string) {
    this.http.delete(`/api/auth/sessions/${id}`).subscribe(() => this.loadSessions());
  }

  revokeOthers() {
    this.http.post('/api/auth/sessions/revoke-others', {}).subscribe(() => this.loadSessions());
  }

  protected describe(ua: string | null): string {
    if (!ua) return 'Unknown device';
    const browser = /Edg\//.test(ua)
      ? 'Edge'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Browser';
    const os = /Windows/.test(ua)
      ? 'Windows'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Android/.test(ua)
          ? 'Android'
          : /iPhone|iPad/.test(ua)
            ? 'iOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : '';
    return os ? `${browser} on ${os}` : browser;
  }

  private loadSessions() {
    this.http.get<SessionRow[]>('/api/auth/sessions').subscribe((s) => this.sessions.set(s));
  }
}
