import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ThemeService, type ThemeMode } from '../core/theme.service';

/**
 * Top-bar button for light/dark mode and, when _theme.scss lists more than one,
 * the theme. Choices are saved in the browser.
 */
@Component({
  selector: 'yz-appearance-menu',
  imports: [MatButtonModule, MatDividerModule, MatIconModule, MatMenuModule, MatTooltipModule],
  template: `
    <button
      mat-icon-button
      [matMenuTriggerFor]="menu"
      matTooltip="Appearance"
      aria-label="Appearance"
    >
      <mat-icon>{{ theme.presets.length > 1 ? 'palette' : modeIcon() }}</mat-icon>
    </button>
    <mat-menu #menu="matMenu">
      <div class="label" aria-hidden="true">Mode</div>
      @for (m of modes; track m.mode) {
        <button mat-menu-item (click)="theme.set(m.mode)">
          <mat-icon>{{ m.icon }}</mat-icon>
          <span>{{ m.label }}</span>
          @if (theme.mode() === m.mode) {
            <span class="check"><mat-icon>check</mat-icon></span>
          }
        </button>
      }
      @if (theme.presets.length > 1) {
        <mat-divider />
        <div class="label" aria-hidden="true">Theme</div>
        @for (p of theme.presets; track p.id) {
          <button mat-menu-item (click)="theme.setPreset(p.id)" [attr.data-preset-option]="p.id">
            <mat-icon>{{
              theme.preset() === p.id ? 'radio_button_checked' : 'radio_button_unchecked'
            }}</mat-icon>
            <span>{{ p.label }}</span>
          </button>
        }
      }
    </mat-menu>
  `,
  styles: `
    .label {
      padding: 8px 16px 4px;
      font: var(--mat-sys-label-small);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--mat-sys-on-surface-variant);
    }
    .check {
      display: inline-flex;
      vertical-align: middle;
      margin-left: 12px;
      color: var(--mat-sys-primary);
    }
    .check mat-icon {
      margin: 0;
    }
  `,
})
export class AppearanceMenu {
  protected readonly theme = inject(ThemeService);
  protected readonly modes: { mode: ThemeMode; label: string; icon: string }[] = [
    { mode: 'system', label: 'System', icon: 'brightness_auto' },
    { mode: 'light', label: 'Light', icon: 'light_mode' },
    { mode: 'dark', label: 'Dark', icon: 'dark_mode' },
  ];
  protected readonly modeIcon = computed(
    () => this.modes.find((m) => m.mode === this.theme.mode())?.icon ?? 'brightness_auto',
  );
}
