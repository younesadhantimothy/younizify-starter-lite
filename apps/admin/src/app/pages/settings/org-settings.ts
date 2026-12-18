import { Component, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CanDirective } from '../../core/auth/can.directive';
import { errorMessage } from '../../core/errors';
import { OrgContext } from '../../core/org/org-context.service';
import { OrgsApi } from '../../core/org/orgs-api.service';

@Component({
  selector: 'yz-org-settings',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    CanDirective,
  ],
  template: `
    <div class="page">
      <div class="page-header"><h1>Organization</h1></div>

      <mat-card appearance="outlined">
        <mat-card-header><mat-card-title>General</mat-card-title></mat-card-header>
        <mat-card-content>
          <form [formGroup]="form" (ngSubmit)="save()" class="stack">
            <mat-form-field>
              <mat-label>Name</mat-label>
              <input
                matInput
                formControlName="name"
                maxlength="100"
                [readonly]="!org.can('org:update')"
              />
            </mat-form-field>
            <p class="muted">Slug: {{ slug() }}</p>
            <div *yzCan="'org:update'">
              <button mat-flat-button type="submit" [disabled]="form.invalid || form.pristine">
                Save
              </button>
            </div>
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
})
export class OrgSettings {
  protected readonly org = inject(OrgContext);
  private readonly api = inject(OrgsApi);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
  });
  protected readonly slug = signal('');

  constructor() {
    effect(() => {
      const orgId = this.org.orgId();
      if (!orgId) return;
      this.form.reset({ name: '' }); // switching orgs starts from a clean form
      this.api.get(orgId).subscribe((o) => {
        // Don't overwrite a name the user started typing before the org loaded.
        if (!this.form.dirty) this.form.reset({ name: o.name });
        this.slug.set(o.slug);
      });
    });
  }

  save() {
    const orgId = this.org.orgId() as string;
    this.api
      .rename(orgId, this.form.getRawValue().name.trim())
      .pipe(switchMap(() => this.auth.reloadUser()))
      .subscribe({
        next: () => {
          this.form.markAsPristine();
          this.snack.open('Saved', 'OK', { duration: 3000 });
        },
        error: (err) => this.snack.open(errorMessage(err), 'OK', { duration: 5000 }),
      });
  }
}
