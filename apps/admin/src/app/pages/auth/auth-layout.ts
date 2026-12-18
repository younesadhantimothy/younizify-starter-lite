import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BRAND } from '../../brand';

@Component({
  selector: 'yz-auth-layout',
  imports: [RouterOutlet],
  template: `
    <div class="wrap">
      <div class="brand">
        @if (brand.logoUrl) {
          <img class="brand-logo" [src]="brand.logoUrl" alt="" />
        }
        <span>{{ brand.name }}</span>
      </div>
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
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-logo {
      width: 36px;
      height: 36px;
      object-fit: contain;
    }
    :host ::ng-deep mat-card {
      width: 100%;
      max-width: 420px;
    }
  `,
})
export class AuthLayout {
  protected readonly brand = BRAND;
}
