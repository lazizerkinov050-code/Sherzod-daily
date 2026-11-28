// Shell: navigation, shared actions, search, reminders, timer and capabilities.
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import * as L from './lib';
import type { Task, Ev, Settings, Notice, Timer } from './lib';
import { store } from './store';
import { translate } from './i18n';
import { Sky, Candles } from './vibe';
import { Exams, showStudyTab } from './study';
import { Weather } from './weather-ui';
import { Backdrop, resolveBg, SCENE_LOOK, useScenes, sceneForTime, isPicture } from './scene';
import { stopSound, soundState, onSound } from './sound';
import { Ctx, useApp, Modal, Field, Empty, catOf, priOf } from './ui';
import type { App as AppCtx, Editing } from './ui';
import { TaskEditor, EventEditor } from './editors';
import { Dashboard, Tasks, Planner, Calendar } from './home';
import { Analytics, Goals, Habits, Focus, Notes, idleTimer, leftOf, clockText } from './grow';
import { Assistant, Reports, Preferences, ACCENTS, notifyState } from './more';
import { STANDALONE, showSystemNotice, fileDownloads } from './platform';
import { LuLayoutDashboard, LuListTodo, LuClock, LuCalendarDays, LuTarget, LuRepeat, LuTimer, LuNotebookPen, LuChartColumn, LuFileText, LuSparkles, LuSettings, LuSearch, LuBell, LuSun, LuMoon, LuPlus, LuPanelLeftClose, LuPanelLeftOpen, LuEllipsis, LuCheck, LuGraduationCap, LuVolumeX } from 'react-icons/lu';

const PAGES: [string, string, React.ComponentType][] = [
  ['dashboard', 'Dashboard', LuLayoutDashboard], ['tasks', 'Tasks', LuListTodo], ['planner', 'Daily planner', LuClock], ['calendar', 'Calendar', LuCalendarDays],
  ['goals', 'Goals', LuTarget], ['habits', 'Habits', LuRepeat], ['focus', 'Focus', LuTimer], ['exams', 'Exams', LuGraduationCap], ['notes', 'Notes', LuNotebookPen],
  ['analytics', 'Analytics', LuChartColumn], ['reports', 'Reports', LuFileText], ['assistant', 'Assistant', LuSparkles], ['preferences', 'Settings', LuSettings],
];
const pageFromHash = () => { const h = location.hash.slice(1); return PAGES.some(p => p[0] === h) ? h : 'dashboard'; };

let audio: AudioContext | null = null;
function beep() {
  try {
    audio ||= new AudioContext(); void audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime;
    o.frequency.value = 740; o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.12, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + .6);
    o.start(at); o.stop(at + .65);
  } catch { /* sound is optional */ }
}
const systemNotice = (title: string, body: string, tag: string) => { if (notifyState() === 'granted') showSystemNotice(title, body, tag); };

type Toast = { id: number; msg: string; undo?: () => void };

function Search({ onClose, openNote }: { onClose: () => void; openNote: (id: string) => void }) {
  const a = useApp(), { t, S, today } = a;
  const [f, setF] = useState({ q: '', kind: '', cat: '', pri: '', status: '', dl: '', from: '', to: '' });
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  type Hit = { key: string; kind: string; title: string; sub: string; date: string; cat?: string; pri?: string; done?: boolean; over?: boolean; due?: string; text: string; open: () => void };
  const hits: Hit[] = [
    ...a.tasks.map((x): Hit => ({ key: x.id, kind: 'task', title: x.title, date: L.planDate(x), cat: x.cat, pri: x.pri, done: !!x.doneAt, over: L.isOverdue(x, a.now, S.tz), due: x.due, text: `${x.desc} ${x.notes} ${x.tags.join(' ')} ${x.subtasks.map(s => s.title).join(' ')}`, sub: x.doneAt ? t('Completed') : x.archived ? t('Archived') : t('Active'), open: () => a.editTask(x) })),
    ...a.events.map((x): Hit => ({ key: x.id, kind: 'event', title: x.title, date: x.date, cat: x.cat, text: x.notes, sub: t('Event'), open: () => a.editEvent(x) })),
    ...a.goals.map((x): Hit => ({ key: x.id, kind: 'goal', title: x.title, date: x.target, pri: x.pri, done: x.status === 'done', over: x.status === 'active' && !!x.target && x.target < today, due: x.target, text: `${x.desc} ${x.milestones.map(m => m.title).join(' ')}`, sub: t('Goal'), open: () => a.go('goals') })),
    ...a.habits.map((x): Hit => ({ key: x.id, kind: 'habit', title: x.name, date: x.since, done: !!x.log[today], text: '', sub: t('Habit'), open: () => a.go('habits') })),
    ...a.notes.map((x): Hit => ({ key: x.id, kind: 'note', title: x.title || t('Untitled'), date: x.date, cat: x.cat, text: `${x.body} ${x.tags.join(' ')}`, sub: x.archived ? `${t('Note')} · ${t('Archived')}` : t('Note'), open: () => openNote(x.id) })),
    ...a.cards.map((x): Hit => ({ key: x.id, kind: 'word', title: x.word, date: '', text: `${x.meaning} ${x.example}`, sub: t('Word'), open: () => { showStudyTab('words'); a.go('exams'); } })),
    ...a.mistakes.map((x): Hit => ({ key: x.id, kind: 'mistake', title: x.question.slice(0, 120), date: x.date, done: x.box >= 5, text: `${x.question} ${x.topic} ${x.why}`, sub: t('Mistake'), open: () => { showStudyTab('mistakes'); a.go('exams'); } })),
  ];
  const active = Object.values(f).some(Boolean);
  const q = f.q.trim().toLowerCase();
  const list = !active ? [] : hits.filter(h => (!q || `${h.title} ${h.text}`.toLowerCase().includes(q)) && (!f.kind || h.kind === f.kind) && (!f.cat || h.cat === f.cat) && (!f.pri || h.pri === f.pri)
    && (!f.from || (!!h.date && h.date >= f.from)) && (!f.to || (!!h.date && h.date <= f.to))
    && (!f.status || (f.status === 'done' ? h.done === true : f.status === 'open' ? h.done === false : h.over === true))
    && (!f.dl || (f.dl === 'has' ? !!h.due : !h.due && (h.kind === 'task' || h.kind === 'goal'))));
  const sel = (k: keyof typeof f, label: string, opts: [string, string][]) => <Field label={t(label)}><select value={f[k]} onChange={e => set({ [k]: e.target.value })}><option value="">{t('Any')}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
  return <Modal wide title={t('Search everything')} onClose={onClose}>
    <div className="search"><LuSearch /><input autoFocus aria-label={t('Search everything')} placeholder={t('Tasks, events, goals, habits, notes')} value={f.q} onChange={e => set({ q: e.target.value })} /></div>
    <details><summary>{t('Filters')}</summary><div className="form">
      {sel('kind', 'Type', [['task', t('Task')], ['event', t('Event')], ['goal', t('Goal')], ['habit', t('Habit')], ['note', t('Note')], ['word', t('Word')], ['mistake', t('Mistake')]])}
      {sel('cat', 'Category', S.cats.map(c => [c.id, t(c.name)]))}{sel('pri', 'Priority', S.pris.map(c => [c.id, t(c.name)]))}
      {sel('status', 'Completion', [['open', t('Not completed')], ['done', t('Completed')], ['overdue', t('Overdue')]])}
      {sel('dl', 'Deadline', [['has', t('Has deadline')], ['none', t('No deadline')]])}
      <Field label={t('From date')}><input type="date" value={f.from} onChange={e => set({ from: e.target.value })} /></Field>
      <Field label={t('To date')}><input type="date" value={f.to} onChange={e => set({ to: e.target.value })} /></Field></div></details>
    <div className="results">{list.slice(0, 80).map(h => <button key={h.kind + h.key} className="result" onClick={() => { onClose(); h.open(); }}><span className="grow">{h.title}</span><small>{h.sub}{h.cat ? ' · ' + t(catOf(S, h.cat).name) : ''}{h.pri ? ' · ' + t(priOf(S, h.pri).name) : ''}{h.date ? ' · ' + L.fmtDate(h.date, S) : ''}</small></button>)}
      {!active ? <Empty text={t('Type a word or choose a filter.')} /> : !list.length ? <Empty text={t('Nothing found.')} /> : list.length > 80 ? <p className="muted small">+{list.length - 80}</p> : null}</div>
  </Modal>;
}

function Root() {
  const { data, status } = useSyncExternalStore(store.subscribe, store.get);
  const [page, setPage] = useState(pageFromHash);
  const [now, setNow] = useState(Date.now());
  const [editing, setEditing] = useState<Editing>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirm, setConfirm] = useState<{ msg: string; yes: () => void } | null>(null);
  const [caps, setCaps] = useState<AppCtx['caps']>({ assets: null, downloads: STANDALONE ? fileDownloads : null, sample: null });
  const [search, setSearch] = useState(false); const [bell, setBell] = useState(false); const [drawer, setDrawer] = useState(false);
  const [noteId, setNoteId] = useState(''); const [burst, setBurst] = useState(0);
  const toastId = useRef(0);

  const S = useMemo<Settings>(() => L.readSettings(data.settings.main as any), [data.settings.main]);
  const lists = useMemo(() => ({
    tasks: Object.values(data.tasks) as Task[], events: Object.values(data.events) as Ev[], goals: Object.values(data.goals) as L.Goal[],
    habits: Object.values(data.habits) as L.Habit[], sessions: Object.values(data.sessions) as L.Session[], notes: Object.values(data.notes) as L.Note[],
    exams: Object.values(data.exams) as any[], cards: Object.values(data.cards) as any[], scores: Object.values(data.scores) as any[], mistakes: Object.values(data.mistakes) as any[],
  }), [data]);
  const tz = L.validTz(S.tz) ? S.tz : 'Asia/Tashkent';
  const z = L.zoned(now, tz); const today = z.date, time = z.time;
  const t = useCallback((s: string) => translate(S.lang, s), [S.lang]);
  const ready = status.mode !== 'loading';

  const toast = useCallback((msg: string, undo?: () => void) => {
    const id = ++toastId.current;
    setToasts(x => [...x.slice(-4), { id, msg, undo }]);
    setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), undo ? 7000 : 5000);
  }, []);
  const go = useCallback((p: string) => { setPage(p); setDrawer(false); try { history.replaceState(null, '', '#' + p); } catch { /* hash is optional */ } window.scrollTo(0, 0); }, []);

  useEffect(() => { void store.init(); }, []);
  useEffect(() => {
    const claude = (window as any).claude; if (!claude?.use) return;
    for (const name of ['assets', 'downloads', 'sample'] as const) claude.use(name).then((c: any) => c && setCaps(x => ({ ...x, [name]: c }))).catch(() => {});
  }, []);
  useEffect(() => { const h = () => setPage(pageFromHash()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  // The dashboard shows seconds; other pages only need to notice minute changes.
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const h = setInterval(tick, page === 'dashboard' ? 1000 : 10000); document.addEventListener('visibilitychange', tick); return () => { clearInterval(h); document.removeEventListener('visibilitychange', tick); }; }, [page]);
  const photos = useScenes();
  // A chosen photo lives on one device only; elsewhere the pictures follow the time of day.
  const wanted = resolveBg(S.bg, time), bg = wanted === 'own' && photos.ready && !photos.custom('own') ? sceneForTime(time) : wanted;
  const scene = isPicture(bg) ? SCENE_LOOK[bg] : null;
  useEffect(() => {
    const r = document.documentElement;
    // The moon scene is always dark. Nature scenes pick light or dark to suit the picture unless the person chose one.
    const mode = bg === 'moon' ? 'dark' : S.theme !== 'system' ? S.theme : scene ? (scene.dark ? 'dark' : 'light') : '';
    mode ? r.setAttribute('data-pref', mode) : r.removeAttribute('data-pref');
    const own = S.accent !== 'indigo' ? '' : bg === 'moon' ? '#ff9d1f' : scene ? scene.accent : '';
    r.style.setProperty('--accent-base', own || (ACCENTS.find(a => a[0] === S.accent) || ACCENTS[0])[1]);
    r.style.setProperty('--glass-a', `${Math.round(94 - S.clear * .7)}%`);
    r.lang = S.lang; r.setAttribute('data-bg', bg); r.toggleAttribute('data-scene', !!scene);
  }, [S.theme, S.accent, S.lang, S.clear, bg]);
  const sound = useSyncExternalStore(onSound, soundState);

  const editTask = (p: Partial<Task> = {}) => { const old = p.id ? data.tasks[p.id] : null; setEditing({ kind: 'task', item: old || L.newTask({ date: today, ...p }), isNew: !old }); };
  const editEvent = (p: Partial<Ev> = {}) => { const old = p.id ? data.events[p.id] : null; setEditing({ kind: 'event', item: old || { id: L.uid(), title: '', date: today, start: '', end: '', cat: 'personal', notes: '', repeat: { ...L.NOREPEAT }, reminders: [], ...p }, isNew: !old }); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || editing || search || confirm) return;
      if ((e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'n') { e.preventDefault(); editTask(); } else if (e.key === '/') { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });

  // ----- task actions -----
  const toggle = (task: Task) => {
    const cur = (store.get().data.tasks[task.id] as Task) || task;
    if (cur.doneAt) {
      const next = cur.nextId ? store.get().data.tasks[cur.nextId] as Task : null;
      if (next && !next.doneAt) store.remove('tasks', next.id);
      store.put('tasks', { ...cur, doneAt: null, nextId: '' }); toast(t('Moved back to active tasks')); return;
    }
    const next = L.spawnNext(cur, today);
    const fresh = next && !store.get().data.tasks[next.id] ? next : null;
    if (fresh) store.put('tasks', fresh);
    store.put('tasks', { ...cur, doneAt: Date.now(), nextId: next?.id || '' });
    setBurst(Date.now()); if (S.sound) beep();
    toast(next ? `${t('Task completed. Next one')}: ${L.fmtDate(next.date || next.due, S)}` : t('Task completed'), () => { if (fresh) store.remove('tasks', fresh.id); store.put('tasks', cur); });
  };
  const removeTask = (task: Task) => { store.remove('tasks', task.id); toast(t('Task deleted'), () => store.put('tasks', task)); };
  const duplicate = (task: Task) => {
    const copy = L.newTask({ ...task, id: L.uid(), title: `${task.title} (${t('copy')})`.slice(0, 300), doneAt: null, archived: false, spent: 0, postponed: 0, series: '', nextId: '', createdAt: Date.now(), order: task.order + 0.5, subtasks: task.subtasks.map(s => ({ ...s, id: L.uid(), done: false })) });
    store.put('tasks', copy); toast(t('Task duplicated'), () => store.remove('tasks', copy.id));
  };
  const postpone = (task: Task, days: number) => {
    const base = task.date || task.due;
    const target = L.addDays(base && base > today ? base : today, days);
    const delta = base ? L.diffDays(target, base) : 0;
    const next: Task = { ...task, postponed: task.postponed + 1, date: task.date || !task.due ? target : '', due: task.due ? L.addDays(task.due, delta) : '' };
    store.put('tasks', next); toast(`${t('Postponed to')} ${L.fmtDate(target, S)}`, () => store.put('tasks', task));
  };
  const focusOn = (taskId: string) => {
    const tm = (data.settings.timer as Timer) || idleTimer('focus', S.focus);
    store.put('settings', tm.startedAt ? { ...tm, taskId } : idleTimer('focus', S.focus, taskId)); go('focus');
  };
  const download = async (filename: string, body: string | Blob) => {
    if (!caps.downloads) return toast(t('Downloads are not available in this view.'));
    try { await caps.downloads.save({ filename, data: body }); }
    catch (e: any) { if (e?.code !== 'declined') toast(`${t('Download failed')}: ${e?.code || ''}`); }
  };

  const app: AppCtx = { data, status, S: tz === S.tz ? S : { ...S, tz }, now, today, time, ...lists, t, save: p => store.put('settings', { ...S, ...p, id: 'main' } as any),
    toggle, removeTask, duplicate, postpone, editTask: editTask as any, editEvent: editEvent as any, toast, ask: (msg, yes) => setConfirm({ msg, yes }), go, focusOn, caps, download };

  // ----- focus timer: finishes even when another page is open -----
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const d = store.get().data, tm = d.settings.timer as Timer | undefined;
      if (!tm?.running || Date.now() < tm.endAt) return;
      const work = tm.mode === 'focus' || tm.mode === 'custom';
      const date = L.zoned(tm.startedAt, tz).date;
      if (work) store.put('sessions', { id: 'f' + tm.startedAt, date, at: tm.startedAt, min: Math.round(tm.total / 60000), taskId: tm.taskId } as any);
      const count = Object.values<any>(store.get().data.sessions).filter(s => s.date === date).length;
      const next = work ? (count % 4 === 0 ? idleTimer('long', S.long, tm.taskId) : idleTimer('short', S.short, tm.taskId)) : idleTimer('focus', S.focus, tm.taskId);
      store.put('settings', next);
      const msg = t(work ? 'Focus session finished. Time for a break.' : 'Break is over. Ready to focus?');
      toast(msg); if (S.sound) beep(); systemNotice('Sherzod Daily', msg, 'timer');
    };
    check(); const h = setInterval(check, 1000); return () => clearInterval(h);
  }, [ready, tz, S.long, S.short, S.focus, S.sound, t, toast]);

  // ----- reminders -----
  const noticeDoc: any = data.settings.notices || { id: 'notices', list: [], seen: [] };
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const d = store.get().data, doc: any = d.settings.notices || { id: 'notices', list: [], seen: [] };
      const at = Date.now(), seen = new Set((doc.seen || []).map((x: any) => x.k));
      const fresh = L.dueNotices(Object.values(d.tasks) as Task[], Object.values(d.events) as Ev[], { ...S, tz }, at, t).filter(n => !seen.has(n.key)).sort((x, y) => y.at - x.at);
      if (!fresh.length) return;
      const list: Notice[] = [...fresh.map(n => ({ ...n, read: false })), ...doc.list].slice(0, 60);
      // Remember a key for longer than the widest reminder window, so nothing fires twice.
      const keep = [...(doc.seen || []).filter((x: any) => at - x.at < 9 * 864e5), ...fresh.map(n => ({ k: n.key, at: n.at }))];
      store.put('settings', { id: 'notices', list, seen: keep } as any);
      const pop = L.popups(fresh, at);
      pop.forEach(n => { toast(`${n.title}: ${n.body}`); systemNotice(n.title, n.body, n.key); });
      if (pop.length && S.sound) beep();
    };
    const first = setTimeout(check, 600); const h = setInterval(check, 5000);
    document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(first); clearInterval(h); document.removeEventListener('visibilitychange', check); };
  }, [ready, data.tasks, data.events, S, tz, t, toast]);

  const nextLang = ({ en: 'uz', uz: 'ru', ru: 'en' } as const)[S.lang] || 'uz';
  const unread = (noticeDoc.list as Notice[]).filter(n => !n.read).length;
  const timer = data.settings.timer as Timer | undefined;
  const markAll = () => store.put('settings', { ...noticeDoc, list: noticeDoc.list.map((n: Notice) => ({ ...n, read: true })) });
  const dark = () => { const r = document.documentElement; const forced = r.getAttribute('data-pref') || r.getAttribute('data-theme'); return forced ? forced === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

  if (!ready) return <div className="loading" role="status"><div className="spinner" /><p>{status.stale ? 'Your data cannot be reached yet. Check your connection; Sherzod Daily will continue as soon as it loads. / Ma’lumotlar hali yuklanmadi. Internetni tekshiring. / Данные ещё не загрузились. Проверьте интернет.' : 'Loading your data… / Yuklanmoqda… / Загрузка…'}</p></div>;

  const title = PAGES.find(p => p[0] === page)![1];
  const navButton = ([id, label, Icon]: (typeof PAGES)[number]) => <button key={id} className={page === id ? 'on' : ''} aria-current={page === id ? 'page' : undefined} title={t(label)} onClick={() => go(id)}><Icon /><span>{t(label)}</span></button>;
  const view: Record<string, React.ReactNode> = { dashboard: <Dashboard />, tasks: <Tasks />, planner: <Planner />, calendar: <Calendar />, goals: <Goals />, habits: <Habits />, focus: <Focus />, exams: <Exams />, notes: <Notes openId={noteId} />, analytics: <Analytics />, reports: <Reports />, assistant: <Assistant />, preferences: <Preferences /> };

  return <Ctx.Provider value={app}>
    {bg === 'moon' && <Sky />}
    {isPicture(bg) && <Backdrop id={bg} />}
    <div className={'shell' + (S.collapsed ? ' collapsed' : '')}>
      <aside className="side">
        <div className="brand"><span className="logo"><LuCheck /></span><strong>Sherzod Daily</strong></div>
        <nav aria-label={t('Main navigation')}>{PAGES.map(navButton)}</nav>
        {(bg === 'moon' || bg === 'night') && <div className="candle-box"><Candles id="side-candles" className="side-candles" /></div>}
        <button className="collapse" aria-label={t(S.collapsed ? 'Expand sidebar' : 'Collapse sidebar')} onClick={() => app.save({ collapsed: !S.collapsed })}>{S.collapsed ? <LuPanelLeftOpen /> : <LuPanelLeftClose />}<span>{t('Collapse sidebar')}</span></button>
      </aside>
      <div className="content">
        <header className="top">
          <button className="avatar" aria-label={t('Profile')} onClick={() => go('preferences')}>{S.avatar ? <img src={S.avatar} alt="" /> : (S.name || 'S')[0].toUpperCase()}</button>
          <h2>{t(title)}</h2><span className="grow" />
          {timer?.running && page !== 'focus' && <button className="btn sm timer-pill num" onClick={() => go('focus')}><LuTimer />{clockText(leftOf(timer, Date.now()))}</button>}
          {sound && page !== 'focus' && <button className="icon on" aria-label={t('Stop sound')} title={t('Stop sound')} onClick={stopSound}><LuVolumeX /></button>}
          {STANDALONE && <Weather />}
          <button className="icon" aria-label={t('Search everything')} title={t('Search everything') + ' (Ctrl K)'} onClick={() => setSearch(true)}><LuSearch /></button>
          <button className="icon lang" aria-label={t('Language')} onClick={() => app.save({ lang: nextLang })}>{nextLang.toUpperCase()}</button>
          <button className="icon" aria-label={t('Switch light or dark mode')} onClick={() => app.save(bg === 'moon' ? { theme: 'light', bg: 'aurora' } : { theme: dark() ? 'light' : 'dark' })}>{dark() ? <LuSun /> : <LuMoon />}</button>
          <button className="icon bell" aria-label={`${t('Notifications')} (${unread})`} onClick={() => setBell(true)}><LuBell />{unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}</button>
          <button className="btn primary sm new" onClick={() => editTask()}><LuPlus /><span>{t('New task')}</span></button>
        </header>
        <main>
          {status.mode === 'local' && !STANDALONE && <p className="notice">{t('Preview mode: data is saved only in this browser. Open the app from its claude.ai link while signed in to keep it in your account.')}</p>}
          {status.error && <p className="notice bad" role="alert">{status.error === 'local' ? t('This browser could not save your data. Free some space or allow site storage.') : status.error === 'too_big' ? t('That item is too large to save. Shorten its text.') : `${t('Changes are not saved yet')} (${status.error}).`} {status.mode === 'cloud' && <button className="btn sm" onClick={() => store.retry()}>{t('Retry')}</button>}</p>}
          <div key={page} className="view">{view[page]}</div>
          <p className="save-state muted small" aria-live="polite">{status.saving ? t('Saving…') : status.error ? '' : t('All changes saved')}</p>
        </main>
      </div>
      <nav className="tabbar" aria-label={t('Main navigation')}>{PAGES.slice(0, 4).map(navButton)}<button className={PAGES.slice(4).some(p => p[0] === page) ? 'on' : ''} onClick={() => setDrawer(true)}><LuEllipsis /><span>{t('More')}</span></button></nav>
    </div>
    {drawer && <Modal title={t('More')} onClose={() => setDrawer(false)}><div className="drawer">{PAGES.slice(4).map(navButton)}</div></Modal>}
    {search && <Search onClose={() => setSearch(false)} openNote={id => { setNoteId(id); go('notes'); }} />}
    {bell && <Modal title={t('Notifications')} onClose={() => { markAll(); setBell(false); }} footer={<><button className="btn ghost push" onClick={() => { setBell(false); go('preferences'); }}>{t('Notification settings')}</button>{noticeDoc.list.length > 0 && <button className="btn" onClick={() => store.put('settings', { ...noticeDoc, list: [] })}>{t('Clear all')}</button>}</>}>
      {noticeDoc.list.length ? <div className="results">{(noticeDoc.list as Notice[]).map(n => <button key={n.key} className={'result' + (n.read ? '' : ' unread')} onClick={() => { markAll(); setBell(false); go(n.go); }}><span className="grow">{n.title}<br /><small>{n.body}</small></span><small>{L.fmtDate(L.zoned(n.at, tz).date, S, false)} {L.fmtTime(L.zoned(n.at, tz).time, S.h24)}</small></button>)}</div> : <Empty text={t('No notifications yet.')} />}
    </Modal>}
    {editing?.kind === 'task' && <TaskEditor key={editing.item.id} item={editing.item} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    {editing?.kind === 'event' && <EventEditor key={editing.item.id} item={editing.item} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    {confirm && <Modal title={t('Please confirm')} onClose={() => setConfirm(null)} footer={<><button className="btn" onClick={() => setConfirm(null)}>{t('Cancel')}</button><button className="btn primary" onClick={() => { const y = confirm.yes; setConfirm(null); y(); }}>{t('Confirm')}</button></>}><p>{confirm.msg}</p></Modal>}
    <div className="toasts" role="status" aria-live="polite">{toasts.map(x => <div key={x.id} className="toast"><span>{x.msg}</span>{x.undo && <button onClick={() => { x.undo!(); setToasts(y => y.filter(i => i.id !== x.id)); }}>{t('Undo')}</button>}</div>)}</div>
    {burst > 0 && <div key={burst} className="burst" aria-hidden="true" onAnimationEnd={e => e.target === e.currentTarget && setBurst(0)}><span><LuCheck /></span>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ['--a' as any]: `${i * 36}deg` }} />)}</div>}
  </Ctx.Provider>;
}

createRoot(document.getElementById('root')!).render(<Root />);
