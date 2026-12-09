import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { AuthService, isVerificationRequired } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors';

@Component({
  selector: 'yz-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressBarModule,
  ],
  template: `
    <mat-card appearance="outlined">
      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <mat-card-header><mat-card-title>Create your account</mat-card-title></mat-card-header>
      <mat-card-content>
        @if (sentTo()) {
          <p>
            We sent a verification link to <strong>{{ sentTo() }}</strong>. Open it to finish
            signing up.
          </p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="stack">
            <mat-form-field>
              <mat-label>Your name</mat-label>
              <input matInput formControlName="name" autocomplete="name" maxlength="100" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="email" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Password</mat-label>
              <input
                matInput
                type="password"
                formControlName="password"
                autocomplete="new-password"
              />
              <mat-hint>At least 8 characters</mat-hint>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Organization name (optional)</mat-label>
              <input matInput formControlName="organizationName" maxlength="100" />
            </mat-form-field>
            @if (error()) {
              <p class="error-text">{{ error() }}</p>
            }
            <button mat-flat-button type="submit" [disabled]="loading()">Create account</button>
          </form>
        }
      </mat-card-content>
      <mat-card-actions>
        <a mat-button routerLink="/auth/login" [queryParams]="{ returnUrl: returnUrl() }"
          >Already have an account? Sign in</a
        >
      </mat-card-actions>
    </mat-card>
  `,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Bound from the query string, e.g. when coming from an invitation link. */
  readonly returnUrl = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
    organizationName: ['', Validators.maxLength(100)],
  });
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly sentTo = signal('');

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { organizationName, ...rest } = this.form.getRawValue();
    this.auth
      .register({ ...rest, ...(organizationName.trim() ? { organizationName } : {}) })
      .subscribe({
        next: (r) => {
          if (isVerificationRequired(r)) {
            this.sentTo.set(r.email);
            this.loading.set(false);
          } else {
            this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(errorMessage(err));
        },
      });
  }
}

/** Only allow in-app paths, never another site. */
export function safeReturnUrl(url: string | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
}
