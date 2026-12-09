// Applies the saved light/dark choice before first paint (see ThemeService).
// A file rather than an inline script so a strict Content-Security-Policy allows it.
try {
  const t = localStorage.getItem('yz.theme');
  if (t === 'light' || t === 'dark') document.documentElement.classList.add('theme-' + t);
} catch {
  // Storage blocked (private mode): keep the system theme.
}
