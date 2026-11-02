export type Theme = 'light' | 'dark';

export const getTheme = (): Theme =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem('theme', t);
  } catch {
    /* storage unavailable */
  }
}

/** Apply a school's accent colour (header/PDF accents only; validated hex). */
export function applySchoolAccent(hex?: string) {
  if (hex && /^#[0-9a-fA-F]{6}$/.test(hex))
    document.documentElement.style.setProperty('--school-accent', hex);
}
