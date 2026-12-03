// Turns the Appearance preferences into CSS variables. The accent colour is blended into the whole palette;
// warning reds, ambers and greens stay fixed so they always mean the same thing.

import type { Preferences, Tone } from '../core/schema.js';

type Palette = Record<'bg' | 'card' | 'border' | 'divider' | 'inputBorder' | 'text' | 'muted' | 'onTint' | 'segment' | 'dashed' | 'snack', string>;

const TONES: Record<Tone, { light: Palette; dark: Palette }> = {
  warm: {
    light: { bg: '#FBF7F2', card: '#FFFFFF', border: '#EFE3D3', divider: '#F4ECE2', inputBorder: '#E2D3C0', text: '#2A211A', muted: '#6E6258', onTint: '#6B4A2E', segment: '#F2E9DE', dashed: '#C9B49B', snack: '#2A211A' },
    dark: { bg: '#1A1512', card: '#241D18', border: '#3A2F27', divider: '#312821', inputBorder: '#4A3D33', text: '#F3ECE4', muted: '#B7A99C', onTint: '#E6D6C6', segment: '#2E2620', dashed: '#5A4B3F', snack: '#3A2F27' },
  },
  neutral: {
    light: { bg: '#F6F6F5', card: '#FFFFFF', border: '#E6E6E3', divider: '#EFEFED', inputBorder: '#D9D9D5', text: '#1F1F1E', muted: '#62625E', onTint: '#4A4A46', segment: '#EDEDEA', dashed: '#BDBDB8', snack: '#1F1F1E' },
    dark: { bg: '#161616', card: '#202020', border: '#333333', divider: '#2A2A2A', inputBorder: '#444444', text: '#EFEFEF', muted: '#ABABAB', onTint: '#DADADA', segment: '#292929', dashed: '#555555', snack: '#333333' },
  },
  cool: {
    light: { bg: '#F3F6FA', card: '#FFFFFF', border: '#DFE6EF', divider: '#EAF0F6', inputBorder: '#CDD7E3', text: '#18212C', muted: '#566273', onTint: '#34465A', segment: '#E6EDF5', dashed: '#AFBCCB', snack: '#18212C' },
    dark: { bg: '#10151C', card: '#18202A', border: '#2A3542', divider: '#222C38', inputBorder: '#3A4757', text: '#E8EEF5', muted: '#A3B0C0', onTint: '#D3DEEA', segment: '#1F2833', dashed: '#4A5868', snack: '#2A3542' },
  },
};

export const ACCENT_PRESETS = [
  { name: 'Orange', hex: '#C2570C' }, { name: 'Teal', hex: '#0F766E' }, { name: 'Blue', hex: '#1D4ED8' },
  { name: 'Purple', hex: '#6D28D9' }, { name: 'Rose', hex: '#BE185D' }, { name: 'Green', hex: '#15803D' },
];

export const FONTS: Record<string, { label: string; note: string; family: string }> = {
  modern: { label: 'Modern', note: 'Inter', family: "'Inter', system-ui, sans-serif" },
  rounded: { label: 'Rounded', note: 'Poppins', family: "'Poppins', system-ui, sans-serif" },
  classic: { label: 'Classic', note: 'Lora', family: "'Lora', Georgia, serif" },
  system: { label: 'System', note: "Your phone's own font", family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
};

const STATUS = {
  light: { good: '#22603D', goodBg: '#E3F2E8', warn: '#8A4B00', warnBg: '#FCEBD2', danger: '#B42318', dangerBg: '#FDECEA' },
  dark: { good: '#8FD3A8', goodBg: '#1F3A2A', warn: '#F2B566', warnBg: '#3D2A12', danger: '#FF7A6E', dangerBg: '#561A15' },
};

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb: number[]) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const blend = (a: string, b: string, t: number) => { const x = hexToRgb(a), y = hexToRgb(b); return rgbToHex(x.map((v, i) => v * (1 - t) + y[i] * t)); };

function luminance(hex: string): number {
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** A custom accent too light for white button text is darkened just enough. */
export function readableAccent(hex: string): { hex: string; adjusted: boolean } {
  let rgb = hexToRgb(hex); let adjusted = false;
  for (let i = 0; i < 30 && contrast(rgbToHex(rgb), '#FFFFFF') < 4.5; i++) { rgb = rgb.map((v) => v * 0.92); adjusted = true; }
  return { hex: rgbToHex(rgb), adjusted };
}

export function isDark(prefs: Preferences, systemDark: boolean): boolean {
  return prefs.theme === 'dark' || (prefs.theme === 'auto' && systemDark);
}

export function themeVars(prefs: Preferences, systemDark: boolean): Record<string, string> {
  const dark = isDark(prefs, systemDark);
  const accent = readableAccent(prefs.accent).hex;
  const base = { ...(TONES[prefs.tone] ?? TONES.warm)[dark ? 'dark' : 'light'] };
  // Blend the accent into the palette so a new accent recolours every screen.
  const mix: Record<keyof Palette, number> = dark
    ? { bg: 0.10, card: 0.06, border: 0.24, divider: 0.15, inputBorder: 0.28, segment: 0.16, dashed: 0.30, muted: 0.12, onTint: 0.10, text: 0.04, snack: 0.10 }
    : { bg: 0.07, card: 0.015, border: 0.26, divider: 0.15, inputBorder: 0.30, segment: 0.17, dashed: 0.35, muted: 0.18, onTint: 0.20, text: 0.12, snack: 0.15 };
  const p = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, blend(v, accent, mix[k as keyof Palette])])) as Palette;
  const st = STATUS[dark ? 'dark' : 'light'];
  const accentText = dark ? blend(accent, '#FFFFFF', 0.55) : accent;
  const radius = { rounded: [18, 12, 9], soft: [12, 8, 6], square: [4, 3, 2] }[prefs.corners] ?? [18, 12, 9];
  const scale = { small: 0.9, default: 1, large: 1.15, larger: 1.3 }[prefs.textSize] ?? 1;
  const compact = prefs.density === 'compact';
  const [ar, ag, ab] = hexToRgb(accent);
  return {
    '--bg': p.bg, '--card': p.card, '--border': p.border, '--divider': p.divider, '--input-border': p.inputBorder,
    '--text': p.text, '--muted': p.muted, '--on-tint': p.onTint, '--segment': p.segment, '--dashed': p.dashed, '--snack': p.snack,
    '--accent': accent, '--accent-text': accentText,
    '--accent-tint': dark ? blend(p.card, accent, 0.3) : blend('#FFFFFF', accent, 0.14),
    '--accent-soft': dark ? blend(p.card, accent, 0.6) : blend('#FFFFFF', accent, 0.55),
    '--accent-shadow': `rgba(${ar},${ag},${ab},0.35)`,
    // Menu bar (and the strip under it, down to the phone's edge) carries the accent colour.
    '--nav-bg': dark ? blend(p.card, accent, 0.16) : blend('#FFFFFF', accent, 0.11),
    '--nav-border': dark ? blend(p.card, accent, 0.4) : blend('#FFFFFF', accent, 0.32),
    '--good': st.good, '--good-bg': st.goodBg, '--warn': st.warn, '--warn-bg': st.warnBg, '--danger': st.danger, '--danger-bg': st.dangerBg,
    // Alarm mode (spending above income). Dark: deep red band, light text. Light: solid red band with white text on a
    // rose screen, red-edged cards; a pale pink band was too easy to miss. Fixed reds, whatever the accent colour.
    '--alarm-bg': dark ? '#2E0F0C' : '#F4D3CD',
    '--alarm-band': dark ? '#6B1A14' : '#B42318',
    '--alarm-band-edge': dark ? st.danger : '#7F1610',
    '--alarm-band-text': dark ? p.text : '#FFFFFF',
    '--alarm-band-muted': dark ? p.muted : '#FFD7D0',
    '--alarm-pill-bg': dark ? st.danger : '#FFFFFF',
    '--alarm-pill-text': dark ? '#2A0E0A' : '#B42318',
    '--danger-soft': dark ? '#7A2A22' : '#F3B8AF',
    '--alarm-card-border': dark ? '#5A1E19' : '#E7A49A',
    '--radius': radius[0] + 'px', '--radius-sm': radius[1] + 'px', '--radius-xs': radius[2] + 'px',
    '--font': (FONTS[prefs.font] ?? FONTS.modern).family,
    '--scale': String(scale),
    '--pad': compact ? '12px' : '16px', '--gap': compact ? '8px' : '12px', '--row': compact ? '10px' : '12px',
    'color-scheme': dark ? 'dark' : 'light',
  };
}

export function applyTheme(prefs: Preferences, systemDark: boolean): void {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(prefs, systemDark))) root.style.setProperty(k, v);
  root.dataset.theme = isDark(prefs, systemDark) ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeVars(prefs, systemDark)['--bg']);
  // Android colours an installed app's gesture bar from the manifest's theme_color, so point the page at the
  // manifest whose theme_color is this look's menu-bar colour (built for each accent preset and mode; a custom
  // accent uses the nearest preset). Remembered so manifest-pick.js can set it before Chrome reads it next time.
  const key = manifestKey(prefs, systemDark);
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const href = `manifest-${key}.webmanifest`;
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
  try { localStorage.setItem('et.manifest', key); } catch { /* private mode */ }
}

/** Which prebuilt manifest matches these settings: e.g. "c2570c-light" or "0f766e-dark-cool". */
export function manifestKey(prefs: Preferences, systemDark: boolean): string {
  const [r, g, b] = hexToRgb(readableAccent(prefs.accent).hex);
  const nearest = ACCENT_PRESETS.map((a) => { const [x, y, z] = hexToRgb(a.hex); return { a, d: (x - r) ** 2 + (y - g) ** 2 + (z - b) ** 2 }; }).sort((p, q) => p.d - q.d)[0].a;
  return `${nearest.hex.slice(1).toLowerCase()}-${isDark(prefs, systemDark) ? `dark-${prefs.tone in TONES ? prefs.tone : 'warm'}` : 'light'}`;
}

export { TONES };
