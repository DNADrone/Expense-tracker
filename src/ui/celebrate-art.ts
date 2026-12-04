// Generated from the design mockups (FunIncomeShow / FunExpenseShow) by a script: fixed artwork with
// holes filled from a lookup V(name). Only numbers, app-formatted money and category text go into the holes,
// and text is escaped by the caller.

export type Lookup = (name: string) => unknown;

export const incomeArt = (V: Lookup): string => `
<div class="cbi-sunin" aria-hidden="true" style="position: absolute; left: ${V('fx.sunX')}; top: ${V('fx.sunY')}; width: 460px; height: 460px; pointer-events: none">
    <svg width="460" height="460" viewBox="0 0 460 460"><defs><radialGradient id="sunfade"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".34"/><stop offset=".7" stop-color="#FFFFFF" stop-opacity=".08"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>
    <g class="cb-sunspin"><path d="M230 230 L470 230 L464 284 Z M230 230 L438 350 L406 394 Z M230 230 L350 438 L300 460 Z M230 230 L230 470 L176 464 Z M230 230 L110 438 L66 406 Z M230 230 L22 350 L0 300 Z M230 230 L-10 230 L-4 176 Z M230 230 L22 110 L54 66 Z M230 230 L110 22 L160 0 Z M230 230 L230 -10 L284 -4 Z M230 230 L350 22 L394 54 Z M230 230 L438 110 L460 160 Z" fill="url(#sunfade)"/></g>
    <circle cx="230" cy="230" r="120" fill="url(#sunfade)"/></svg>
  </div>
  ${V('isPacket') ? `
  <div class="cbi-rise" style="position: absolute; left: 55px; top: 316px; width: 280px; height: 180px">
    <div class="cbi-shake" style="position: absolute; inset: 0; perspective: 600px">
      <div style="position: absolute; inset: 0; border-radius: 8px; background: ${V('env.back')}"></div>
      <div class="cbi-bill" aria-hidden="true" style="--to: translate(-112px, -150px) rotate(-18deg); position: absolute; left: 70px; top: 20px; width: 130px; height: 64px; border-radius: 6px; background: ${V('V.billBg')}; border: 2px solid ${V('V.billEdge')}; z-index: 2; display: flex; align-items: center; justify-content: center; font-weight: 700; color: ${V('V.billEdge')}; font-size: 18px">£</div>
      <div class="cbi-bill" aria-hidden="true" style="--to: translate(118px, -132px) rotate(16deg); position: absolute; left: 80px; top: 24px; width: 130px; height: 64px; border-radius: 6px; background: ${V('V.billBg')}; border: 2px solid ${V('V.billEdge')}; z-index: 2; display: flex; align-items: center; justify-content: center; font-weight: 700; color: ${V('V.billEdge')}; font-size: 18px; animation-delay: .15s">£</div>
      <div class="cbi-bill" aria-hidden="true" style="--to: translate(-40px, -214px) rotate(-8deg); position: absolute; left: 80px; top: 24px; width: 130px; height: 64px; border-radius: 6px; background: ${V('V.billBg')}; border: 2px solid ${V('V.billEdge')}; z-index: 2; display: flex; align-items: center; justify-content: center; font-weight: 700; color: ${V('V.billEdge')}; font-size: 18px; animation-delay: .3s">£</div>
      <div class="cbi-bill" aria-hidden="true" style="--to: translate(60px, -230px) rotate(12deg); position: absolute; left: 80px; top: 24px; width: 130px; height: 64px; border-radius: 6px; background: ${V('V.billBg')}; border: 2px solid ${V('V.billEdge')}; z-index: 2; display: flex; align-items: center; justify-content: center; font-weight: 700; color: ${V('V.billEdge')}; font-size: 18px; animation-delay: .45s">£</div>
      <div class="cbi-note" style="position: absolute; left: 16px; right: 16px; top: 12px; height: 160px; z-index: 3; background: ${V('paper')}; color: #2A211A; border-radius: 4px; box-shadow: 0 4px 10px rgba(0,0,0,.18); font-family: 'IBM Plex Mono', ui-monospace, monospace; padding: 12px 14px; box-sizing: border-box">
        <div style="display: flex; justify-content: space-between; font-size: 10px; letter-spacing: .12em; color: #6E6258"><span>${V('V.slip')}</span><span>18 MAR 2027</span></div>
        <div style="margin-top: 8px; font-size: 13px">${V('D.what')}</div>
        <div style="margin-top: 2px; font-size: 28px; font-weight: 600; letter-spacing: -0.02em">${V('D.amount')}</div>
        <div class="cbi-stamp" style="position: absolute; right: 12px; top: 40px; border: 3px solid ${V('V.stampInk')}; color: ${V('V.stampInk')}; border-radius: 8px; padding: 3px 8px; font-family: Inter, system-ui, sans-serif; font-size: 15px; font-weight: 800; letter-spacing: .08em; background: rgba(255,255,255,.4)">${V('V.stamp')}</div>
      </div>
      <svg width="280" height="180" viewBox="0 0 280 180" aria-hidden="true" style="position: absolute; inset: 0; z-index: 5">
        <path d="M0 52 L140 120 L280 52 V172 Q280 180 272 180 H8 Q0 180 0 172 Z" fill="${V('env.front')}"/>
        <path d="M0 180 L118 104 M280 180 L162 104" stroke="${V('env.fold')}" stroke-width="2"/>
        <circle cx="140" cy="146" r="13" fill="${V('env.seal')}"/><text x="140" y="151" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>
      </svg>
      <div class="cbi-flap" style="position: absolute; left: 0; right: 0; top: 0; height: 110px; z-index: 6">
        <svg width="280" height="110" viewBox="0 0 280 110" aria-hidden="true" style="display: block"><path d="M0 0 H280 L148 104 Q140 110 132 104 Z" fill="${V('env.flap')}"/></svg>
      </div>
    </div>
  </div>
  <p class="cbi-head" role="status" style="position: absolute; left: 0; right: 0; top: 58px; margin: 0; text-align: center; color: #FFFFFF; font-size: 30px; font-weight: 800; letter-spacing: -0.02em; animation-delay: 1.9s; text-shadow: 0 2px 12px rgba(0,0,0,.25)">${V('V.headline')}<span style="display: block; font-size: 14px; font-weight: 500; opacity: .85; margin-top: 2px">${V('D.line')}</span></p>
  ` : ''}
  ${V('isJar') ? `
  <p class="cbi-head" role="status" style="animation-delay: .9s; text-shadow: 0 2px 12px rgba(0,0,0,.25); position: absolute; left: 0; right: 0; top: 56px; margin: 0; text-align: center; color: #FFFFFF; font-size: 34px; font-weight: 800; letter-spacing: -0.02em">${V('D.amountShort')}<span style="display: block; font-size: 14px; font-weight: 500; opacity: .85; margin-top: 2px; letter-spacing: 0">${V('V.jarLine')}</span></p>
  <svg width="200" height="300" viewBox="0 -90 200 300" aria-hidden="true" style="position: absolute; left: 95px; top: 160px; overflow: visible">
    <defs><clipPath id="jarclip"><path d="M44 46 H156 Q170 46 170 60 V182 Q170 206 146 206 H54 Q30 206 30 182 V60 Q30 46 44 46 Z"/></clipPath></defs>
    <g class="cbi-jwob"><path d="M44 46 H156 Q170 46 170 60 V182 Q170 206 146 206 H54 Q30 206 30 182 V60 Q30 46 44 46 Z" fill="${V('glass')}"/>
    <g clip-path="url(#jarclip)">
      <g class="cbi-level">
        <g class="cb-wave"><path d="M-40 112 q15 -7 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V220 H-40 Z" fill="${V('liquid')}"/></g>
        <circle class="cbi-splash" cx="96" cy="108" r="3" fill="#FFFFFF" opacity=".8" style="animation-delay: .55s"/>
        <circle class="cbi-splash" cx="108" cy="110" r="2.2" fill="#FFFFFF" opacity=".8" style="animation-delay: .9s"/>
        <circle class="cbi-splash" cx="88" cy="110" r="2" fill="#FFFFFF" opacity=".8" style="animation-delay: 1.25s"/>
      </g>
      <g fill="#F2B640" stroke="#B9761A" stroke-width="1.5"><ellipse cx="70" cy="196" rx="12" ry="4"/><ellipse cx="72" cy="191" rx="12" ry="4"/><ellipse cx="124" cy="197" rx="12" ry="4"/></g>
    </g>
    <path d="M44 46 H156 Q170 46 170 60 V182 Q170 206 146 206 H54 Q30 206 30 182 V60 Q30 46 44 46 Z" fill="none" stroke="${V('jarLine')}" stroke-width="3"/>
    <path d="M44 70 V170" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".5"/>
    <rect x="40" y="28" width="120" height="18" rx="6" fill="${V('lid')}"/>
    <rect x="86" y="32" width="28" height="5" rx="2.5" fill="#2A211A" opacity=".55"/>
      </g>
      <g transform="translate(66 46)"><g class="cbi-coin" style="animation-delay: 0.00s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(106 46)"><g class="cbi-coin" style="animation-delay: 0.18s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(130 46)"><g class="cbi-coin" style="animation-delay: 0.34s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(88 46)"><g class="cbi-coin" style="animation-delay: 0.50s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(118 46)"><g class="cbi-coin" style="animation-delay: 0.66s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(74 46)"><g class="cbi-coin" style="animation-delay: 0.82s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(102 46)"><g class="cbi-coin" style="animation-delay: 0.98s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(75 46)"><g class="cbi-coin" style="animation-delay: 1.05s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(99 46)"><g class="cbi-coin" style="animation-delay: 1.23s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(135 46)"><g class="cbi-coin" style="animation-delay: 1.39s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(77 46)"><g class="cbi-coin" style="animation-delay: 1.55s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
      <g transform="translate(121 46)"><g class="cbi-coin" style="animation-delay: 1.71s">${V('V.coins') ? `<circle r="11" fill="#F2B640" stroke="#B9761A" stroke-width="2"/><text y="4.5" font-size="12" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text>` : ''}${V('V.notes') ? `<rect x="-15" y="-8" width="30" height="16" rx="2.5" fill="#CDEBD3" stroke="#2E7D4F" stroke-width="1.8"/><circle r="4" fill="none" stroke="#2E7D4F" stroke-width="1.4"/>` : ''}${V('V.gems') ? `<path d="M-9 -4 L-4 -10 H4 L9 -4 L0 9 Z" fill="#7FD1E8" stroke="#2B7A95" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9 -4 H9 M-4 -10 L-2 -4 L0 9 M4 -10 L2 -4" fill="none" stroke="#2B7A95" stroke-width="1"/>` : ''}</g></g>
    <path class="cb-twinkle" d="M14 18 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#FFE08A" style="animation-delay: .2s"/>
    <path class="cb-twinkle" d="M180 90 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#FFE08A" style="animation-delay: .9s"/>
    <path class="cb-twinkle" d="M182 0 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#FFFFFF" style="animation-delay: 1.4s"/>
  </svg>
  ` : ''}
  ${V('isPiggy') ? `
  <p class="cbi-head" role="status" style="animation-delay: .7s; text-shadow: 0 2px 12px rgba(0,0,0,.25); position: absolute; left: 0; right: 0; top: 56px; margin: 0; text-align: center; color: #FFFFFF; font-size: 34px; font-weight: 800; letter-spacing: -0.02em">${V('D.amountShort')}<span style="display: block; font-size: 14px; font-weight: 500; opacity: .85; margin-top: 2px; letter-spacing: 0">${V('V.pigLine')}</span></p>
  <svg width="300" height="300" viewBox="0 0 300 300" aria-hidden="true" style="position: absolute; left: 45px; top: 186px; overflow: visible">
    <g transform="translate(150 120)"><g class="cbi-drop"><g class="cbi-spin"><circle r="15" fill="#F2B640" stroke="#B9761A" stroke-width="2.5"/><text y="5.5" font-size="16" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text></g></g></g><g transform="translate(142 120)"><g class="cbi-drop" style="animation-delay: .45s"><g class="cbi-spin" style="animation-delay: .45s"><circle r="15" fill="#F2B640" stroke="#B9761A" stroke-width="2.5"/><text y="5.5" font-size="16" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text></g></g></g><g transform="translate(158 120)"><g class="cbi-drop" style="animation-delay: .9s"><g class="cbi-spin" style="animation-delay: .9s"><circle r="15" fill="#F2B640" stroke="#B9761A" stroke-width="2.5"/><text y="5.5" font-size="16" font-weight="800" fill="#8A5A12" text-anchor="middle" font-family="Inter, system-ui, sans-serif">£</text></g></g></g>
    <g class="cbi-wiggle">
      <g class="cb-tail"><path d="M58 176 c-14 -2 -22 -14 -12 -20 c8 -4 12 6 4 10 c-6 3 -12 -2 -10 -8" fill="none" stroke="${V('V.pig.dark')}" stroke-width="4" stroke-linecap="round"/></g>
      <rect x="86" y="214" width="22" height="34" rx="9" fill="${V('V.pig.dark')}"/>
      <rect x="192" y="214" width="22" height="34" rx="9" fill="${V('V.pig.dark')}"/>
      <ellipse cx="150" cy="180" rx="96" ry="66" fill="${V('V.pig.body')}"/>
      <rect x="112" y="214" width="22" height="34" rx="9" fill="${V('V.pig.body')}"/>
      <rect x="168" y="214" width="22" height="34" rx="9" fill="${V('V.pig.body')}"/>
      <path d="M196 128 L214 96 L226 136 Z" fill="${V('V.pig.dark')}"/>
      <ellipse cx="244" cy="182" rx="20" ry="24" fill="${V('V.pig.snout')}"/>
      <ellipse cx="238" cy="176" rx="3.5" ry="6" fill="${V('V.pig.dark')}"/><ellipse cx="251" cy="176" rx="3.5" ry="6" fill="${V('V.pig.dark')}"/>
      <g class="cbi-eye"><circle cx="208" cy="158" r="6" fill="#2A211A"/><circle cx="210" cy="156" r="2" fill="#FFFFFF"/></g>
      <circle class="cbi-blush" cx="214" cy="190" r="11" fill="#FF6F91"/>
      <path d="M214 210 q10 8 20 0" fill="none" stroke="${V('V.pig.dark')}" stroke-width="3" stroke-linecap="round"/>
      <rect x="128" y="117" width="44" height="9" rx="4.5" fill="#5A2A36"/>
      <path d="M86 150 q20 -26 52 -32" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity=".35"/>
    </g>
    <g transform="translate(150 120)"><g class="cbi-heart" style="--dx: -50px; animation-delay: .05s">${V('V.hearts') ? `<path d="M0 6 C-8 -2 -6 -10 0 -6 C6 -10 8 -2 0 6 Z" fill="#FF6F91"/>` : ''}${V('V.stars') ? `<path d="M0 -8 L2.4 -2.5 L8 -2 L3.6 1.8 L5 7.5 L0 4.4 L-5 7.5 L-3.6 1.8 L-8 -2 L-2.4 -2.5 Z" fill="#FFD84D" stroke="#C99A1E" stroke-width=".8"/>` : ''}</g></g>
    <g transform="translate(160 118)"><g class="cbi-heart" style="--dx: 8px; animation-delay: .25s">${V('V.hearts') ? `<path d="M0 6 C-8 -2 -6 -10 0 -6 C6 -10 8 -2 0 6 Z" fill="#FF94AE"/>` : ''}${V('V.stars') ? `<path d="M0 -8 L2.4 -2.5 L8 -2 L3.6 1.8 L5 7.5 L0 4.4 L-5 7.5 L-3.6 1.8 L-8 -2 L-2.4 -2.5 Z" fill="#FFD84D" stroke="#C99A1E" stroke-width=".8"/>` : ''}</g></g>
    <g transform="translate(140 120)"><g class="cbi-heart" style="--dx: 58px; animation-delay: .45s">${V('V.hearts') ? `<path d="M0 6 C-8 -2 -6 -10 0 -6 C6 -10 8 -2 0 6 Z" fill="#FF6F91"/>` : ''}${V('V.stars') ? `<path d="M0 -8 L2.4 -2.5 L8 -2 L3.6 1.8 L5 7.5 L0 4.4 L-5 7.5 L-3.6 1.8 L-8 -2 L-2.4 -2.5 Z" fill="#FFD84D" stroke="#C99A1E" stroke-width=".8"/>` : ''}</g></g>
  </svg>
  ` : ''}
  `;

export const expenseArt = (V: Lookup): string => `
<div class="cbe-sunin" aria-hidden="true" style="position: absolute; left: ${V('fx.sunX')}; top: ${V('fx.sunY')}; width: 460px; height: 460px; pointer-events: none">
    <svg width="460" height="460" viewBox="0 0 460 460"><defs><radialGradient id="sunfade"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".34"/><stop offset=".7" stop-color="#FFFFFF" stop-opacity=".08"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>
    <g class="cb-sunspin"><path d="M230 230 L470 230 L464 284 Z M230 230 L438 350 L406 394 Z M230 230 L350 438 L300 460 Z M230 230 L230 470 L176 464 Z M230 230 L110 438 L66 406 Z M230 230 L22 350 L0 300 Z M230 230 L-10 230 L-4 176 Z M230 230 L22 110 L54 66 Z M230 230 L110 22 L160 0 Z M230 230 L230 -10 L284 -4 Z M230 230 L350 22 L394 54 Z M230 230 L438 110 L460 160 Z" fill="url(#sunfade)"/></g>
    <circle cx="230" cy="230" r="120" fill="url(#sunfade)"/></svg>
  </div>
  <p class="cbe-head" style="position: absolute; left: 0; right: 0; top: 52px; margin: 0; text-align: center; color: #FFFFFF; font-size: 30px; font-weight: 800; letter-spacing: -0.02em; text-shadow: 0 2px 12px rgba(0,0,0,.25); animation-delay: ${V('fx.headDelay')}">${V('word')}<span style="display: block; font-size: 14px; font-weight: 500; opacity: .85; margin-top: 2px; letter-spacing: 0">${V('D.desc')} · ${V('D.amount')}</span></p>
  ${V('is.receipt') ? `
  <div class="cbe-jig" style="position: absolute; left: 34px; right: 34px; top: 146px; height: 12px; border-radius: 6px; background: ${V('slot')}; box-shadow: inset 0 2px 3px rgba(0,0,0,.35)"></div>
  <div style="position: absolute; left: 44px; right: 44px; top: 152px; overflow: hidden; padding-bottom: 24px">
    <div class="cbe-print" role="status" aria-label="${V('D.aria')}" style="background: ${V('V.paper')}; color: #2A211A; font-family: 'IBM Plex Mono', ui-monospace, monospace; box-shadow: 0 10px 24px rgba(0,0,0,.18)">
      <div style="padding: 18px 20px 10px; display: flex; flex-direction: column; gap: 9px">
        <div style="display: flex; align-items: center; justify-content: center; gap: 8px; font-family: Inter, system-ui, sans-serif; font-size: 16px; font-weight: 700; color: ${V('t.goodSolid')}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${V('t.goodSolid')}"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${V('V.header')}</div>
        <p style="margin: 0; text-align: center; font-size: 11px; letter-spacing: .14em; color: #6E6258">${V('V.shop')}</p>
        <div style="border-top: 2px dashed ${V('V.rule')}"></div>
        <div style="display: flex; justify-content: space-between; font-size: 15px; font-weight: 600"><span>${V('D.desc')}</span><span>${V('D.amount')}</span></div>
        <div style="font-size: 13px">${V('D.cat')} · ${V('D.method')}</div>
        <div style="font-size: 13px">Thu 18 Mar 2027 · 19:42</div>
        <div style="border-top: 2px dashed ${V('V.rule')}"></div>
        <div style="display: flex; justify-content: space-between; font-size: 13px"><span>${V('D.cat')} this month</span><span>${V('D.month')}</span></div>
        <div style="height: 8px; border: 1.5px solid #2A211A; border-radius: 2px; padding: 1px"><div style="width: ${V('D.meter')}; height: 100%; background: #2A211A"></div></div>
        <div style="display: flex; justify-content: space-between; font-size: 13px"><span>${V('D.budget')}</span><span style="font-weight: 600">${V('D.left')}</span></div>
        <div style="border-top: 2px dashed ${V('V.rule')}"></div>
        <p style="margin: 0; text-align: center; font-size: 12px">${V('V.thanks')}</p>
      </div>
      <svg width="302" height="12" viewBox="0 0 302 12" preserveAspectRatio="none" aria-hidden="true" style="display: block; width: 100%; margin-bottom: -11px">
        <path d="M0 0 H302 V2 L296 11 L289 2 L282 11 L275 2 L268 11 L261 2 L254 11 L247 2 L240 11 L233 2 L226 11 L219 2 L212 11 L205 2 L198 11 L191 2 L184 11 L177 2 L170 11 L163 2 L156 11 L149 2 L142 11 L135 2 L128 11 L121 2 L114 11 L107 2 L100 11 L93 2 L86 11 L79 2 L72 11 L65 2 L58 11 L51 2 L44 11 L37 2 L30 11 L23 2 L16 11 L9 2 L2 11 L0 6 Z" fill="${V('V.paper')}"/>
      </svg>
    </div>
  </div>
  ` : ''}
  ${V('is.ticket') ? `
  <div aria-hidden="true" style="position: absolute; left: 0; top: 240px; width: 120px; height: 130px">
    <div class="cbe-streak" style="position: absolute; left: 0; top: 20px; width: 90px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.7)"></div>
    <div class="cbe-streak" style="position: absolute; left: 10px; top: 62px; width: 110px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.7); animation-delay: .08s"></div>
    <div class="cbe-streak" style="position: absolute; left: 0; top: 104px; width: 80px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.7); animation-delay: .16s"></div>
  </div>
  <div class="cbe-slidein" role="status" aria-label="${V('D.aria')}" style="position: absolute; left: 30px; top: 228px; width: 330px; height: 150px">
    <div style="position: absolute; left: 0; top: 0; width: 240px; height: 150px; border-radius: 12px 0 0 12px; background: ${V('V.bg')}; color: ${V('V.ink')}; padding: 14px 16px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between">
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; font-weight: 700; letter-spacing: .14em"><span>${V('V.kind')}</span><span>${V('V.code')}</span></div>
      <div><div style="font-size: 16px; font-weight: 700">${V('D.desc')}</div><div style="font-size: 12px; opacity: .85; margin-top: 2px">${V('V.detail')}</div></div>
      <div style="display: flex; justify-content: space-between; align-items: flex-end"><span style="font-size: 11px; opacity: .85">18 MAR 2027</span><span style="font-size: 22px; font-weight: 800">${V('D.amount')}</span></div>
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" style="position: absolute; right: 14px; top: 44px; overflow: visible"><path class="cbe-flash" style="animation-delay: .95s" d="M20 -6 L24 14 L44 20 L24 26 L20 46 L16 26 L-4 20 L16 14 Z" fill="#FFF4C2"/><circle class="cbe-hole" cx="20" cy="20" r="9" fill="${V('scrimSolid')}"/></svg>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style="position: absolute; right: 24px; top: 54px; overflow: visible"><circle class="cbe-chad" cx="10" cy="10" r="8" fill="${V('V.bg')}" stroke="${V('V.ink')}" stroke-opacity=".3"/></svg>
    </div>
    <div class="${V('V.tearClass')}" style="position: absolute; left: 240px; top: 0; width: 90px; height: 150px; border-radius: 0 12px 12px 0; background: ${V('V.bg')}; color: ${V('V.ink')}; border-left: 3px dotted ${V('V.perf')}; box-sizing: border-box; display: flex; align-items: center; justify-content: center">
      <span style="writing-mode: vertical-rl; transform: rotate(180deg); font-size: 13px; font-weight: 800; letter-spacing: .2em">${V('V.stub')}</span>
    </div>
  </div>
  ` : ''}
  ${V('is.plate') ? `
  <div class="cbe-rise" role="status" aria-label="${V('D.aria')}" style="position: absolute; left: 45px; top: 186px; width: 300px; height: 300px">
    ${V('V.plate') ? `
    <svg width="300" height="300" viewBox="0 0 300 300" aria-hidden="true">
      <ellipse cx="150" cy="168" rx="140" ry="118" fill="#000000" opacity=".18"/>
      <ellipse cx="150" cy="158" rx="140" ry="118" fill="${V('V.rim')}"/>
      <ellipse cx="150" cy="158" rx="104" ry="86" fill="${V('V.dish')}" stroke="${V('V.rimLine')}" stroke-width="2"/>
      <g transform="rotate(-8 150 150)">
        <rect x="88" y="98" width="124" height="104" rx="4" fill="#FFFDF8" stroke="#D9CFC3"/>
        <text x="100" y="122" font-size="11" font-weight="700" fill="#6E6258" letter-spacing="2" font-family="IBM Plex Mono, monospace">THE BILL</text>
        <path d="M100 134 H200 M100 146 H180 M100 158 H190" stroke="#D9CFC3" stroke-width="3" stroke-linecap="round"/>
        <text x="200" y="190" font-size="18" font-weight="700" fill="#2A211A" text-anchor="end" font-family="IBM Plex Mono, monospace">${V('D.amount')}</text>
      </g>
      <g class="cbe-mint"><circle cx="214" cy="214" r="15" fill="${V('V.mint')}" stroke="#FFFFFF" stroke-width="2"/><path d="M204 210 q10 -8 20 0 M204 218 q10 -8 20 0" fill="none" stroke="#FFFFFF" stroke-width="2" opacity=".7"/></g>
      <g transform="translate(250 50) rotate(20)"><g class="cbe-clink"><rect x="-4" y="0" width="8" height="110" rx="4" fill="#C9C2BA"/><rect x="-7" y="0" width="14" height="38" rx="7" fill="#D9D3CC"/></g></g>
    </svg>
    ` : ''}
    ${V('V.cup') ? `
    <svg width="300" height="300" viewBox="0 0 300 300" aria-hidden="true">
      <path class="cb-steam" d="M120 70 c-12 -14 12 -24 0 -40" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
      <path class="cb-steam" d="M150 66 c-12 -14 12 -24 0 -40" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" style="animation-delay: .7s"/>
      <path class="cb-steam" d="M180 70 c-12 -14 12 -24 0 -40" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" style="animation-delay: 1.4s"/>
      <ellipse cx="150" cy="270" rx="96" ry="16" fill="#000000" opacity=".18"/>
      <rect x="84" y="80" width="132" height="18" rx="8" fill="${V('V.lid')}"/>
      <path d="M92 98 H208 L194 266 Q193 274 184 274 H116 Q107 274 106 266 Z" fill="${V('V.cupBody')}"/>
      <path d="M97 150 H203 L198 214 H102 Z" fill="${V('V.sleeve')}"/>
      <text x="150" y="178" font-size="13" font-weight="700" fill="#FFFFFF" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${V('D.desc')}</text>
      <text x="150" y="202" font-size="18" font-weight="800" fill="#FFFFFF" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${V('D.amount')}</text>
      <g class="cbe-mint"><path d="M232 120 C220 106 224 92 236 100 C248 92 252 106 240 120 L236 124 Z" fill="#FF6F91"/></g>
    </svg>
    ` : ''}
  </div>
  ` : ''}
  ${V('is.envelope') ? `
  <div class="cbe-rise" role="status" aria-label="${V('D.aria')}" style="position: absolute; left: 45px; top: 232px; width: 300px; height: 200px">
    <div class="cbe-thump" style="position: absolute; inset: 0">
      <svg width="300" height="200" viewBox="0 0 300 200" aria-hidden="true" style="position: absolute; inset: 0">
        <rect x="0" y="0" width="300" height="200" rx="10" fill="${V('V.env')}"/>
        <path d="M0 10 L150 110 L300 10" fill="none" stroke="${V('V.fold')}" stroke-width="3"/>
        <rect x="236" y="16" width="48" height="56" rx="3" fill="#FFFFFF" stroke="${V('V.fold')}" stroke-dasharray="3 3"/>
        <g transform="translate(260 44)">${V('V.bolt') ? `<path d="M3 -14 L-9 3 H0 L-3 14 L9 -3 H0 Z" fill="#F2B640" stroke="#B9761A" stroke-width="1.2" stroke-linejoin="round"/>` : ''}${V('V.drop') ? `<path d="M0 -14 C8 -2 11 3 11 7 A11 11 0 0 1 -11 7 C-11 3 -8 -2 0 -14 Z" fill="#7CC6F2" stroke="#2B7A95" stroke-width="1.2"/>` : ''}${V('V.wifi') ? `<path d="M-12 -3 A17 17 0 0 1 12 -3 M-7 3 A10 10 0 0 1 7 3" fill="none" stroke="#6D28D9" stroke-width="2.6" stroke-linecap="round"/><circle cx="0" cy="9" r="2.6" fill="#6D28D9"/>` : ''}</g>
        <text x="24" y="150" font-size="16" font-weight="700" fill="#2A211A" font-family="Inter, system-ui, sans-serif">${V('D.desc')}</text>
        <text x="24" y="176" font-size="13" fill="#6E6258" font-family="Inter, system-ui, sans-serif">Thu 18 Mar · ${V('D.method')}</text>
        <text x="276" y="176" font-size="22" font-weight="800" fill="#2A211A" text-anchor="end" font-family="Inter, system-ui, sans-serif">${V('D.amount')}</text>
      </svg>
    </div>
    <svg width="340" height="60" viewBox="0 0 340 60" aria-hidden="true" style="position: absolute; left: -20px; top: 170px; overflow: visible">
      <circle class="cbe-puff" style="animation-delay: 1.25s" cx="20" cy="30" r="14" fill="#FFFFFF" opacity=".8"/>
      <circle class="cbe-puff" style="animation-delay: 1.3s" cx="44" cy="40" r="10" fill="#FFFFFF" opacity=".7"/>
      <circle class="cbe-puff" style="animation-delay: 1.25s" cx="320" cy="30" r="14" fill="#FFFFFF" opacity=".8"/>
      <circle class="cbe-puff" style="animation-delay: 1.3s" cx="296" cy="40" r="10" fill="#FFFFFF" opacity=".7"/>
    </svg>
    <div class="cbe-stamp" style="position: absolute; left: 60px; top: 30px; border: 4px solid ${V('V.ink')}; color: ${V('V.ink')}; border-radius: 10px; padding: 4px 14px; font-size: 30px; font-weight: 900; letter-spacing: .1em; background: rgba(255,255,255,.35)">${V('V.stamp')}</div>
  </div>
  ` : ''}
  ${V('is.bag') ? `
  <div class="cbe-drop" role="status" aria-label="${V('D.aria')}" style="position: absolute; left: 70px; top: 176px; width: 250px; height: 320px">
    <svg width="250" height="320" viewBox="0 0 250 320" aria-hidden="true" style="overflow: visible">
      <ellipse cx="125" cy="312" rx="96" ry="9" fill="#000000" opacity=".2"/>
      <circle class="cbe-puff" style="animation-delay: .68s" cx="10" cy="300" r="14" fill="#FFFFFF" opacity=".8"/><circle class="cbe-puff" style="animation-delay: .72s" cx="240" cy="300" r="14" fill="#FFFFFF" opacity=".8"/><circle class="cbe-puff" style="animation-delay: .75s" cx="34" cy="310" r="9" fill="#FFFFFF" opacity=".7"/><circle class="cbe-puff" style="animation-delay: .78s" cx="216" cy="310" r="9" fill="#FFFFFF" opacity=".7"/>
      <path d="M84 96 C84 40 166 40 166 96" fill="none" stroke="${V('V.handle')}" stroke-width="10" stroke-linecap="round"/>
      <path d="M30 90 H220 L234 306 H16 Z" fill="${V('V.bag')}"/>
      <path d="M30 90 H220 L222 118 H28 Z" fill="#000000" opacity=".12"/>
      <text x="125" y="206" font-size="15" font-weight="700" fill="${V('V.text')}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" letter-spacing="2">${V('V.brand')}</text>
      <g transform="translate(200 120)"><g class="cbe-swing">
        <path d="M0 0 V22" stroke="#6E6258" stroke-width="1.5"/>
        <path d="M-26 22 H26 V72 L0 88 L-26 72 Z" fill="#FFFDF8" stroke="#C9A36B" stroke-width="1.5" stroke-linejoin="round"/>
        <circle cx="0" cy="30" r="3" fill="#C9A36B"/>
        <text x="0" y="52" font-size="9" font-weight="800" fill="${V('V.tagInk')}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" letter-spacing="1">${V('V.tag')}</text>
        <text x="0" y="68" font-size="11" font-weight="800" fill="#2A211A" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${V('D.amount')}</text>
      </g></g>
      <path class="cbe-pop" d="M24 60 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#FFE08A"/>
      <path class="cbe-pop" d="M236 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#FFFFFF" style="animation-delay: .2s"/>
    </svg>
  </div>
  ` : ''}
  `;

export const burstArt = (V: Lookup): string => `<div aria-hidden="true" style="position: absolute; left: ${V('fx.x')}; top: ${V('fx.y')}; width: 0; height: 0; z-index: 8; pointer-events: none">
<span class="cbi-burst" style="--dx: 102px; --dy: -47px; --rot: -348deg; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: ${V('accentText')}; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 92px; --dy: -18px; --rot: 348deg; width: 10px; height: 5px; margin: -2px 0 0 -5px; border-radius: 50%; background: #F5C04A; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 94px; --dy: 16px; --rot: -287deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 50%; background: #FF6F91; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 72px; --dy: 81px; --rot: 272deg; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 2px; background: #5FB98A; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 62px; --dy: 48px; --rot: -245deg; width: 10px; height: 5px; margin: -2px 0 0 -5px; border-radius: 50%; background: #5B8DEF; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 17px; --dy: 95px; --rot: -156deg; width: 10px; height: 5px; margin: -2px 0 0 -5px; border-radius: 50%; background: #FFFFFF; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -12px; --dy: 93px; --rot: -119deg; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 2px; background: #B78AF7; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -55px; --dy: 81px; --rot: 388deg; width: 6px; height: 12px; margin: -6px 0 0 -3px; border-radius: 2px; background: ${V('accentText')}; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -67px; --dy: 47px; --rot: -41deg; width: 10px; height: 5px; margin: -2px 0 0 -5px; border-radius: 2px; background: #F5C04A; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -84px; --dy: 37px; --rot: 379deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 2px; background: #FF6F91; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -157px; --dy: 21px; --rot: -203deg; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 2px; background: #5FB98A; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -102px; --dy: -50px; --rot: -382deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 2px; background: #5B8DEF; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -126px; --dy: -92px; --rot: 177deg; width: 6px; height: 12px; margin: -6px 0 0 -3px; border-radius: 50%; background: #FFFFFF; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -112px; --dy: -118px; --rot: -349deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 50%; background: #B78AF7; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -65px; --dy: -150px; --rot: 94deg; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: ${V('accentText')}; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: -61px; --dy: -198px; --rot: 250deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 50%; background: #F5C04A; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 1px; --dy: -158px; --rot: -301deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 2px; background: #FF6F91; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 15px; --dy: -146px; --rot: -33deg; width: 6px; height: 12px; margin: -6px 0 0 -3px; border-radius: 50%; background: #5FB98A; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 62px; --dy: -191px; --rot: 379deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 50%; background: #5B8DEF; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 70px; --dy: -128px; --rot: 30deg; width: 10px; height: 5px; margin: -2px 0 0 -5px; border-radius: 2px; background: #FFFFFF; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 149px; --dy: -119px; --rot: -231deg; width: 7px; height: 7px; margin: -3px 0 0 -3px; border-radius: 2px; background: #B78AF7; animation-delay: ${V('fx.delay')}"></span>
<span class="cbi-burst" style="--dx: 92px; --dy: -85px; --rot: -167deg; width: 10px; height: 5px; margin: -2px 0 0 -5px; border-radius: 50%; background: ${V('accentText')}; animation-delay: ${V('fx.delay')}"></span>
  </div>`;
