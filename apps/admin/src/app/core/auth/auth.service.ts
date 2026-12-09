import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { AuthResponse, AuthUser } from '@younizify/shared';
import {
  catchError,
  finalize,
  firstValueFrom,
  Observable,
  of,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';

/** Not a secret: only says "this browser may have a refresh cookie". */
const SESSION_HINT = 'yz.hasSession';

export interface VerificationRequired {
  verificationRequired: true;
  email: string;
}

export function isVerificationRequired(r: object): r is VerificationRequired {
  return 'verificationRequired' in r;
}

type SignInResult = AuthResponse | VerificationRequired;

/**
 * Holds the signed-in user. The access token lives only in memory; the
 * refresh token is an httpOnly cookie the browser sends to /api/auth/refresh,
 * so a page reload restores the session without exposing tokens to scripts.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<AuthUser | null>(null);
  private accessToken: string | null = null;
  private refreshInFlight: Observable<AuthResponse> | null = null;

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  get token(): string | null {
    return this.accessToken;
  }

  login(email: string, password: string) {
    return this.http
      .post<SignInResult>('/api/auth/login', { email, password })
      .pipe(tap((r) => this.apply(r)));
  }

  register(body: { name: string; email: string; password: string; organizationName?: string }) {
    return this.http
      .post<AuthResponse | VerificationRequired>('/api/auth/register', body)
      .pipe(tap((r) => this.apply(r)));
  }

  /** Gets a new access token from the refresh cookie. Concurrent callers share one request. */
  refresh(): Observable<AuthResponse> {
    this.refreshInFlight ??= this.http.post<AuthResponse>('/api/auth/refresh', {}).pipe(
      tap((r) => this.apply(r)),
      catchError((err) => {
        this.clear();
        return throwError(() => err);
      }),
      finalize(() => (this.refreshInFlight = null)),
      shareReplay(1),
    );
    return this.refreshInFlight;
  }

  /** Called once at startup. Resolves either way. */
  restoreSession(): Promise<unknown> {
    // Skip the round trip for visitors who have never signed in on this browser.
    if (!localStorage.getItem(SESSION_HINT)) return Promise.resolve();
    return firstValueFrom(this.refresh().pipe(catchError(() => of(null))));
  }

  reloadUser() {
    return this.http.get<AuthUser>('/api/auth/me').pipe(tap((u) => this._user.set(u)));
  }

  logout() {
    return this.http.post<void>('/api/auth/logout', {}).pipe(
      catchError(() => of(undefined)),
      tap(() => {
        this.clear();
        this.router.navigateByUrl('/auth/login');
      }),
    );
  }

  /** Called when the API says the session is gone. */
  sessionExpired() {
    this.clear();
    this.router.navigate(['/auth/login'], { queryParams: { returnUrl: this.router.url } });
  }

  forgotPassword(email: string) {
    return this.http.post<void>('/api/auth/forgot-password', { email });
  }

  resetPassword(token: string, password: string) {
    return this.http.post<void>('/api/auth/reset-password', { token, password });
  }

  verifyEmail(token: string) {
    return this.http.post<void>('/api/auth/verify-email', { token });
  }

  resendVerification(email: string) {
    return this.http.post<void>('/api/auth/resend-verification', { email });
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<void>('/api/auth/change-password', { currentPassword, newPassword });
  }

  private apply(r: SignInResult) {
    if (isVerificationRequired(r)) return;
    this.accessToken = r.accessToken;
    this._user.set(r.user);
    localStorage.setItem(SESSION_HINT, '1');
  }

  private clear() {
    this.accessToken = null;
    this._user.set(null);
    localStorage.removeItem(SESSION_HINT);
  }
}
