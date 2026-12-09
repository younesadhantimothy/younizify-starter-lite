import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'yz-forbidden',
  imports: [MatButtonModule, RouterLink],
  template: `
    <div class="page">
      <h1>You don't have access to this page</h1>
      <p class="muted">Ask an owner or admin of this organization to change your role.</p>
      <a mat-flat-button routerLink="/">Back to dashboard</a>
    </div>
  `,
})
export class Forbidden {}
