import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'yz-auth-layout',
  imports: [RouterOutlet],
  template: `
    <div class="wrap">
      <div class="brand">Younizify</div>
      <router-outlet />
    </div>
  `,
  styles: `
    .wrap {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      box-sizing: border-box;
    }
    .brand {
      font: var(--mat-sys-headline-small);
      margin-bottom: 24px;
    }
    :host ::ng-deep mat-card {
      width: 100%;
      max-width: 420px;
    }
  `,
})
export class AuthLayout {}
