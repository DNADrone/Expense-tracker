// Artwork for the playful dashboard, as SVG markup built from fixed shapes and numbers only (never user text).
// Colours come from the theme's CSS variables, so accent, dark mode and alarm mode all apply.

export function svgFrom(markup: string): Element {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup.trim();
  return tpl.content.firstElementChild as Element;
}

const n = (x: number) => (Math.round(x * 10) / 10).toString();

/** The savings goal on the jar: a gold line with a dark edge (readable on water and glass) and a flag, filled with a
 *  tick once the goal is reached, an outline while it isn't. */
function goalMark(gy: number, reached: boolean, pole: string): string {
  const y = n(gy), top = n(gy - 23), mid = n(gy - 18.5), low = n(gy - 14);
  return `<path d="M10 ${y} H110" stroke="#5A3A0E" stroke-opacity=".45" stroke-width="4.2"/>
    <path d="M10 ${y} H110" stroke="#F5C04A" stroke-width="2.2"/>
    <path d="M92 ${y} V${top}" stroke="${pole}" stroke-width="1.6" stroke-linecap="round"/>
    ${reached
    ? `<path d="M92.8 ${top} L108 ${mid} L92.8 ${low} Z" fill="#F5C04A" stroke="#B9822A" stroke-width="1" stroke-linejoin="round"/>
    <path d="M96 ${n(gy - 18.4)} l2 2 3.8 -3.8" fill="none" stroke="#5A3A0E" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M92.8 ${top} L108 ${mid} L92.8 ${low} Z" fill="none" stroke="#F5C04A" stroke-width="1.6" stroke-linejoin="round"/>`}`;
}

/** The jar's neck rim with its twine bow, and the screw lid sitting on the neck. Fixed markup only. */
function jarLid(fill: string, line: string, cls = ''): string {
  const ridges = [38, 44, 50, 56, 62, 68, 74, 80].map((x) => `<path d="M${x} 12 V20" stroke="${line}" stroke-opacity=".28" stroke-width="1.4" stroke-linecap="round"/>`).join('');
  return `<rect x="32" y="29" width="56" height="6" rx="3" fill="var(--card)" stroke="${line}" stroke-width="1.8"/>`
    + `<path d="M32 32 H88" stroke="#C9A36B" stroke-width="2.2"/>`
    + `<path d="M60 32 C52 24 48 34 56 34 M60 32 C68 24 72 34 64 34 M58 34 L55 43 M62 34 L65 43" fill="none" stroke="#C9A36B" stroke-width="2" stroke-linecap="round"/>`
    + `<g${cls ? ` class="${cls}"` : ''}><rect x="29" y="8" width="62" height="17" rx="4.5" fill="${fill}" stroke="${line}" stroke-width="2"/>${ridges}`
    + `<path d="M33 11 H87" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/><rect x="48" y="5" width="24" height="4" rx="2" fill="${line}"/></g>`;
}

/** Savings jar. level 0–1 (left over ÷ income), goal 0–1 or null. animate adds the one-off fill. */
/** low: the low-savings warning is on; projLevel is where the water is heading by month-end (0–1). The coins stop
 *  dropping in, and a dashed amber line with a sinking chevron marks the projected level. */
export function calmJar(opts: { level: number; goal: number | null; dark: boolean; elapsed: number | null; label: string; low?: { projLevel: number } | null }): string {
  const f = Math.max(0.04, Math.min(1, opts.level));
  const s0 = 144 - 104 * f;
  const s = n(s0);
  const gy = 144 - 104 * Math.max(0, Math.min(1, opts.goal ?? 0));
  const goalY = n(gy);
  const goalOpacity = opts.goal ? '.85' : '0';
  const drop = n(s0 - 8 + 30);
  const rise = n(Math.max(8, 140 - s0 - 4));
  const fillClass = opts.elapsed !== null ? 'fd-fill-a' : '';
  const delay = -(opts.elapsed ?? 0);
  const glass = opts.dark ? 'color-mix(in srgb, var(--card) 92%, var(--data))' : 'color-mix(in srgb, #FFFFFF 95%, var(--data))';
  const line = opts.dark ? '#8C7C6E' : '#B9A796';
  const label = opts.label;
  const low = opts.low ?? null;
  const coin = `<g class="fd-flip"><ellipse cx="60" cy="8" rx="9" ry="9" fill="url(#fd-coin)" stroke="#B9822A" stroke-width="1.2"/><text x="60" y="11.5" font-size="10" font-weight="800" fill="#9A6A1E" text-anchor="middle" font-family="inherit">£</text></g>`;
  // Three coins a cycle, each with a splash; the jar hops as they land, a "+£" floats up and sparkles pop.
  const drops = low ? '' : `<g class="fd-coindrop">${coin}</g>
          <ellipse class="fd-splash" cx="60" cy="${n(s0 - 2)}" rx="16" ry="4" fill="none" stroke="#FFFFFF" stroke-width="2"/>
          <circle class="fd-splashdrop" cx="52" cy="${n(s0 - 6)}" r="1.8" fill="var(--data-soft)"/>
          <circle class="fd-splashdrop2" cx="68" cy="${n(s0 - 6)}" r="1.6" fill="var(--data-soft)"/>
          ${[[-20, 3.33], [18, 4.86]].map(([dx, dl]) => `<g transform="translate(${dx} 0)"><g class="fd-coindrop" style="animation-delay: ${dl}s">${coin}</g><ellipse class="fd-splash" style="animation-delay: ${dl}s" cx="60" cy="${n(s0 - 2)}" rx="12" ry="3" fill="none" stroke="#FFFFFF" stroke-width="2"/></g>`).join('')}
          <text class="fd-plus" x="60" y="44" font-size="13" font-weight="800" fill="var(--data-text)" text-anchor="middle" font-family="inherit">+£</text>
          <path class="fd-pop" d="M22 52 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#FFE08A"/>
          <path class="fd-pop" style="animation-delay: 3.45s" d="M100 48 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#FFE08A"/>`;
  const projY = low ? 144 - 104 * Math.max(0, Math.min(1, low.projLevel)) : 0;
  const lowMarks = low ? `<path class="fd-projline" d="M16 ${n(projY)} H104" stroke="#F59E0B" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>
          <path class="fd-sink" d="M56 ${n(s0 - 4)} l4 4 4 -4" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return `<svg width="124" height="176" viewBox="0 -26 120 176" aria-hidden="true" style="--drop: ${drop}px; --rise: ${rise}px">
          <defs>
            <clipPath id="fd-jar"><path d="M37 24 V31 C37 38 12 42 10 64 V128 Q10 144 26 144 H94 Q110 144 110 128 V64 C108 42 83 38 83 31 V24 Z"/></clipPath>
            <linearGradient id="fd-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".22"/><stop offset=".35" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".8" stop-color="#FFFFFF" stop-opacity=".06"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".18"/></linearGradient>
            <radialGradient id="fd-coin" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".6" stop-color="#F2C46B"/><stop offset="1" stop-color="#C9922E"/></radialGradient>
          </defs>
          <g class="${low ? '' : 'fd-hop'}">
          <g class="fd-twinkle"><path d="M6 -14 L7.4 -9.4 L12 -8 L7.4 -6.6 L6 -2 L4.6 -6.6 L0 -8 L4.6 -9.4 Z" fill="#FFE08A"/></g>
          <g class="fd-twinkle" style="animation-delay: .8s"><path d="M112 4 L113 7 L116 8 L113 9 L112 12 L111 9 L108 8 L111 7 Z" fill="#FFE08A"/></g>
          <g class="fd-twinkle" style="animation-delay: 1.6s"><path d="M114 60 L115 63 L118 64 L115 65 L114 68 L113 65 L110 64 L113 63 Z" fill="#FFF4C2"/></g>


          <g clip-path="url(#fd-jar)">
            <rect x="0" y="0" width="120" height="150" fill="${glass}"/>
            <g class="${fillClass}" style="animation-delay: ${delay}ms">
              <path class="fd-wave2" d="M-120 ${n(s0 - 4)} q15 -6 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V150 H-120 Z" fill="var(--data-soft)"/>
              <path class="fd-wave" d="M-120 ${s} q15 -7 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V150 H-120 Z" fill="var(--data)"/>
              <ellipse cx="38" cy="132" rx="10" ry="4" fill="#C9922E"/><ellipse cx="38" cy="129" rx="10" ry="4" fill="url(#fd-coin)" stroke="#B9822A" stroke-width="1"/>
              <ellipse cx="62" cy="136" rx="10" ry="4" fill="#C9922E"/><ellipse cx="62" cy="133" rx="10" ry="4" fill="url(#fd-coin)" stroke="#B9822A" stroke-width="1"/>
              <ellipse cx="62" cy="128" rx="10" ry="4" fill="url(#fd-coin)" stroke="#B9822A" stroke-width="1"/>
              <ellipse cx="85" cy="131" rx="10" ry="4" fill="url(#fd-coin)" stroke="#B9822A" stroke-width="1"/>
              <path class="fd-coinglow" d="M38 125 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z" fill="#FFFFFF"/>
              <path class="fd-coinglow" style="animation-delay: 1s" d="M86 127 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1z" fill="#FFFFFF"/>
              <circle class="fd-bubble" cx="30" cy="140" r="2.4" fill="#FFFFFF" opacity=".6"/>
              <circle class="fd-bubble" cx="52" cy="140" r="1.6" fill="#FFFFFF" opacity=".6" style="animation-delay: .9s"/>
              <circle class="fd-bubble" cx="76" cy="140" r="2" fill="#FFFFFF" opacity=".6" style="animation-delay: 1.7s"/>
              <circle class="fd-bubble" cx="94" cy="140" r="1.4" fill="#FFFFFF" opacity=".6" style="animation-delay: 2.4s"/>
            </g>
            <g opacity="${goalOpacity}">${goalMark(gy, opts.level >= (opts.goal ?? 0), '#5A3A0E')}</g>
            <rect x="0" y="0" width="120" height="150" fill="url(#fd-glass)"/>
            <rect class="fd-glint" x="10" y="20" width="16" height="140" fill="#FFFFFF" opacity=".5"/>
            ${lowMarks}
          </g>

          ${drops}

          <path d="M37 24 V31 C37 38 12 42 10 64 V128 Q10 144 26 144 H94 Q110 144 110 128 V64 C108 42 83 38 83 31 V24" fill="none" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>
          ${jarLid('var(--data-soft)', line)}
          <path class="fd-shine" d="M20 70 V118" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".55"/>
          <path class="fd-shine" d="M27 60 V66" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".45" style="animation-delay: .4s"/>
          <path d="M86 34 C102 40 110 54 104 66" fill="none" stroke="#C9A36B" stroke-width="1.5"/>
          <g transform="translate(98 64)"><g class="fd-tag"><rect x="0" y="0" width="22" height="16" rx="3" fill="#FFF7E6" stroke="#C9A36B" stroke-width="1"/><circle cx="4" cy="4" r="1.4" fill="#C9A36B"/><text x="12.5" y="12" font-size="8" font-weight="800" fill="#7A4A0C" text-anchor="middle" font-family="inherit">${label}</text></g></g>
          <ellipse cx="60" cy="149" rx="46" ry="3" fill="#000000" opacity=".12"/>
          </g>
        </svg>`;
}

/** The same jar, cracked and draining (alarm mode). */
export function crackedJar(opts: { goal: number | null; dark: boolean; elapsed: number | null }): string {
  const gy = 144 - 104 * Math.max(0, Math.min(1, opts.goal ?? 0));
  const goalY = n(gy);
  const on = opts.elapsed !== null;
  const drainClass = on ? 'fa-drain-a' : '';
  const crackClass = on ? 'fa-crack-a' : '';
  const crack2Class = on ? 'fa-crack2-a' : '';
  const delay = -(opts.elapsed ?? 0);
  const delay2 = 1600 + delay;
  const glass = opts.dark ? '#2C201C' : '#FDF6F4';
  const line = opts.dark ? '#A08C80' : '#A48E82';
  return `<svg class="fa-glow" width="124" height="186" viewBox="0 -6 120 186" aria-hidden="true" style="overflow: visible">
          <defs>
            <clipPath id="fa-jar"><path d="M37 24 V31 C37 38 12 42 10 64 V128 Q10 144 26 144 H94 Q110 144 110 128 V64 C108 42 83 38 83 31 V24 Z"/></clipPath>
            <radialGradient id="fa-coin" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".6" stop-color="#F2C46B"/><stop offset="1" stop-color="#C9922E"/></radialGradient>
          </defs>
          <g class="fa-tremble"><g class="fa-rattle">
            <g clip-path="url(#fa-jar)">
              <rect x="0" y="0" width="120" height="150" fill="${glass}"/>
              <g class="${drainClass}" style="animation-delay: ${delay}ms">
                <path class="fa-slosh" d="M-120 128 q15 -5 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V240 H-120 Z" fill="var(--danger)"/>
              </g>
              <ellipse cx="58" cy="138" rx="9" ry="3.5" fill="url(#fa-coin)" stroke="#B9822A" stroke-width="1"/>
              ${opts.goal ? goalMark(gy, false, 'var(--muted)') : ''}
            </g>
            <path d="M37 24 V31 C37 38 12 42 10 64 V128 Q10 144 26 144 H94 Q110 144 110 128 V64 C108 42 83 38 83 31 V24" fill="none" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>
            ${jarLid('var(--danger-soft)', line, 'fa-lid')}
            <path class="fa-crackglow" d="M74 44 L66 62 L78 72 L64 92 L72 100 L62 116 L66 128 L60 140 M66 62 L54 66 L48 60 M64 92 L52 90 L46 98 M72 100 L84 106 L90 102" fill="none" stroke="var(--danger)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
            <path class="${crackClass}" style="animation-delay: ${delay}ms" pathLength="1" d="M74 44 L66 62 L78 72 L64 92 L72 100 L62 116 L66 128 L60 140" fill="none" stroke="${line}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
            <path class="${crack2Class}" style="animation-delay: ${delay2}ms" pathLength="1" d="M66 62 L54 66 L48 60 M64 92 L52 90 L46 98 M72 100 L84 106 L90 102" fill="none" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M20 72 V112" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity=".25"/>
          </g></g>
          <g class="fa-escape"><g class="fa-roll"><circle cx="60" cy="140" r="6" fill="url(#fa-coin)" stroke="#B9822A" stroke-width="1"/><path d="M58 140 H62" stroke="#9A6A1E" stroke-width="1.4"/></g></g>
          <g transform="translate(120 0) scale(-1 1)"><g class="fa-escape" style="animation-delay: 2s"><g class="fa-roll" style="animation-delay: 2s"><circle cx="60" cy="140" r="6" fill="url(#fa-coin)" stroke="#B9822A" stroke-width="1"/><path d="M58 140 H62" stroke="#9A6A1E" stroke-width="1.4"/></g></g></g>
          <g class="fa-escape" style="animation-delay: 4s"><g class="fa-roll" style="animation-delay: 4s"><circle cx="60" cy="140" r="6" fill="url(#fa-coin)" stroke="#B9822A" stroke-width="1"/><path d="M58 140 H62" stroke="#9A6A1E" stroke-width="1.4"/></g></g>
          <path class="fa-drip" d="M62 146 q-4 6 0 9 q4 -3 0 -9z" fill="var(--danger)"/>
          <path class="fa-drip" d="M44 146 q-3 5 0 7.5 q3 -2.5 0 -7.5z" fill="var(--danger)" style="animation-delay: .9s"/>
          <path class="fa-drip" d="M78 146 q-3 5 0 7.5 q3 -2.5 0 -7.5z" fill="var(--danger)" style="animation-delay: 1.5s"/>
          <path class="fa-drip" d="M53 146 q-2.5 4.5 0 6.5 q2.5 -2 0 -6.5z" fill="var(--danger)" style="animation-delay: .45s"/>
          <path class="fa-drip" d="M70 146 q-2.5 4.5 0 6.5 q2.5 -2 0 -6.5z" fill="var(--danger)" style="animation-delay: 1.2s"/>
          <path class="fa-sweat" style="--sx: -7px" d="M8 66 q-3 5 0 7.5 q3 -2.5 0 -7.5z" fill="#9FD4F2" stroke="#4A90B8" stroke-width=".8"/>
          <path class="fa-sweat" style="--sx: 7px; animation-delay: .75s" d="M112 60 q-3 5 0 7.5 q3 -2.5 0 -7.5z" fill="#9FD4F2" stroke="#4A90B8" stroke-width=".8"/>
          <g class="fa-bang"><circle cx="102" cy="4" r="9" fill="var(--danger)"/><text x="102" y="8.3" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle" font-family="inherit">!</text></g>
          <ellipse class="fa-puddle fa-pud" cx="60" cy="170" rx="24" ry="3.5" fill="var(--danger)" opacity=".35"/>
          <ellipse class="fa-ripple" cx="60" cy="170" rx="10" ry="1.8" fill="none" stroke="var(--danger)" stroke-width="1.2"/>
        </svg>`;
}

/** Moon and stars for the evening header. */
export function nightSky(c1: string, sky: string): string {
  return `<svg width="140" height="90" viewBox="0 0 140 90" aria-hidden="true" style="position: absolute; right: 0; top: 0">
        <circle cx="104" cy="34" r="16" fill="${c1}"/>
        <circle cx="111" cy="28" r="14" fill="${sky}"/>
        <circle class="fd-star" cx="62" cy="20" r="1.6" fill="${c1}"/>
        <circle class="fd-star" cx="80" cy="54" r="1.2" fill="${c1}" style="animation-delay: .8s"/>
        <circle class="fd-star" cx="128" cy="62" r="1.4" fill="${c1}" style="animation-delay: 1.5s"/>
      </svg>`;
}

/** Half-ring budget gauge with a tick for today's pace. used and pace are fractions of the budget. */
export function gauge(opts: { used: number; pace: number; pctLabel: string; sub: string; over: boolean; usedYesterday?: number | null; sweep?: number | null }): string {
  const f = Math.max(0, Math.min(1, opts.used));
  const a = Math.PI * (1 - f);
  const ex = n(110 + 90 * Math.cos(a)), ey = n(110 - 90 * Math.sin(a));
  const p = Math.PI * (1 - Math.max(0, Math.min(1, opts.pace)));
  const ix = n(110 + 78 * Math.cos(p)), iy = n(110 - 78 * Math.sin(p)), ox = n(110 + 102 * Math.cos(p)), oy = n(110 - 102 * Math.sin(p));
  const c = Math.cos(p);
  const tx = n(110 + 112 * c), ty = n(110 - 112 * Math.sin(p) + (Math.abs(c) > 0.5 ? 4 : 0));
  const anchor = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle';
  // Yesterday's spending: a pulsing hollow dot, and the arc sweeps from there to today (sweep = ms since the screen opened).
  const fy = opts.usedYesterday === null || opts.usedYesterday === undefined ? null : Math.max(0, Math.min(1, opts.usedYesterday));
  const from = fy !== null && f > 0.001 ? Math.min(100, (fy / f) * 100) : 0;
  const sweep = opts.sweep !== null && opts.sweep !== undefined && fy !== null
    ? ` class="gauge-sweep" pathLength="100" style="--from: ${n(from)}; animation-delay: ${Math.round(300 - opts.sweep)}ms"` : '';
  const arc = f > 0.001 ? `<path${sweep} d="M20 110 A90 90 0 0 1 ${ex} ${ey}" fill="none" stroke="var(--data)" stroke-width="18" stroke-linecap="round"/>` : '';
  const ay = fy !== null ? Math.PI * (1 - fy) : 0;
  const ghost = fy !== null ? `<circle class="gauge-ghost" cx="${n(110 + 90 * Math.cos(ay))}" cy="${n(110 - 90 * Math.sin(ay))}" r="5" fill="var(--card)" stroke="var(--text)" stroke-width="2"/>` : '';
  return `<svg width="300" height="150" viewBox="-40 -22 300 142" aria-hidden="true" style="max-width: 100%; height: auto">
    <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="var(--divider)" stroke-width="18" stroke-linecap="round"/>
    ${arc}
    ${ghost}
    <line x1="${ix}" y1="${iy}" x2="${ox}" y2="${oy}" stroke="var(--text)" stroke-width="3" stroke-linecap="round"/>
    ${anchor === 'middle' ? `<text x="${tx}" y="${ty}" font-size="11" font-weight="600" fill="var(--muted)" text-anchor="middle">Today's pace</text>`
      : `<text x="${tx}" y="${n(Number(ty) - 6)}" font-size="11" font-weight="600" fill="var(--muted)" text-anchor="${anchor}"><tspan x="${tx}">Today's</tspan><tspan x="${tx}" dy="12">pace</tspan></text>`}
    <text x="110" y="92" font-size="34" font-weight="700" fill="${opts.over ? 'var(--danger)' : 'var(--text)'}" text-anchor="middle">${opts.pctLabel}</text>
    <text x="110" y="110" font-size="12" fill="var(--muted)" text-anchor="middle">${opts.sub}</text>
  </svg>`;
}

// ---------- Category icons ----------

const CAT_ICONS: [RegExp, string][] = [
  [/rent|mortgage|hous|home/i, '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'],
  [/grocer|supermarket|food shop/i, '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 7H6"/>'],
  [/eat|restaurant|dining|takeaway|coffee|food|lunch|drink/i, '<path d="M7 2v8a2 2 0 0 0 2 2v10M5 2v5M9 2v5M17 22V2c-2.5 1-4 4-4 8h4"/>'],
  [/gym|fitness|sport/i, '<path d="M3 9v6M21 9v6M6 6v12M18 6v12M6 12h12"/>'],
  [/transport|travel|car|fuel|petrol|train|bus|taxi|commut/i, '<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M8 21l1-4M16 21l-1-4"/>'],
  [/bill|utilit|electric|energy|gas|water|phone|internet|broadband/i, '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
  [/insur|health|medical|pharm/i, '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'],
  [/care|beauty|hair|personal/i, '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'],
  [/shop|cloth|amazon|gift/i, '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>'],
  [/fun|entertain|subscri|stream|cinema|game|hobb/i, '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>'],
];
const OTHER = '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>';

/** A line icon for a category, guessed from its name. */
export function catIcon(name: string, size = 22) {
  const body = CAT_ICONS.find(([re]) => re.test(name))?.[1] ?? OTHER;
  return svgFrom(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`);
}


/** The low-savings warning badge: a trembling coin stack losing its top coins, with a warning sign. */
export const LOW_SAVINGS_BADGE = `<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" style="overflow: visible"><g class="li-tremble">
  <ellipse cx="11" cy="20.1" rx="7" ry="2.3" fill="#C9922E"/><ellipse class="li-last" cx="11" cy="18.8" rx="7" ry="2.3" fill="#F2C46B" stroke="#B9822A" stroke-width=".8"/>
  <g class="li-slide" style="animation-delay: 1.2s"><ellipse cx="11" cy="16.2" rx="7" ry="2.3" fill="#F2C46B" stroke="#B9822A" stroke-width=".8"/></g>
  <g class="li-slide" style="animation-delay: .6s"><ellipse cx="11" cy="13.6" rx="7" ry="2.3" fill="#F2C46B" stroke="#B9822A" stroke-width=".8"/></g>
  <g class="li-slide"><ellipse cx="11" cy="11" rx="7" ry="2.3" fill="#F2C46B" stroke="#B9822A" stroke-width=".8"/><text x="11" y="12.6" font-size="4.4" font-weight="900" fill="#9A6A1E" text-anchor="middle" font-family="inherit">£</text></g>
</g></svg>`;

export const WARNING_SIGN = `<svg class="li-warn" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 L22.5 20.5 H1.5 Z" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/><path d="M12 9 V14" stroke="#2A1A05" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.5" fill="#2A1A05"/></svg>`;
