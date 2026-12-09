import { Route } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/auth/guards';

export const appRoutes: Route[] = [
  {
    path: 'auth',
    loadComponent: () => import('./pages/auth/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        canActivate: [guestGuard],
        loadComponent: () => import('./pages/auth/login').then((m) => m.Login),
      },
      {
        path: 'register',
        canActivate: [guestGuard],
        loadComponent: () => import('./pages/auth/register').then((m) => m.Register),
      },
      {
        path: 'forgot-password',
        loadComponent: () => import('./pages/auth/forgot-password').then((m) => m.ForgotPassword),
      },
      {
        path: 'reset-password',
        loadComponent: () => import('./pages/auth/reset-password').then((m) => m.ResetPassword),
      },
      {
        path: 'verify-email',
        loadComponent: () => import('./pages/auth/verify-email').then((m) => m.VerifyEmail),
      },
      { path: '', pathMatch: 'full', redirectTo: 'login' },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'settings/organization',
        canActivate: [permissionGuard('org:read')],
        loadComponent: () => import('./pages/settings/org-settings').then((m) => m.OrgSettings),
      },
      {
        path: 'account',
        loadComponent: () => import('./pages/account/account').then((m) => m.Account),
      },
      {
        path: 'forbidden',
        loadComponent: () => import('./pages/forbidden').then((m) => m.Forbidden),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
