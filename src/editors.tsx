import React, { useState } from 'react';
import { STANDALONE } from './platform';
import * as L from './lib';
import type { Task, Ev, Repeat } from './lib';
import { store } from './store';
import { useApp, Modal, Field, Check, dur } from './ui';
import { LuPlus, LuX, LuTrash2, LuCopy, LuTimer, LuCalendarPlus, LuArchive, LuDownload } from 'react-icons/lu';

export function RepeatField({ value, onChange }: { value: Repeat; onChange: (r: Repeat) => void }) {
  const { t } = useApp();
  return <><Field label={t('Repeat')}><select value={value.freq} onChange={e => onChange({ ...value, freq: e.target.value as any })}>
    {[['none', 'Does not repeat'], ['daily', 'Daily'], ['weekdays', 'Every weekday'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']].map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></Field>
    {value.freq !== 'none' && value.freq !== 'weekdays' && <Field label={t('Repeat every (interval)')}><input type="number" min={1} max={365} value={value.interval} onChange={e => onChange({ ...value, interval: Math.max(1, +e.target.value || 1) })} /></Field>}</>;
}
const PRESETS: [number, string][] = [[0, 'At the time'], [5, '5 minutes before'], [15, '15 minutes before'], [30, '30 minutes before'], [60, '1 hour before'], [1440, '1 day before']];
export function Reminders({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { t } = useApp(); const [n, setN] = useState(2); const [unit, setUnit] = useState(60);
  const flip = (m: number) => onChange(value.includes(m) ? value.filter(x => x !== m) : [...value, m].sort((a, b) => a - b));
  const label = (m: number) => m % 1440 === 0 ? `${m / 1440} ${t('days before')}` : m % 60 === 0 ? `${m / 60} ${t('hours before')}` : `${m} ${t('minutes before')}`;
  return <div className="field wide"><span>{t('Reminders')}</span><div className="chips">
    {PRESETS.map(([m, l]) => <button type="button" key={m} className={'chip' + (value.includes(m) ? ' on' : '')} aria-pressed={value.includes(m)} onClick={() => flip(m)}>{t(l)}</button>)}
    {value.filter(m => !PRESETS.some(p => p[0] === m)).map(m => <button type="button" key={m} className="chip on" onClick={() => flip(m)}>{label(m)} <LuX /></button>)}
  </div><div className="row wrap"><span className="muted">{t('Custom')}</span><input aria-label={t('Custom reminder amount')} className="tiny" type="number" min={1} max={999} value={n} onChange={e => setN(+e.target.value)} />
    <select aria-label={t('Custom reminder unit')} className="auto" value={unit} onChange={e => setUnit(+e.target.value)}><option value={1}>{t('minutes before')}</option><option value={60}>{t('hours before')}</option><option value={1440}>{t('days before')}</option></select>
    <button type="button" className="btn sm" onClick={() => { const m = Math.round(n * unit); if (m > 0 && !value.includes(m)) flip(m); }}>{t('Add reminder')}</button></div></div>;
}

export function TaskEditor({ item, isNew, onClose }: { item: Task; isNew: boolean; onClose: () => void }) {
  const a = useApp(), { S, t } = a;
  const [f, setF] = useState<Task>(item); const [tags, setTags] = useState(item.tags.join(', ')); const [sub, setSub] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (p: Partial<Task>) => setF(x => ({ ...x, ...p }));
  const build = (): Task | null => {
    const title = f.title.trim();
    const bad = !title ? 'Give the task a title.' : f.start && !f.date ? 'Pick a date for the start time.' : f.dueTime && !f.due ? 'Pick a deadline date for the deadline time.'
      : f.date && f.due && f.due < f.date ? 'The deadline is earlier than the planned date.' : f.repeat.freq !== 'none' && !f.date && !f.due ? 'A repeating task needs a date.'
      : f.reminders.length && !f.due && !(f.date && f.start) ? 'Reminders need a deadline, or a date with a start time.' : '';
    if (bad) { setErr(t(bad)); return null; }
    const pending = sub.trim() ? [{ id: L.uid(), title: sub.trim(), done: false }] : [];
    return { ...f, title: title.slice(0, 300), est: Math.min(10000, Math.max(0, f.est || 0)), spent: Math.min(100000, Math.max(0, f.spent || 0)), subtasks: [...f.subtasks, ...pending], tags: [...new Set<string>(tags.split(',').map(x => x.trim().replace(/^#/, '')).filter(Boolean))] };
  };
  const submit = (then?: (x: Task) => void) => { const x = build(); if (!x) return; if (!isNew && x.date !== item.date && item.date && x.date > item.date) x.postponed++; store.put('tasks', x); onClose(); then ? then(x) : a.toast(isNew ? t('Task added') : t('Saved')); };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return; setBusy(true); setErr('');
    const added: L.FileRef[] = [];
    try { for (const file of Array.from(files)) { const r = await a.caps.assets.upload(file); added.push({ id: r.id, url: r.url, name: file.name, type: r.contentType }); } }
    catch (e: any) { setErr(`${t('Upload failed')}: ${e?.code || ''}. ${t('Use images, PDF or text files under 20 MB.')}`); }
    setF(x => ({ ...x, files: [...x.files, ...added] })); setBusy(false);
  };
  const actual = L.actualMin(f, a.sessions);
  return <Modal wide title={isNew ? t('New task') : t('Edit task')} onClose={onClose} footer={<>
    {!isNew && <div className="row wrap grow">
      <button className="btn sm ghost" onClick={() => { onClose(); a.duplicate(item); }}><LuCopy />{t('Duplicate')}</button>
      {!item.doneAt && <button className="btn sm ghost" onClick={() => { onClose(); a.postpone(item, 1); }}>{t('Postpone 1 day')}</button>}
      <button className="btn sm ghost" onClick={() => { store.put('tasks', { ...item, archived: !item.archived }); onClose(); }}><LuArchive />{item.archived ? t('Unarchive') : t('Archive')}</button>
      <button className="btn sm ghost danger" onClick={() => { onClose(); a.removeTask(item); }}><LuTrash2 />{t('Delete')}</button>
      {!item.doneAt && <button className="btn sm ghost" onClick={() => submit(x => a.focusOn(x.id))}><LuTimer />{t('Focus on this')}</button>}
    </div>}
    <button className="btn" onClick={onClose}>{t('Cancel')}</button><button className="btn primary" disabled={busy} onClick={() => submit()}>{t('Save task')}</button></>}>
    <form className="form" onSubmit={e => { e.preventDefault(); submit(); }}>
      <input className="title-input wide" autoFocus aria-label={t('Task title')} placeholder={t('Task title')} maxLength={300} value={f.title} onChange={e => set({ title: e.target.value })} />
      {err && <p className="error wide" role="alert">{err}</p>}
      <Field wide label={t('Description')}><textarea rows={2} maxLength={5000} value={f.desc} onChange={e => set({ desc: e.target.value })} /></Field>
      <Field label={t('Category')}><select value={f.cat} onChange={e => set({ cat: e.target.value })}>{S.cats.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></Field>
      <Field label={t('Priority')}><select value={f.pri} onChange={e => set({ pri: e.target.value })}>{S.pris.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></Field>
      <Field label={t('Date')}><input type="date" value={f.date} onChange={e => set({ date: e.target.value })} /></Field>
      <Field label={t('Start time')}><input type="time" value={f.start} onChange={e => set({ start: e.target.value })} /></Field>
      <Field label={t('Deadline date')}><input type="date" value={f.due} onChange={e => set({ due: e.target.value })} /></Field>
      <Field label={t('Deadline time')}><input type="time" value={f.dueTime} onChange={e => set({ dueTime: e.target.value })} /></Field>
      <Field label={t('Estimated minutes')}><input type="number" min={0} value={f.est} onChange={e => set({ est: +e.target.value })} /></Field>
      <Field label={`${t('Extra time spent (minutes)')}${actual ? ' · ' + t('total') + ' ' + dur(actual, t) : ''}`}><input type="number" min={0} value={f.spent} onChange={e => set({ spent: +e.target.value })} /></Field>
      <RepeatField value={f.repeat} onChange={repeat => set({ repeat, series: '' })} />
      <Field label={t('Goal')}><select value={f.goalId} onChange={e => set({ goalId: e.target.value })}><option value="">{t('No goal')}</option>{a.goals.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></Field>
      <Field label={t('Tags (comma separated)')}><input value={tags} onChange={e => setTags(e.target.value)} /></Field>
      <Reminders value={f.reminders} onChange={reminders => set({ reminders })} />
      <div className="field wide"><span>{t('Subtasks')}</span>
        {f.subtasks.map(s => <div className="row" key={s.id}><Check on={s.done} label={s.title} onClick={() => set({ subtasks: f.subtasks.map(x => x.id === s.id ? { ...x, done: !x.done } : x) })} />
          <input aria-label={t('Subtask')} value={s.title} onChange={e => set({ subtasks: f.subtasks.map(x => x.id === s.id ? { ...x, title: e.target.value } : x) })} />
          <button type="button" className="icon" aria-label={t('Remove')} onClick={() => set({ subtasks: f.subtasks.filter(x => x.id !== s.id) })}><LuX /></button></div>)}
        <div className="row"><input aria-label={t('New subtask')} placeholder={t('New subtask')} value={sub} onChange={e => setSub(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (sub.trim()) { set({ subtasks: [...f.subtasks, { id: L.uid(), title: sub.trim(), done: false }] }); setSub(''); } } }} />
          <button type="button" className="icon" aria-label={t('Add subtask')} onClick={() => { if (sub.trim()) { set({ subtasks: [...f.subtasks, { id: L.uid(), title: sub.trim(), done: false }] }); setSub(''); } }}><LuPlus /></button></div></div>
      <Field wide label={t('Notes')}><textarea rows={3} maxLength={10000} value={f.notes} onChange={e => set({ notes: e.target.value })} /></Field>
      <div className="field wide"><span>{t('Attachments')}</span>
        {f.files.map(x => <div className="row" key={x.id}>{x.type.startsWith('image/') && <img className="thumb" src={x.url} alt="" />}<a className="grow" href={x.url} target="_blank" rel="noopener">{x.name}</a>
          {a.caps.downloads && <button type="button" className="icon" aria-label={t('Download')} onClick={async () => { try { await a.download(x.name, await (await fetch(x.url)).blob()); } catch { a.toast(t('Could not download this file')); } }}><LuDownload /></button>}
          <button type="button" className="icon" aria-label={t('Remove')} onClick={() => set({ files: f.files.filter(y => y.id !== x.id) })}><LuX /></button></div>)}
        {a.caps.assets ? <input type="file" multiple aria-label={t('Add attachment')} accept="image/*,application/pdf,.txt,.md,.csv,.json" disabled={busy} onChange={e => { upload(e.target.files); e.target.value = ''; }} />
          : <p className="muted small">{t(STANDALONE ? 'File upload is not available in the phone version.' : 'File upload is not available in this view.')}</p>}{busy && <p className="muted small">{t('Uploading…')}</p>}</div>
      {(f.date || f.due) && <a className="wide link" target="_blank" rel="noopener" href={L.gcalLink(f.title || t('Task'), f.date || f.due, f.date ? f.start : f.dueTime, f.est, f.desc, S.tz, f.repeat)}><LuCalendarPlus />{t('Add to Google Calendar for reminders while the app is closed')}</a>}
      <button type="submit" hidden />
    </form></Modal>;
}

export function EventEditor({ item, isNew, onClose }: { item: Ev; isNew: boolean; onClose: () => void }) {
  const a = useApp(), { S, t } = a; const [f, setF] = useState(item); const [err, setErr] = useState('');
  const set = (p: Partial<Ev>) => setF(x => ({ ...x, ...p }));
  const submit = () => { const bad = !f.title.trim() ? 'Give the event a title.' : !f.date ? 'Pick a date.' : f.end && f.start && f.end < f.start ? 'The end time is earlier than the start time.' : ''; if (bad) return setErr(t(bad)); store.put('events', { ...f, title: f.title.trim() }); onClose(); a.toast(t('Saved')); };
  return <Modal title={isNew ? t('New event') : t('Edit event')} onClose={onClose} footer={<>{!isNew && <button className="btn ghost danger push" onClick={() => a.ask(t('Delete this event? A repeating event is removed from every date.'), () => { store.remove('events', item.id); onClose(); a.toast(t('Deleted'), () => store.put('events', item)); })}><LuTrash2 />{t('Delete')}</button>}<button className="btn" onClick={onClose}>{t('Cancel')}</button><button className="btn primary" onClick={submit}>{t('Save event')}</button></>}>
    <form className="form" onSubmit={e => { e.preventDefault(); submit(); }}>
      <input className="title-input wide" autoFocus aria-label={t('Event title')} placeholder={t('Event title')} maxLength={200} value={f.title} onChange={e => set({ title: e.target.value })} />
      {err && <p className="error wide" role="alert">{err}</p>}
      <Field label={t('Date')}><input type="date" value={f.date} onChange={e => set({ date: e.target.value })} /></Field>
      <Field label={t('Category')}><select value={f.cat} onChange={e => set({ cat: e.target.value })}>{S.cats.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></Field>
      <Field label={t('Start time')}><input type="time" value={f.start} onChange={e => set({ start: e.target.value })} /></Field>
      <Field label={t('End time')}><input type="time" value={f.end} onChange={e => set({ end: e.target.value })} /></Field>
      <RepeatField value={f.repeat} onChange={repeat => set({ repeat })} />
      <Reminders value={f.reminders} onChange={reminders => set({ reminders })} />
      <Field wide label={t('Notes')}><textarea rows={3} value={f.notes} onChange={e => set({ notes: e.target.value })} /></Field>
      {f.date && <a className="wide link" target="_blank" rel="noopener" href={L.gcalLink(f.title || t('Event'), f.date, f.start, f.end && f.start ? L.mins(f.end) - L.mins(f.start) : 60, f.notes, S.tz, f.repeat)}><LuCalendarPlus />{t('Add to Google Calendar for reminders while the app is closed')}</a>}
      <button type="submit" hidden />
    </form></Modal>;
}
