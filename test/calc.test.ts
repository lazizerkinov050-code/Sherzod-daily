import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../src/lib';
const tz = 'Asia/Tashkent';
const at = (d: string, t = '12:00') => L.epoch(d, t, tz);
const T = (p: any) => L.newTask(p);
test('timezone conversion', () => {
  assert.equal(new Date(at('2026-11-26', '00:00')).toISOString(), '2026-11-25T19:00:00.000Z');
  assert.deepEqual(L.zoned(Date.UTC(2026, 11, 31, 20, 0), tz).date, '2027-01-01');
  assert.equal(new Date(L.epoch('2026-07-01', '09:00', 'America/New_York')).toISOString(), '2026-07-01T13:00:00.000Z');
  assert.equal(new Date(L.epoch('2026-12-01', '09:00', 'America/New_York')).toISOString(), '2026-12-01T14:00:00.000Z');
});
test('calendar maths across months and years', () => {
  assert.equal(L.daysIn(2028, 1), 29); assert.equal(L.daysIn(2027, 1), 28);
  assert.equal(L.addMonths('2027-01-31', 1), '2027-02-28'); assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.dow('2026-11-26'), 4);
  assert.deepEqual(L.period('week', '2027-01-01', 1), ['2026-12-28', '2027-01-03']);
  assert.deepEqual(L.period('week', '2026-11-26', 0), ['2026-11-22', '2026-11-28']);
  assert.deepEqual(L.period('month', '2028-02-10', 1), ['2028-02-01', '2028-02-29']);
  assert.deepEqual(L.period('year', '2026-11-26', 1), ['2026-01-01', '2026-12-31']);
});
test('day, week, month, year rates', () => {
  const x = [T({ date: '2026-11-26', doneAt: at('2026-11-26') }), T({ date: '2026-11-26' }), T({ date: '2026-11-23', doneAt: at('2026-11-23') }), T({ date: '2026-11-02' }), T({ date: '2026-01-05', doneAt: at('2026-01-05') }), T({ date: '2025-12-31' }), T({ date: '' })];
  const r = (k: L.Span) => L.rate(x, ...L.period(k, '2026-11-26', 1));
  assert.deepEqual(r('day'), { total: 2, done: 1, pct: 50 }); assert.deepEqual(r('week'), { total: 3, done: 2, pct: 67 });
  assert.deepEqual(r('month'), { total: 4, done: 2, pct: 50 }); assert.deepEqual(r('year'), { total: 5, done: 3, pct: 60 });
  assert.deepEqual(L.rate([], '2026-01-01', '2026-12-31'), { total: 0, done: 0, pct: 0 });
  assert.equal(L.rate([T({ date: '2026-11-26', archived: true })], '2026-11-26', '2026-11-26').total, 0);
});
test('overdue and on-time', () => {
  const a = T({ date: '2026-11-26', due: '2026-11-26', dueTime: '10:00' }), b = T({ date: '2026-11-26' });
  assert.equal(L.isOverdue(a, at('2026-11-26', '10:01'), tz), true); assert.equal(L.isOverdue(a, at('2026-11-26', '09:59'), tz), false);
  assert.equal(L.isOverdue(b, at('2026-11-26', '23:59'), tz), false); assert.equal(L.isOverdue(b, at('2026-11-27', '00:00'), tz), true);
  const r = L.analyze([{ ...a, doneAt: at('2026-11-26', '09:00') }, { ...a, id: 'z', doneAt: at('2026-11-26', '11:00') }], [], '2026-11-26', '2026-11-26', at('2026-11-27'), tz);
  assert.equal(r.onTime, 50); assert.equal(r.missedPct, 50);
});
test('repeats', () => {
  const m = T({ date: '2027-01-31', due: '2027-02-02', repeat: { freq: 'monthly', interval: 1 } });
  const n = L.spawnNext(m, '2027-01-31')!; assert.equal(n.date, '2027-02-28'); assert.equal(n.due, '2027-03-02');
  const n2 = L.spawnNext(n, '2027-02-28')!; assert.equal(n2.date, '2027-03-31');
  assert.equal(L.spawnNext(m, '2027-01-31')!.id, n.id);
  assert.equal(L.spawnNext(T({ date: '2026-11-27', repeat: { freq: 'weekdays', interval: 1 } }), '2026-11-27')!.date, '2026-11-30');
  assert.equal(L.occursOn('2024-02-29', { freq: 'yearly', interval: 1 }, '2027-02-28'), true);
  assert.equal(L.occursOn('2026-11-02', { freq: 'weekly', interval: 2 }, '2026-11-09'), false);
});
test('streaks and habits', () => {
  const x = ['2026-11-20', '2026-11-21', '2026-11-23', '2026-11-24', '2026-11-25'].map(d => T({ date: d, doneAt: at(d) }));
  assert.deepEqual(L.streak(x, '2026-11-26', tz), { cur: 3, best: 3 }); assert.deepEqual(L.streak(x, '2026-11-27', tz), { cur: 0, best: 3 });
  const h: L.Habit = { id: 'h', name: 'h', color: '', days: [1, 3, 5], since: '2026-11-02', log: { '2026-11-02': 1, '2026-11-04': 1, '2026-11-09': 1, '2026-11-11': 1, '2026-11-13': 1 }, archived: false };
  assert.deepEqual(L.habitStreak(h, '2026-11-13'), { cur: 3, best: 3 });
  assert.deepEqual(L.habitStreak(h, '2026-11-16'), { cur: 3, best: 3 });
  assert.deepEqual(L.habitStreak(h, '2026-11-18'), { cur: 0, best: 3 });
  assert.deepEqual(L.habitRate(h, '2026-11-02', '2026-11-30', '2026-11-13'), { total: 6, done: 5, pct: 83 });
});
test('reminders', () => {
  const S = L.DEFAULTS, t = T({ title: 'x', due: '2026-11-26', dueTime: '15:00', reminders: [60, 5] });
  const keys = (now: number) => L.dueNotices([t], [], { ...S, nPlan: false, nReview: false, nWeekly: false, nDeadline: false, nOverdue: false }, now, s => s).map(n => n.key.split(':').pop());
  assert.deepEqual(keys(at('2026-11-26', '13:59')), []); assert.deepEqual(keys(at('2026-11-26', '14:00')), ['60']);
  assert.deepEqual(keys(at('2026-11-26', '14:55')).sort(), ['5', '60']);
  assert.deepEqual(keys(at('2026-11-27', '09:00')), []);
  assert.equal(L.dueNotices([{ ...t, doneAt: 1 }], [], S, at('2026-11-26', '14:55'), s => s).some(n => n.key.startsWith('r:')), false);
});
test('only what was set rings, once each, and old ones stay quiet', () => {
  const t = T({ title: 'x', date: '2026-11-26', start: '15:00', reminders: [0] }), now = at('2026-11-26', '15:01');
  assert.deepEqual(L.dueNotices([t], [], L.DEFAULTS, now, s => s).map(n => n.key[0]), ['r']);
  assert.deepEqual(L.dueNotices([{ ...t, reminders: [] }], [], L.DEFAULTS, now, s => s).map(n => n.key[0]), ['s']);
  const old = L.readSettings({ nPlan: true, nReview: true, nOverdue: true, nStart: false, rules: undefined });
  assert.deepEqual([old.nPlan, old.nReview, old.nOverdue, old.nStart, old.rules], [false, false, false, false, 2]);
  assert.equal(L.readSettings({ nPlan: true, rules: 2 }).nPlan, true); assert.equal(L.readSettings().nPlan, false);
  const due = [3, 40, 1, 700].map(m => ({ key: String(m), at: now - m * 6e4, title: '', body: '', go: '' }));
  assert.deepEqual(L.popups(due, now).map(n => n.key), ['3', '1']);
});
test('free time and CSV safety', () => {
  assert.deepEqual(L.freeSlots([[600, 660], [630, 700], [900, 960]], 420, 1380), [[420, 600], [700, 900], [960, 1380]]);
  assert.match(L.csv([['=1+1', 'a,b', -5]]), /'=1\+1,"a,b",-5/);
});
import * as X from '../src/exam';
test('spaced repetition boxes', () => {
  let c = { box: 0, due: '2026-12-28', seen: 0 };
  const waits = []; for (let i = 0; i < 7; i++) { c = X.answer(c, true, '2026-12-30', i); waits.push([c.box, c.due]); }
  assert.deepEqual(waits.slice(0, 3), [[1, '2026-12-31'], [2, '2027-01-02'], [3, '2027-01-06']]);
  assert.equal(c.box, X.LEARNED); assert.equal(c.due, '2027-01-29');
  const wrong = X.answer(c, false, '2026-12-30', 99); assert.deepEqual([wrong.box, wrong.due], [0, '2026-12-30']);
  assert.deepEqual(X.dueList([{ box: 0, due: '2026-12-30', seen: 5 }, { box: 0, due: '2026-12-31', seen: 0 }, { box: 0, due: '2026-12-01', seen: 1 }], '2026-12-30').map(x => x.seen), [1, 5]);
});
test('exam scores and countdown', () => {
  assert.equal(X.totalScore('ielts', [6.5, 6.5, 5, 7]), 6.5); assert.equal(X.totalScore('ielts', [7, 7, 6.5, 6.5]), 7); assert.equal(X.totalScore('ielts', [6, 6, 6.5, 6.5]), 6.5); assert.equal(X.totalScore('ielts', [8, 8, 8, 8.5]), 8);
  assert.equal(X.totalScore('sat', [720, 790]), 1510);
  assert.ok(X.validPart('ielts', 7.5)); assert.ok(!X.validPart('ielts', 7.3)); assert.ok(!X.validPart('ielts', 9.5)); assert.ok(X.validPart('sat', 200)); assert.ok(!X.validPart('sat', 805)); assert.ok(!X.validPart('sat', NaN));
  assert.equal(X.daysLeft('2027-01-01', '2026-11-27'), 35);
});
test('word list parsing', () => {
  assert.deepEqual(X.parseWords('abundant - mo‘l\nscarce – kam\nwell-known = mashhur\nrapid: tez\nvast\tulkan\nnonsense\n'), [
    { word: 'abundant', meaning: 'mo‘l' }, { word: 'scarce', meaning: 'kam' }, { word: 'well-known', meaning: 'mashhur' }, { word: 'rapid', meaning: 'tez' }, { word: 'vast', meaning: 'ulkan' }]);
});
