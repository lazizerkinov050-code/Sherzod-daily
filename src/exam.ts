// Pure logic for exam preparation: countdown, spaced repetition and mock-test scores.
import { addDays, diffDays } from './lib';
export type Exam = { id: string; name: string; date: string; createdAt: number };
export type Review = { box: number; due: string; seen: number };
export type WordCard = Review & { id: string; word: string; meaning: string; example: string; createdAt: number };
export type Mistake = Review & { id: string; exam: 'ielts'|'sat'; topic: string; question: string; mine: string; right: string; why: string; date: string };
export type Score = { id: string; exam: 'ielts'|'sat'; date: string; parts: number[]; total: number; note: string; createdAt: number };

// Days to wait before asking again, by box. A wrong answer goes back to box 0 and is asked again today.
export const WAIT = [0, 1, 3, 7, 14, 30];
export const LEARNED = 5;
export const answer = <T extends Review>(item: T, knew: boolean, today: string, at: number): T => {
  const box = knew ? Math.min(LEARNED, item.box + 1) : 0;
  return { ...item, box, due: addDays(today, WAIT[box]), seen: at };
};
export const dueList = <T extends Review>(items: T[], today: string) => items.filter(x => x.due <= today).sort((a, b) => a.seen - b.seen);

export const EXAMS = {
  ielts: { name: 'IELTS', parts: ['Listening', 'Reading', 'Writing', 'Speaking'], min: 0, max: 9, step: .5 },
  sat: { name: 'SAT', parts: ['Reading and Writing', 'Math'], min: 200, max: 800, step: 10 },
} as const;
export const validPart = (exam: 'ielts'|'sat', v: number) => { const e = EXAMS[exam]; return Number.isFinite(v) && v >= e.min && v <= e.max && Math.abs(v / e.step - Math.round(v / e.step)) < 1e-9; };
// IELTS overall is the average of four bands rounded to the nearest half (.25 and .75 round up); SAT is the sum.
export const totalScore = (exam: 'ielts'|'sat', parts: number[]) => {
  const sum = parts.reduce((a, b) => a + b, 0);
  return exam === 'sat' ? sum : Math.floor(sum / parts.length * 2 + .5) / 2;
};
export const scoresOf = (list: Score[], exam: 'ielts'|'sat') => list.filter(s => s.exam === exam).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
export const daysLeft = (date: string, today: string) => diffDays(date, today);
// One "word - meaning" (or tab / = / :) pair per line.
export const parseWords = (text: string) => text.split('\n').map(line => {
  const m = line.trim().match(/^(.+?)(?:\t+|\s+[-–—]\s+|\s*[=:]\s+|\s*=\s*)(.+)$/);
  return m ? { word: m[1].trim().slice(0, 120), meaning: m[2].trim().slice(0, 500) } : null;
}).filter((x): x is { word: string; meaning: string } => !!x);

export const STARTER: [word: string, uz: string, ru: string][] = [
  ['analyze', 'tahlil qilmoq', 'анализировать'], ['approach', 'yondashuv', 'подход'], ['assume', 'taxmin qilmoq', 'предполагать'], ['benefit', 'foyda', 'польза'], ['consequence', 'oqibat', 'последствие'],
  ['contribute', 'hissa qo‘shmoq', 'вносить вклад'], ['decline', 'pasaymoq, kamaymoq', 'снижаться, уменьшаться'], ['evidence', 'dalil', 'доказательство'], ['significant', 'muhim, sezilarli', 'значительный'], ['increase', 'oshmoq, ko‘paymoq', 'увеличиваться, расти'],
  ['indicate', 'ko‘rsatmoq, anglatmoq', 'указывать, означать'], ['environment', 'atrof-muhit', 'окружающая среда'], ['require', 'talab qilmoq', 'требовать'], ['maintain', 'saqlab turmoq', 'поддерживать'], ['obtain', 'qo‘lga kiritmoq', 'получать'],
  ['previous', 'oldingi', 'предыдущий'], ['various', 'turli xil', 'различный'], ['achieve', 'erishmoq', 'достигать'], ['solution', 'yechim', 'решение'], ['research', 'tadqiqot', 'исследование'],
];
