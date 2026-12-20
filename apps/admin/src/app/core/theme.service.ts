import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemePreset {
  id: string;
  label: string;
}

const MODE_KEY = 'yz.theme';
const PRESET_KEY = 'yz.preset';

/**
 * Light, dark or follow the system, plus which theme (preset) is shown.
 * Every theme listed in _theme.scss is built into the stylesheet: the first is
 * the default and the others apply with <html data-preset="<id>">. The Material
 * theme uses light-dark() colours, so the mode only changes `color-scheme`.
 * public/theme-init.js applies the saved choices before Angular boots to avoid a flash.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly mode = signal<ThemeMode>(readSavedMode());
  /** The themes in _theme.scss, in order. The first is the default. */
  readonly presets: ThemePreset[] = readPresets(this.document);
  readonly preset = signal<string>(this.validPreset(read(PRESET_KEY)));

  constructor() {
    effect(() => {
      const mode = this.mode();
      const root = this.document.documentElement;
      root.classList.toggle('theme-light', mode === 'light');
      root.classList.toggle('theme-dark', mode === 'dark');
      write(MODE_KEY, mode === 'system' ? null : mode);
    });
    effect(() => {
      const preset = this.preset();
      const isDefault = preset === this.presets[0]?.id;
      const root = this.document.documentElement;
      if (isDefault) root.removeAttribute('data-preset');
      else root.setAttribute('data-preset', preset);
      write(PRESET_KEY, isDefault ? null : preset);
    });
  }

  set(mode: ThemeMode) {
    this.mode.set(mode);
  }

  setPreset(id: string) {
    this.preset.set(this.validPreset(id));
  }

  /** The scheme actually shown right now. */
  isDark(): boolean {
    const mode = this.mode();
    if (mode !== 'system') return mode === 'dark';
    return this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches ?? false;
  }

  private validPreset(id: string | null): string {
    return this.presets.find((p) => p.id === id)?.id ?? this.presets[0]?.id ?? '';
  }
}

function readSavedMode(): ThemeMode {
  const saved = read(MODE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

/** styles.scss writes the list as --yz-presets: "id:Label, id:Label". */
function readPresets(document: Document): ThemePreset[] {
  const raw =
    document.defaultView
      ?.getComputedStyle(document.documentElement)
      .getPropertyValue('--yz-presets') ?? '';
  return raw
    .replace(/^\s*["']|["']\s*$/g, '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [id, ...label] = entry.split(':');
      return { id: id.trim(), label: label.join(':').trim() || id.trim() };
    });
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked (private mode): the choice lasts until reload.
  }
}
