// Icon variants for the phone home screen: node tools/icons.mjs <preview.png>
import { createRequire } from 'node:module';
const sharp = createRequire('/opt/npm-tools/node_modules/')('sharp');
const grad = (id, stops, x = 0, y = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x}" y2="${y}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const stars = pts => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".9"/>`).join('');
export const ICONS = {
  1: ['SD harflari', `<defs>${grad('a', ['#5b4bff', '#a032d6', '#ff5c8a'], 1, 1)}</defs><rect width="512" height="512" fill="url(#a)"/>
    <text x="256" y="318" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="196" fill="#fff" letter-spacing="-6">SD</text><rect x="150" y="356" width="212" height="18" rx="9" fill="#ffd166"/>`],
  2: ['Tog‘ va quyosh', `<defs>${grad('a', ['#1f6fd6', '#7cc7f2', '#ffe3b0'])}${grad('m', ['#2b4a73', '#14263f'])}</defs><rect width="512" height="512" fill="url(#a)"/>
    <circle cx="344" cy="176" r="58" fill="#ffd34d"/><path d="M40 408 L206 178 L276 270 L322 226 L472 408 Z" fill="url(#m)"/><path d="M206 178 L162 239 L190 232 L208 254 L228 231 L250 236 Z" fill="#fff"/><rect y="404" width="512" height="108" fill="#14263f"/><path d="M130 446 H382 M178 474 H334" stroke="#7cc7f2" stroke-width="10" stroke-linecap="round" opacity=".7"/>`],
  3: ['Oy va belgi', `<defs>${grad('a', ['#0b1033', '#28206b', '#4b2f8f'])}<mask id="c"><rect width="512" height="512" fill="#fff"/><circle cx="318" cy="198" r="130" fill="#000"/></mask></defs><rect width="512" height="512" fill="url(#a)"/>
    <circle cx="246" cy="258" r="156" fill="#ffe08a" mask="url(#c)"/><path d="M238 232 L288 284 L392 164" fill="none" stroke="#5ef0c4" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>${stars([[122, 120, 7], [196, 86, 4], [412, 98, 6], [420, 318, 5], [390, 396, 3]])}`],
  4: ['Quyosh botishi', `<defs>${grad('a', ['#3b1c6e', '#c2387a', '#ff8a4c', '#ffd36e'])}${grad('w', ['#7a2a73', '#241250'])}</defs><rect width="512" height="512" fill="url(#a)"/>
    <path d="M142 322 A114 114 0 0 1 370 322 Z" fill="#fff0bd"/><rect y="320" width="512" height="192" fill="url(#w)"/><path d="M164 352 H348 M196 388 H316 M224 424 H288" stroke="#ffc978" stroke-width="16" stroke-linecap="round"/>`],
  5: ['Maqsad nishoni', `<defs>${grad('a', ['#0f9d8a', '#0b5f78'], 1, 1)}</defs><rect width="512" height="512" fill="url(#a)"/><g fill="none" stroke-linecap="round"><circle cx="256" cy="256" r="150" stroke="#fff" stroke-opacity=".25" stroke-width="40"/><path d="M256 106 A150 150 0 1 1 113 210" stroke="#ffd166" stroke-width="40"/><path d="M190 260 L238 308 L330 208" stroke="#fff" stroke-width="40" stroke-linejoin="round"/></g>`],
  6: ['Kitob va yulduz', `<defs>${grad('a', ['#ff9f43', '#ee5a6f'], 1, 1)}</defs><rect width="512" height="512" fill="url(#a)"/>
    <path d="M256 258 C214 226 158 222 108 238 V388 C158 372 214 376 256 408 C298 376 354 372 404 388 V238 C354 222 298 226 256 258 Z" fill="#fff"/><path d="M256 258 V408" stroke="#ee5a6f" stroke-width="10"/><path d="M256 84 L277 138 L335 142 L290 179 L305 235 L256 204 L207 235 L222 179 L177 142 L235 138 Z" fill="#ffe27a"/>`],
};
export const svg = (body, scale = 1) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${body}</svg>`;
if (process.argv[1]?.endsWith('icons.mjs') && process.argv[2]) {
  const cell = 340, W = cell * 3 + 40, H = (cell + 40) * 2 + 20, parts = [];
  for (const [n, [name, body]] of Object.entries(ICONS)) {
    const i = n - 1, x = 20 + (i % 3) * cell, y = 20 + Math.floor(i / 3) * (cell + 40);
    const mask = Buffer.from('<svg width="280" height="280"><rect width="280" height="280" rx="64"/></svg>');
    const img = await sharp(Buffer.from(svg(body))).resize(280, 280).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    parts.push({ input: img, left: x + 30, top: y });
    parts.push({ input: Buffer.from(`<svg width="${cell}" height="60"><text x="${cell / 2}" y="36" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="24" fill="#1b2033">${n}. ${name}</text></svg>`), left: x, top: y + 290 });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: '#f2f4f9' } }).composite(parts).png().toFile(process.argv[2]);
}
