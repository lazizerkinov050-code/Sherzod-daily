import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import * as L from './lib';
import type { Task, Settings, Ev, Goal } from './lib';
import type { Data, Status } from './store';
import { store } from './store';
import type { Exam, WordCard, Score, Mistake } from './exam';
import { LuCheck, LuX, LuEllipsis, LuRepeat, LuFlag, LuClock, LuCalendar, LuListChecks, LuPaperclip, LuTrash2, LuCopy, LuArchive, LuPencil, LuArrowUp, LuArrowDown, LuTimer, LuCalendarPlus, LuChevronLeft, LuChevronRight, LuPlus } from 'react-icons/lu';

export type Editing = { kind: 'task'; item: Task; isNew: boolean } | { kind: 'event'; item: Ev; isNew: boolean } | null;
export type App = {
  data: Data; status: Status; S: Settings; now: number; today: string; time: string;
  tasks: Task[]; events: Ev[]; goals: Goal[]; habits: L.Habit[]; sessions: L.Session[]; notes: L.Note[];
  exams: Exam[]; cards: WordCard[]; scores: Score[]; mistakes: Mistake[];
  t: (s: string) => string; save: (p: Partial<Settings>) => void;
  toggle: (t: Task) => void; removeTask: (t: Task) => void; duplicate: (t: Task) => void; postpone: (t: Task, days: number) => void;
  editTask: (p?: Partial<Task> | Task) => void; editEvent: (p?: Partial<Ev> | Ev) => void;
  toast: (msg: string, undo?: () => void) => void; ask: (msg: string, yes: () => void) => void; go: (page: string) => void; focusOn: (taskId: string) => void;
  caps: { assets: any; downloads: any; sample: any };
  download: (filename: string, data: string | Blob) => Promise<void>;
};
export const Ctx = createContext<App>(null as any);
export const useApp = () => useContext(Ctx);

export const catOf = (S: Settings, id: string) => S.cats.find(c => c.id === id) || { id, name: 'Other', color: '#7c8698' };
export const priOf = (S: Settings, id: string) => S.pris.find(c => c.id === id) || { id, name: id || '—', color: '#7c8698' };
export const priRank = (S: Settings, id: string) => S.pris.findIndex(p => p.id === id);
export const dur = (m: number, t: (s: string) => string) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}${t('h')}${r ? ' ' + r + t('m') : ''}` : `${r}${t('m')}`; };

export function Card({ title, action, children, className = '' }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={'card ' + className}>{(title || action) && <header className="card-h"><h2>{title}</h2><div className="row">{action}</div></header>}{children}</section>;
}
export const Empty = ({ text, children }: { text: string; children?: React.ReactNode }) => <div className="empty"><p>{text}</p>{children}</div>;
export const Field = ({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) => <label className={'field' + (wide ? ' wide' : '')}><span>{label}</span>{children}</label>;
export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="seg" role="tablist">{options.map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>;
}
export const Nav = ({ label, prev, next, now }: { label: string; prev: () => void; next: () => void; now: () => void }) => {
  const { t } = useApp();
  return <div className="row nav"><button className="icon" aria-label={t('Previous')} onClick={prev}><LuChevronLeft /></button><strong>{label}</strong><button className="icon" aria-label={t('Next')} onClick={next}><LuChevronRight /></button><button className="btn sm" onClick={now}>{t('Today')}</button></div>;
};
export const Check = ({ on, onClick, label, color }: { on: boolean; onClick: () => void; label: string; color?: string }) =>
  <button type="button" role="checkbox" aria-checked={on} aria-label={label} className={'check' + (on ? ' on' : '')} style={color ? { ['--c' as any]: color } : undefined} onClick={e => { e.stopPropagation(); onClick(); }}><LuCheck /></button>;

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const { t } = useApp(); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <header><h2>{title}</h2><button className="icon" aria-label={t('Close')} onClick={onClose}><LuX /></button></header>
      <div className="modal-b">{children}</div>{footer && <footer>{footer}</footer>}
    </div></div>;
}

export function Menu({ items }: { items: ([React.ReactNode, string, () => void, boolean?] | false)[] }) {
  const { t } = useApp(); const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => { if (!pos) return; const close = () => setPos(null); window.addEventListener('click', close); window.addEventListener('scroll', close, true); return () => { window.removeEventListener('click', close); window.removeEventListener('scroll', close, true); }; }, [pos]);
  const list = items.filter(Boolean) as [React.ReactNode, string, () => void, boolean?][];
  return <><button className="icon" aria-label={t('More actions')} aria-haspopup="menu" onClick={e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); const h = list.length * 36 + 12; setPos(pos ? null : { x: Math.max(8, r.right - 210), y: r.bottom + h > innerHeight ? Math.max(8, r.top - h) : r.bottom + 4 }); }}><LuEllipsis /></button>
    {pos && <div className="menu" role="menu" style={{ left: pos.x, top: pos.y }}>{list.map(([icon, label, fn, danger]) => <button key={label} role="menuitem" className={danger ? 'danger' : ''} onClick={e => { e.stopPropagation(); setPos(null); fn(); }}>{icon}{label}</button>)}</div>}</>;
}

// ---------- charts ----------
export function Ring({ value, size = 140, label }: { value: number; size?: number; label?: string }) {
  const r = 52, c = 2 * Math.PI * r;
  return <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${value}% ${label || ''}`}>
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r={r} className="ring-bg" /><circle cx="60" cy="60" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} style={{ opacity: value ? 1 : 0 }} /></svg>
    <div><strong style={{ fontSize: size / 4.6 }}>{value}%</strong>{label && <span>{label}</span>}</div></div>;
}
export type Bar = { label: string; value: number; tip: string };
export function Columns({ data, max, unit = '', height = 170 }: { data: Bar[]; max?: number; unit?: string; height?: number }) {
  const [hov, setHov] = useState<number | null>(null);
  const top = max ?? Math.max(1, Math.ceil(Math.max(...data.map(d => d.value)) / 4) * 4);
  const every = Math.ceil(data.length / 8);
  return <div className="chart">
    <div className="plot" style={{ height }} onMouseLeave={() => setHov(null)}>
      {[1, .5, 0].map(f => <div key={f} className="grid" style={{ bottom: `${f * 100}%` }}><span>{Math.round(top * f * 10) / 10}{unit}</span></div>)}
      <div className="cols">{data.map((d, i) => <button type="button" key={i} aria-label={d.tip} className={hov === i ? 'hov' : ''} onMouseEnter={() => setHov(i)} onFocus={() => setHov(i)} onBlur={() => setHov(null)} onClick={() => setHov(i)}>
        <i style={{ height: `${Math.min(100, d.value / top * 100)}%`, minHeight: d.value ? 3 : 0 }} /></button>)}</div>
      {hov != null && data[hov] && <div className="tip" style={{ left: `${(hov + .5) / data.length * 100}%`, transform: `translateX(-${(hov + .5) / data.length * 100}%)` }}>{data[hov].tip}</div>}
    </div>
    <div className="xaxis">{data.map((d, i) => <span key={i}>{(data.length - 1 - i) % every === 0 ? <b>{d.label}</b> : null}</span>)}</div>
  </div>;
}
export function HBars({ rows }: { rows: { name: string; color: string; value: number; note: string }[] }) {
  return <div className="hbars">{rows.map(r => <div key={r.name}><div className="row between"><span><i className="dot" style={{ background: r.color }} />{r.name}</span><span className="muted num">{r.note}</span></div><div className="track"><i style={{ width: `${r.value}%`, background: r.color }} /></div></div>)}</div>;
}
export const Progress = ({ value }: { value: number }) => <div className="track" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><i style={{ width: value + '%' }} /></div>;

// ---------- tasks ----------
export const taskSort = (S: Settings) => (a: Task, b: Task) => (a.date || '9').localeCompare(b.date || '9') || (a.start || '99').localeCompare(b.start || '99') || priRank(S, b.pri) - priRank(S, a.pri) || a.order - b.order;
export function TaskRow({ task, drag, onMove }: { task: Task; drag?: React.HTMLAttributes<HTMLDivElement>; onMove?: (dir: number) => void }) {
  const a = useApp(), { S, t } = a; const cat = catOf(S, task.cat), pri = priOf(S, task.pri);
  const over = L.isOverdue(task, a.now, S.tz), done = !!task.doneAt;
  const subs = task.subtasks.filter(s => s.done).length;
  const when = (d: string) => d === a.today ? t('Today') : d === L.addDays(a.today, 1) ? t('Tomorrow') : d === L.addDays(a.today, -1) ? t('Yesterday') : L.fmtDate(d, S, d.slice(0, 4) !== a.today.slice(0, 4));
  const gcal = () => { const el = document.createElement('a'); el.href = L.gcalLink(task.title, task.date || task.due || a.today, task.date ? task.start : task.dueTime, task.est, task.desc, S.tz, task.repeat); el.target = '_blank'; el.rel = 'noopener'; document.body.appendChild(el); el.click(); el.remove(); };
  return <div className={'task' + (done ? ' done' : '') + (drag ? ' draggable' : '')} {...drag}>
    <Check on={done} color={pri.color} label={(done ? t('Mark as not done') : t('Complete')) + ': ' + task.title} onClick={() => a.toggle(task)} />
    <button type="button" className="task-main" onClick={() => a.editTask(task)}>
      <span className="task-title">{task.title}</span>
      <span className="meta">
        <span><i className="dot" style={{ background: cat.color }} />{t(cat.name)}</span>
        <span style={{ color: pri.color }}><LuFlag />{t(pri.name)}</span>
        {task.date && <span><LuCalendar />{when(task.date)}{task.start && ' ' + L.fmtTime(task.start, S.h24)}</span>}
        {task.due && <span className={over ? 'bad' : ''}><LuClock />{t('Due')} {when(task.due)}{task.dueTime && ' ' + L.fmtTime(task.dueTime, S.h24)}</span>}
        {over && <span className="badge bad">{t('Overdue')}</span>}
        {done && <span className="good">{t('Completed')} {L.fmtDate(L.zoned(task.doneAt!, S.tz).date, S, false)} {L.fmtTime(L.zoned(task.doneAt!, S.tz).time, S.h24)}</span>}
        {task.subtasks.length > 0 && <span><LuListChecks />{subs}/{task.subtasks.length}</span>}
        {task.repeat.freq !== 'none' && <span aria-label={t('Repeats')}><LuRepeat /></span>}
        {task.files.length > 0 && <span><LuPaperclip />{task.files.length}</span>}
        {task.tags.map(x => <span key={x} className="tag">#{x}</span>)}
      </span>
    </button>
    <Menu items={[
      [<LuPencil />, t('Edit'), () => a.editTask(task)],
      !done && [<LuTimer />, t('Focus on this'), () => a.focusOn(task.id)],
      [<LuCopy />, t('Duplicate'), () => a.duplicate(task)],
      !done && [<LuCalendar />, t('Postpone 1 day'), () => a.postpone(task, 1)],
      !done && [<LuCalendar />, t('Postpone 1 week'), () => a.postpone(task, 7)],
      !!onMove && [<LuArrowUp />, t('Move up'), () => onMove!(-1)],
      !!onMove && [<LuArrowDown />, t('Move down'), () => onMove!(1)],
      !!(task.date || task.due) && [<LuCalendarPlus />, t('Add to Google Calendar'), gcal],
      [<LuArchive />, task.archived ? t('Unarchive') : t('Archive'), () => { store.put('tasks', { ...task, archived: !task.archived }); a.toast(task.archived ? t('Restored') : t('Archived'), () => store.put('tasks', task)); }],
      [<LuTrash2 />, t('Delete'), () => a.removeTask(task), true],
    ]} />
  </div>;
}
export function QuickAdd({ preset, placeholder }: { preset?: Partial<Task>; placeholder?: string }) {
  const a = useApp(); const [v, setV] = useState('');
  return <form className="quick" onSubmit={e => { e.preventDefault(); const title = v.trim(); if (!title) return; store.put('tasks', L.newTask({ date: a.today, ...preset, title: title.slice(0, 300) })); setV(''); a.toast(a.t('Task added')); }}>
    <LuPlus /><input aria-label={a.t('New task title')} value={v} maxLength={300} onChange={e => setV(e.target.value)} placeholder={placeholder || a.t('Add a task and press Enter')} />
    <button type="button" className="btn sm ghost" onClick={() => { a.editTask({ date: a.today, ...preset, title: v }); setV(''); }}>{a.t('Details')}</button>
    <button className="btn sm primary" disabled={!v.trim()}>{a.t('Add')}</button></form>;
}
