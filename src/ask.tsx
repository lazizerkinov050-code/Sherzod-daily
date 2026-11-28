// Free helper for versions without built-in AI: puts the question and the chosen records on the clipboard and opens Gemini.
import React, { useRef, useState } from 'react';
import * as L from './lib';
import { useApp, Card, catOf, priOf } from './ui';
import { EXAMS, scoresOf, daysLeft } from './exam';
import { LuCopy, LuSparkles } from 'react-icons/lu';

export const GEMINI = 'https://gemini.google.com/app';
type Part = 'tasks' | 'exams' | 'mistakes';
const QUICK: [string, string, Part][] = [
  ['Plan my day', 'Make a realistic plan for the rest of my day from these tasks, with short breaks.', 'tasks'],
  ['Prepare me for the exam', 'Using my exam dates and results, make a study plan for this week.', 'exams'],
  ['Explain my mistakes', 'Explain each of these mistakes in simple words and give me one practice question for each.', 'mistakes'],
];

export function AskGemini() {
  const a = useApp(), { t, S, today } = a;
  const [q, setQ] = useState(''); const [use, setUse] = useState<Record<Part, boolean>>({ tasks: true, exams: false, mistakes: false });
  const [state, setState] = useState<'' | 'copied' | 'failed'>(''); const box = useRef<HTMLTextAreaElement>(null);

  const sections = () => {
    const out: string[] = [];
    const block = (title: string, rows: string[]) => out.push(`${t(title)}:\n${rows.length ? rows.map(r => '- ' + r).join('\n') : '- ' + t('Nothing recorded')}`);
    if (use.tasks) {
      const open = a.tasks.filter(k => { const d = L.planDate(k); return !k.doneAt && !k.archived && d && d <= today; }).slice(0, 40);
      block('Tasks for today', open.map(k => [k.title.slice(0, 120), t(catOf(S, k.cat).name), t(priOf(S, k.pri).name), k.date === today ? k.start : '', L.isOverdue(k, a.now, S.tz) ? t('Overdue') : ''].filter(Boolean).join(' · ')));
      block('Completed today', (L.doneByDate(a.tasks, S.tz)[today] || []).slice(0, 30).map(k => k.title.slice(0, 120)));
    }
    if (use.exams) {
      block('Exams', a.exams.filter(e => e.date >= today).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 10).map(e => `${e.name}: ${L.fmtDate(e.date, S)} (${t('Days left')}: ${daysLeft(e.date, today)})`));
      block('Latest mock test results', (['ielts', 'sat'] as const).flatMap(id => { const s = scoresOf(a.scores, id).at(-1); return s ? [`${EXAMS[id].name}: ${s.total} (${EXAMS[id].parts.map((p, i) => `${p} ${s.parts[i]}`).join(', ')}), ${t('Goal')}: ${id === 'ielts' ? S.goalIelts : S.goalSat}`] : []; }));
    }
    if (use.mistakes) block('Recent mistakes', [...a.mistakes].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 10).map(m => [`${EXAMS[m.exam].name}${m.topic ? ', ' + m.topic : ''}: ${m.question}`, m.mine && `${t('My answer')}: ${m.mine}`, m.right && `${t('Correct answer')}: ${m.right}`, m.why && `${t('Why I got it wrong')}: ${m.why}`].filter(Boolean).join(' | ').slice(0, 700)));
    return out;
  };
  const text = [q.trim(), ...(q.trim() ? sections() : []), q.trim() && `${t('Today')}: ${today} ${a.time} (${S.tz}). ${t('Answer in simple English. Use only the records above and do not invent any.')}`].filter(Boolean).join('\n\n');
  const copy = () => {
    const fail = () => { setState('failed'); setTimeout(() => box.current?.select(), 50); };
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText(text).then(() => setState('copied'), fail);
  };
  const pick = (question: string, part: Part) => { setQ(t(question)); setUse({ tasks: false, exams: false, mistakes: false, [part]: true }); setState(''); };
  const parts: [Part, string][] = [['tasks', 'Add today’s tasks'], ['exams', 'Add exam dates and results'], ['mistakes', 'Add my recent mistakes']];

  return <Card title={t('Ask Gemini')}>
    <div className="chips">{QUICK.map(([label, question, part]) => <button key={label} type="button" className="chip" onClick={() => pick(question, part)}>{t(label)}</button>)}</div>
    <textarea rows={3} aria-label={t('Your question')} placeholder={t('Write your question')} value={q} maxLength={2000} onChange={e => { setQ(e.target.value); setState(''); }} />
    {parts.map(([id, label]) => <label className="row toggle" key={id}><span className="grow">{t(label)}</span><input type="checkbox" checked={use[id]} onChange={() => { setUse({ ...use, [id]: !use[id] }); setState(''); }} /></label>)}
    <div className="row wrap">
      <a className={'btn primary' + (text ? '' : ' off')} href={GEMINI} target="_blank" rel="noopener noreferrer" aria-disabled={!text} onClick={e => { if (!text) { e.preventDefault(); return; } copy(); }}><LuSparkles />{t('Ask in Gemini')}</a>
      <button type="button" className="btn" disabled={!text} onClick={copy}><LuCopy />{t('Copy only')}</button>
    </div>
    <p role="status" className={state === 'failed' ? 'error' : 'muted small'}>{state === 'copied' ? t('Copied. In Gemini, hold the message box, choose Paste, then send.') : state === 'failed' ? t('Could not copy automatically. Select the text below and copy it.') : ''}</p>
    {text && <details open={state === 'failed'}><summary>{t('See what will be copied')}</summary><textarea ref={box} readOnly rows={8} aria-label={t('Text to copy')} value={text} /></details>}
    <p className="muted small">{t('Nothing is sent until you paste it into Gemini. Do not include private information.')}</p>
  </Card>;
}
