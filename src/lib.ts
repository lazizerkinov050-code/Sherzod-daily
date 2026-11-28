// Domain types, timezone-safe dates, and every calculation used by the UI.
import type { Place } from './weather';
export type Repeat = { freq: 'none'|'daily'|'weekdays'|'weekly'|'monthly'|'yearly'; interval: number };
export type Sub = { id: string; title: string; done: boolean };
export type FileRef = { id: string; name: string; url: string; type: string };
export type Task = {
  id: string; title: string; desc: string; cat: string; pri: string;
  date: string; start: string; due: string; dueTime: string; est: number; spent: number;
  repeat: Repeat; tags: string[]; notes: string; subtasks: Sub[]; files: FileRef[];
  reminders: number[]; goalId: string; order: number; createdAt: number; doneAt: number | null;
  archived: boolean; postponed: number; series: string; nextId: string;
};
export type Ev = { id: string; title: string; date: string; start: string; end: string; cat: string; notes: string; repeat: Repeat; reminders: number[] };
export type Goal = { id: string; title: string; desc: string; period: string; target: string; pri: string; status: 'active'|'paused'|'done'; progress: number; milestones: Sub[]; createdAt: number; doneAt: number | null };
export type Habit = { id: string; name: string; color: string; days: number[]; since: string; log: Record<string, number>; archived: boolean };
export type Session = { id: string; date: string; at: number; min: number; taskId: string };
export type Note = { id: string; title: string; body: string; type: string; cat: string; tags: string[]; date: string; pinned: boolean; archived: boolean; updatedAt: number };
export type Review = { id: string; acc: string; fail: string; well: string; improve: string; mood: number };
export type Tag = { id: string; name: string; color: string };
export type Settings = {
  id: string; name: string; avatar: string; lang: 'en'|'uz'|'ru'; tz: string; dateFmt: string; h24: boolean;
  theme: 'system'|'light'|'dark'; bg: string; accent: string; weekStart: number; cats: Tag[]; pris: Tag[];
  dayStart: string; dayEnd: string; planAt: string; reviewAt: string; weeklyDay: number;
  nDeadline: boolean; nOverdue: boolean; nStart: boolean; nPlan: boolean; nReview: boolean; nWeekly: boolean; rules: number; sound: boolean; goalIelts: number; goalSat: number;
  clear: number; focus: number; short: number; long: number; widgets: string[]; hidden: string[]; collapsed: boolean; place: Place | null;
};
export type Notice = { key: string; at: number; title: string; body: string; read: boolean; go: string };
export type Timer = { id: string; mode: 'focus'|'short'|'long'|'custom'; total: number; left: number; endAt: number; running: boolean; taskId: string; startedAt: number };

export const CAT_COLORS = ['#2a78d6','#1baf7a','#eda100','#4a3aa7','#e34948','#e87ba4','#eb6834','#008300'];
export const DEFAULTS: Settings = {
  id: 'main', name: 'Sherzod', avatar: '', lang: 'en', tz: 'Asia/Tashkent', dateFmt: 'long', h24: true,
  theme: 'system', bg: 'auto', clear: 55, accent: 'indigo', weekStart: 1,
  cats: ['Study','Work','Health','Personal','Finance','Family'].map((name, i) => ({ id: name.toLowerCase(), name, color: CAT_COLORS[i] })),
  pris: [ {id:'low',name:'Low',color:'#7c8698'}, {id:'medium',name:'Medium',color:'#2a78d6'}, {id:'high',name:'High',color:'#d9730d'}, {id:'critical',name:'Critical',color:'#d03b3b'} ],
  dayStart: '07:00', dayEnd: '23:00', planAt: '08:00', reviewAt: '21:30', weeklyDay: 0,
  nDeadline: false, nOverdue: false, nStart: true, nPlan: false, nReview: false, nWeekly: false, rules: 2, sound: true,
  focus: 25, short: 5, long: 15, goalIelts: 8, goalSat: 1500,
  widgets: ['today','study','ribbon','rates','counts','chart','agenda','deadlines','goals','habits'], hidden: [], collapsed: false, place: null,
};

// Only what the user set rings by default. Settings saved before that rule get the automatic reminders switched off once.
export const readSettings = (saved?: Partial<Settings>): Settings => ({ ...DEFAULTS, ...saved, ...(saved && saved.rules !== DEFAULTS.rules ? { nDeadline: false, nOverdue: false, nPlan: false, nReview: false, nWeekly: false, rules: DEFAULTS.rules } : {}) });

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const pad = (n: number) => String(n).padStart(2, '0');

// ---- Dates. Calendar dates are 'YYYY-MM-DD' strings computed in UTC so DST never shifts them.
export const toD = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const addDays = (s: string, n: number) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const dow = (s: string) => toD(s).getUTCDay();
export const diffDays = (a: string, b: string) => Math.round((toD(a).getTime() - toD(b).getTime()) / 864e5);
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export const addMonths = (s: string, n: number, keep?: number) => {
  const d = toD(s); const day = keep ?? d.getUTCDate(); const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  first.setUTCDate(Math.min(day, daysIn(first.getUTCFullYear(), first.getUTCMonth()))); return iso(first);
};
export const range = (a: string, b: string) => { const out: string[] = []; for (let d = a; d <= b && out.length < 4000; d = addDays(d, 1)) out.push(d); return out; };
export type Span = 'day'|'week'|'month'|'year';
export const period = (kind: Span, d: string, weekStart: number): [string, string] => {
  if (kind === 'day') return [d, d];
  if (kind === 'week') { const a = addDays(d, -((dow(d) - weekStart + 7) % 7)); return [a, addDays(a, 6)]; }
  if (kind === 'month') { const a = d.slice(0, 8) + '01'; return [a, addDays(addMonths(a, 1), -1)]; }
  return [d.slice(0, 4) + '-01-01', d.slice(0, 4) + '-12-31'];
};
export const shift = (kind: Span, d: string, n: number) => kind === 'day' ? addDays(d, n) : kind === 'week' ? addDays(d, 7 * n) : addMonths(d, kind === 'month' ? n : 12 * n);

const fmtCache: Record<string, Intl.DateTimeFormat> = {};
const partsFmt = (tz: string) => fmtCache[tz] ||= new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export const validTz = (tz: string) => { try { partsFmt(tz); return true; } catch { return false; } };
export const zoned = (ms: number, tz: string) => {
  const p: Record<string, string> = {}; for (const x of partsFmt(tz).formatToParts(ms)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, sec: p.second };
};
// Wall-clock time in a zone -> epoch ms.
export const epoch = (date: string, time: string, tz: string) => {
  const [h, m] = (time || '00:00').split(':').map(Number);
  const wall = toD(date).getTime() + h * 36e5 + m * 6e4;
  let t = wall;
  for (let i = 0; i < 2; i++) { const z = zoned(t, tz); const [zh, zm] = z.time.split(':').map(Number); t += wall - (toD(z.date).getTime() + zh * 36e5 + zm * 6e4); }
  return t;
};
export const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hm = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

// ---- Names. Built in so Uzbek works even where the browser lacks uz locale data.
export const NAMES = {
  en: { months: 'January February March April May June July August September October November December'.split(' '), days: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '), short: 'Sun Mon Tue Wed Thu Fri Sat'.split(' ') },
  uz: { months: 'Yanvar Fevral Mart Aprel May Iyun Iyul Avgust Sentabr Oktabr Noyabr Dekabr'.split(' '), days: 'Yakshanba Dushanba Seshanba Chorshanba Payshanba Juma Shanba'.split(' '), short: 'Yak Du Se Chor Pay Ju Shan'.split(' ') },
  ru: { months: 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' '), days: 'Воскресенье Понедельник Вторник Среда Четверг Пятница Суббота'.split(' '), short: 'Вс Пн Вт Ср Чт Пт Сб'.split(' ') },
};
export const monthName = (m: number, lang: 'en'|'uz'|'ru', short = false) => short ? NAMES[lang].months[m].slice(0, 3) : NAMES[lang].months[m];
export const fmtDate = (s: string, S: Pick<Settings,'dateFmt'|'lang'>, withYear = true) => {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  if (S.dateFmt === 'iso') return s;
  if (S.dateFmt === 'dmy') return `${pad(d)}.${pad(m)}${withYear ? '.' + y : ''}`;
  if (S.dateFmt === 'mdy') return `${pad(m)}/${pad(d)}${withYear ? '/' + y : ''}`;
  const mn = monthName(m - 1, S.lang, true);
  if (S.lang === 'ru') return `${d} ${'янв. февр. марта апр. мая июня июля авг. сент. окт. нояб. дек.'.split(' ')[m - 1]}${withYear ? ' ' + y : ''}`;
  return S.lang === 'uz' ? `${d}-${mn.toLowerCase()}${withYear ? ' ' + y : ''}` : `${mn} ${d}${withYear ? ', ' + y : ''}`;
};
export const fmtTime = (t: string, h24: boolean) => { if (!t || h24) return t; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };

// ---- Repeats
export const NOREPEAT: Repeat = { freq: 'none', interval: 1 };
export const occursOn = (anchor: string, r: Repeat, d: string) => {
  if (d < anchor) return false; if (d === anchor) return true; if (!r || r.freq === 'none') return false;
  const n = Math.max(1, r.interval || 1), days = diffDays(d, anchor);
  if (r.freq === 'daily') return days % n === 0;
  if (r.freq === 'weekdays') return dow(d) >= 1 && dow(d) <= 5;
  if (r.freq === 'weekly') return days % (7 * n) === 0;
  const a = toD(anchor), b = toD(d);
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  const step = r.freq === 'yearly' ? 12 * n : n;
  return months % step === 0 && d === addMonths(anchor, months, a.getUTCDate());
};
export const nextDate = (from: string, r: Repeat, anchorDay?: number) => {
  const n = Math.max(1, r.interval || 1);
  if (r.freq === 'daily') return addDays(from, n);
  if (r.freq === 'weekly') return addDays(from, 7 * n);
  if (r.freq === 'monthly') return addMonths(from, n, anchorDay);
  if (r.freq === 'yearly') return addMonths(from, 12 * n, anchorDay);
  let d = addDays(from, 1); while (dow(d) === 0 || dow(d) === 6) d = addDays(d, 1); return d;
};
export const newTask = (p: Partial<Task> = {}): Task => ({
  id: uid(), title: '', desc: '', cat: 'personal', pri: 'medium', date: '', start: '', due: '', dueTime: '', est: 30, spent: 0,
  repeat: { ...NOREPEAT }, tags: [], notes: '', subtasks: [], files: [], reminders: [], goalId: '', order: Date.now(), createdAt: Date.now(),
  doneAt: null, archived: false, postponed: 0, series: '', nextId: '', ...p,
});
// The follow-up instance created when a repeating task is completed. Deterministic id prevents duplicates.
export const spawnNext = (t: Task, today: string): Task | null => {
  const base = t.date || t.due; if (!base || t.repeat.freq === 'none') return null;
  const series = t.series || `${t.id}.${toD(base).getUTCDate()}`;
  const day = Number(series.split('.')[1]) || undefined;
  let d = nextDate(base, t.repeat, day); while (d < today) d = nextDate(d, t.repeat, day);
  const gap = t.due ? diffDays(t.due, base) : 0;
  return { ...t, id: `${series.split('.')[0]}_${d}`, series, date: t.date ? d : '', due: t.due ? addDays(d, gap) : '', doneAt: null, spent: 0, postponed: 0, nextId: '', createdAt: Date.now(), order: t.order,
    subtasks: t.subtasks.map(s => ({ ...s, done: false })) };
};

// ---- Statistics
export const planDate = (t: Task) => t.date || t.due;
export const counted = (t: Task) => !t.archived || !!t.doneAt;
export const deadlineOf = (t: Task, tz: string): number | null => {
  const d = t.due || t.date; if (!d) return null;
  const time = t.due ? t.dueTime : '';
  return time ? epoch(d, time, tz) : epoch(addDays(d, 1), '00:00', tz);
};
export const isOverdue = (t: Task, now: number, tz: string) => { if (t.doneAt || t.archived) return false; const d = deadlineOf(t, tz); return d != null && d <= now; };
export const pct = (a: number, b: number) => b ? Math.round(a / b * 100) : 0;
export const rate = (tasks: Task[], a: string, b: string) => {
  let total = 0, done = 0;
  for (const t of tasks) { const d = planDate(t); if (!d || d < a || d > b || !counted(t)) continue; total++; if (t.doneAt) done++; }
  return { total, done, pct: pct(done, total) };
};
export const doneByDate = (tasks: Task[], tz: string) => { const m: Record<string, Task[]> = {}; for (const t of tasks) if (t.doneAt) (m[zoned(t.doneAt, tz).date] ||= []).push(t); return m; };
export const focusMin = (s: Session[], a: string, b: string) => s.reduce((n, x) => n + (x.date >= a && x.date <= b ? x.min : 0), 0);
export const productiveMin = (tasks: Task[], s: Session[], a: string, b: string, tz: string) =>
  focusMin(s, a, b) + tasks.reduce((n, t) => { if (!t.doneAt) return n; const d = zoned(t.doneAt, tz).date; return d >= a && d <= b ? n + (t.spent || 0) : n; }, 0);
export const actualMin = (t: Task, s: Session[]) => (t.spent || 0) + s.reduce((n, x) => n + (x.taskId === t.id ? x.min : 0), 0);
export const streak = (tasks: Task[], today: string, tz: string) => {
  const days = new Set(Object.keys(doneByDate(tasks, tz)));
  let d = days.has(today) ? today : addDays(today, -1), cur = 0; while (days.has(d)) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = ''; for (const x of [...days].sort()) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { cur, best };
};
export const scheduledOn = (h: Habit, d: string) => d >= h.since && h.days.includes(dow(d));
export const habitStart = (h: Habit) => Object.keys(h.log).filter(k => h.log[k]).sort()[0] ?? h.since;
export const habitRate = (h: Habit, a: string, b: string, today: string) => {
  let total = 0, done = 0; const from = a > h.since ? a : h.since, to = b < today ? b : today;
  for (const d of range(from, to)) if (scheduledOn(h, d)) { total++; if (h.log[d]) done++; }
  return { total, done, pct: pct(done, total) };
};
export const habitStreak = (h: Habit, today: string) => {
  let cur = 0, best = 0, run = 0;
  for (const d of range(h.since, today)) {
    if (!scheduledOn(h, d)) continue;
    if (h.log[d]) { run++; best = Math.max(best, run); } else if (d !== today) run = 0;
  }
  cur = run; return { cur, best };
};
export const goalProgress = (g: Goal, tasks: Task[]) => {
  if (g.status === 'done') return 100;
  const linked = tasks.filter(t => t.goalId === g.id && counted(t));
  const total = linked.length + g.milestones.length;
  if (!total) return g.progress || 0;
  return pct(linked.filter(t => t.doneAt).length + g.milestones.filter(m => m.done).length, total);
};
export const analyze = (tasks: Task[], sessions: Session[], a: string, b: string, now: number, tz: string) => {
  const inR = tasks.filter(t => { const d = planDate(t); return d && d >= a && d <= b && counted(t); });
  const done = inR.filter(t => t.doneAt);
  const timed = done.filter(t => deadlineOf(t, tz) != null);
  const onTime = timed.filter(t => t.doneAt! <= deadlineOf(t, tz)!).length;
  const passed = inR.filter(t => { const d = deadlineOf(t, tz)!; return t.doneAt || d <= now; });
  const missed = inR.filter(t => { const d = deadlineOf(t, tz)!; return t.doneAt ? t.doneAt > d : d <= now; });
  const group = (key: (t: Task) => string) => { const m: Record<string, { total: number; done: number }> = {}; for (const t of inR) { const g = m[key(t)] ||= { total: 0, done: 0 }; g.total++; if (t.doneAt) g.done++; } return m; };
  return {
    total: inR.length, done: done.length, pct: pct(done.length, inR.length), onTime: pct(onTime, timed.length), timed: timed.length,
    missedPct: pct(missed.length, passed.length), missed, passed: passed.length, cats: group(t => t.cat), pris: group(t => t.pri),
    planned: done.reduce((n, t) => n + (t.est || 0), 0), actual: done.reduce((n, t) => n + actualMin(t, sessions), 0),
    focus: focusMin(sessions, a, b),
  };
};
// Free gaps (minutes) inside the waking window.
export const freeSlots = (blocks: [number, number][], from: number, to: number) => {
  const out: [number, number][] = []; let at = from;
  for (const [a, b] of [...blocks].sort((x, y) => x[0] - y[0])) { if (a > at) out.push([at, Math.min(a, to)]); at = Math.max(at, b); if (at >= to) break; }
  if (at < to) out.push([at, to]); return out.filter(([a, b]) => b > a);
};
export const csv = (rows: unknown[][]) => '﻿' + rows.map(r => r.map(v => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
// A real calendar reminder that fires even when this app is closed.
export const gcalLink = (title: string, date: string, start: string, durMin: number, details: string, tz: string, r: Repeat = NOREPEAT) => {
  const c = (d: string, t?: string) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
  let dates: string;
  if (start) { const end = mins(start) + (durMin || 30); dates = c(date, start) + '/' + c(addDays(date, Math.floor(end / 1440)), hm(end % 1440)); }
  else dates = c(date) + '/' + c(addDays(date, 1));
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates, details, ctz: tz });
  if (r.freq !== 'none') q.set('recur', 'RRULE:' + (r.freq === 'weekdays' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : `FREQ=${r.freq.toUpperCase()};INTERVAL=${r.interval || 1}`));
  return 'https://calendar.google.com/calendar/render?' + q.toString();
};

// ---- Reminders: every notification due at `now`. `key` makes each fire once.
export type Due = { key: string; at: number; title: string; body: string; go: string };
export const dueNotices = (tasks: Task[], events: Ev[], S: Settings, now: number, tr: (s: string) => string): Due[] => {
  const out: Due[] = [], tz = S.tz, today = zoned(now, tz).date, WINDOW = 12 * 36e5;
  const push = (key: string, at: number, title: string, body: string, go: string, w = WINDOW) => { if (at <= now && now - at < w) out.push({ key, at, title, body, go }); };
  for (const t of tasks) {
    if (t.doneAt || t.archived) continue;
    const startAt = t.date && t.start ? epoch(t.date, t.start, tz) : null;
    const dl = t.due ? deadlineOf(t, tz) : null;
    const ref = dl ?? startAt;
    if (ref != null) for (const m of t.reminders) push(`r:${t.id}:${ref}:${m}`, ref - m * 6e4, t.title, `${dl != null ? tr('Deadline') : tr('Starts')}: ${zoned(ref, tz).date} ${fmtTime(zoned(ref, tz).time, S.h24)}`, 'tasks');
    if (S.nStart && startAt != null) push(`s:${t.id}:${startAt}`, startAt, t.title, tr('Starting now'), 'planner', 36e5);
    if (S.nOverdue && ref != null) { const end = deadlineOf(t, tz)!; push(`o:${t.id}:${end}`, end, t.title, tr('This task is now overdue'), 'tasks', 7 * 864e5); }
    if (S.nDeadline && dl != null) push(`d:${t.id}:${dl}`, dl - 864e5, t.title, tr('Deadline within 24 hours'), 'tasks', 864e5);
  }
  for (const e of events) for (const d of [today, addDays(today, 1), addDays(today, 7)]) {
    if (!occursOn(e.date, e.repeat, d)) continue;
    const at = epoch(d, e.start || '09:00', tz);
    for (const m of e.reminders) push(`e:${e.id}:${at}:${m}`, at - m * 6e4, e.title, `${tr('Event')}: ${d} ${fmtTime(e.start, S.h24)}`, 'calendar');
    if (S.nStart && e.start) push(`es:${e.id}:${at}`, at, e.title, tr('Starting now'), 'calendar', 36e5);
  }
  if (S.nPlan) push(`plan:${today}`, epoch(today, S.planAt, tz), tr('Plan your day'), tr('Choose what matters most today.'), 'planner', 5 * 36e5);
  if (S.nReview) push(`review:${today}`, epoch(today, S.reviewAt, tz), tr('Daily review'), tr('Write down what went well and what to improve.'), 'planner');
  if (S.nWeekly && dow(today) === S.weeklyDay) push(`week:${today}`, epoch(today, S.reviewAt, tz), tr('Weekly review'), tr('Look back at your week.'), 'reports');
  // A reminder set for the start time itself replaces the "Starting now" notice for the same item.
  const set = new Set(out.filter(n => /^[re]:/.test(n.key)).map(n => `${n.key.split(':')[1]}:${n.at}`));
  return out.filter(n => !/^e?s:/.test(n.key) || !set.has(`${n.key.split(':')[1]}:${n.at}`));
};
// Only reminders that have just come due pop up, oldest first. Older ones (the app was closed) are just listed.
export const popups = (fresh: Due[], now: number) => fresh.filter(n => now - n.at < 10 * 6e4).sort((x, y) => x.at - y.at);
