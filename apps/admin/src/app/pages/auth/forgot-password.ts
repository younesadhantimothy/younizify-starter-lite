import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors';

@Component({
  selector: 'yz-forgot-password',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <mat-card appearance="outlined">
      <mat-card-header><mat-card-title>Reset your password</mat-card-title></mat-card-header>
      <mat-card-content>
        @if (sent()) {
          <p>
            If an account exists for that address, a reset link is on its way. It expires in 1 hour.
          </p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="stack">
            <p class="muted">
              Enter your email and we'll send you a link to choose a new password.
            </p>
            <mat-form-field>
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="email" />
            </mat-form-field>
            @if (error()) {
              <p class="error-text">{{ error() }}</p>
            }
            <button mat-flat-button type="submit" [disabled]="form.invalid || loading()">
              Send reset link
            </button>
          </form>
        }
      </mat-card-content>
      <mat-card-actions
        ><a mat-button routerLink="/auth/login">Back to sign in</a></mat-card-actions
      >
    </mat-card>
  `,
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });
  protected readonly sent = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  submit() {
    this.loading.set(true);
    this.auth.forgotPassword(this.form.getRawValue().email).subscribe({
      next: () => this.sent.set(true),
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
