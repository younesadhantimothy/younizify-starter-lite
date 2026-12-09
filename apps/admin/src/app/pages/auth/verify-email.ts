import { Component, inject, input, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors';

@Component({
  selector: 'yz-verify-email',
  imports: [RouterLink, MatCardModule, MatButtonModule, MatProgressSpinnerModule],
  template: `
    <mat-card appearance="outlined">
      <mat-card-header><mat-card-title>Verify your email</mat-card-title></mat-card-header>
      <mat-card-content>
        @switch (state()) {
          @case ('working') {
            <mat-spinner diameter="32" />
          }
          @case ('done') {
            <p>Your email address is verified. Thanks!</p>
          }
          @case ('failed') {
            <p class="error-text">{{ error() }}</p>
          }
        }
      </mat-card-content>
      <mat-card-actions>
        <a mat-flat-button [routerLink]="auth.isAuthenticated() ? '/' : '/auth/login'">Continue</a>
      </mat-card-actions>
    </mat-card>
  `,
})
export class VerifyEmail implements OnInit {
  protected readonly auth = inject(AuthService);
  readonly token = input<string>();
  protected readonly state = signal<'working' | 'done' | 'failed'>('working');
  protected readonly error = signal('');

  ngOnInit() {
    const token = this.token();
    if (!token) {
      this.state.set('failed');
      this.error.set('This link is missing its token.');
      return;
    }
    this.auth.verifyEmail(token).subscribe({
      next: () => {
        this.state.set('done');
        if (this.auth.isAuthenticated())
          this.auth
            .reloadUser()
            .pipe(catchError(() => of(null)))
            .subscribe();
      },
      error: (err) => {
        this.state.set('failed');
        this.error.set(errorMessage(err));
      },
    });
  }
}
