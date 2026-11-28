// Analytics, Goals, Habits, Focus, Notes
import React, { Fragment, useEffect, useState, useSyncExternalStore } from 'react';
import * as L from './lib';
import type { Goal, Habit, Note, Timer } from './lib';
import { store } from './store';
import { useApp, Card, Empty, Ring, Columns, HBars, Progress, Seg, Field, Modal, Menu, Check, TaskRow, QuickAdd, catOf, priOf, dur } from './ui';
import { HabitToday } from './home';
import { playSound, stopSound, setVolume, soundState, soundVolume, onSound } from './sound';
import type { SoundKind } from './sound';
import { LuPlus, LuPencil, LuTrash2, LuArchive, LuFlame, LuPlay, LuPause, LuRotateCcw, LuMaximize, LuMinimize, LuSearch, LuPin, LuArrowLeft, LuSquare, LuBookOpen, LuCloudRain, LuCloudLightning, LuWaves, LuTreePine, LuVolumeX } from 'react-icons/lu';

export type Bucket = { label: string; a: string; b: string };
export function buckets(kind: L.Span, today: string, n: number, ws: number, lang: 'en'|'uz'|'ru'): Bucket[] {
  return Array.from({ length: n }, (_, i) => { const [a, b] = L.period(kind, L.shift(kind, kind === 'month' || kind === 'year' ? today.slice(0, 8) + '01' : today, i - n + 1), ws);
    const label = kind === 'year' ? a.slice(0, 4) : kind === 'month' ? L.monthName(+a.slice(5, 7) - 1, lang, true) : `${+a.slice(8)}${kind === 'week' ? '.' + a.slice(5, 7) : ''}`; return { label, a, b }; });
}
export function useRateBars() {
  const x = useApp();
  return (list: Bucket[]) => list.map(k => { const v = L.rate(x.tasks, k.a, k.b); return { label: k.label, value: v.pct, tip: `${L.fmtDate(k.a, x.S)}${k.a !== k.b ? ' – ' + L.fmtDate(k.b, x.S) : ''}: ${v.pct}% (${v.done}/${v.total})` }; });
}

export function Analytics() {
  const a = useApp(), { S, t, today } = a; const bars = useRateBars();
  const [preset, setPreset] = useState<'7'|'30'|'month'|'year'|'custom'>('30');
  const [from, setFrom] = useState(L.addDays(today, -29)), [to, setTo] = useState(today);
  const [x, y] = preset === 'custom' ? [from <= to ? from : to, from <= to ? to : from] : preset === 'month' ? L.period('month', today, S.weekStart) : preset === 'year' ? L.period('year', today, S.weekStart) : [L.addDays(today, 1 - +preset), today];
  const r = L.analyze(a.tasks, a.sessions, x, y, a.now, S.tz);
  const days = L.range(x, y > today ? today : y);
  // Long ranges are grouped so every column stays readable.
  const step = Math.max(1, Math.ceil(days.length / 60));
  const grouped: Bucket[] = []; for (let i = 0; i < days.length; i += step) grouped.push({ label: `${+days[i].slice(8)}.${days[i].slice(5, 7)}`, a: days[i], b: days[Math.min(days.length - 1, i + step - 1)] });
  const done = L.doneByDate(a.tasks, S.tz);
  const habits = a.habits.filter(h => !h.archived);
  const graphs: [L.Span, string, number][] = [['day', 'Daily productivity', 14], ['week', 'Weekly performance', 12], ['month', 'Monthly productivity', 12], ['year', 'Yearly performance', 5]];
  const none = t('Not enough data');
  return <div className="page">
    <div className="toolbar"><Seg value={preset} onChange={setPreset} options={[['7', t('7 days')], ['30', t('30 days')], ['month', t('This month')], ['year', t('This year')], ['custom', t('Custom')]]} />
      {preset === 'custom' && <><input type="date" className="auto" aria-label={t('From date')} value={from} onChange={e => e.target.value && setFrom(e.target.value)} /><input type="date" className="auto" aria-label={t('To date')} value={to} onChange={e => e.target.value && setTo(e.target.value)} /></>}<span className="muted small">{L.fmtDate(x, S)} – {L.fmtDate(y, S)}</span></div>
    {!r.total && <p className="notice">{t('There is not enough data in this range. Rates show 0% until tasks are scheduled.')}</p>}
    <div className="tiles">
      <div className="tile"><span>{t('Completion rate')}</span><strong>{r.pct}%</strong><small>{r.done}/{r.total} {t('tasks')}</small></div>
      <div className="tile"><span>{t('On-time completion')}</span><strong>{r.onTime}%</strong><small>{r.timed ? `${t('of')} ${r.timed} ${t('completed')}` : none}</small></div>
      <div className="tile"><span>{t('Overdue share')}</span><strong>{r.missedPct}%</strong><small>{r.passed ? `${r.missed.length} ${t('of')} ${r.passed}` : none}</small></div>
      <div className="tile"><span>{t('Focused time')}</span><strong>{dur(r.focus, t)}</strong></div>
      <div className="tile"><span>{t('Planned vs actual')}</span><strong className="mid">{dur(r.planned, t)} / {dur(r.actual, t)}</strong><small>{t('For completed tasks')}</small></div></div>
    <div className="grid4">{([['day', 'Today vs yesterday'], ['week', 'This week vs last week'], ['month', 'This month vs last month'], ['year', 'This year vs last year']] as const).map(([k, l]) => {
      const cur = L.rate(a.tasks, ...L.period(k, today, S.weekStart)), prev = L.rate(a.tasks, ...L.period(k, L.shift(k, k === 'day' || k === 'week' ? today : today.slice(0, 8) + '01', -1), S.weekStart)), d = cur.pct - prev.pct;
      return <div className="tile" key={k}><span>{t(l)}</span><strong>{cur.pct}% <em className="muted">/ {prev.pct}%</em></strong><small className={!cur.total || !prev.total ? '' : d > 0 ? 'good' : d < 0 ? 'bad' : ''}>{!cur.total || !prev.total ? none : d === 0 ? t('No change') : `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} ${t('points')}`} · {cur.done} {t('vs')} {prev.done}</small></div>; })}</div>
    <div className="split even">{graphs.map(([k, l, n]) => { const data = bars(buckets(k, today, n, S.weekStart, S.lang)); return <Card key={k} title={t(l)}>{data.some(d => d.value) ? <Columns data={data} max={100} unit="%" /> : <Empty text={none} />}</Card>; })}
      <Card title={t('Completion rate in range')}>{r.total ? <Columns data={bars(grouped)} max={100} unit="%" /> : <Empty text={none} />}</Card>
      <Card title={t('Task completion trend')}>{grouped.some(g => L.range(g.a, g.b).some(d => done[d])) ? <Columns data={grouped.map(g => { const n = L.range(g.a, g.b).reduce((s, d) => s + (done[d]?.length || 0), 0); return { label: g.label, value: n, tip: `${L.fmtDate(g.a, S, false)}: ${n} ${t('completed')}` }; })} /> : <Empty text={none} />}</Card>
      <Card title={t('Category distribution')}>{r.total ? <HBars rows={Object.entries(r.cats).sort((p, q) => q[1].total - p[1].total).map(([id, v]) => ({ name: t(catOf(S, id).name), color: catOf(S, id).color, value: L.pct(v.total, r.total), note: `${L.pct(v.total, r.total)}% · ${v.total}` }))} /> : <Empty text={none} />}</Card>
      <Card title={t('Category performance')}>{r.total ? <HBars rows={Object.entries(r.cats).map(([id, v]) => ({ name: t(catOf(S, id).name), color: catOf(S, id).color, value: L.pct(v.done, v.total), note: `${L.pct(v.done, v.total)}% · ${v.done}/${v.total}` }))} /> : <Empty text={none} />}</Card>
      <Card title={t('Priority performance')}>{r.total ? <HBars rows={[...S.pris].reverse().filter(p => r.pris[p.id]).map(p => ({ name: t(p.name), color: p.color, value: L.pct(r.pris[p.id].done, r.pris[p.id].total), note: `${r.pris[p.id].done}/${r.pris[p.id].total}` }))} /> : <Empty text={none} />}</Card>
      <Card title={t('Habit consistency')}>{habits.length ? <Columns max={100} unit="%" data={grouped.map(g => { let n = 0, d = 0; for (const h of habits) { const v = L.habitRate(h, g.a, g.b, today); n += v.done; d += v.total; } return { label: g.label, value: L.pct(n, d), tip: `${L.fmtDate(g.a, S, false)}: ${L.pct(n, d)}% (${n}/${d})` }; })} /> : <Empty text={t('Add habits to see consistency.')} />}</Card>
    </div></div>;
}

const PERIOD_NAMES: [string, string][] = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly'], ['long', 'Long-term']];
function GoalEditor({ item, onClose }: { item: Goal; onClose: () => void }) {
  const a = useApp(), { t, S } = a; const [f, setF] = useState(item); const [ms, setMs] = useState(''); const [err, setErr] = useState('');
  const set = (p: Partial<Goal>) => setF(x => ({ ...x, ...p }));
  const linked = a.tasks.filter(x => x.goalId === f.id);
  const addMs = () => { if (ms.trim()) { set({ milestones: [...f.milestones, { id: L.uid(), title: ms.trim(), done: false }] }); setMs(''); } };
  const save = () => { if (!f.title.trim()) return setErr(t('Give the goal a title.')); const m = ms.trim() ? [...f.milestones, { id: L.uid(), title: ms.trim(), done: false }] : f.milestones; store.put('goals', { ...f, title: f.title.trim(), milestones: m, doneAt: f.status === 'done' ? f.doneAt || Date.now() : null }); onClose(); a.toast(t('Saved')); };
  return <Modal title={a.data.goals[item.id] ? t('Edit goal') : t('New goal')} onClose={onClose} footer={<><button className="btn" onClick={onClose}>{t('Cancel')}</button><button className="btn primary" onClick={save}>{t('Save goal')}</button></>}>
    <form className="form" onSubmit={e => { e.preventDefault(); save(); }}>
      <input className="title-input wide" autoFocus aria-label={t('Goal title')} placeholder={t('Goal title')} value={f.title} maxLength={200} onChange={e => set({ title: e.target.value })} />{err && <p className="error wide">{err}</p>}
      <Field wide label={t('Description')}><textarea rows={2} value={f.desc} onChange={e => set({ desc: e.target.value })} /></Field>
      <Field label={t('Goal type')}><select value={f.period} onChange={e => set({ period: e.target.value })}>{PERIOD_NAMES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></Field>
      <Field label={t('Target date')}><input type="date" value={f.target} onChange={e => set({ target: e.target.value })} /></Field>
      <Field label={t('Priority')}><select value={f.pri} onChange={e => set({ pri: e.target.value })}>{S.pris.map(p => <option key={p.id} value={p.id}>{t(p.name)}</option>)}</select></Field>
      <Field label={t('Status')}><select value={f.status} onChange={e => set({ status: e.target.value as any })}><option value="active">{t('Active')}</option><option value="paused">{t('Paused')}</option><option value="done">{t('Completed')}</option></select></Field>
      {!f.milestones.length && !linked.length && <Field wide label={`${t('Progress')}: ${f.progress}%`}><input type="range" min={0} max={100} step={5} value={f.progress} onChange={e => set({ progress: +e.target.value })} /></Field>}
      <div className="field wide"><span>{t('Milestones')}</span>{f.milestones.map(m => <div className="row" key={m.id}><Check on={m.done} label={m.title} onClick={() => set({ milestones: f.milestones.map(x => x.id === m.id ? { ...x, done: !x.done } : x) })} /><input aria-label={t('Milestone')} value={m.title} onChange={e => set({ milestones: f.milestones.map(x => x.id === m.id ? { ...x, title: e.target.value } : x) })} /><button type="button" className="icon" aria-label={t('Remove')} onClick={() => set({ milestones: f.milestones.filter(x => x.id !== m.id) })}><LuTrash2 /></button></div>)}
        <div className="row"><input placeholder={t('New milestone')} aria-label={t('New milestone')} value={ms} onChange={e => setMs(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addMs(); } }} /><button type="button" className="icon" aria-label={t('Add milestone')} onClick={addMs}><LuPlus /></button></div></div>
      <button type="submit" hidden /></form></Modal>;
}
export function Goals() {
  const a = useApp(), { t, S } = a; const [edit, setEdit] = useState<Goal | null>(null); const [filter, setFilter] = useState<string>('all'); const [openId, setOpenId] = useState('');
  const list = a.goals.filter(g => filter === 'all' || (filter === 'done' ? g.status === 'done' : g.period === filter)).sort((x, y) => (x.status === 'done' ? 1 : 0) - (y.status === 'done' ? 1 : 0) || (x.target || '9').localeCompare(y.target || '9'));
  const blank = (): Goal => ({ id: L.uid(), title: '', desc: '', period: filter !== 'all' && filter !== 'done' ? filter : 'monthly', target: '', pri: 'medium', status: 'active', progress: 0, milestones: [], createdAt: Date.now(), doneAt: null });
  const completed = a.goals.filter(g => g.status === 'done').length;
  return <div className="page">
    <div className="toolbar"><Seg value={filter} onChange={setFilter} options={[['all', t('All')], ...PERIOD_NAMES.map(([v, l]) => [v, t(l)] as [string, string]), ['done', t('Completed')]]} /><span className="grow" /><button className="btn primary sm" onClick={() => setEdit(blank())}><LuPlus />{t('New goal')}</button></div>
    <div className="tiles"><div className="tile"><span>{t('Active goals')}</span><strong>{a.goals.filter(g => g.status === 'active').length}</strong></div><div className="tile"><span>{t('Completed goals')}</span><strong>{completed}</strong></div><div className="tile"><span>{t('Goal completion rate')}</span><strong>{L.pct(completed, a.goals.length)}%</strong></div><div className="tile"><span>{t('Average progress')}</span><strong>{a.goals.length ? Math.round(a.goals.reduce((n, g) => n + L.goalProgress(g, a.tasks), 0) / a.goals.length) : 0}%</strong></div></div>
    {!list.length && <Card><Empty text={t('No goals here yet. Set one, then break it into milestones and tasks.')}><button className="btn sm" onClick={() => setEdit(blank())}>{t('New goal')}</button></Empty></Card>}
    <div className="split even">{list.map(g => { const p = L.goalProgress(g, a.tasks), linked = a.tasks.filter(x => x.goalId === g.id && !x.archived), late = g.status === 'active' && g.target && g.target < a.today;
      return <Card key={g.id} title={g.title} action={<Menu items={[[<LuPencil />, t('Edit'), () => setEdit(g)], [<LuTrash2 />, t('Delete'), () => a.ask(t('Delete this goal? Its tasks are kept.'), () => { store.remove('goals', g.id); a.toast(t('Deleted'), () => store.put('goals', g)); }), true]]} />}>
        <div className="meta"><span className="badge">{t(PERIOD_NAMES.find(x => x[0] === g.period)?.[1] || g.period)}</span><span style={{ color: priOf(S, g.pri).color }}>{t(priOf(S, g.pri).name)}</span><span className={'badge ' + (g.status === 'done' ? 'good' : '')}>{t(g.status === 'active' ? 'Active' : g.status === 'paused' ? 'Paused' : 'Completed')}</span>{g.target && <span className={late ? 'bad' : ''}>{t('Target')}: {L.fmtDate(g.target, S)}{g.status === 'active' ? late ? ` · ${t('past target')}` : ` · ${L.diffDays(g.target, a.today)} ${t('days left')}` : ''}</span>}</div>
        {g.desc && <p className="muted">{g.desc}</p>}<div className="row"><div className="grow"><Progress value={p} /></div><strong className="num">{p}%</strong></div>
        {g.milestones.map(m => <div className="row" key={m.id}><Check on={m.done} label={m.title} onClick={() => store.put('goals', { ...g, milestones: g.milestones.map(x => x.id === m.id ? { ...x, done: !x.done } : x) })} /><span className={m.done ? 'struck' : ''}>{m.title}</span></div>)}
        <div className="row wrap"><button className="btn sm" onClick={() => setOpenId(openId === g.id ? '' : g.id)}>{t('Related tasks')} ({linked.filter(x => x.doneAt).length}/{linked.length})</button><button className="btn sm ghost" onClick={() => a.go('assistant')}>{t('Break down with AI')}</button>{g.status !== 'done' && <button className="btn sm ghost" onClick={() => store.put('goals', { ...g, status: 'done', doneAt: Date.now() })}>{t('Mark completed')}</button>}</div>
        {openId === g.id && <><QuickAdd preset={{ goalId: g.id }} placeholder={t('Add a task toward this goal')} />{linked.map(x => <TaskRow key={x.id} task={x} />)}</>}
      </Card>; })}</div>
    {edit && <GoalEditor item={edit} onClose={() => setEdit(null)} />}</div>;
}

const SUGGEST = ['Study English', 'Study SAT', 'Read books', 'Exercise', 'Wake up on time', 'Review vocabulary', 'Practice writing'];
export function Habits() {
  const a = useApp(), { t, S, today } = a; const [edit, setEdit] = useState<Habit | null>(null); const [showArch, setArch] = useState(false);
  const blank = (name = ''): Habit => ({ id: L.uid(), name, color: L.CAT_COLORS[a.habits.length % 8], days: [0, 1, 2, 3, 4, 5, 6], since: today, log: {}, archived: false });
  const list = a.habits.filter(h => h.archived === showArch);
  const end = L.period('week', today, S.weekStart)[1], start = L.addDays(end, -7 * 26 + 1), cells = L.range(start, end);
  const unused = SUGGEST.filter(s => !a.habits.some(h => h.name === t(s) || h.name === s));
  // Ticking a day before the habit began moves its start back, so history counts.
  const tick = (h: Habit, d: string) => { const on = h.log[d] ? 0 : 1; store.put('habits', { ...h, since: on && d < h.since ? d : h.since, log: { ...h.log, [d]: on } }); };
  return <div className="page">
    <div className="toolbar"><Seg value={showArch ? 'a' : 'o'} onChange={v => setArch(v === 'a')} options={[['o', t('Active')], ['a', t('Archived')]]} /><span className="grow" /><button className="btn primary sm" onClick={() => setEdit(blank())}><LuPlus />{t('New habit')}</button></div>
    {unused.length > 0 && !showArch && <div className="chips"><span className="muted small">{t('Quick start:')}</span>{unused.map(s => <button key={s} className="chip" onClick={() => store.put('habits', blank(t(s)))}><LuPlus />{t(s)}</button>)}</div>}
    {!showArch && <Card title={t('Today')}><HabitToday date={today} /></Card>}
    {!list.length && <Card><Empty text={showArch ? t('Nothing archived.') : t('No habits yet. Add one to start a streak.')} /></Card>}
    <div className="split even">{list.map(h => { const s = L.habitStreak(h, today), wk = L.habitRate(h, ...L.period('week', today, S.weekStart), today), mo = L.habitRate(h, ...L.period('month', today, S.weekStart), today), all = L.habitRate(h, h.since, today, today);
      const history = Object.keys(h.log).filter(d => h.log[d]).sort().reverse();
      return <Card key={h.id} title={<><i className="dot" style={{ background: h.color }} />{h.name}</>} action={<Menu items={[[<LuPencil />, t('Edit'), () => setEdit(h)], [<LuArchive />, h.archived ? t('Unarchive') : t('Archive'), () => store.put('habits', { ...h, archived: !h.archived })], [<LuTrash2 />, t('Delete'), () => a.ask(t('Delete this habit and its history?'), () => { store.remove('habits', h.id); a.toast(t('Deleted'), () => store.put('habits', h)); }), true]]} />}>
        <div className="meta">{h.days.length === 7 ? <span>{t('Every day')}</span> : <span>{h.days.map(d => L.NAMES[S.lang].short[d]).join(', ')}</span>}<span>{t('Since')} {L.fmtDate(h.since, S)}</span></div>
        <div className="tiles four compact"><div className="tile"><span>{t('Streak')}</span><strong><LuFlame /> {s.cur}</strong><small>{t('Longest')}: {s.best}</small></div><div className="tile"><span>{t('This week')}</span><strong>{wk.pct}%</strong><small>{wk.done}/{wk.total}</small></div><div className="tile"><span>{t('This month')}</span><strong>{mo.pct}%</strong><small>{mo.done}/{mo.total}</small></div><div className="tile"><span>{t('All time')}</span><strong>{all.pct}%</strong><small>{all.done}/{all.total}</small></div></div>
        <div className="heat-scroll" ref={el => { if (el && !el.dataset.s) { el.scrollLeft = el.scrollWidth; el.dataset.s = '1'; } }}><div className="heat" style={{ ['--c' as any]: h.color }}>{cells.map(d => { const plan = h.days.includes(L.dow(d)) && d >= h.since; return <button key={d} disabled={d > today} className={h.log[d] ? 'on' : plan && d <= today ? 'miss' : ''} title={`${L.fmtDate(d, S)}${h.log[d] ? ' ✓' : ''}`} aria-label={`${h.name} ${d}`} aria-pressed={!!h.log[d]} onClick={() => tick(h, d)} />; })}</div></div>
        <p className="muted small">{t('Last 26 weeks. Tap a day to correct it.')}</p>
        <details><summary>{t('History')} ({history.length})</summary><p className="muted small">{history.slice(0, 200).map(d => L.fmtDate(d, S)).join(' · ') || t('No completions yet.')}</p></details></Card>; })}</div>
    {edit && <Modal title={a.data.habits[edit.id] ? t('Edit habit') : t('New habit')} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>{t('Cancel')}</button><button className="btn primary" disabled={!edit.name.trim() || !edit.days.length} onClick={() => { store.put('habits', { ...edit, name: edit.name.trim() }); setEdit(null); a.toast(t('Saved')); }}>{t('Save habit')}</button></>}>
      <div className="form"><input className="title-input wide" autoFocus aria-label={t('Habit name')} placeholder={t('Habit name')} maxLength={100} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} />
        <div className="field wide"><span>{t('Schedule')}</span><div className="chips">{Array.from({ length: 7 }, (_, i) => (S.weekStart + i) % 7).map(d => <button key={d} className={'chip' + (edit.days.includes(d) ? ' on' : '')} aria-pressed={edit.days.includes(d)} onClick={() => setEdit({ ...edit, days: edit.days.includes(d) ? edit.days.filter(x => x !== d) : [...edit.days, d].sort() })}>{L.NAMES[S.lang].short[d]}</button>)}</div></div>
        <Field label={t('Start date')}><input type="date" max={today} value={edit.since} onChange={e => e.target.value && setEdit({ ...edit, since: e.target.value })} /></Field>
        <div className="field"><span>{t('Color')}</span><div className="chips">{L.CAT_COLORS.map(c => <button key={c} className={'swatch' + (edit.color === c ? ' on' : '')} style={{ background: c }} aria-label={c} aria-pressed={edit.color === c} onClick={() => setEdit({ ...edit, color: c })} />)}</div></div></div></Modal>}
  </div>;
}

export const idleTimer = (mode: Timer['mode'], min: number, taskId = ''): Timer => ({ id: 'timer', mode, total: min * 60000, left: min * 60000, endAt: 0, running: false, taskId, startedAt: 0 });
export const leftOf = (tm: Timer, now: number) => tm.running ? Math.max(0, tm.endAt - now) : tm.left;
export const clockText = (ms: number) => { const s = Math.ceil(ms / 1000); return `${L.pad(Math.floor(s / 60))}:${L.pad(s % 60)}`; };
const CREDITS = [['Rain', 'alex36917', 'CC BY', 'alex36917/sounds/524605'], ['Thunder', 'Digifish music', 'CC BY', 'digifishmusic/sounds/41739'], ['Sea waves', 'Luftrum', 'CC BY', 'Luftrum/sounds/48412'], ['Birds', 'kvgarlic', 'CC0', 'kvgarlic/sounds/156826'], ['Stream', 'gluckose', 'CC0', 'gluckose/sounds/333987']];
function Sounds() {
  const { t, toast } = useApp(); const now = useSyncExternalStore(onSound, soundState), vol = useSyncExternalStore(onSound, soundVolume);
  const list: [SoundKind, string, any][] = [['rain', 'Rain', LuCloudRain], ['storm', 'Rain and thunder', LuCloudLightning], ['waves', 'Sea waves', LuWaves], ['forest', 'Forest', LuTreePine]];
  return <Card title={t('Background sounds')}><div className="sounds">{list.map(([k, label, Icon]) => <button key={k} className={'btn lg' + (now === k ? ' primary' : '')} aria-pressed={now === k} onClick={() => now === k ? stopSound() : void playSound(k).then(ok => ok || toast(t('The sound could not be loaded. Check the internet and try again.')))}><Icon />{t(label)}</button>)}<button className="btn lg ghost" disabled={!now} onClick={stopSound}><LuVolumeX />{t('Off')}</button></div>
    <label className="row"><span className="muted">{t('Volume')}</span><input type="range" min={0} max={100} value={Math.round(vol * 100)} onChange={e => setVolume(+e.target.value / 100)} /></label>
    <details><summary>{t('Sound credits')}</summary><p className="muted small">{t('Real recordings, shortened and re-balanced:')} {CREDITS.map(([name, by, licence, id], i) => <Fragment key={id}>{i > 0 && ' · '}<a href={`https://freesound.org/people/${id}/`} target="_blank" rel="noopener noreferrer">{t(name)} — {by}</a> ({licence === 'CC BY' ? <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY</a> : licence})</Fragment>)}</p></details></Card>;
}
export function Focus() {
  const a = useApp(), { t, S, today } = a;
  const tm: Timer = (a.data.settings.timer as Timer) || idleTimer('focus', S.focus);
  const [custom, setCustom] = useState(50); const [full, setFull] = useState(false); const [, tickState] = useState(0);
  useEffect(() => { if (!tm.running) return; const h = setInterval(() => tickState(n => n + 1), 250); return () => clearInterval(h); }, [tm.running]);
  useEffect(() => { const h = () => { if (!document.fullscreenElement) setFull(false); }; document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h); }, []);
  const left = leftOf(tm, Date.now()), started = tm.startedAt > 0;
  const put = (x: Timer) => store.put('settings', x);
  const pick = (mode: Timer['mode'], min: number) => { const go = () => put(idleTimer(mode, min, tm.taskId)); started ? a.ask(t('Stop the current timer? Its time is not saved.'), go) : go(); };
  const start = () => put({ ...tm, running: true, endAt: Date.now() + left, startedAt: tm.startedAt || Date.now() });
  const pause = () => put({ ...tm, running: false, left });
  const finish = () => { const min = Math.floor((tm.total - left) / 60000); if (min < 1) return a.toast(t('Less than a minute: nothing to save.'));
    store.put('sessions', { id: 'f' + tm.startedAt, date: L.zoned(tm.startedAt, S.tz).date, at: tm.startedAt, min, taskId: tm.taskId }); put(idleTimer(tm.mode, tm.total / 60000, tm.taskId)); a.toast(`${t('Saved')} ${dur(min, t)}`); };
  const isFocus = tm.mode === 'focus' || tm.mode === 'custom';
  const toggleFull = () => { const next = !full; setFull(next); if (next) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const todays = a.sessions.filter(s => s.date === today), task = a.data.tasks[tm.taskId];
  const week = L.range(L.addDays(today, -6), today);
  const dial = <div className={'focus-dial' + (full ? ' full' : '')}>
    <Seg value={tm.mode} onChange={m => pick(m, m === 'focus' ? S.focus : m === 'short' ? S.short : m === 'long' ? S.long : custom)} options={[['focus', `${t('Focus')} ${S.focus}`], ['short', `${t('Short break')} ${S.short}`], ['long', `${t('Long break')} ${S.long}`], ['custom', t('Custom')]]} />
    {tm.mode === 'custom' && !started && <label className="row"><span className="muted">{t('Minutes')}</span><input className="tiny" type="number" min={1} max={600} value={custom} onChange={e => { const v = Math.min(600, Math.max(1, +e.target.value || 1)); setCustom(v); put(idleTimer('custom', v, tm.taskId)); }} /></label>}
    <div className="dial"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="55" className="ring-bg" /><circle cx="60" cy="60" r="55" className="ring-fg" strokeDasharray={345.6} strokeDashoffset={345.6 * (left / tm.total)} style={{ opacity: left < tm.total ? 1 : 0 }} /></svg><div><div className="big-time num" role="timer">{clockText(left)}</div><span className="muted">{task?.title || t(isFocus ? 'Focus session' : 'Break')}</span></div></div>
    <div className="row wrap center">{tm.running ? <button className="btn primary lg" onClick={pause}><LuPause />{t('Pause')}</button> : <button className="btn primary lg" onClick={start}><LuPlay />{started ? t('Resume') : t('Start')}</button>}
      <button className="btn lg" onClick={() => put(idleTimer(tm.mode, tm.total / 60000, tm.taskId))}><LuRotateCcw />{t('Reset')}</button>{started && isFocus && <button className="btn lg" onClick={finish}><LuSquare />{t('Finish and save')}</button>}
      <button className="btn lg ghost" onClick={toggleFull}>{full ? <LuMinimize /> : <LuMaximize />}{full ? t('Exit fullscreen') : t('Fullscreen')}</button></div>
    <Field label={t('Linked task')}><select value={tm.taskId} onChange={e => put({ ...tm, taskId: e.target.value })}><option value="">{t('No task')}</option>{a.tasks.filter(x => (!x.doneAt && !x.archived) || x.id === tm.taskId).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field></div>;
  return <div className="page">{full ? dial : <Card>{dial}</Card>}<Sounds />
    <div className="tiles"><div className="tile"><span>{t('Focused today')}</span><strong>{dur(L.focusMin(a.sessions, today, today), t)}</strong></div><div className="tile"><span>{t('Sessions today')}</span><strong>{todays.length}</strong></div><div className="tile"><span>{t('This week')}</span><strong>{dur(L.focusMin(a.sessions, ...L.period('week', today, S.weekStart)), t)}</strong></div><div className="tile"><span>{t('All time')}</span><strong>{dur(L.focusMin(a.sessions, '0', '9999'), t)}</strong></div></div>
    <div className="split even"><Card title={t('Focus minutes, last 7 days')}>{L.focusMin(a.sessions, week[0], today) ? <Columns data={week.map(d => { const v = L.focusMin(a.sessions, d, d); return { label: L.NAMES[S.lang].short[L.dow(d)], value: v, tip: `${L.fmtDate(d, S, false)}: ${dur(v, t)}` }; })} /> : <Empty text={t('Finish a focus session to see statistics.')} />}</Card>
      <Card title={t('Session history')}>{a.sessions.length ? <div className="stack scroll">{[...a.sessions].sort((x, y) => y.at - x.at).slice(0, 100).map(s => <div className="row" key={s.id}><span className="grow">{a.data.tasks[s.taskId]?.title || t('Focus session')}<br /><small className="muted">{L.fmtDate(s.date, S)} {L.fmtTime(L.zoned(s.at, S.tz).time, S.h24)}</small></span><span className="num">{dur(s.min, t)}</span><button className="icon" aria-label={t('Delete')} onClick={() => { store.remove('sessions', s.id); a.toast(t('Deleted'), () => store.put('sessions', s)); }}><LuTrash2 /></button></div>)}</div> : <Empty text={t('No sessions yet.')} />}</Card></div></div>;
}

const NOTE_TYPES: [string, string][] = [['quick', 'Quick note'], ['journal', 'Journal'], ['study', 'Study note'], ['idea', 'Idea'], ['info', 'Important']];
function NoteEditor({ note, onBack }: { note: Note; onBack: () => void }) {
  const a = useApp(), { t, S } = a; const [f, setF] = useState(note); const [tags, setTags] = useState(note.tags.join(', ')); const [dirty, setDirty] = useState(false);
  const latest = React.useRef({ f, tags, dirty }); latest.current = { f, tags, dirty };
  const commit = () => { const c = latest.current; if (!c.dirty) return; latest.current.dirty = false; store.put('notes', { ...c.f, tags: c.tags.split(',').map(x => x.trim()).filter(Boolean), updatedAt: Date.now() }); setDirty(false); };
  useEffect(() => { if (!dirty) return; const h = setTimeout(commit, 900); return () => clearTimeout(h); }, [f, tags, dirty]);
  useEffect(() => () => commit(), []);
  const set = (p: Partial<Note>) => { setF(x => ({ ...x, ...p })); setDirty(true); };
  const action = (p: Partial<Note>) => { const n = { ...f, ...p, tags: tags.split(',').map(x => x.trim()).filter(Boolean), updatedAt: Date.now() }; latest.current.dirty = false; setDirty(false); setF(n); store.put('notes', n); };
  return <Card><div className="row"><button className="icon mobile-only" aria-label={t('Back')} onClick={() => { commit(); onBack(); }}><LuArrowLeft /></button><span className="muted small grow">{dirty ? t('Saving…') : t('Saved')} · {L.fmtDate(f.date, S)}</span>
    <button className={'icon' + (f.pinned ? ' on' : '')} aria-label={t('Pin')} aria-pressed={f.pinned} onClick={() => action({ pinned: !f.pinned })}><LuPin /></button><button className="icon" aria-label={f.archived ? t('Unarchive') : t('Archive')} onClick={() => { action({ archived: !f.archived }); onBack(); }}><LuArchive /></button>
    <button className="icon" aria-label={t('Delete')} onClick={() => a.ask(t('Delete this note?'), () => { latest.current.dirty = false; store.remove('notes', f.id); onBack(); a.toast(t('Deleted'), () => store.put('notes', latest.current.f)); })}><LuTrash2 /></button></div>
    <div className="form"><input className="title-input wide" aria-label={t('Note title')} placeholder={t('Note title')} value={f.title} maxLength={200} onChange={e => set({ title: e.target.value })} />
      <Field label={t('Type')}><select value={f.type} onChange={e => set({ type: e.target.value })}>{NOTE_TYPES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></Field>
      <Field label={t('Category')}><select value={f.cat} onChange={e => set({ cat: e.target.value })}>{S.cats.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></Field>
      <Field wide label={t('Tags (comma separated)')}><input value={tags} onChange={e => { setTags(e.target.value); setDirty(true); }} /></Field>
      <textarea className="wide note-body" aria-label={t('Note text')} placeholder={t('Write here…')} maxLength={50000} value={f.body} onChange={e => set({ body: e.target.value })} onBlur={commit} /></div></Card>;
}
export function Notes({ openId }: { openId?: string }) {
  const a = useApp(), { t, S, today } = a; const [sel, setSel] = useState(openId || ''); const [q, setQ] = useState(''); const [type, setType] = useState(''); const [cat, setCat] = useState(''); const [tag, setTag] = useState(''); const [arch, setArch] = useState(false);
  useEffect(() => { if (openId) setSel(openId); }, [openId]);
  const allTags = [...new Set(a.notes.flatMap(n => n.tags))].sort();
  const list = a.notes.filter(n => n.archived === arch && (!type || n.type === type) && (!cat || n.cat === cat) && (!tag || n.tags.includes(tag)) && `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase())).sort((x, y) => +y.pinned - +x.pinned || y.updatedAt - x.updatedAt);
  const create = (p: Partial<Note>) => { const n: Note = { id: L.uid(), title: '', body: '', type: type || 'quick', cat: cat || 'personal', tags: [], date: today, pinned: false, archived: false, updatedAt: Date.now(), ...p }; store.put('notes', n); setArch(false); setSel(n.id); };
  const journal = () => { const id = 'journal-' + today; if (a.data.notes[id]) { setSel(id); setArch(!!a.data.notes[id].archived); } else create({ id, type: 'journal', title: `${t('Daily reflection')} · ${L.fmtDate(today, S)}`, body: `${t('What am I grateful for today?')}\n\n\n${t('What did I learn?')}\n\n\n${t('How do I feel, and why?')}\n\n` }); };
  const current = a.data.notes[sel] as Note | undefined;
  return <div className="page">
    <div className="toolbar"><div className="search grow"><LuSearch /><input aria-label={t('Search notes')} placeholder={t('Search notes')} value={q} onChange={e => setQ(e.target.value)} /></div>
      <select className="auto" aria-label={t('Type')} value={type} onChange={e => setType(e.target.value)}><option value="">{t('All types')}</option>{NOTE_TYPES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>
      <select className="auto" aria-label={t('Category')} value={cat} onChange={e => setCat(e.target.value)}><option value="">{t('All categories')}</option>{S.cats.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select>
      {allTags.length > 0 && <select className="auto" aria-label={t('Tag')} value={tag} onChange={e => setTag(e.target.value)}><option value="">{t('All tags')}</option>{allTags.map(x => <option key={x}>{x}</option>)}</select>}
      <button className={'chip' + (arch ? ' on' : '')} aria-pressed={arch} onClick={() => setArch(!arch)}>{t('Archived')}</button>
      <button className="btn sm" onClick={journal}><LuBookOpen />{t("Today's journal")}</button><button className="btn sm primary" onClick={() => create({})}><LuPlus />{t('New note')}</button></div>
    <div className={'notes' + (current ? ' editing' : '')}><div className="note-list">{list.length ? list.map(n => <button key={n.id} className={'note-item' + (n.id === sel ? ' on' : '')} onClick={() => setSel(n.id)}><strong>{n.pinned && <LuPin />}{n.title || t('Untitled')}</strong><span>{n.body.slice(0, 100)}</span><small><i className="dot" style={{ background: catOf(S, n.cat).color }} />{t(NOTE_TYPES.find(x => x[0] === n.type)?.[1] || n.type)} · {L.fmtDate(n.date, S)} {n.tags.map(x => '#' + x).join(' ')}</small></button>) : <Empty text={t('No notes found.')} />}</div>
      <div className="note-pane">{current ? <NoteEditor key={current.id} note={current} onBack={() => setSel('')} /> : <Card><Empty text={t('Select a note, or start a new one.')} /></Card>}</div></div></div>;
}
