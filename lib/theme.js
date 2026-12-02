// Colour explorations. Images and ingredients keep their true colours; the theme changes UI + dark sections.
export const THEMES = {
  bilberry: { name: 'Bilberry & Marigold', paper: '#F2F2F2', ink: '#111111', dark: '#100E17', card: '#1B1924', accent: '#FF8A1F', soft: '#E9E6F2' },
  cobalt:   { name: 'Porcelain & Cobalt',  paper: '#F2F2F2', ink: '#0B0F1E', dark: '#0A0D1A', card: '#151A2C', accent: '#2F54FF', soft: '#E4E8F7' },
  tide:     { name: 'Tide & Coral',        paper: '#F2F2F2', ink: '#0E2226', dark: '#0C2328', card: '#14323A', accent: '#FF6B4A', soft: '#E2ECEE' },
};
export function applyTheme() {
  const key = new URLSearchParams(location.search).get('theme') || 'bilberry';
  const t = THEMES[key] || THEMES.bilberry, r = document.documentElement.style;
  r.setProperty('--paper', t.paper); r.setProperty('--ink', t.ink); r.setProperty('--dark', t.dark);
  r.setProperty('--card', t.card); r.setProperty('--amber', t.accent); r.setProperty('--accent', t.accent); r.setProperty('--soft', t.soft);
  return t;
}
