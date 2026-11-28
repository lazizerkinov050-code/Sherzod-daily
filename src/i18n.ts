import uz from './uz.txt';
import ru from './ru.txt';
const table = (raw: string): Record<string, string> => Object.fromEntries(raw.split('\n').filter(Boolean).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }));
const WORDS: Record<string, Record<string, string>> = { uz: table(uz), ru: table(ru) };
export const translate = (lang: string, s: string) => WORDS[lang]?.[s] ?? s;
