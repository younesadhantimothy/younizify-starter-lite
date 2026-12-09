import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors';
import { safeReturnUrl } from './register';

@Component({
  selector: 'yz-login',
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
      <mat-card-header><mat-card-title>Sign in</mat-card-title></mat-card-header>
      <mat-card-content>
        <form [formGroup]="form" (ngSubmit)="submit()" class="stack">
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
              autocomplete="current-password"
            />
          </mat-form-field>
          @if (formError()) {
            <p class="error-text">{{ formError() }}</p>
          }
          @if (unverified()) {
            <button mat-button type="button" (click)="resend()">Resend verification email</button>
          }
          <button mat-flat-button type="submit" [disabled]="loading()">Sign in</button>
        </form>
      </mat-card-content>
      <mat-card-actions class="row-gap">
        <a mat-button routerLink="/auth/forgot-password">Forgot password?</a>
        <a mat-button routerLink="/auth/register" [queryParams]="{ returnUrl: returnUrl() }"
          >Create an account</a
        >
      </mat-card-actions>
    </mat-card>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Bound from the query string. */
  readonly returnUrl = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly loading = signal(false);
  protected readonly formError = signal('');
  protected readonly unverified = signal(false);

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.formError.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigateByUrl(safeReturnUrl(this.returnUrl())),
      error: (err) => {
        this.loading.set(false);
        this.unverified.set(
          err instanceof HttpErrorResponse && err.error?.code === 'EMAIL_NOT_VERIFIED',
        );
        this.formError.set(errorMessage(err));
      },
    });
  }

  resend() {
    this.auth.resendVerification(this.form.getRawValue().email).subscribe(() => {
      this.unverified.set(false);
      this.formError.set('Verification email sent. Check your inbox.');
    });
  }
}
