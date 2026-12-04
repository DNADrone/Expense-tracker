import { DEFAULT_PREFS, type Preferences, type VisitorFreq } from '../../core/schema.js';
import { visitorsChanged } from '../visitors.js';
import { App, segmented, switchControl, topBar } from '../app.js';
import { h, icon, ICONS, type Child } from '../h.js';
import { ACCENT_PRESETS, FONTS, readableAccent, TONES, isDark } from '../theme.js';

export function appearanceScreen(app: App): Child {
  const p = app.repo.prefs;
  const set = (patch: Partial<Preferences>) => {
    void app.act(() => app.repo.setPrefs(patch));
    if ('visitorFreq' in patch || 'visitors' in patch) visitorsChanged();
  };
  const dark = isDark(p, app.systemDark);
  const custom = !ACCENT_PRESETS.some((a) => a.hex.toLowerCase() === p.accent.toLowerCase());
  const adjusted = readableAccent(p.accent).adjusted;
  const title = (id: string, text: string) => h('h2', { id, class: 'section-title' }, text);

  return h('main', { class: 'screen' },
    topBar('Appearance', '#/settings', h('button', { class: 'link-btn', type: 'button', onclick: () => set({ ...DEFAULT_PREFS, warnAt: p.warnAt, warnEarly: p.warnEarly, backupEveryDays: p.backupEveryDays, backupsToKeep: p.backupsToKeep, dashView: p.dashView, catScope: p.catScope }) }, 'Reset')),

    title('prev-h', 'Preview'),
    h('section', { class: 'card', 'aria-labelledby': 'prev-h' },
      h('div', { class: 'small muted', style: { display: 'flex', justifyContent: 'space-between' } }, h('span', null, 'Spent this month'), h('span', null, '68% of £1,900')),
      h('p', { class: 'big-number', style: { margin: 0, fontSize: '1.875rem' } }, '£1,284.50'),
      h('div', { class: 'track thick' }, h('span', { style: { width: '68%' } })),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--divider)', paddingTop: 'var(--gap)' } },
        h('span', null, h('span', { style: { display: 'block', fontWeight: '500' } }, 'Tesco'), h('span', { class: 'small muted' }, 'Groceries · Card')), h('span', { class: 'amount' }, '£18.05')),
      h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
        h('span', { class: 'btn', style: { flex: '1' } }, 'Save'), h('span', { class: 'pill', style: { background: 'var(--accent-tint)', color: 'var(--on-tint)', padding: '10px 14px' } }, 'Groceries'))),

    title('theme-h', 'Theme'),
    segmented('Theme', [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Auto' }], p.theme, (v) => set({ theme: v })),
    h('p', { class: 'tiny muted', style: { margin: '-4px 0 0' } }, `Auto follows your phone's light or dark setting (now ${dark ? 'dark' : 'light'}).`),

    title('tone-h', 'Background tone'),
    h('div', { class: 'tone-grid', role: 'radiogroup', 'aria-labelledby': 'tone-h' }, (['warm', 'neutral', 'cool'] as const).map((t) => {
      const pal = TONES[t][dark ? 'dark' : 'light'];
      return h('button', { type: 'button', role: 'radio', 'aria-checked': p.tone === t ? 'true' : 'false', onclick: () => set({ tone: t }) },
        h('span', { class: 'sample', 'aria-hidden': 'true', style: { background: pal.bg } }, h('span', { style: { background: pal.card, border: `1px solid ${pal.border}` } })),
        t[0].toUpperCase() + t.slice(1));
    })),

    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } }, title('accent-h', 'Accent colour'), h('span', { class: 'small muted' }, custom ? `Custom ${p.accent.toUpperCase()}` : ACCENT_PRESETS.find((a) => a.hex.toLowerCase() === p.accent.toLowerCase())!.name)),
    h('div', { class: 'swatches', role: 'radiogroup', 'aria-labelledby': 'accent-h' },
      ACCENT_PRESETS.map((a) => h('button', { type: 'button', class: 'swatch', role: 'radio', 'aria-label': a.name, 'aria-checked': a.hex.toLowerCase() === p.accent.toLowerCase() ? 'true' : 'false', style: { background: a.hex }, onclick: () => set({ accent: a.hex }) })),
      h('label', { class: 'swatch custom', 'aria-checked': custom ? 'true' : 'false', style: custom ? { boxShadow: '0 0 0 3px var(--card), 0 0 0 5px var(--accent-text)' } : {} },
        icon(ICONS.plus, 18), h('span', { class: 'sr-only' }, 'Custom colour'),
        h('input', { type: 'color', value: p.accent, onchange: (e: Event) => set({ accent: (e.target as HTMLInputElement).value.toUpperCase() }) }))),
    adjusted ? h('p', { class: 'tiny muted', style: { margin: 0 } }, 'Darkened slightly so white text on buttons stays readable.') : null,

    title('font-h', 'Font'),
    h('div', { class: 'option-list', role: 'radiogroup', 'aria-labelledby': 'font-h' }, Object.entries(FONTS).map(([key, f]) =>
      h('button', { type: 'button', role: 'radio', 'aria-checked': p.font === key ? 'true' : 'false', style: { fontFamily: f.family }, onclick: () => set({ font: key as Preferences['font'] }) },
        h('span', { 'aria-hidden': 'true', style: { width: '34px', fontSize: '1.375rem', fontWeight: '600' } }, 'Aa'),
        h('span', { style: { flex: '1', minWidth: '0' } }, h('span', { style: { display: 'block', fontWeight: '600' } }, f.label), h('span', { class: 'tiny muted' }, f.note)),
        h('span', { class: 'amount' }, '£1,284.50'),
        h('span', { class: 'radio-dot', 'aria-hidden': 'true' })))),

    title('size-h', 'Text size'),
    segmented('Text size', ([['small', 'Small', 13], ['default', 'Default', 16], ['large', 'Large', 19], ['larger', 'Larger', 22]] as const).map(([v, l, px]) => ({ value: v, label: h('span', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: '1' } }, h('span', { 'aria-hidden': 'true', style: { fontSize: `${px}px` } }, 'A'), h('span', { style: { fontSize: '11px' } }, l)) })), p.textSize, (v) => set({ textSize: v })),
    h('p', { class: 'tiny muted', style: { margin: '-4px 0 0' } }, "Sits on top of your phone's own text size."),

    title('corner-h', 'Corners'),
    segmented('Corners', ([['rounded', 'Rounded', '6px'], ['soft', 'Soft', '3px'], ['square', 'Square', '0']] as const).map(([v, l, r]) => ({ value: v, label: [h('span', { 'aria-hidden': 'true', style: { width: '16px', height: '16px', border: '2px solid var(--accent-text)', borderRadius: r } }), l] })), p.corners, (v) => set({ corners: v })),

    title('density-h', 'Spacing'),
    segmented('Spacing', [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }], p.density, (v) => set({ density: v })),
    h('p', { class: 'tiny muted', style: { margin: '-4px 0 0' } }, 'Compact fits more entries on screen; buttons stay easy to tap.'),
    title('vis-h', 'Little visitors'),
    h('div', { class: 'card', style: { flexDirection: 'row', alignItems: 'center', gap: '12px' } },
      h('div', { style: { flex: '1', minWidth: '0' } }, h('span', { style: { display: 'block', fontWeight: '600' } }, 'Visitors'),
        h('span', { class: 'tiny muted' }, 'Now and then a tiny animal wanders across the screen (spooky ones when spending is above income). Tap one to shoo it. Off when your phone is set to reduce motion.')),
      switchControl('Visitors', p.visitors, (v) => set({ visitors: v }))),
    p.visitors ? h('div', { class: 'stack', style: { gap: '6px' } },
      h('span', { class: 'small', style: { fontWeight: '600' } }, 'How often'),
      segmented('How often visitors turn up', ([['rare', 'Rarely'], ['sometimes', 'Sometimes'], ['often', 'Often'], ['lots', 'Lots']] as const).map(([v, l]) => ({ value: v, label: l })), p.visitorFreq, (v) => set({ visitorFreq: v })),
      h('p', { class: 'tiny muted', style: { margin: 0 } }, VISITOR_HINT[p.visitorFreq])) : null,
    h('p', { class: 'tiny muted', style: { margin: '8px 0 0' } }, 'Changes apply straight away and are saved to OneDrive, so your phone and laptop look the same.'));
}

const VISITOR_HINT: Record<VisitorFreq, string> = {
  rare: 'About every 5 to 10 minutes.',
  sometimes: 'About every 2 to 4 minutes.',
  often: 'About once a minute.',
  lots: 'Every 20 to 40 seconds, a little parade.',
};
