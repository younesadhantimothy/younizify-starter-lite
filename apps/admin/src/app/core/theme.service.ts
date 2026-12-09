import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';

export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'yz.theme';

/**
 * Light, dark or follow the system. The Material theme is built with
 * light-dark() colours, so switching only changes `color-scheme` on <html>.
 * index.html applies the saved choice before Angular boots to avoid a flash.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly mode = signal<ThemeMode>(readSaved());

  constructor() {
    effect(() => {
      const mode = this.mode();
      const root = this.document.documentElement;
      root.classList.toggle('theme-light', mode === 'light');
      root.classList.toggle('theme-dark', mode === 'dark');
      if (mode === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, mode);
    });
  }

  set(mode: ThemeMode) {
    this.mode.set(mode);
  }

  /** The scheme actually shown right now. */
  isDark(): boolean {
    const mode = this.mode();
    if (mode !== 'system') return mode === 'dark';
    return this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches ?? false;
  }
}

function readSaved(): ThemeMode {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}
