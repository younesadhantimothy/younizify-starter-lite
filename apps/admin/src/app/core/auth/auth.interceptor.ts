import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Endpoints that must never trigger an automatic refresh-and-retry. */
const NO_RETRY = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/2fa/verify',
];

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Adds the access token to API calls. On a 401 it refreshes once and retries;
 * if the refresh fails too, the user is sent to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const auth = inject(AuthService);
  const sent = withToken(req, auth.token);

  return next(sent).pipe(
    catchError((err: unknown) => {
      if (
        !(err instanceof HttpErrorResponse) ||
        err.status !== 401 ||
        NO_RETRY.some((u) => req.url.startsWith(u))
      ) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        catchError((refreshErr) => {
          auth.sessionExpired();
          return throwError(() => refreshErr);
        }),
        switchMap(() => next(withToken(req, auth.token))),
      );
    }),
  );
};
