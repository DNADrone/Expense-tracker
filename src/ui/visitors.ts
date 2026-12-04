// Visitors: tiny animals that turn up now and then (cute normally, spooky in alarm mode). Tap one to shoo it.
// Generated from the design mockups' artwork. Fixed markup and numbers only; no user text goes into it.

import type { App } from './app.js';

export interface Spots { groundBottom: string; perchTop: string; crawlTop: string; walkTop: string; catLeft: string; flyTop: string; spiderLeft: string; skyTop: string; scuttleTop: string; floatTop: string; bug: string; rim: string; thread: string; ratFur: string; wingFold: string; }

type Art = (p: Spots) => string;

/** A little speech bubble that pops up while the animal pauses. Fixed text only. */
const say = (x: number, y: number, w: number, text: string, color: string, cls = '') =>
  `<g class="cr-say${cls ? ' ' + cls : ''}"><rect x="${x}" y="${y}" width="${w}" height="16" rx="8" fill="#FFFFFF" stroke="#E6DACE" stroke-width="1"/><path d="M${x + 6} ${y + 15} L${x + 2} ${y + 21} L${x + 12} ${y + 15} Z" fill="#FFFFFF"/><text x="${x + w / 2}" y="${y + 11.5}" font-size="9" font-weight="800" fill="${color}" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${text}</text></g>`;

export const CUTE: Record<string, Art> = {
  mouse: (p) => `  <div style="position: absolute; left: 0; right: 0; bottom: ${p.groundBottom}; height: 30px">
    <button type="button" class="cr-btn cr-mouse" aria-label="A little mouse. Tap to shoo it" data-shoo="" style="top: auto; bottom: 0">
      <svg class="cr-run" width="48" height="30" viewBox="0 0 48 30" aria-hidden="true" style="overflow: visible">
        ${say(24, -22, 42, 'squeak!', '#B4566A')}
        <path class="cr-tail" d="M10 21 C0 24 -2 14 4 9" fill="none" stroke="#D9A8A8" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="22" cy="20" rx="14" ry="8.5" fill="#A89C93"/>
        <g class="cr-head"><circle cx="33" cy="15" r="6.5" fill="#A89C93"/><circle cx="31" cy="8" r="4.6" fill="#C9BCB2"/><circle cx="31" cy="8" r="2.6" fill="#F2B8C0"/><circle cx="36" cy="13.5" r="1.4" fill="#1E1A18"/><circle cx="40.5" cy="16.5" r="1.7" fill="#F28B9B"/><path d="M39 17 L46 15 M39 18 L46 19.5" stroke="#6E6258" stroke-width=".7"/></g>
        <circle cx="16" cy="28" r="2" fill="#8E8279"/><circle cx="28" cy="28" r="2" fill="#8E8279"/>
      </svg>
    </button>
  </div>
`,
  bird: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.perchTop}; height: 60px">
    <button type="button" class="cr-btn cr-bird" aria-label="A sparrow. Tap to shoo it" data-shoo="">
      <svg class="cr-peck" width="44" height="36" viewBox="0 0 44 36" aria-hidden="true" style="overflow: visible">
        ${say(20, -20, 36, 'tweet!', '#B07A2A')}
        <path d="M30 20 L42 16 L40 24 Z" fill="#7A5838"/>
        <ellipse cx="22" cy="21" rx="12" ry="9" fill="#9B7350"/>
        <ellipse cx="21" cy="24" rx="8" ry="5.5" fill="#EAD9C3"/>
        <circle cx="12" cy="13" r="7" fill="#8A6444"/><circle cx="12" cy="11" r="4.5" fill="#6E4B30"/>
        <circle cx="9.5" cy="12.5" r="1.4" fill="#1E1A18"/><path d="M5 14 L1 15.5 L5 16.5 Z" fill="#E3A33A"/>
        <g class="cr-open"><path class="cr-flap" d="M18 18 C24 4 34 4 36 10 C30 12 26 16 22 20 Z" fill="#6E4B30"/></g>
        <g class="cr-fold"><path d="M18 19 C24 15 31 16 34 20 C28 23 22 23 18 21 Z" fill="#6E4B30"/></g>
        <path d="M18 30 V34 M24 30 V34" stroke="#C9922E" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    </button>
  </div>
`,
  cat: (p) => `  <div style="position: absolute; left: ${p.catLeft}; bottom: ${p.groundBottom}; width: 74px; height: 48px; overflow: hidden">
    <button type="button" class="cr-btn cr-peek" aria-label="A cat peeking over the menu. Tap to shoo it" data-shoo="" style="width: 74px; height: 48px">
      <svg width="74" height="48" viewBox="0 0 74 48" aria-hidden="true">
        <path class="cr-ear" d="M14 22 L18 4 L30 16 Z" fill="#E8913C"/>
        <path class="cr-ear" d="M60 22 L56 4 L44 16 Z" fill="#E8913C" style="animation-delay: .3s"/>
        <path d="M18 8 L22 18 L27 15 Z M56 8 L52 18 L47 15 Z" fill="#F7C0A6"/>
        <ellipse cx="37" cy="34" rx="26" ry="22" fill="#F0A14F"/>
        <path d="M28 14 L31 22 M37 12 V21 M46 14 L43 22" stroke="#D0782A" stroke-width="2.5" stroke-linecap="round"/>
        <g class="cr-eye"><ellipse cx="27" cy="31" rx="4" ry="5" fill="#2A211A"/><circle cx="28.3" cy="29.3" r="1.3" fill="#FFFFFF"/></g>
        <g class="cr-eye"><ellipse cx="47" cy="31" rx="4" ry="5" fill="#2A211A"/><circle cx="48.3" cy="29.3" r="1.3" fill="#FFFFFF"/></g>
        <path d="M35 37 L39 37 L37 39.5 Z" fill="#E86A7A"/>
        <path d="M22 38 L10 36 M22 40 L10 42 M52 38 L64 36 M52 40 L64 42" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity=".8"/>
        <path d="M68 48 C68 42 62 40 58 44" fill="#F0A14F"/>
        <g class="cr-paw"><path d="M4 50 C2 42 10 38 16 43 L17 50 Z" fill="#F0A14F"/><path d="M7 42 V45 M10.5 41 V44 M14 42 V45" stroke="#D0782A" stroke-width="1" stroke-linecap="round"/></g>
      </svg>
    </button>
  </div>
`,
  snail: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.crawlTop}; height: 22px">
    <div class="cr-snail" style="position: absolute; left: 0; top: 0">
      <svg width="140" height="22" viewBox="0 0 140 22" aria-hidden="true" style="position: absolute; left: 30px; top: 0; pointer-events: none"><rect class="cr-trail" x="0" y="19" width="104" height="2" rx="1" fill="#BFE8FF" opacity=".6"/></svg>
      <button type="button" class="cr-btn" aria-label="A snail. Tap to shoo it" data-shoo="">
        <svg class="cr-inch" width="38" height="22" viewBox="0 0 38 22" aria-hidden="true">
          <path d="M2 20 C2 16 6 15 10 15 H32 C36 15 37 18 36 20 Z" fill="#D8C29A"/>
          <g class="cr-stalk"><path d="M6 15 L3 6 M9 15 L9 5" stroke="#C9AE84" stroke-width="1.6" stroke-linecap="round"/><circle cx="3" cy="5.5" r="1.6" fill="#2A211A"/><circle cx="9" cy="4.5" r="1.6" fill="#2A211A"/></g>
          <circle cx="23" cy="11" r="9" fill="#C2783E"/><path d="M23 11 m-5 0 a5 5 0 1 1 5 5 a3 3 0 1 1 -3 -3" fill="none" stroke="#8E4E22" stroke-width="1.6"/>
        </svg>
      </button>
    </div>
  </div>
`,
  ladybird: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.walkTop}; height: 20px">
    <button type="button" class="cr-btn cr-lady" aria-label="A ladybird. Tap to shoo it" data-shoo="">
      <svg class="cr-wiggle" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style="overflow: visible">
        <g class="cr-lwing"><ellipse cx="3" cy="13" rx="5" ry="8" fill="#E6F4FF" stroke="#9CC9E0" stroke-width=".6" opacity=".85" transform="rotate(25 3 13)"/><ellipse cx="17" cy="13" rx="5" ry="8" fill="#E6F4FF" stroke="#9CC9E0" stroke-width=".6" opacity=".85" transform="rotate(-25 17 13)"/></g>
        <g class="cr-legs"><path d="M4 7 L1 5 M4 10 L0.5 10 M4 13 L1 15 M16 7 L19 5 M16 10 L19.5 10 M16 13 L19 15" stroke="#1E1A18" stroke-width="1.2" stroke-linecap="round"/></g>
        <circle cx="10" cy="4" r="3" fill="#1E1A18"/>
        <path class="cr-shellL" d="M10 5 C4 5 3 9 3 12 C3 16 6 18 10 18 Z" fill="#E0322A"/>
        <path class="cr-shellR" d="M10 5 C16 5 17 9 17 12 C17 16 14 18 10 18 Z" fill="#E0322A"/>
        <path d="M10 5 V18" stroke="#1E1A18" stroke-width="1"/>
        <circle cx="6.5" cy="10" r="1.5" fill="#1E1A18"/><circle cx="13.5" cy="10" r="1.5" fill="#1E1A18"/><circle cx="7" cy="14.5" r="1.2" fill="#1E1A18"/><circle cx="13" cy="14.5" r="1.2" fill="#1E1A18"/>
      </svg>
    </button>
  </div>
`,
  butterfly: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.flyTop}; height: 200px">
    <button type="button" class="cr-btn cr-bfly" aria-label="A butterfly. Tap to shoo it" data-shoo="">
      <svg class="cr-flutter" width="36" height="30" viewBox="0 0 36 30" aria-hidden="true" style="overflow: visible">
        <path class="cr-twk" d="M-4 22 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z" fill="#FFD36B"/>
        <path class="cr-twk" style="animation-delay: .35s" d="M-14 14 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1z" fill="#FFE7A3"/>
        <path class="cr-twk" style="animation-delay: .7s" d="M-8 6 l.8 2 2 .8 -2 .8 -.8 2 -.8 -2 -2 -.8 2 -.8z" fill="#FFD36B"/>
        <g class="cr-bwingL"><path d="M17 15 C10 0 0 2 2 10 C3 14 8 15 17 15 Z" fill="#F08A3C"/><path d="M17 16 C9 16 4 22 7 26 C10 29 15 24 17 16 Z" fill="#F5B942"/><circle cx="7" cy="8" r="2" fill="#FFFFFF" opacity=".8"/></g>
        <g class="cr-bwingR"><path d="M19 15 C26 0 36 2 34 10 C33 14 28 15 19 15 Z" fill="#F08A3C"/><path d="M19 16 C27 16 32 22 29 26 C26 29 21 24 19 16 Z" fill="#F5B942"/><circle cx="29" cy="8" r="2" fill="#FFFFFF" opacity=".8"/></g>
        <path d="M18 8 V24" stroke="#2A211A" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M18 8 C16 4 14 3 12 3 M18 8 C20 4 22 3 24 3" fill="none" stroke="#2A211A" stroke-width=".9" stroke-linecap="round"/>
      </svg>
    </button>
  </div>
`,
  frog: (p) => `  <div style="position: absolute; left: 0; right: 0; bottom: ${p.groundBottom}; height: 80px">
    <button type="button" class="cr-btn cr-frog" aria-label="A frog hopping along. Tap to shoo it" data-shoo="" style="top: auto; bottom: 0">
      <svg width="42" height="32" viewBox="0 0 42 32" aria-hidden="true" style="overflow: visible">
        ${say(22, -22, 40, 'ribbit', '#2F6B3F', 'cr-say-frog')}
        <path d="M6 30 C2 30 2 24 8 22 L14 24 Z M36 30 C40 30 40 24 34 22 L28 24 Z" fill="#3E8F5A"/>
        <ellipse cx="21" cy="20" rx="15" ry="10" fill="#5AA872"/>
        <ellipse class="cr-throat" cx="21" cy="25" rx="6" ry="3" fill="#CDEBC0"/>
        <circle cx="12" cy="10" r="5.5" fill="#5AA872"/><circle cx="30" cy="10" r="5.5" fill="#5AA872"/>
        <circle cx="12" cy="9.5" r="3.2" fill="#FFFFFF"/><circle cx="30" cy="9.5" r="3.2" fill="#FFFFFF"/>
        <circle cx="12.6" cy="10" r="1.7" fill="#1E1A18"/><circle cx="30.6" cy="10" r="1.7" fill="#1E1A18"/>
        <path d="M14 21 C18 24 24 24 28 21" fill="none" stroke="#2F6B3F" stroke-width="1.4" stroke-linecap="round"/>
        <circle cx="9" cy="19" r="1.6" fill="#F2A7A7" opacity=".8"/><circle cx="33" cy="19" r="1.6" fill="#F2A7A7" opacity=".8"/>
      </svg>
    </button>
  </div>
`,
  bee: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.flyTop}; height: 200px">
    <button type="button" class="cr-btn cr-bee" aria-label="A bumblebee. Tap to shoo it" data-shoo="">
      <svg class="cr-buzz" width="44" height="30" viewBox="0 0 44 30" aria-hidden="true" style="overflow: visible">
        <g class="cr-beewing"><ellipse cx="17" cy="7" rx="6" ry="8" fill="#DDF3FF" stroke="#9CC9E0" stroke-width=".8" transform="rotate(-20 17 7)"/><ellipse cx="25" cy="6" rx="6" ry="8" fill="#DDF3FF" stroke="#9CC9E0" stroke-width=".8" transform="rotate(20 25 6)"/></g>
        <ellipse cx="22" cy="18" rx="12" ry="9" fill="#F5C33B"/>
        <path d="M17 10 C15 14 15 22 17 26 M23 9 C21 14 21 22 23 27 M29 11 C27 15 27 21 29 25" fill="none" stroke="#2A211A" stroke-width="3"/>
        <circle cx="10" cy="17" r="5" fill="#2A211A"/><circle cx="8.6" cy="16" r="1.2" fill="#FFFFFF"/>
        <path d="M34 18 L38 18" stroke="#2A211A" stroke-width="1.6" stroke-linecap="round"/>
        <text class="cr-bzz" x="36" y="2" font-size="8" font-weight="700" fill="#8E8279" font-family="Inter, system-ui, sans-serif">bzz</text>
      </svg>
    </button>
  </div>
`,
  hedgehog: (p) => `  <div style="position: absolute; left: 0; right: 0; bottom: ${p.groundBottom}; height: 32px">
    <button type="button" class="cr-btn cr-hog" aria-label="A hedgehog. Tap to shoo it" data-shoo="" style="top: auto; bottom: 0">
      <svg width="46" height="32" viewBox="0 0 46 32" aria-hidden="true" style="overflow: visible">
        <g class="cr-gasp"><circle cx="40" cy="-4" r="7" fill="#FFFFFF" stroke="#E6DACE" stroke-width="1"/><text x="40" y="0" font-size="11" font-weight="900" fill="#C2570C" text-anchor="middle" font-family="Inter, system-ui, sans-serif">!</text></g>
        <g class="cr-hogwalk">
          <path d="M6 26 L4 18 L9 20 L8 11 L14 15 L16 6 L20 13 L24 5 L27 13 L32 7 L33 15 L38 12 L36 21 L40 22 L36 26 Z" fill="#7A5A3E"/>
          <ellipse cx="34" cy="22" rx="9" ry="6.5" fill="#E8C9A0"/>
          <circle cx="36" cy="20" r="1.4" fill="#1E1A18"/><circle cx="43" cy="22.5" r="1.8" fill="#1E1A18"/>
          <circle class="cr-bob" cx="14" cy="29" r="2.2" fill="#8C6A4C"/><circle class="cr-bob" cx="30" cy="29" r="2.2" fill="#8C6A4C"/>
        </g>
        <g class="cr-hogball">
          <circle cx="23" cy="18" r="12" fill="#7A5A3E"/>
          <path d="M23 5 L25 10 M33 9 L30 13 M36 18 L31 18 M33 27 L29 24 M14 27 L17 24 M10 18 L15 18 M13 9 L16 13" stroke="#5A3E26" stroke-width="2" stroke-linecap="round"/>
          <circle cx="23" cy="18" r="4" fill="#E8C9A0"/>
        </g>
      </svg>
    </button>
  </div>
`,
  squirrel: (p) => `  <div style="position: absolute; left: 0; right: 0; bottom: ${p.groundBottom}; height: 64px">
    <button type="button" class="cr-btn cr-squirrel" aria-label="A squirrel with an acorn. Tap to shoo it" data-shoo="" style="top: auto; bottom: 0">
      <svg width="46" height="44" viewBox="0 0 46 44" aria-hidden="true" style="overflow: visible">
        ${say(26, -20, 46, 'nom nom', '#8E4E22')}
        <path class="cr-flick" d="M14 38 C0 36 -2 18 8 10 C16 4 22 12 16 18 C12 22 18 30 20 36 Z" fill="#C2783E"/>
        <path d="M14 38 C4 34 4 20 10 15" fill="none" stroke="#E0A36A" stroke-width="2"/>
        <ellipse cx="26" cy="32" rx="9" ry="10" fill="#C2783E"/>
        <ellipse cx="28" cy="34" rx="5" ry="6.5" fill="#F2D2A8"/>
        <g class="cr-nibble">
          <circle cx="31" cy="18" r="7" fill="#C2783E"/>
          <path d="M27 13 L26 6 L31 11 Z" fill="#C2783E"/>
          <circle cx="33" cy="16.5" r="1.4" fill="#1E1A18"/><circle cx="37.6" cy="19.6" r="1.4" fill="#2A211A"/>
          <g transform="translate(34 24)"><ellipse cx="0" cy="3" rx="3.5" ry="4.2" fill="#B07A3E"/><path d="M-4 0 H4 Q4 -3 0 -3 Q-4 -3 -4 0 Z" fill="#6B4A2E"/></g>
        </g>
        <path d="M22 41 H28 M30 41 H35" stroke="#8E4E22" stroke-width="2.4" stroke-linecap="round"/>
      </svg>
    </button>
  </div>
`,
};

export const SPOOKY: Record<string, Art> = {
  spider: (p) => `  <div style="position: absolute; left: ${p.spiderLeft}; top: 0; width: 46px; height: 340px">
    <div class="cr-spider" style="position: absolute; left: 0; top: 0">
      <svg width="2" height="600" viewBox="0 0 2 600" aria-hidden="true" style="position: absolute; left: 22px; top: -600px; pointer-events: none"><rect width="1.2" height="600" fill="${p.thread}"/></svg>
      <button type="button" class="cr-btn cr-spin" aria-label="A spider dangling on a thread. Tap to shoo it" data-shoo="">
        <svg width="46" height="42" viewBox="0 0 46 42" aria-hidden="true">
          <g class="cr-legs" stroke="${p.bug}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 18 L8 10 L2 16 M18 21 L6 20 L1 26 M18 24 L7 29 L4 36 M19 26 L12 34 L12 41"/>
            <path d="M28 18 L38 10 L44 16 M28 21 L40 20 L45 26 M28 24 L39 29 L42 36 M27 26 L34 34 L34 41"/>
          </g>
          <ellipse cx="23" cy="28" rx="8.5" ry="10" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/>
          <circle cx="23" cy="15" r="5.5" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/>
          <g class="cr-sblink"><circle cx="21" cy="14" r="1.3" fill="#FF3B30"/><circle cx="25" cy="14" r="1.3" fill="#FF3B30"/><circle cx="19.5" cy="16.5" r=".8" fill="#FF3B30"/><circle cx="26.5" cy="16.5" r=".8" fill="#FF3B30"/></g>
          <path d="M20 30 L23 26 L26 30 L23 34 Z" fill="#B42318"/>
        </svg>
      </button>
    </div>
  </div>
`,
  bat: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.skyTop}; height: 280px">
    <button type="button" class="cr-btn cr-bat" aria-label="A bat swooping past. Tap to shoo it" data-shoo="">
      <svg class="cr-swoop" width="64" height="34" viewBox="0 0 64 34" aria-hidden="true">
        <g class="cr-batwing"><path d="M28 14 C20 2 8 2 1 10 C6 10 8 14 8 18 C12 15 16 16 18 20 C21 16 25 16 28 18 Z" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/></g>
        <g class="cr-batwing"><path d="M36 14 C44 2 56 2 63 10 C58 10 56 14 56 18 C52 15 48 16 46 20 C43 16 39 16 36 18 Z" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/></g>
        <ellipse cx="32" cy="18" rx="6" ry="8" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/>
        <path d="M27 12 L28 5 L31 10 Z M37 12 L36 5 L33 10 Z" fill="${p.bug}"/>
        <g class="cr-glow"><circle cx="29.8" cy="15" r="1.6" fill="#FFD84D"/><circle cx="34.2" cy="15" r="1.6" fill="#FFD84D"/></g>
        <path d="M30 21 L31 23.5 L32 21 L33 23.5 L34 21" fill="none" stroke="#FFFFFF" stroke-width=".9"/>
      </svg>
    </button>
  </div>
`,
  rat: (p) => `  <div style="position: absolute; left: 0; right: 0; bottom: ${p.groundBottom}; height: 32px">
    <button type="button" class="cr-btn cr-rat" aria-label="A rat scurrying past. Tap to shoo it" data-shoo="" style="top: auto; bottom: 0">
      <svg class="cr-run" width="62" height="32" viewBox="0 0 62 32" aria-hidden="true">
        <path class="cr-tail" d="M12 22 C0 26 -4 18 2 14 C6 11 4 6 0 6" fill="none" stroke="#C98C8C" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="28" cy="21" rx="17" ry="9.5" fill="${p.ratFur}" stroke="${p.rim}" stroke-width="1"/>
        <path d="M40 14 C48 12 56 16 60 20 C54 23 46 24 40 24 Z" fill="${p.ratFur}" stroke="${p.rim}" stroke-width="1"/>
        <circle cx="42" cy="12" r="4" fill="${p.ratFur}" stroke="${p.rim}" stroke-width="1"/><circle cx="42" cy="12" r="2" fill="#B97A7A"/>
        <circle class="cr-glow" cx="50" cy="17" r="1.6" fill="#FF3B30"/><circle cx="60" cy="20" r="1.4" fill="#E58E8E"/>
        <path d="M57 21 L62 19 M57 22 L62 24" stroke="#BDB3AC" stroke-width=".7"/>
        <path d="M52 22 L53 25 L54 22" fill="#FFFFFF"/>
        <circle cx="20" cy="30" r="2.2" fill="#3E3936"/><circle cx="36" cy="30" r="2.2" fill="#3E3936"/>
      </svg>
    </button>
  </div>
`,
  crow: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.perchTop}; height: 60px">
    <button type="button" class="cr-btn cr-bird" aria-label="A crow. Tap to shoo it" data-shoo="">
      <svg class="cr-peck" width="70" height="42" viewBox="0 0 70 42" aria-hidden="true" style="overflow: visible">
        <g class="cr-caw"><rect x="40" y="-20" width="34" height="18" rx="9" fill="#FFFFFF"/><path d="M44 -3 L40 4 L50 -3 Z" fill="#FFFFFF"/><text x="57" y="-7" font-size="10" font-weight="800" fill="#B42318" text-anchor="middle" font-family="Inter, system-ui, sans-serif">CAW!</text></g>
        <path d="M30 22 L46 16 L44 28 Z" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/>
        <ellipse cx="22" cy="24" rx="13" ry="10" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/>
        <circle cx="12" cy="14" r="7.5" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/>
        <circle cx="9.5" cy="12.5" r="1.8" fill="#FFD84D"/><circle cx="9.5" cy="12.5" r=".8" fill="#1E1A18"/>
        <path d="M5 14 L-4 16.5 L5 18 Z" fill="#7A7370"/>
        <g class="cr-open"><path class="cr-flap" d="M18 20 C24 2 38 2 40 10 C32 12 28 16 24 22 Z" fill="${p.bug}" stroke="${p.rim}" stroke-width="1"/></g>
        <g class="cr-fold"><path d="M18 21 C26 16 34 17 38 22 C30 26 24 26 18 23 Z" fill="${p.wingFold}"/></g>
        <path d="M18 33 V39 M25 33 V39" stroke="#7A7370" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    </button>
  </div>
`,
  roach: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.scuttleTop}; height: 220px">
    <button type="button" class="cr-btn cr-roach" aria-label="A cockroach scuttling across. Tap to shoo it" data-shoo="">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style="transform: rotate(-115deg)">
        <g class="cr-legs" stroke="#3B2414" stroke-width="1.4" stroke-linecap="round"><path d="M12 12 L5 7 M11 17 L3 17 M12 22 L5 27 M22 12 L29 7 M23 17 L31 17 M22 22 L29 27"/></g>
        <g class="cr-twitch"><path d="M15 6 C12 1 8 0 4 1 M19 6 C22 1 26 0 30 1" fill="none" stroke="#3B2414" stroke-width="1" stroke-linecap="round"/></g>
        <ellipse cx="17" cy="19" rx="7" ry="11" fill="#6B3A1E" stroke="${p.rim}" stroke-width=".8"/>
        <ellipse cx="17" cy="8" rx="4.5" ry="3.2" fill="#4A2814"/>
        <path d="M17 11 V29" stroke="#3B2414" stroke-width="1"/>
      </svg>
    </button>
  </div>
`,
  snake: (p) => `  <div style="position: absolute; left: 0; right: 0; bottom: ${p.groundBottom}; height: 30px">
    <button type="button" class="cr-btn cr-snake" aria-label="A snake slithering past. Tap to shoo it" data-shoo="" style="top: auto; bottom: 0">
      <svg width="120" height="30" viewBox="0 0 120 30" aria-hidden="true">
        <circle class="cr-seg" cx="104" cy="16" r="3" fill="#3F6B2A" style="animation-delay: -.45s"/>
        <circle class="cr-seg" cx="96" cy="16" r="4" fill="#4C7F33" style="animation-delay: -.4s"/>
        <circle class="cr-seg" cx="87" cy="16" r="5" fill="#3F6B2A" style="animation-delay: -.35s"/>
        <circle class="cr-seg" cx="77" cy="16" r="5.6" fill="#4C7F33" style="animation-delay: -.3s"/>
        <circle class="cr-seg" cx="67" cy="16" r="6" fill="#3F6B2A" style="animation-delay: -.25s"/>
        <circle class="cr-seg" cx="57" cy="16" r="6.2" fill="#4C7F33" style="animation-delay: -.2s"/>
        <circle class="cr-seg" cx="47" cy="16" r="6.2" fill="#3F6B2A" style="animation-delay: -.15s"/>
        <circle class="cr-seg" cx="37" cy="16" r="6" fill="#4C7F33" style="animation-delay: -.1s"/>
        <circle class="cr-seg" cx="28" cy="16" r="5.8" fill="#3F6B2A" style="animation-delay: -.05s"/>
        <g class="cr-seg">
          <path class="cr-tongue" d="M4 16 H-4 L-7 13 M-4 16 L-7 19" fill="none" stroke="#E0322A" stroke-width="1.4" stroke-linecap="round"/>
          <ellipse cx="15" cy="16" rx="11" ry="7.5" fill="#4C7F33" stroke="${p.rim}" stroke-width=".8"/>
          <circle cx="11" cy="13" r="2.2" fill="#FFD84D"/><rect x="10.5" y="11.4" width="1" height="3.2" fill="#1E1A18"/>
          <circle cx="11" cy="19" r="2.2" fill="#FFD84D"/><rect x="10.5" y="17.4" width="1" height="3.2" fill="#1E1A18"/>
        </g>
      </svg>
    </button>
  </div>
`,
  ghost: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.floatTop}; height: 320px">
    <button type="button" class="cr-btn cr-ghost" aria-label="A little ghost. Tap to shoo it" data-shoo="">
      <svg class="cr-breathe" width="70" height="62" viewBox="0 0 70 62" aria-hidden="true" style="overflow: visible">
        <g class="cr-boo"><rect x="38" y="-16" width="34" height="18" rx="9" fill="#FFFFFF"/><path d="M42 1 L38 8 L48 1 Z" fill="#FFFFFF"/><text x="55" y="-3" font-size="10" font-weight="800" fill="#6D28D9" text-anchor="middle" font-family="Inter, system-ui, sans-serif">BOO!</text></g>
        <g class="cr-wobble">
          <path d="M4 58 V24 C4 8 14 2 22 2 C30 2 40 8 40 24 V58 L34 52 L28 58 L22 52 L16 58 L10 52 Z" fill="#F7F5FF" opacity=".92" stroke="#C9C2E8" stroke-width="1"/>
          <g class="cr-gblink"><ellipse cx="15" cy="24" rx="3.2" ry="4.5" fill="#2A211A"/><ellipse cx="29" cy="24" rx="3.2" ry="4.5" fill="#2A211A"/></g>
          <ellipse cx="22" cy="36" rx="4" ry="5" fill="#2A211A"/>
        </g>
      </svg>
    </button>
  </div>
`,
  wasp: (p) => `  <div style="position: absolute; left: 0; right: 0; top: ${p.skyTop}; height: 240px">
    <button type="button" class="cr-btn cr-wasp" aria-label="An angry wasp. Tap to shoo it" data-shoo="">
      <svg class="cr-angry" width="48" height="30" viewBox="0 0 48 30" aria-hidden="true">
        <g class="cr-beewing"><ellipse cx="22" cy="6" rx="5" ry="8" fill="#E6F4FF" stroke="#9CC9E0" stroke-width=".8" transform="rotate(-25 22 6)"/><ellipse cx="28" cy="6" rx="5" ry="8" fill="#E6F4FF" stroke="#9CC9E0" stroke-width=".8" transform="rotate(25 28 6)"/></g>
        <path d="M26 14 C36 12 44 16 44 18 C44 20 36 24 26 22 Z" fill="#F2B90F"/>
        <path d="M31 13 V23 M37 14 V22" stroke="#1E1A18" stroke-width="2.6"/>
        <path d="M44 18 L48 18" stroke="#1E1A18" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="21" cy="18" rx="5" ry="4" fill="#1E1A18"/>
        <circle cx="11" cy="17" r="6" fill="#F2B90F"/>
        <path d="M6 13 L11 15.5 M15 13 L11 15.5" stroke="#1E1A18" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="8.5" cy="17" r="1.5" fill="#B42318"/><circle cx="13" cy="17" r="1.5" fill="#B42318"/>
        <path d="M9 4 C8 8 9 11 10 12 M13 4 C14 8 13 11 12 12" fill="none" stroke="#1E1A18" stroke-width=".9"/>
      </svg>
    </button>
  </div>
`,
  blackcat: (p) => `  <div style="position: absolute; left: ${p.catLeft}; bottom: ${p.groundBottom}; width: 110px; height: 70px; overflow: hidden">
    <button type="button" class="cr-btn cr-peek" aria-label="A hissing black cat. Tap to shoo it" data-shoo="" style="top: 22px; width: 110px; height: 48px">
      <svg width="110" height="48" viewBox="0 0 110 48" aria-hidden="true" style="overflow: visible">
        <g class="cr-hiss"><rect x="70" y="-20" width="38" height="18" rx="9" fill="#FFFFFF"/><path d="M74 -3 L70 4 L80 -3 Z" fill="#FFFFFF"/><text x="89" y="-7" font-size="10" font-weight="800" fill="#B42318" text-anchor="middle" font-family="Inter, system-ui, sans-serif">HSSS!</text></g>
        <path class="cr-ear" d="M14 22 L16 2 L30 16 Z" fill="#1E1A18" stroke="${p.rim}" stroke-width="1"/>
        <path class="cr-ear" d="M60 22 L58 2 L44 16 Z" fill="#1E1A18" stroke="${p.rim}" stroke-width="1" style="animation-delay: .3s"/>
        <ellipse cx="37" cy="34" rx="26" ry="22" fill="#1E1A18" stroke="${p.rim}" stroke-width="1"/>
        <g class="cr-glow">
          <path d="M21 30 C24 25 31 25 33 30 C31 35 24 35 21 30 Z" fill="#F7D33B"/>
          <path d="M41 30 C43 25 50 25 53 30 C50 35 43 35 41 30 Z" fill="#F7D33B"/>
          <ellipse cx="27" cy="30" rx="1.2" ry="4" fill="#1E1A18"/><ellipse cx="47" cy="30" rx="1.2" ry="4" fill="#1E1A18"/>
        </g>
        <path d="M31 40 C34 44 40 44 43 40" fill="none" stroke="#E86A7A" stroke-width="1.6"/>
        <path d="M34 40 L35 43 L36 40 M38 40 L39 43 L40 40" fill="#FFFFFF"/>
        <path d="M22 39 L8 36 M22 41 L8 44 M52 39 L66 36 M52 41 L66 44" stroke="#FFFFFF" stroke-width=".8" opacity=".7"/>
      </svg>
    </button>
  </div>
`,
};

export const DURATION: Record<string, number> = {mouse: 4700, bird: 5500, cat: 4500, snail: 9100, ladybird: 6600, spider: 6500, bat: 3900, rat: 3900, crow: 5500, roach: 3700, butterfly: 7100, frog: 6600, bee: 5600, hedgehog: 6300, squirrel: 6500, snake: 7100, ghost: 6100, wasp: 4500, blackcat: 4500};

const LABEL: Record<string, string> = {
  mouse: 'mouse', bird: 'sparrow', cat: 'cat', snail: 'snail', ladybird: 'ladybird', butterfly: 'butterfly', frog: 'frog', bee: 'bumblebee', hedgehog: 'hedgehog', squirrel: 'squirrel',
  spider: 'spider', bat: 'bat', rat: 'rat', crow: 'crow', roach: 'cockroach', snake: 'snake', ghost: 'ghost', wasp: 'wasp', blackcat: 'black cat',
};

// Where a visitor lives. card: on the edge of a card, so its layer sits at that card's place on the page, scrolls with
// it and goes when the screen changes. page: flies or crawls over the page, so its layer scrolls with the page and
// follows to the next screen. nav: walks along the bottom bar, which never scrolls, so its layer is fixed.
type Kind = 'card' | 'page' | 'nav';
const KIND: Record<string, Kind> = {
  snail: 'card', ladybird: 'card', bird: 'card', crow: 'card',
  mouse: 'nav', cat: 'nav', frog: 'nav', hedgehog: 'nav', squirrel: 'nav', rat: 'nav', snake: 'nav', blackcat: 'nav',
};
/** Room above a card's top edge inside a card layer (the sparrow perches 60px tall). */
const CARD_PAD = 70;

let layer: HTMLElement | null = null;
let anchor: { kind: Kind; cardIndex: number } | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let nextTimer: ReturnType<typeof setTimeout> | null = null;
let last = '';

/** Cards whose top edge is on screen, with their index among all cards. */
function visibleCards() {
  return [...document.querySelectorAll<HTMLElement>('#app .card')].map((c, i) => ({ i, r: c.getBoundingClientRect() })).filter(({ r }) => r.top > 70 && r.top < innerHeight - 200);
}

/** onCard: the visitor's layer starts CARD_PAD above its card, so card spots are measured from there. */
function spots(dark: boolean, onCard: boolean): Spots {
  const cards = visibleCards().map(({ r }) => r);
  const a = onCard ? CARD_PAD : cards[0]?.top ?? 140, b = onCard ? CARD_PAD : cards[1]?.top ?? Math.min(innerHeight - 220, a + 220);
  const hasNav = !!document.querySelector('#app .nav');
  const H = innerHeight;
  return {
    groundBottom: hasNav ? 'calc(68px + env(safe-area-inset-bottom))' : 'env(safe-area-inset-bottom)',
    perchTop: `${Math.round(a - 60)}px`, crawlTop: `${Math.round(a - 22)}px`, walkTop: `${Math.round(b - 20)}px`,
    catLeft: '40px', spiderLeft: 'calc(100% - 90px)',
    flyTop: `${Math.round(H * 0.18)}px`, skyTop: `${Math.round(H * 0.17)}px`, scuttleTop: `${Math.round(H * 0.62)}px`, floatTop: `${Math.round(H * 0.45)}px`,
    bug: '#1E1A18', rim: dark ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)', thread: dark ? 'rgba(255,255,255,.6)' : 'rgba(40,30,25,.55)', ratFur: '#5A524D', wingFold: '#3A3431',
  };
}

/** Tapped: the animal squashes, leaps away and leaves a puff of dust, then the layer goes. */
function shoo(el: HTMLElement, btn: HTMLElement) {
  if (el.classList.contains('cr-shoo')) return;
  const box = el.getBoundingClientRect(), r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2 - box.left, y = r.top + r.height / 2 - box.top;
  const stage = el.firstElementChild as HTMLElement | null;
  if (stage) { const sr = stage.getBoundingClientRect(); stage.style.transformOrigin = `${r.left + r.width / 2 - sr.left}px ${r.top + r.height / 2 - sr.top}px`; }
  const puff = document.createElement('div');
  puff.className = 'cr-puff';
  puff.style.left = `${x}px`;
  puff.style.top = `${y}px`;
  for (let i = 0; i < 7; i++) {
    const d = document.createElement('i');
    d.style.setProperty('--a', `${i * 51 + 10}deg`);
    puff.append(d);
  }
  el.append(puff);
  el.classList.add('cr-shoo');
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideVisitor, 600);
}

export function hideVisitor() {
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = null;
  layer?.remove();
  layer = null;
  anchor = null;
}

function placeOnCard(el: HTMLElement, card: Element) {
  const top = card.getBoundingClientRect().top + scrollY - CARD_PAD;
  el.style.top = `${Math.round(top)}px`;
  el.style.height = `${CARD_PAD + 26}px`;
}

/** After every redraw: card visitors follow their card (or leave with the screen); page visitors come along to a new screen. */
function afterRender(pathChanged: boolean) {
  if (!layer || !anchor) return;
  if (anchor.kind === 'card') {
    const card = pathChanged ? null : document.querySelectorAll('#app .card')[anchor.cardIndex];
    if (card) placeOnCard(layer, card); else hideVisitor();
  } else if (anchor.kind === 'page' && pathChanged) {
    layer.style.top = `${Math.round(scrollY)}px`;
  }
}
addEventListener('et:rendered', (e) => afterRender(!!(e as CustomEvent<{ pathChanged: boolean }>).detail?.pathChanged));

/** Show one visitor now. name: a specific animal, or a random one for the current mode. */
export function showVisitor(app: App, name?: string): boolean {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  hideVisitor();
  const spooky = document.body.classList.contains('alarm-on');
  const set = spooky ? SPOOKY : CUTE;
  const names = Object.keys(set);
  let pick = name && (CUTE[name] || SPOOKY[name]) ? name : names[Math.floor(Math.random() * names.length)];
  if (!name && pick === last) pick = names[(names.indexOf(pick) + 1) % names.length];
  last = pick;
  let kind: Kind = KIND[pick] ?? 'page';
  const vis = visibleCards();
  const target = kind === 'card' ? (pick === 'ladybird' ? vis[1] ?? vis[0] : vis[0]) : undefined;
  if (kind === 'card' && !target) kind = 'page';
  const art = (CUTE[pick] || SPOOKY[pick])(spots(document.documentElement.dataset.theme === 'dark', kind === 'card'));
  const el = document.createElement('div');
  el.className = kind === 'nav' ? 'cr-layer' : 'cr-layer cr-abs';
  if (kind === 'card') placeOnCard(el, document.querySelectorAll('#app .card')[target!.i]);
  else if (kind === 'page') { el.style.top = `${Math.round(scrollY)}px`; el.style.height = `${innerHeight}px`; }
  el.setAttribute('aria-live', 'polite');
  const tpl = document.createElement('template');
  tpl.innerHTML = art;
  el.append(tpl.content);
  el.querySelectorAll('[data-shoo]').forEach((b) => {
    b.setAttribute('aria-label', `A ${LABEL[pick] ?? 'little animal'} visiting. Tap to shoo it`);
    b.addEventListener('click', (e) => { e.stopPropagation(); shoo(el, b as HTMLElement); });
  });
  document.body.appendChild(el);
  layer = el;
  anchor = { kind, cardIndex: target?.i ?? -1 };
  hideTimer = setTimeout(hideVisitor, DURATION[pick] ?? 6000);
  void app;
  return true;
}

/** Wait between visitors for each "How often" setting: [first after opening or a change, then min, then max], in ms. */
const GAPS: Record<string, [number, number, number]> = {
  rare: [60_000, 300_000, 600_000],
  sometimes: [20_000, 120_000, 240_000],
  often: [8_000, 45_000, 90_000],
  lots: [4_000, 20_000, 40_000],
};
let reschedule: (() => void) | null = null;

/** Call after the visitor settings change, so a new "How often" takes effect straight away. */
export function visitorsChanged() { reschedule?.(); }

/** Random visitors while the app is open, as often as Appearance › Little visitors › How often says. */
export function startVisitors(app: App) {
  const gaps = () => GAPS[app.repo.prefs.visitorFreq] ?? GAPS.sometimes;
  const schedule = (ms: number) => { if (nextTimer) clearTimeout(nextTimer); nextTimer = setTimeout(tick, ms); };
  const tick = () => {
    const busy = document.hidden || navigator.webdriver || !!document.querySelector('.sheet-backdrop, .receipt-wrap, .cb-wrap') || app.route.name === 'add' || app.route.name === 'edit';
    if (!app.repo.prefs.visitors || busy) { schedule(Math.min(30_000, gaps()[1])); return; }
    showVisitor(app);
    const [, lo, hi] = gaps();
    schedule(lo + Math.random() * (hi - lo));
  };
  reschedule = () => { const [first] = gaps(); schedule(first + Math.random() * first); };
  reschedule();
}
