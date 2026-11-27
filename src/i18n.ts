import raw from './uz.txt';
const UZ: Record<string, string> = Object.fromEntries(raw.split('\n').filter(Boolean).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }));
export const translate = (lang: string, s: string) => lang === 'uz' ? UZ[s] ?? s : s;
