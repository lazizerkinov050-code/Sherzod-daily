// Dashboard, Tasks, Planner, Calendar
import React, { useEffect, useState } from 'react';
import * as L from './lib';
import type { Task, Ev, Review } from './lib';
import { store } from './store';
import { Moon, Candles } from './vibe';
import { resolveBg } from './scene';
import { StudyWidget } from './study';
import { useApp, Card, Empty, Ring, Columns, TaskRow, QuickAdd, Check, Progress, Seg, Nav, Field, Menu, taskSort, priRank, catOf, dur } from './ui';
import { LuSlidersHorizontal, LuArrowUp, LuArrowDown, LuEye, LuEyeOff, LuFlame, LuPlus, LuSearch, LuBell, LuDiamond, LuCalendar, LuListTodo } from 'react-icons/lu';

export const dayName = (d: string, lang: 'en'|'uz'|'ru') => L.NAMES[lang].days[L.dow(d)];
export type Item = { key: string; start: number; end: number; title: string; color: string; task?: Task; ev?: Ev; ghost?: boolean; kind: 'task'|'event'|'deadline' };
// Everything visible on one date, including future copies of repeating tasks.
export function useDayItems() {
  const a = useApp();
  return (d: string): Item[] => {
    const out: Item[] = [];
    for (const x of a.tasks) {
      if (x.archived && !x.doneAt) continue;
      const color = catOf(a.S, x.cat).color;
      const planned = x.date === d, ghost = !planned && !x.doneAt && x.repeat.freq !== 'none' && !!x.date && d > x.date && d > a.today && L.occursOn(x.date, x.repeat, d);
      if (planned || ghost) { const s = x.start ? L.mins(x.start) : -1; out.push({ key: x.id + d, start: s, end: s < 0 ? -1 : Math.min(1440, s + (x.est || 30)), title: x.title, color, task: x, ghost, kind: 'task' }); }
      if (x.due === d && x.date !== d) { const s = x.dueTime ? L.mins(x.dueTime) : -1; out.push({ key: x.id + 'due', start: s, end: s < 0 ? -1 : s + 30, title: x.title, color, task: x, kind: 'deadline' }); }
    }
    for (const e of a.events) if (L.occursOn(e.date, e.repeat, d)) { const s = e.start ? L.mins(e.start) : -1; out.push({ key: e.id + d, start: s, end: s < 0 ? -1 : e.end ? L.mins(e.end) : s + 60, title: e.title, color: catOf(a.S, e.cat).color, ev: e, kind: 'event' }); }
    return out.sort((x, y) => x.start - y.start);
  };
}

function Ribbon({ date }: { date: string }) {
  const a = useApp(), { S, t } = a, items = useDayItems()(date).filter(i => i.start >= 0 && i.kind !== 'deadline');
  const now = L.mins(a.time);
  return <div className="ribbon-wrap"><div className="ribbon">
    {items.map(i => <button key={i.key} title={`${L.fmtTime(L.hm(i.start), S.h24)} ${i.title}`} aria-label={`${L.hm(i.start)} ${i.title}`} className={i.task?.doneAt ? 'done' : ''} style={{ left: `${i.start / 14.4}%`, width: `${Math.max(.8, (i.end - i.start) / 14.4)}%`, background: i.color }} onClick={() => i.task ? a.editTask(i.task) : a.editEvent(i.ev)} />)}
    {date === a.today && <i className="now" style={{ left: `${now / 14.4}%` }} />}
  </div><div className="hours">{[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => <span key={h} style={{ left: `${h / .24}%` }}>{L.pad(h)}</span>)}</div></div>;
}

export function HabitToday({ date }: { date: string }) {
  const a = useApp(); const list = a.habits.filter(h => !h.archived && L.scheduledOn(h, date));
  if (!list.length) return <Empty text={a.t('No habits scheduled for this day.')}><button className="btn sm" onClick={() => a.go('habits')}>{a.t('Set up habits')}</button></Empty>;
  return <div className="stack">{list.map(h => <div className="row" key={h.id}><Check on={!!h.log[date]} color={h.color} label={h.name} onClick={() => store.put('habits', { ...h, log: { ...h.log, [date]: h.log[date] ? 0 : 1 } })} /><span className={'grow' + (h.log[date] ? ' struck' : '')}>{h.name}</span><span className="muted num"><LuFlame /> {L.habitStreak(h, a.today).cur}</span></div>)}</div>;
}

const WIDGET_NAMES: Record<string, string> = { today: 'Today', study: 'Exam preparation', ribbon: 'Day timeline', rates: 'Productivity', counts: 'Statistics', chart: 'Daily performance', agenda: "Today's tasks", deadlines: 'Deadlines', goals: 'Active goals', habits: 'Habits' };
export function Dashboard() {
  const a = useApp(), { S, t, today } = a; const [edit, setEdit] = useState(false);
  // A section added in an update takes its usual place, not the bottom of a saved layout.
  const saved = S.widgets.includes('study') ? S.widgets : S.widgets.flatMap(w => w === 'today' ? [w, 'study'] : [w]);
  const order = [...saved.filter(w => w in WIDGET_NAMES), ...Object.keys(WIDGET_NAMES).filter(w => !saved.includes(w))];
  const r = (k: L.Span) => L.rate(a.tasks, ...L.period(k, today, S.weekStart));
  const day = r('day');
  const open = a.tasks.filter(x => !x.doneAt && !x.archived);
  const todays = open.filter(x => L.planDate(x) === today).sort(taskSort(S));
  const doneToday = L.doneByDate(a.tasks, S.tz)[today] || [];
  const over = open.filter(x => L.isOverdue(x, a.now, S.tz)).sort(taskSort(S));
  const upcoming = open.filter(x => { const d = L.deadlineOf(x, S.tz); return x.due && d! > a.now && x.due <= L.addDays(today, 7); }).sort((x, y) => L.deadlineOf(x, S.tz)! - L.deadlineOf(y, S.tz)!);
  const activeGoals = a.goals.filter(g => g.status === 'active');
  const streak = L.streak(a.tasks, today, S.tz);
  const hs = a.habits.filter(h => !h.archived && L.scheduledOn(h, today)), hd = hs.filter(h => h.log[today]).length;
  const hour = Math.floor(L.mins(a.time) / 60);
  const greet = t(hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 22 ? 'Good evening' : 'Good night');
  const [y, m] = today.split('-').map(Number);
  const bg = resolveBg(S.bg, a.time);
  const days = L.range(L.addDays(today, -13), today);
  const totalMin = L.productiveMin(a.tasks, a.sessions, '0000', '9999', S.tz), todayMin = L.productiveMin(a.tasks, a.sessions, today, today, S.tz);
  const w: Record<string, React.ReactNode> = {
    today: <section className="hero card">
      <div className="hero-text"><p className="appname">Sherzod Daily</p><p className="muted">{dayName(today, S.lang)}, {L.fmtDate(today, { ...S, dateFmt: 'long' }, false)} · {L.monthName(m - 1, S.lang)} {y}</p>
        <h1>{greet}{S.name ? `, ${S.name}` : ''}</h1>
        <div className="clock num">{L.fmtTime(a.time, S.h24)}<small>:{L.zoned(a.now, S.tz).sec}</small></div>
        <p className="muted small">{S.tz.replace('_', ' ')}</p></div>
      {(bg === 'moon' || bg === 'night') && <div className="vibe">{bg === 'moon' && <Moon id="hero-moon" />}<Candles id="hero-candles" /></div>}
      <div className="hero-stats"><Ring value={day.pct} label={t('today')} />
        <dl><div><dt>{t('Completed today')}</dt><dd>{doneToday.length}</dd></div><div><dt>{t('Remaining today')}</dt><dd>{todays.length}</dd></div><div><dt>{t('Scheduled today')}</dt><dd>{day.total}</dd></div></dl></div>
      {!day.total && <p className="muted small wide">{t('Not enough data yet: schedule a task for today to see your completion rate.')}</p>}</section>,
    study: <StudyWidget />,
    ribbon: <Card title={t('Day timeline')} action={<button className="btn sm ghost" onClick={() => a.go('planner')}>{t('Open planner')}</button>}><Ribbon date={today} /></Card>,
    rates: <Card title={t('Productivity')}><div className="tiles four">{([['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']] as const).map(([k, l]) => { const v = r(k); return <div className="tile" key={k}><span>{t(l)}</span><strong>{v.pct}%</strong><Progress value={v.pct} /><small>{v.total ? `${v.done}/${v.total} ${t('tasks')}` : t('Not enough data')}</small></div>; })}</div></Card>,
    counts: <Card title={t('Statistics')}><div className="tiles">
      {([['Total completed', a.tasks.filter(x => x.doneAt).length, 'tasks'], ['Overdue tasks', over.length, 'tasks'], ['Upcoming deadlines', upcoming.length, 'tasks'], ['Active goals', activeGoals.length, 'goals'], ['Current streak', `${streak.cur} ${t(streak.cur === 1 ? 'day' : 'days')}`, 'reports'], ['Habits today', hs.length ? `${hd}/${hs.length} · ${L.pct(hd, hs.length)}%` : '0%', 'habits'], ['Productive today', dur(todayMin, t), 'focus'], ['Total productive time', dur(totalMin, t), 'analytics']] as [string, React.ReactNode, string][]).map(([l, v, p]) => <button className={'tile' + (l === 'Overdue tasks' && over.length ? ' alert' : '')} key={l} onClick={() => a.go(p)}><span>{t(l)}</span><strong>{v}</strong></button>)}</div></Card>,
    chart: <Card title={t('Daily performance, last 14 days')}>{days.some(d => L.rate(a.tasks, d, d).total) ? <Columns max={100} unit="%" data={days.map(d => { const v = L.rate(a.tasks, d, d); return { label: String(+d.slice(8)), value: v.pct, tip: `${L.fmtDate(d, S, false)}: ${v.pct}% (${v.done}/${v.total})` }; })} /> : <Empty text={t('Not enough data yet. Schedule and complete tasks to draw this chart.')} />}</Card>,
    agenda: <Card title={t("Today's tasks")} action={<button className="btn sm ghost" onClick={() => a.go('tasks')}>{t('All tasks')}</button>}><QuickAdd />{todays.length ? todays.map(x => <TaskRow key={x.id} task={x} />) : <Empty text={day.total ? t('Everything scheduled for today is done.') : t('Nothing scheduled for today yet.')} />}
      {doneToday.length > 0 && <details><summary>{t('Completed today')} ({doneToday.length})</summary>{doneToday.map(x => <TaskRow key={x.id} task={x} />)}</details>}</Card>,
    deadlines: <Card title={t('Deadlines')}>{over.length + upcoming.length ? <>{over.slice(0, 6).map(x => <TaskRow key={x.id} task={x} />)}{over.length > 6 && <button className="btn sm ghost" onClick={() => a.go('tasks')}>+{over.length - 6} {t('more overdue')}</button>}{upcoming.filter(x => !over.includes(x)).slice(0, 6).map(x => <TaskRow key={x.id} task={x} />)}</> : <Empty text={t('No overdue tasks and no deadlines in the next 7 days.')} />}</Card>,
    goals: <Card title={t('Active goals')} action={<button className="btn sm ghost" onClick={() => a.go('goals')}>{t('Manage')}</button>}>{activeGoals.length ? <div className="stack">{activeGoals.slice(0, 5).map(g => { const p = L.goalProgress(g, a.tasks); return <div key={g.id}><div className="row between"><span>{g.title}</span><span className="muted num">{p}%</span></div><Progress value={p} /></div>; })}</div> : <Empty text={t('No active goals.')}><button className="btn sm" onClick={() => a.go('goals')}>{t('Create a goal')}</button></Empty>}</Card>,
    habits: <Card title={t('Habits')}><HabitToday date={today} /></Card>,
  };
  const move = (i: number, d: number) => { const n = [...order]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; a.save({ widgets: n }); };
  const half = ['chart', 'agenda', 'deadlines', 'goals', 'habits', 'counts', 'rates'];
  return <div className="page">
    <div className="row end"><button className="btn sm" onClick={() => setEdit(!edit)}><LuSlidersHorizontal />{edit ? t('Done customizing') : t('Customize dashboard')}</button></div>
    {edit && <Card title={t('Choose and reorder sections')}><div className="stack">{order.map((id, i) => { const off = S.hidden.includes(id); return <div className="row" key={id}><span className={'grow' + (off ? ' muted' : '')}>{t(WIDGET_NAMES[id])}</span><button className="icon" aria-label={t('Move up')} disabled={!i} onClick={() => move(i, -1)}><LuArrowUp /></button><button className="icon" aria-label={t('Move down')} disabled={i === order.length - 1} onClick={() => move(i, 1)}><LuArrowDown /></button><button className="icon" aria-label={off ? t('Show') : t('Hide')} onClick={() => a.save({ hidden: off ? S.hidden.filter(x => x !== id) : [...S.hidden, id] })}>{off ? <LuEyeOff /> : <LuEye />}</button></div>; })}</div></Card>}
    <div className="dash">{order.filter(id => !S.hidden.includes(id)).map(id => <div key={id} data-widget={id} className={half.includes(id) ? 'half' : 'full'}>{w[id]}</div>)}</div>
  </div>;
}

export function Tasks() {
  const a = useApp(), { S, t, today } = a;
  const [tab, setTab] = useState<'active'|'completed'|'archived'|'all'>('active');
  const blank = { q: '', cat: '', pri: '', status: '', dl: '', from: '', to: '' };
  const [f, setF] = useState(blank); const [more, setMore] = useState(false);
  const [sort, setSort] = useState<'manual'|'date'|'priority'>('manual');
  const [drag, setDrag] = useState(''); const [limit, setLimit] = useState(100);
  const set = (p: Partial<typeof blank>) => setF({ ...f, ...p });
  let list = a.tasks.filter(x => tab === 'all' ? true : tab === 'archived' ? x.archived : !x.archived && (tab === 'completed') === !!x.doneAt);
  list = list.filter(x => {
    const d = L.planDate(x), over = L.isOverdue(x, a.now, S.tz), q = f.q.toLowerCase();
    return (!q || `${x.title} ${x.desc} ${x.notes} ${x.tags.join(' ')}`.toLowerCase().includes(q)) && (!f.cat || x.cat === f.cat) && (!f.pri || x.pri === f.pri)
      && (!f.from || (!!d && d >= f.from)) && (!f.to || (!!d && d <= f.to))
      && (!f.status || (f.status === 'overdue' ? over : f.status === 'today' ? d === today : f.status === 'upcoming' ? !x.doneAt && d > today : f.status === 'progress' ? !x.doneAt && x.subtasks.some(s => s.done) : !d))
      && (!f.dl || (f.dl === 'has' ? !!x.due : f.dl === 'none' ? !x.due : f.dl === 'missed' ? over || (!!x.doneAt && !!x.due && x.doneAt > L.deadlineOf(x, S.tz)!) : !!x.due && x.due >= today && x.due <= L.addDays(today, 7)));
  });
  list.sort(tab === 'completed' ? (x, y) => y.doneAt! - x.doneAt! : sort === 'manual' ? (x, y) => x.order - y.order : sort === 'date' ? taskSort(S) : (x, y) => priRank(S, y.pri) - priRank(S, x.pri) || taskSort(S)(x, y));
  const manual = sort === 'manual' && tab === 'active';
  // Moving a row takes a position between its new neighbours, so only one task is rewritten.
  const place = (id: string, index: number) => { const rest = list.filter(x => x.id !== id), item = list.find(x => x.id === id); if (!item) return; const p = rest[index - 1], n = rest[index]; store.put('tasks', { ...item, order: p && n ? (p.order + n.order) / 2 : p ? p.order + 1000 : n ? n.order - 1000 : item.order }); };
  const active = Object.values(f).filter(Boolean).length;
  return <div className="page">
    <QuickAdd placeholder={t('Add a task for today and press Enter')} />
    <div className="toolbar"><Seg value={tab} onChange={v => { setTab(v); setLimit(100); }} options={[['active', t('Active')], ['completed', t('Completed')], ['archived', t('Archived')], ['all', t('All')]]} />
      <div className="search grow"><LuSearch /><input aria-label={t('Search tasks')} placeholder={t('Search tasks')} value={f.q} onChange={e => set({ q: e.target.value })} /></div>
      <button className="btn sm" aria-expanded={more} onClick={() => setMore(!more)}><LuSlidersHorizontal />{t('Filters')}{active ? ` (${active})` : ''}</button>
      {tab === 'active' && <select aria-label={t('Sort')} className="auto" value={sort} onChange={e => setSort(e.target.value as any)}><option value="manual">{t('My order')}</option><option value="date">{t('By date')}</option><option value="priority">{t('By priority')}</option></select>}</div>
    {more && <Card><div className="form">
      <Field label={t('Category')}><select value={f.cat} onChange={e => set({ cat: e.target.value })}><option value="">{t('Any')}</option>{S.cats.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></Field>
      <Field label={t('Priority')}><select value={f.pri} onChange={e => set({ pri: e.target.value })}><option value="">{t('Any')}</option>{S.pris.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></Field>
      <Field label={t('Status')}><select value={f.status} onChange={e => set({ status: e.target.value })}><option value="">{t('Any')}</option><option value="today">{t('Today')}</option><option value="upcoming">{t('Upcoming')}</option><option value="overdue">{t('Overdue')}</option><option value="progress">{t('In progress')}</option><option value="nodate">{t('No date')}</option></select></Field>
      <Field label={t('Deadline')}><select value={f.dl} onChange={e => set({ dl: e.target.value })}><option value="">{t('Any')}</option><option value="has">{t('Has deadline')}</option><option value="week">{t('Next 7 days')}</option><option value="missed">{t('Missed')}</option><option value="none">{t('No deadline')}</option></select></Field>
      <Field label={t('From date')}><input type="date" value={f.from} onChange={e => set({ from: e.target.value })} /></Field>
      <Field label={t('To date')}><input type="date" value={f.to} onChange={e => set({ to: e.target.value })} /></Field>
      <button className="btn sm" onClick={() => setF(blank)}>{t('Clear filters')}</button></div></Card>}
    <Card>{list.length ? <>{list.slice(0, limit).map((x, i) => <TaskRow key={x.id} task={x} onMove={manual ? d => { const j = i + d; if (j >= 0 && j < list.length) place(x.id, j); } : undefined}
      drag={manual ? { draggable: true, onDragStart: e => { e.dataTransfer.setData('text/plain', x.id); setDrag(x.id); }, onDragOver: e => e.preventDefault(), onDrop: e => { e.preventDefault(); if (drag && drag !== x.id) place(drag, i); setDrag(''); }, onDragEnd: () => setDrag('') } : undefined} />)}
      {list.length > limit && <button className="btn sm" onClick={() => setLimit(limit + 200)}>{t('Show more')} ({list.length - limit})</button>}</>
      : <Empty text={active ? t('No tasks match these filters.') : tab === 'completed' ? t('Completed tasks will be kept here.') : tab === 'archived' ? t('Nothing archived.') : t('No tasks yet. Add your first one above.')} />}</Card>
    {manual && list.length > 1 && <p className="muted small">{t('Drag tasks to reorder them. On a phone, use Move up and Move down in the task menu.')}</p>}
  </div>;
}

function ReviewForm({ date }: { date: string }) {
  const a = useApp(), { t } = a; const saved: Review = a.data.reviews[date] || { id: date, acc: '', fail: '', well: '', improve: '', mood: 0 };
  const [f, setF] = useState(saved); const [dirty, setDirty] = useState(false);
  useEffect(() => { if (!dirty) setF(saved); }, [date, JSON.stringify(saved)]);
  const done = (L.doneByDate(a.tasks, a.S.tz)[date] || []).map(x => '• ' + x.title).join('\n');
  const left = a.tasks.filter(x => !x.doneAt && !x.archived && L.planDate(x) === date).map(x => '• ' + x.title).join('\n');
  const set = (p: Partial<Review>) => { setF({ ...f, ...p }); setDirty(true); };
  const save = () => { if (dirty) { store.put('reviews', f); setDirty(false); a.toast(t('Review saved')); } };
  useEffect(() => { if (!dirty) return; const h = setTimeout(save, 1500); return () => clearTimeout(h); }, [f, dirty]);
  const Q = ([k, label, hint]: [keyof Review, string, string]) => <div className="field" key={k}><span>{t(label)}</span><textarea aria-label={t(label)} rows={4} value={f[k] as string} onChange={e => set({ [k]: e.target.value })} onBlur={save} />{hint && !f[k] && <button type="button" className="btn sm ghost" onClick={() => set({ [k]: hint })}>{t('Fill from my tasks')}</button>}</div>;
  return <Card title={t('Daily review')} action={<span className="muted small">{dirty ? t('Saving…') : a.data.reviews[date] ? t('Saved') : ''}</span>}><div className="form two">
    {Q(['acc', 'What did I accomplish today?', done])}{Q(['fail', 'What did I fail to complete?', left])}{Q(['well', 'What went well?', ''])}{Q(['improve', 'What should I improve tomorrow?', ''])}</div>
    <div className="row wrap"><span className="muted">{t('How was the day?')}</span>{[1, 2, 3, 4, 5].map(n => <button key={n} className={'chip' + (f.mood === n ? ' on' : '')} aria-pressed={f.mood === n} onClick={() => set({ mood: n })}>{n}/5</button>)}</div></Card>;
}

const PERIODS: [string, number, number][] = [['Morning', 300, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1260], ['Night', 1260, 1740]];
export function Planner() {
  const a = useApp(), { S, t, today } = a; const [date, setDate] = useState(today); const items = useDayItems()(date);
  const now = L.mins(a.time); const isToday = date === today;
  const timed = items.filter(i => i.start >= 0 && i.kind !== 'deadline');
  const untimed = items.filter(i => i.start < 0);
  const stats = L.rate(a.tasks, date, date);
  const wake = L.mins(S.dayStart), sleep = Math.max(wake + 60, L.mins(S.dayEnd));
  const from = isToday ? Math.max(wake, now) : date < today ? sleep : wake;
  const free = L.freeSlots(timed.map(i => [i.start, i.end] as [number, number]), from, sleep);
  const current = isToday ? timed.filter(i => i.start <= now && i.end > now && !i.task?.doneAt) : [];
  const upcoming = timed.filter(i => (date > today || (isToday && i.start > now)) && !i.task?.doneAt);
  const missed = items.filter(i => i.task && !i.ghost && i.kind === 'task' && !i.task.doneAt && (date < today || (isToday && i.start >= 0 && i.end <= now)));
  const completed = items.filter(i => i.task?.doneAt && i.kind === 'task');
  const schedule = (id: string, h: number) => { const x = a.data.tasks[id] as Task; if (!x) return; store.put('tasks', { ...x, date, start: `${L.pad(h)}:00`, due: x.due && x.due < date ? date : x.due }); a.toast(`${t('Scheduled at')} ${L.pad(h)}:00`, () => store.put('tasks', x)); };
  const line = (i: Item) => <div key={i.key} className={'slot' + (i.task?.doneAt ? ' done' : '') + (i.ghost ? ' ghost' : '')} style={{ ['--c' as any]: i.color }} draggable={!!i.task && !i.ghost} onDragStart={e => i.task && e.dataTransfer.setData('text/plain', i.task.id)}>
    {i.task && !i.ghost ? <Check on={!!i.task.doneAt} label={i.title} onClick={() => a.toggle(i.task!)} /> : <LuCalendar />}
    <button onClick={() => i.task ? a.editTask(i.task) : a.editEvent(i.ev)}><span>{i.title}</span><small>{i.start >= 0 ? `${L.fmtTime(L.hm(i.start), S.h24)} – ${L.fmtTime(L.hm(i.end), S.h24)}` : t('Any time')}{i.kind === 'deadline' ? ' · ' + t('Deadline') : ''}{i.ghost ? ' · ' + t('Repeats') : ''}</small></button></div>;
  const group = (title: string, list: Item[], empty: string) => <Card title={`${t(title)} (${list.length})`}>{list.length ? list.map(line) : <p className="muted small">{t(empty)}</p>}</Card>;
  const unscheduled = a.tasks.filter(x => !x.doneAt && !x.archived && ((x.date === date && !x.start) || (!x.date)));
  return <div className="page">
    <div className="toolbar"><Nav label={`${dayName(date, S.lang)}, ${L.fmtDate(date, S)}`} prev={() => setDate(L.addDays(date, -1))} next={() => setDate(L.addDays(date, 1))} now={() => setDate(today)} /><input type="date" aria-label={t('Date')} className="auto" value={date} onChange={e => e.target.value && setDate(e.target.value)} /><span className="grow" /><button className="btn sm" onClick={() => a.editEvent({ date })}><LuPlus />{t('Event')}</button><button className="btn sm primary" onClick={() => a.editTask({ date })}><LuPlus />{t('Task')}</button></div>
    <div className="tiles"><div className="tile"><span>{t('Daily performance')}</span><strong>{stats.pct}%</strong><small>{stats.total ? `${stats.done}/${stats.total} ${t('tasks')}` : t('Not enough data')}</small></div>
      <div className="tile"><span>{t('Planned time')}</span><strong>{dur(timed.reduce((n, i) => n + i.end - i.start, 0), t)}</strong></div>
      <div className="tile"><span>{t('Free time left')}</span><strong>{dur(free.reduce((n, [x, y]) => n + y - x, 0), t)}</strong><small>{free.slice(0, 3).map(([x, y]) => `${L.hm(x)}–${L.hm(y)}`).join(', ') || '—'}</small></div>
      <div className="tile"><span>{t('Current activity')}</span><strong className="mid">{current[0]?.title || t('Nothing right now')}</strong><small>{upcoming[0] ? `${t('Next')}: ${L.fmtTime(L.hm(upcoming[0].start), S.h24)} ${upcoming[0].title}` : ''}</small></div></div>
    <Card><Ribbon date={date} /></Card>
    <div className="grid4">{PERIODS.map(([name, x, y]) => { const list = timed.filter(i => (i.start >= x && i.start < y) || (name === 'Night' && i.start < 300)); return <Card key={name} title={t(name)} action={<small className="muted num">{L.hm(x)}–{L.hm(y % 1440)}</small>}>{list.length ? list.map(line) : <p className="muted small">{t('Free')}</p>}</Card>; })}</div>
    <div className="split"><Card title={t('Hourly timeline 00:00–23:59')}><p className="muted small">{t('Drag a task onto an hour, or press + to create one.')}</p><div className="timeline">{Array.from({ length: 24 }, (_, h) => <div key={h} className={'hour' + (isToday && Math.floor(now / 60) === h ? ' cur' : '')} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); schedule(e.dataTransfer.getData('text/plain'), h); }}><time>{L.fmtTime(`${L.pad(h)}:00`, S.h24)}</time><div>{timed.filter(i => Math.floor(i.start / 60) === h).map(line)}</div><button className="icon" aria-label={`${t('Add task at')} ${L.pad(h)}:00`} onClick={() => a.editTask({ date, start: `${L.pad(h)}:00` })}><LuPlus /></button></div>)}</div></Card>
      <div className="stack"><Card title={t('Unscheduled')}>{unscheduled.length ? unscheduled.slice(0, 30).map(x => <div key={x.id} className="slot" style={{ ['--c' as any]: catOf(S, x.cat).color }} draggable onDragStart={e => e.dataTransfer.setData('text/plain', x.id)}><Check on={false} label={x.title} onClick={() => a.toggle(x)} /><button onClick={() => a.editTask(x)}><span>{x.title}</span><small>{x.date ? t('Any time') : t('No date')} · {dur(x.est, t)}</small></button><select aria-label={`${t('Schedule')}: ${x.title}`} className="auto" value="" onChange={e => e.target.value !== '' && schedule(x.id, +e.target.value)}><option value="">{t('Schedule')}</option>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{L.pad(h)}:00</option>)}</select></div>) : <p className="muted small">{t('No unscheduled tasks.')}</p>}</Card>
        {untimed.filter(i => i.kind !== 'task').length > 0 && group('All day and deadlines', untimed.filter(i => i.kind !== 'task'), '')}
        {group('Upcoming', upcoming, 'Nothing upcoming.')}{group('Missed', missed, 'Nothing missed.')}{group('Completed', completed, 'Nothing completed yet.')}</div></div>
    <ReviewForm key={date} date={date} />
  </div>;
}

export function Calendar() {
  const a = useApp(), { S, t, today } = a; const itemsOn = useDayItems();
  const [view, setView] = useState<L.Span>('month'); const [date, setDate] = useState(today);
  const [y, m] = date.split('-').map(Number);
  const [wa, wb] = L.period('week', date, S.weekStart);
  const label = view === 'day' ? `${dayName(date, S.lang)}, ${L.fmtDate(date, S)}` : view === 'week' ? `${L.fmtDate(wa, S, false)} – ${L.fmtDate(wb, S)}` : view === 'month' ? `${L.monthName(m - 1, S.lang)} ${y}` : String(y);
  const week = Array.from({ length: 7 }, (_, i) => (S.weekStart + i) % 7);
  const gridStart = (first: string) => L.period('week', first, S.weekStart)[0];
  const remindersOn = (d: string) => { const out: { key: string; text: string; open: () => void }[] = []; for (const o of [0, 1, 7]) for (const i of itemsOn(L.addDays(d, o))) { const rem = i.task ? i.task.reminders : i.ev!.reminders; if (i.task?.doneAt || i.ghost) continue; const base = i.start >= 0 ? i.start : 540; if (i.task && i.task.due && i.kind === 'task' && i.task.due !== i.task.date) continue; for (const mins of rem) { const at = o * 1440 + base - mins; if (at >= 0 && at < 1440) out.push({ key: i.key + mins, text: `${L.fmtTime(L.hm(at), S.h24)} ${i.title}`, open: () => i.task ? a.editTask(i.task) : a.editEvent(i.ev) }); } } return out; };
  const drop = (d: string) => ({ onDragOver: (e: React.DragEvent) => e.preventDefault(), onDrop: (e: React.DragEvent) => { e.preventDefault(); const [id, kind] = e.dataTransfer.getData('text/plain').split('|'); const x = a.data.tasks[id] as Task; if (!x) return; const next = kind === 'deadline' ? { ...x, due: d } : { ...x, date: d, due: x.due && x.due < d ? d : x.due }; store.put('tasks', next); a.toast(`${t('Moved to')} ${L.fmtDate(d, S)}`, () => store.put('tasks', x)); } });
  const chip = (i: Item) => <button key={i.key} className={'cal-item ' + i.kind + (i.task?.doneAt ? ' done' : '') + (i.ghost ? ' ghost' : '')} style={{ ['--c' as any]: i.color }} draggable={!!i.task && !i.ghost} onDragStart={e => e.dataTransfer.setData('text/plain', `${i.task!.id}|${i.kind}`)} onClick={e => { e.stopPropagation(); i.task ? a.editTask(i.task) : a.editEvent(i.ev); }}>{i.kind === 'deadline' && <LuDiamond />}{i.start >= 0 && <small>{L.fmtTime(L.hm(i.start), S.h24)}</small>}<span>{i.title}</span></button>;
  const open = (d: string) => { setDate(d); setView('day'); };
  const dayList = (d: string) => { const list = itemsOn(d), rem = remindersOn(d); return <>{list.map(chip)}{rem.map(r => <button key={r.key} className="cal-item reminder" onClick={e => { e.stopPropagation(); r.open(); }}><LuBell /><span>{r.text}</span></button>)}</>; };
  return <div className="page">
    <div className="toolbar"><Seg value={view} onChange={setView} options={[['day', t('Day')], ['week', t('Week')], ['month', t('Month')], ['year', t('Year')]]} /><Nav label={label} prev={() => setDate(L.shift(view, date, -1))} next={() => setDate(L.shift(view, date, 1))} now={() => setDate(today)} /><input type="date" className="auto" aria-label={t('Jump to date')} value={date} onChange={e => e.target.value && setDate(e.target.value)} /><span className="grow" /><button className="btn sm" onClick={() => a.editEvent({ date })}><LuPlus />{t('Event')}</button><button className="btn sm primary" onClick={() => a.editTask({ date })}><LuPlus />{t('Task')}</button></div>
    {view === 'month' && (() => { const first = `${date.slice(0, 7)}-01`, start = gridStart(first); const cells = L.range(start, L.addDays(start, Math.ceil((L.diffDays(first, start) + L.daysIn(y, m - 1)) / 7) * 7 - 1));
      return <><div className="month"><div className="dow">{week.map(d => <span key={d}>{L.NAMES[S.lang].short[d]}</span>)}</div><div className="cells">{cells.map(d => { const list = itemsOn(d), rem = remindersOn(d), total = list.length + rem.length; return <div key={d} data-date={d} className={'cell' + (d.slice(0, 7) !== date.slice(0, 7) ? ' out' : '') + (d === today ? ' today' : '') + (d === date ? ' sel' : '')} onClick={() => { if (window.matchMedia('(max-width:700px)').matches) setDate(d); else a.editTask({ date: d }); }} {...drop(d)}>
        <button className="num-btn" aria-label={`${t('Open day')} ${d}`} onClick={e => { e.stopPropagation(); open(d); }}>{+d.slice(8)}</button><div className="items">{list.slice(0, 3).map(chip)}{list.length < 3 && rem.slice(0, 3 - list.length).map(r => <span key={r.key} className="cal-item reminder"><LuBell /><span>{r.text}</span></span>)}{total > 3 && <button className="more" onClick={e => { e.stopPropagation(); open(d); }}>+{total - 3}</button>}</div>
        <div className="dots">{list.slice(0, 4).map(i => <i key={i.key} style={{ background: i.color }} />)}</div></div>; })}</div></div>
        <div className="mobile-only"><Card title={L.fmtDate(date, S)} action={<button className="btn sm" onClick={() => a.editTask({ date })}><LuPlus />{t('Task')}</button>}><div className="stack tight">{dayList(date)}{!itemsOn(date).length && <p className="muted small">{t('Nothing on this day.')}</p>}</div></Card></div></>; })()}
    {view === 'week' && <div className="week">{L.range(wa, wb).map(d => <div key={d} className={'wcol' + (d === today ? ' today' : '')} {...drop(d)}><button className="whead" onClick={() => open(d)}><span>{L.NAMES[S.lang].short[L.dow(d)]}</span><b>{+d.slice(8)}</b></button><div className="stack tight">{dayList(d)}</div><button className="btn sm ghost" aria-label={`${t('Add task on')} ${d}`} onClick={() => a.editTask({ date: d })}><LuPlus />{t('Add')}</button></div>)}</div>}
    {view === 'day' && <Card title={label}>{itemsOn(date).length + remindersOn(date).length ? <div className="stack tight day-view">{dayList(date)}</div> : <Empty text={t('Nothing on this day.')}><button className="btn sm" onClick={() => a.editTask({ date })}><LuListTodo />{t('Add task')}</button></Empty>}</Card>}
    {view === 'year' && <div className="year">{Array.from({ length: 12 }, (_, i) => { const first = `${y}-${L.pad(i + 1)}-01`, lead = L.diffDays(first, gridStart(first)); return <Card key={i} title={<button className="linkbtn" onClick={() => { setDate(first); setView('month'); }}>{L.monthName(i, S.lang)}</button>}><div className="mini">{week.map(d => <small key={d}>{L.NAMES[S.lang].short[d].slice(0, 2)}</small>)}{Array.from({ length: lead }, (_, k) => <span key={'e' + k} />)}{Array.from({ length: L.daysIn(y, i) }, (_, k) => { const d = `${y}-${L.pad(i + 1)}-${L.pad(k + 1)}`, n = itemsOn(d).length; return <button key={d} className={(d === today ? 'today ' : '') + (n ? 'l' + Math.min(3, n) : '')} aria-label={`${d}: ${n}`} onClick={() => open(d)}>{k + 1}</button>; })}</div></Card>; })}</div>}
  </div>;
}
