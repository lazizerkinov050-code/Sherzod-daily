// Exam preparation: countdown, word cards, mock-test results and a mistakes notebook.
import React, { useState } from 'react';
import * as L from './lib';
import * as X from './exam';
import type { Exam, WordCard, Mistake, Score } from './exam';
import { store } from './store';
import { useApp, Card, Empty, Field, Seg, Modal } from './ui';
import { LuPlus, LuTrash2, LuPencil, LuCheck, LuX, LuGraduationCap } from 'react-icons/lu';

export type StudyTab = 'count'|'words'|'tests'|'mistakes';
let openTab: StudyTab = 'count';
export const showStudyTab = (t: StudyTab) => { openTab = t; };
const examName = (e: 'ielts'|'sat') => X.EXAMS[e].name;

export const upcomingExams = (list: Exam[], today: string) => list.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
export function useDaysText() {
  const { t } = useApp();
  return (n: number) => n === 0 ? t('Today') : n < 0 ? t('Passed') : `${n} ${t(n === 1 ? 'day left' : 'days left')}`;
}

function Countdown() {
  const a = useApp(), { t, S, today } = a; const days = useDaysText();
  const [name, setName] = useState(''), [date, setDate] = useState('');
  const list = [...upcomingExams(a.exams, today), ...a.exams.filter(e => e.date < today).sort((x, y) => y.date.localeCompare(x.date))];
  const add = () => { const n = name.trim(); if (!n || !date) return a.toast(t('Enter the exam name and date.')); store.put('exams', { id: L.uid(), name: n.slice(0, 80), date, createdAt: Date.now() }); setName(''); setDate(''); a.toast(t('Exam added')); };
  return <>
    <Card title={t('Add an exam')}><form className="form" onSubmit={e => { e.preventDefault(); add(); }}>
      <Field label={t('Exam name')}><input value={name} maxLength={80} placeholder="IELTS" onChange={e => setName(e.target.value)} /></Field>
      <Field label={t('Exam date')}><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <div className="row wrap wide">{['IELTS', 'SAT'].map(n => <button type="button" key={n} className={'chip' + (name === n ? ' on' : '')} onClick={() => setName(n)}>{n}</button>)}<span className="grow" /><button className="btn primary sm"><LuPlus />{t('Add exam')}</button></div></form></Card>
    {list.length ? <div className="grid4">{list.map(e => { const n = X.daysLeft(e.date, today); return <section key={e.id} className={'card count' + (n < 0 ? ' past' : '')}>
      <div className="row"><strong className="grow">{e.name}</strong><button className="icon" aria-label={`${t('Delete')}: ${e.name}`} onClick={() => { store.remove('exams', e.id); a.toast(t('Deleted'), () => store.put('exams', e)); }}><LuTrash2 /></button></div>
      <div className="count-num num">{n > 0 ? n : n === 0 ? '0' : '✓'}</div><span>{days(n).replace(/^\d+ /, '')}</span><small className="muted">{L.fmtDate(e.date, S)}</small></section>; })}</div>
      : <Card><Empty text={t('Add your exam date to see how many days are left.')} /></Card>}
  </>;
}

// One-at-a-time repetition shared by word cards and mistakes.
function Drill<T extends X.Review & { id: string }>({ items, kind, front, back, yes, no }: { items: T[]; kind: 'cards'|'mistakes'; front: (x: any) => React.ReactNode; back: (x: any) => React.ReactNode; yes: string; no: string }) {
  const a = useApp(), { t, today } = a; const [shown, setShown] = useState('');
  const due = X.dueList(items, today), item = due[0];
  if (!item) return <Empty text={t(items.length ? 'All done for today. Come back tomorrow.' : 'Nothing to review yet.')} />;
  const open = shown === item.id + item.seen;
  const mark = (knew: boolean) => { store.put(kind, X.answer(item, knew, today, Date.now())); setShown(''); };
  return <div className="drill"><span className="muted small">{t('Left to review')}: {due.length}</span>
    <div className="flash">{front(item)}{open && <div className="flash-back">{back(item)}</div>}</div>
    {open ? <div key="mark" className="row wrap center"><button className="btn lg" onClick={() => mark(false)}><LuX />{t(no)}</button><button className="btn primary lg" onClick={() => mark(true)}><LuCheck />{t(yes)}</button></div>
      : <div key="show" className="row center"><button className="btn primary lg" onClick={() => setShown(item.id + item.seen)}>{t('Show answer')}</button></div>}</div>;
}
const fresh = (today: string): X.Review => ({ box: 0, due: today, seen: 0 });

function Words() {
  const a = useApp(), { t, S, today } = a;
  const [word, setWord] = useState(''), [meaning, setMeaning] = useState(''), [example, setExample] = useState(''), [bulk, setBulk] = useState(''), [q, setQ] = useState('');
  const [edit, setEdit] = useState<WordCard | null>(null);
  const has = (w: string) => Object.values<any>(store.get().data.cards).some(c => c.word.toLowerCase() === w.toLowerCase());
  const create = (w: string, m: string, ex = '') => store.put('cards', { id: L.uid(), word: w, meaning: m, example: ex, createdAt: Date.now(), ...fresh(today) });
  const addMany = (pairs: { word: string; meaning: string }[]) => { let n = 0; for (const p of pairs) if (!has(p.word)) { create(p.word, p.meaning); n++; } a.toast(`${t('Words added')}: ${n}`); return n; };
  const add = () => { const w = word.trim(), m = meaning.trim(); if (!w || !m) return a.toast(t('Enter the word and its meaning.')); if (has(w)) return a.toast(t('This word is already in your list.')); create(w, m, example.trim()); setWord(''); setMeaning(''); setExample(''); a.toast(`${t('Words added')}: 1`); };
  const list = a.cards.filter(c => `${c.word} ${c.meaning}`.toLowerCase().includes(q.trim().toLowerCase())).sort((x, y) => y.createdAt - x.createdAt);
  return <>
    <div className="tiles"><div className="tile"><span>{t('To review today')}</span><strong>{X.dueList(a.cards, today).length}</strong></div><div className="tile"><span>{t('All words')}</span><strong>{a.cards.length}</strong></div><div className="tile"><span>{t('Learned')}</span><strong>{a.cards.filter(c => c.box >= X.LEARNED).length}</strong></div></div>
    <Card title={t('Review')}><Drill items={a.cards} kind="cards" yes="I knew it" no="I did not know" front={c => <strong className="flash-word">{c.word}</strong>} back={c => <><span className="flash-mean">{c.meaning}</span>{c.example && <em>{c.example}</em>}</>} /></Card>
    <Card title={t('Add a word')}><form className="form" onSubmit={e => { e.preventDefault(); add(); }}>
      <Field label={t('Word')}><input value={word} maxLength={120} autoCapitalize="off" onChange={e => setWord(e.target.value)} /></Field><Field label={t('Meaning')}><input value={meaning} maxLength={500} onChange={e => setMeaning(e.target.value)} /></Field>
      <Field wide label={t('Example sentence (optional)')}><input value={example} maxLength={500} onChange={e => setExample(e.target.value)} /></Field>
      <div className="row end wide"><button className="btn primary sm"><LuPlus />{t('Add word')}</button></div></form>
      <details><summary>{t('Add many words at once')}</summary><div className="stack"><textarea rows={5} aria-label={t('Word list')} placeholder={'abundant - mo‘l-ko‘l\nscarce - kamyob'} value={bulk} onChange={e => setBulk(e.target.value)} /><span className="muted small">{t('One word per line, written as: word - meaning')}</span><div className="row end"><button className="btn sm" disabled={!X.parseWords(bulk).length} onClick={() => { addMany(X.parseWords(bulk)); setBulk(''); }}>{t('Add list')} ({X.parseWords(bulk).length})</button></div></div></details></Card>
    <Card title={`${t('My words')} (${a.cards.length})`}>{a.cards.length ? <><input type="search" aria-label={t('Search words')} placeholder={t('Search words')} value={q} onChange={e => setQ(e.target.value)} />
      <div className="stack scroll">{list.slice(0, 200).map(c => <div className="row" key={c.id}><span className="grow"><strong>{c.word}</strong><br /><small className="muted">{c.meaning}</small></span><span className="badge">{c.box >= X.LEARNED ? t('Learned') : c.due <= today ? t('Due') : L.fmtDate(c.due, a.S, false)}</span><button className="icon" aria-label={`${t('Edit')}: ${c.word}`} onClick={() => setEdit(c)}><LuPencil /></button><button className="icon" aria-label={`${t('Delete')}: ${c.word}`} onClick={() => { store.remove('cards', c.id); a.toast(t('Deleted'), () => store.put('cards', c)); }}><LuTrash2 /></button></div>)}</div></>
      : <Empty text={t('No words yet. Add your own or start with a basic list.')}><button className="btn sm" onClick={() => addMany(X.STARTER.map(([w, uz, ru]) => ({ word: w, meaning: S.lang === 'ru' ? ru : uz })))}>{t('Add 20 academic words')}</button></Empty>}</Card>
    {edit && <Modal title={t('Edit word')} onClose={() => setEdit(null)} footer={<button className="btn primary" onClick={() => { if (!edit.word.trim() || !edit.meaning.trim()) return a.toast(t('Enter the word and its meaning.')); store.put('cards', edit); setEdit(null); }}>{t('Save')}</button>}>
      <Field label={t('Word')}><input value={edit.word} maxLength={120} onChange={e => setEdit({ ...edit, word: e.target.value })} /></Field><Field label={t('Meaning')}><input value={edit.meaning} maxLength={500} onChange={e => setEdit({ ...edit, meaning: e.target.value })} /></Field><Field label={t('Example sentence (optional)')}><input value={edit.example} maxLength={500} onChange={e => setEdit({ ...edit, example: e.target.value })} /></Field></Modal>}
  </>;
}

function ScoreChart({ list, goal, exam }: { list: Score[]; goal: number; exam: 'ielts'|'sat' }) {
  const { S, t } = useApp(); const shown = list.slice(-20);
  const lowest = Math.min(goal, ...shown.map(s => s.total));
  const max = exam === 'ielts' ? 9 : 1600, min = exam === 'ielts' ? Math.max(0, Math.floor(lowest) - 1) : Math.max(400, Math.floor((lowest - 100) / 100) * 100);
  const px = (i: number) => shown.length === 1 ? 50 : i / (shown.length - 1) * 100, py = (v: number) => 100 - (v - min) / (max - min || 1) * 100;
  return <div className="score-chart" role="img" aria-label={shown.map(s => `${s.date}: ${s.total}`).join(', ')}><div className="score-plot">
    {[max, (max + min) / 2, min].map(v => <div key={v} className="grid" style={{ top: `${py(v)}%` }}><span>{Math.round(v * 10) / 10}</span></div>)}
    <div className="goal-line" style={{ top: `${py(goal)}%` }}><span>{t('Goal')} {goal}</span></div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={shown.map((s, i) => `${px(i)},${py(s.total)}`).join(' ')} /></svg>
    {shown.map((s, i) => <i key={s.id} className="point" title={`${L.fmtDate(s.date, S)}: ${s.total}`} style={{ left: `${px(i)}%`, top: `${py(s.total)}%` }}><b>{s.total}</b></i>)}
  </div><div className="row between muted small"><span>{L.fmtDate(shown[0].date, S)}</span>{shown.length > 1 && <span>{L.fmtDate(shown[shown.length - 1].date, S)}</span>}</div></div>;
}

function Tests() {
  const a = useApp(), { t, S, today, save } = a;
  const [exam, setExam] = useState<'ielts'|'sat'>('ielts'), [date, setDate] = useState(today), [parts, setParts] = useState<string[]>([]), [note, setNote] = useState('');
  const e = X.EXAMS[exam], goal = exam === 'ielts' ? S.goalIelts : S.goalSat;
  const nums = e.parts.map((_, i) => parts[i] ? Number(parts[i].replace(',', '.')) : NaN);
  const ready = nums.every(n => X.validPart(exam, n)), list = X.scoresOf(a.scores, exam), last = list[list.length - 1];
  const best = list.length ? Math.max(...list.map(s => s.total)) : 0;
  const add = () => { if (!ready || !date) return a.toast(exam === 'ielts' ? t('Enter every band from 0 to 9, in steps of 0.5.') : t('Enter both SAT sections from 200 to 800, in steps of 10.'));
    store.put('scores', { id: L.uid(), exam, date, parts: nums, total: X.totalScore(exam, nums), note: note.trim(), createdAt: Date.now() }); setParts([]); setNote(''); a.toast(t('Result saved')); };
  const saveGoal = (v: number) => { const ok = exam === 'ielts' ? X.validPart('ielts', v) : v >= 400 && v <= 1600 && v % 10 === 0; if (ok) save(exam === 'ielts' ? { goalIelts: v } : { goalSat: v }); return ok; };
  return <>
    <div className="row wrap between"><Seg value={exam} onChange={v => { setExam(v); setParts([]); }} options={[['ielts', 'IELTS'], ['sat', 'SAT']]} />
      <label className="row goal-input"><span>{t('Goal')}</span><input className="tiny" type="number" step={e.step} key={exam + goal} defaultValue={goal} onBlur={ev => { if (!saveGoal(+ev.target.value)) ev.target.value = String(goal); }} /></label></div>
    <div className="tiles"><div className="tile"><span>{t('Latest result')}</span><strong>{last ? last.total : '—'}</strong></div><div className="tile"><span>{t('Best result')}</span><strong>{list.length ? best : '—'}</strong></div><div className="tile"><span>{t('Left to goal')}</span><strong>{last ? last.total >= goal ? t('Reached') : Math.round((goal - last.total) * 10) / 10 : '—'}</strong></div><div className="tile"><span>{t('Tests taken')}</span><strong>{list.length}</strong></div></div>
    <Card title={`${examName(exam)}: ${t('progress')}`}>{list.length ? <ScoreChart list={list} goal={goal} exam={exam} /> : <Empty text={t('Add a mock test result to draw the chart.')} />}</Card>
    <Card title={t('Add a mock test result')}><form className="form" onSubmit={ev => { ev.preventDefault(); add(); }}>
      <Field wide label={t('Date')}><input type="date" max={today} value={date} onChange={ev => setDate(ev.target.value)} /></Field>
      {e.parts.map((p, i) => <Field key={exam + p} label={t(p)}><input type="number" inputMode="decimal" min={e.min} max={e.max} step={e.step} placeholder={`${e.min}–${e.max}`} value={parts[i] || ''} onChange={ev => { const n = [...parts]; n[i] = ev.target.value; setParts(n); }} /></Field>)}
      <Field wide label={t('Note (optional)')}><input value={note} maxLength={300} onChange={ev => setNote(ev.target.value)} /></Field>
      <div className="row between wide"><span>{t('Overall')}: <strong className="num">{ready ? X.totalScore(exam, nums) : '—'}</strong></span><button className="btn primary sm"><LuPlus />{t('Save result')}</button></div></form></Card>
    {list.length > 0 && <Card title={t('History')}><div className="table"><table><thead><tr><th>{t('Date')}</th>{e.parts.map(p => <th key={p}>{t(p)}</th>)}<th>{t('Overall')}</th><th>{t('Note')}</th><th /></tr></thead><tbody>{[...list].reverse().map(s => <tr key={s.id}><td>{L.fmtDate(s.date, S)}</td>{s.parts.map((v, i) => <td key={i}>{v}</td>)}<td><strong>{s.total}</strong></td><td>{s.note}</td><td><button className="icon" aria-label={`${t('Delete')}: ${s.date}`} onClick={() => { store.remove('scores', s.id); a.toast(t('Deleted'), () => store.put('scores', s)); }}><LuTrash2 /></button></td></tr>)}</tbody></table></div></Card>}
  </>;
}

function Mistakes() {
  const a = useApp(), { t, today, S } = a;
  const [edit, setEdit] = useState<Mistake | null>(null), [exam, setExam] = useState(''), [status, setStatus] = useState('open'), [q, setQ] = useState(''), [topic, setTopic] = useState('');
  const blank = (): Mistake => ({ id: '', exam: 'sat', topic: '', question: '', mine: '', right: '', why: '', date: today, ...fresh(today) });
  const open = a.mistakes.filter(m => m.box < X.LEARNED);
  const topics = Object.entries(open.reduce((o, m) => { const k = m.topic || t('No topic'); o[k] = (o[k] || 0) + 1; return o; }, {} as Record<string, number>)).sort((x, y) => (y[1] as number) - (x[1] as number)).slice(0, 8);
  const list = a.mistakes.filter(m => (!exam || m.exam === exam) && (!status || (status === 'open') === (m.box < X.LEARNED)) && (!topic || (m.topic || t('No topic')) === topic) && `${m.topic} ${m.question} ${m.why}`.toLowerCase().includes(q.trim().toLowerCase())).sort((x, y) => y.date.localeCompare(x.date));
  const submit = () => { const m = edit!; if (!m.question.trim()) return a.toast(t('Write the question first.')); store.put('mistakes', { ...m, id: m.id || L.uid() }); setEdit(null); a.toast(t('Saved')); };
  const text = (k: 'topic'|'question'|'mine'|'right'|'why', label: string, rows = 0) => <Field wide label={t(label)}>{rows ? <textarea rows={rows} maxLength={4000} value={edit![k]} onChange={e => setEdit({ ...edit!, [k]: e.target.value })} /> : <input maxLength={300} value={edit![k]} onChange={e => setEdit({ ...edit!, [k]: e.target.value })} />}</Field>;
  return <>
    <div className="row wrap between"><span className="badge">{t('Not learned yet')}: {open.length}</span><button className="btn primary sm" onClick={() => setEdit(blank())}><LuPlus />{t('Add mistake')}</button></div>
    <Card title={t('Review')}><Drill items={a.mistakes} kind="mistakes" yes="I can solve it" no="Still wrong" front={m => <><span className="badge">{examName(m.exam)}{m.topic && ` · ${m.topic}`}</span><span className="flash-q pre">{m.question}</span></>}
      back={m => <><span><b>{t('Correct answer')}:</b> {m.right || '—'}</span>{m.mine && <span className="muted">{t('My answer')}: {m.mine}</span>}{m.why && <span className="pre">{m.why}</span>}</>} /></Card>
    {topics.length > 0 && <Card title={t('Weak topics')}><div className="chips">{topics.map(([k, n]) => <button key={k} className={'chip' + (topic === k ? ' on' : '')} aria-pressed={topic === k} onClick={() => setTopic(topic === k ? '' : k)}>{k}<b>{n as number}</b></button>)}</div></Card>}
    <Card title={`${t('Mistakes notebook')} (${list.length})`}><div className="toolbar"><select className="auto" aria-label={t('Exam')} value={exam} onChange={e => setExam(e.target.value)}><option value="">IELTS + SAT</option><option value="ielts">IELTS</option><option value="sat">SAT</option></select>
      <select className="auto" aria-label={t('Status')} value={status} onChange={e => setStatus(e.target.value)}><option value="">{t('All')}</option><option value="open">{t('Not learned yet')}</option><option value="done">{t('Learned')}</option></select><input type="search" className="grow" aria-label={t('Search mistakes')} placeholder={t('Search mistakes')} value={q} onChange={e => setQ(e.target.value)} /></div>
      {list.length ? <div className="stack">{list.slice(0, 200).map(m => <div className="row" key={m.id}><button className="task-main grow" onClick={() => setEdit(m)}><span className="task-title clamp">{m.question}</span><span className="meta"><span>{examName(m.exam)}</span>{m.topic && <span>{m.topic}</span>}<span>{L.fmtDate(m.date, S, false)}</span>{m.box >= X.LEARNED && <span className="good">{t('Learned')}</span>}</span></button><button className="icon" aria-label={t('Delete')} onClick={() => { store.remove('mistakes', m.id); a.toast(t('Deleted'), () => store.put('mistakes', m)); }}><LuTrash2 /></button></div>)}</div>
        : <Empty text={t(a.mistakes.length ? 'Nothing found.' : 'Save every question you get wrong. The app will ask it again later.')} />}</Card>
    {edit && <Modal wide title={t(edit.id ? 'Edit mistake' : 'Add mistake')} onClose={() => setEdit(null)} footer={<button className="btn primary" onClick={submit}>{t('Save')}</button>}><div className="form">
      <Field label={t('Exam')}><select value={edit.exam} onChange={e => setEdit({ ...edit, exam: e.target.value as any })}><option value="sat">SAT</option><option value="ielts">IELTS</option></select></Field><Field label={t('Date')}><input type="date" value={edit.date} onChange={e => e.target.value && setEdit({ ...edit, date: e.target.value })} /></Field>
      {text('topic', 'Topic (for example: algebra, reading headings)')}{text('question', 'Question', 4)}{text('mine', 'My answer')}{text('right', 'Correct answer')}{text('why', 'Explanation: why it is correct', 3)}</div></Modal>}
  </>;
}

export function Exams() {
  const { t } = useApp(); const [tab, setTab] = useState<StudyTab>(openTab);
  const go = (v: StudyTab) => { openTab = v; setTab(v); };
  return <div className="page narrow study"><Seg value={tab} onChange={go} options={[['count', t('Countdown')], ['words', t('Words')], ['tests', t('Mock tests')], ['mistakes', t('Mistakes')]]} />
    {tab === 'count' ? <Countdown /> : tab === 'words' ? <Words /> : tab === 'tests' ? <Tests /> : <Mistakes />}</div>;
}

export function StudyWidget() {
  const a = useApp(), { t, today, S } = a; const days = useDaysText();
  const next = upcomingExams(a.exams, today).slice(0, 3), words = X.dueList(a.cards, today).length, wrong = X.dueList(a.mistakes, today).length;
  const open = (tab: StudyTab) => { showStudyTab(tab); a.go('exams'); };
  return <Card title={<><LuGraduationCap />&nbsp;{t('Exam preparation')}</>} action={<button className="btn sm ghost" onClick={() => open('count')}>{t('Open')}</button>}>
    {next.length ? <div className="stack tight">{next.map(e => <div className="row between" key={e.id}><span>{e.name} <small className="muted">{L.fmtDate(e.date, S, false)}</small></span><strong className="num">{days(X.daysLeft(e.date, today))}</strong></div>)}</div> : <Empty text={t('Add your exam date to see how many days are left.')}><button className="btn sm" onClick={() => open('count')}>{t('Add exam')}</button></Empty>}
    <div className="tiles compact"><button className="tile" onClick={() => open('words')}><span>{t('Words to review')}</span><strong>{words}</strong></button><button className="tile" onClick={() => open('mistakes')}><span>{t('Mistakes to review')}</span><strong>{wrong}</strong></button></div></Card>;
}
