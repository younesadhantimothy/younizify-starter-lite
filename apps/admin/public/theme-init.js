// Applies the saved light/dark mode and theme before first paint (see ThemeService).
// A file rather than an inline script so a strict Content-Security-Policy allows it.
try {
  const root = document.documentElement;
  const t = localStorage.getItem('yz.theme');
  if (t === 'light' || t === 'dark') root.classList.add('theme-' + t);
  const p = localStorage.getItem('yz.preset');
  if (p) root.setAttribute('data-preset', p);
} catch {
  // Storage blocked (private mode): keep the defaults.
}
