import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors';

@Component({
  selector: 'yz-reset-password',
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
      <mat-card-header><mat-card-title>Choose a new password</mat-card-title></mat-card-header>
      <mat-card-content>
        @if (done()) {
          <p>
            Your password has been changed and you've been signed out everywhere. Sign in with the
            new password.
          </p>
        } @else if (!token()) {
          <p class="error-text">This link is missing its token. Request a new one.</p>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="stack">
            <mat-form-field>
              <mat-label>New password</mat-label>
              <input
                matInput
                type="password"
                formControlName="password"
                autocomplete="new-password"
              />
              <mat-hint>At least 8 characters</mat-hint>
            </mat-form-field>
            @if (error()) {
              <p class="error-text">{{ error() }}</p>
            }
            <button mat-flat-button type="submit" [disabled]="form.invalid || loading()">
              Save password
            </button>
          </form>
        }
      </mat-card-content>
      <mat-card-actions>
        <a mat-button routerLink="/auth/login">Sign in</a>
        <a mat-button routerLink="/auth/forgot-password">Request a new link</a>
      </mat-card-actions>
    </mat-card>
  `,
})
export class ResetPassword {
  private readonly auth = inject(AuthService);
  readonly token = input<string>();
  protected readonly form = inject(NonNullableFormBuilder).group({
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
  });
  protected readonly done = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  submit() {
    this.loading.set(true);
    this.auth.resetPassword(this.token() as string, this.form.getRawValue().password).subscribe({
      next: () => this.done.set(true),
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
