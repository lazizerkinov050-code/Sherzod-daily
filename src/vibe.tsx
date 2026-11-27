// Original night scene for the "Moon and candles" background. Purely decorative.
import React from 'react';

export function Moon({ id }: { id: string }) {
  return <svg className="moon" viewBox="0 0 200 200" aria-hidden="true">
    <defs>
      <radialGradient id={id + 'h'}><stop offset="35%" stopColor="#ffe7a8" stopOpacity=".55" /><stop offset="100%" stopColor="#ffb86b" stopOpacity="0" /></radialGradient>
      <radialGradient id={id + 'f'} cx="38%" cy="34%" r="72%"><stop offset="0%" stopColor="#fffdf0" /><stop offset="65%" stopColor="#ffe9ae" /><stop offset="100%" stopColor="#f2bd72" /></radialGradient>
    </defs>
    <circle className="halo" cx="100" cy="100" r="100" fill={`url(#${id}h)`} />
    <circle cx="100" cy="100" r="52" fill={`url(#${id}f)`} />
    <g fill="#d99a57" opacity=".28"><circle cx="82" cy="82" r="11" /><circle cx="118" cy="108" r="15" /><circle cx="92" cy="127" r="7" /><circle cx="122" cy="74" r="5" /><circle cx="70" cy="108" r="4" /></g>
  </svg>;
}

// [x, height, width, wax colour]
const WAX: [number, number, number, string][] = [[26, 56, 26, '#ff8fab'], [66, 92, 30, '#b79bff'], [112, 70, 34, '#ffe3b0'], [158, 108, 28, '#ff9f6e'], [198, 48, 30, '#7fd8d0']];
export function Candles({ id, className = '' }: { id: string; className?: string }) {
  return <svg className={'candles ' + className} viewBox="0 0 240 180" aria-hidden="true">
    <defs>
      <radialGradient id={id + 'g'}><stop offset="0%" stopColor="#ffc15e" stopOpacity=".75" /><stop offset="100%" stopColor="#ff7a45" stopOpacity="0" /></radialGradient>
      <linearGradient id={id + 'f'} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff6a2b" /><stop offset="55%" stopColor="#ffc23d" /><stop offset="100%" stopColor="#fff6cf" /></linearGradient>
      <linearGradient id={id + 's'} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#000" stopOpacity=".34" /><stop offset="40%" stopColor="#fff" stopOpacity=".18" /><stop offset="100%" stopColor="#000" stopOpacity=".42" /></linearGradient>
    </defs>
    {WAX.map(([x, h, w, c], i) => { const top = 170 - h, l = x - w / 2; return <g key={x}>
      <circle className="glow" cx={x} cy={top - 20} r="34" fill={`url(#${id}g)`} style={{ animationDelay: `${i * -.7}s` }} />
      <path d={`M${l} ${top + 4}q${w / 2} -8 ${w} 0V170H${l}Z`} fill={c} />
      <path d={`M${l + 3} ${top + 3}v${12 + i * 3}a3 3 0 0 0 6 0v-${9 + i * 3}Z`} fill={c} />
      <path d={`M${l} ${top + 4}q${w / 2} -8 ${w} 0V170H${l}Z`} fill={`url(#${id}s)`} />
      <ellipse cx={x} cy={top + 2} rx={w / 2 - 3} ry="3" fill="#fff3d6" opacity=".55" />
      <path d={`M${x} ${top + 2}q1 -6 0 -10`} stroke="#3a2418" strokeWidth="2" fill="none" />
      <path className="flame" d={`M${x} ${top - 32}c4 9 9 13 9 20a9 9 0 0 1 -18 0c0 -7 5 -11 9 -20Z`} fill={`url(#${id}f)`} style={{ animationDelay: `${i * -.43}s` }} />
    </g>; })}
    <ellipse cx="120" cy="171" rx="116" ry="6" fill="#ffb457" opacity=".22" />
  </svg>;
}

export function Sky() {
  return <div className="sky" aria-hidden="true"><i className="stars" /><i className="stars late" /><Moon id="sky-moon" /><Candles id="sky-left" className="left" /><Candles id="sky-right" className="right" /></div>;
}
