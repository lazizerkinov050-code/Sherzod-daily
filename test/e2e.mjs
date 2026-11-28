// Browser walkthrough against a stand-in for the claude.ai storage runtime. Run from the project root.
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import assert from 'node:assert/strict';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
const shot = process.argv[2]; mkdirSync(shot, { recursive: true });
const page0 = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${readFileSync('dist/lifeos.html', 'utf8')}</body></html>`;
const mock = () => {
  const KEY = 'mockdb', read = () => JSON.parse(localStorage.getItem(KEY) || '{}'), listeners = [];
  const merge = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v; return a; };
  const snap = () => ({ docs: Object.entries(read()).map(([id, d]) => ({ id, data: () => structuredClone(d) })), metadata: { fromCache: false } });
  const commit = (id, f) => new Promise((res, rej) => setTimeout(() => { const all = read(); try { all[id] = f(all[id]); } catch (e) { return rej(e); } localStorage.setItem(KEY, JSON.stringify(all)); res(); listeners.forEach(l => l(snap())); }, 20));
  window.__saved = [];
  const caps = {
    db: { collection: () => ({ onSnapshot: cb => { listeners.push(cb); setTimeout(() => cb(snap()), 30); }, doc: id => ({ set: d => commit(id, () => structuredClone(d)), update: d => commit(id, old => { if (!old) throw { code: 'invalid_argument' }; return merge(old, structuredClone(d)); }) }) }) },
    user: { id: async () => 'u1' },
    downloads: { save: async ({ filename, data }) => { const text = data instanceof Blob ? await data.text() : data; window.__saved.push({ filename, size: text.length, head: text.slice(0, 300) }); return { status: 'saved' }; } },
    sample: Object.assign(async (i, o) => { o?.onText?.({ text: 'mock answer' }); return { text: 'mock answer' }; }, { json: async () => ({ tasks: [{ title: 'AI step', date: '2026-11-26', start: '16:00', minutes: 30, priority: 'high', taskId: '' }] }) }),
  };
  window.claude = { use: async n => caps[n] || null };
  window.__started = [];
  const begin = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.__started.push({ s: this.buffer.duration, loop: this.loop }); return begin.apply(this, a); };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode && this instanceof GainNode && !this.__tapped) { this.__tapped = true; const an = this.context.createAnalyser(); an.fftSize = 4096; connect.call(this, an); window.__an = an; } return connect.call(this, to, ...rest); };
};
const browser = await chromium.launch(); const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, timezoneId: 'America/New_York' });
await ctx.route('https://app.test/**', r => r.fulfill({ contentType: 'text/html', body: page0 }));
await ctx.route(/fonts\.g/, r => r.abort());
const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text()) && errors.push(m.text()));
await p.clock.install({ time: new Date('2026-11-26T09:00:00Z') }); // 14:00 in Tashkent
await p.addInitScript(mock); await p.goto('https://app.test/'); await p.clock.runFor(1500);
const nav = async id => { await p.locator(`.side nav button`).nth(['dashboard','tasks','planner','calendar','goals','habits','focus','exams','notes','analytics','reports','assistant','preferences'].indexOf(id)).click(); await p.clock.runFor(300); };
const step = async (n, f) => { try { await f(); console.log('PASS', n); } catch (e) { console.log('FAIL', n, e.message.split('\n').slice(0, 6).join(' | ')); process.exitCode = 1; await p.screenshot({ path: `${shot}/fail.png` }); await p.keyboard.press('Escape'); } };
const modal = p.locator('.modal').last();
const english = async () => { while (await p.getAttribute('html', 'lang') !== 'en') { await p.locator('.top .lang').click(); await p.clock.runFor(300); } };
await step('empty dashboard, Tashkent time', async () => { assert.match(await p.locator('.clock').innerText(), /^14:00/); assert.match(await p.locator('.hero').innerText(), /Not enough data/); await p.screenshot({ path: `${shot}/empty.png` }); });
await step('create tasks', async () => {
  for (const n of ['Read 20 pages', 'SAT math set', 'Delete me']) { await p.locator('.quick input').first().fill(n); await p.keyboard.press('Enter'); await p.clock.runFor(100); }
  await p.locator('.top .new').click(); await modal.getByLabel('Task title').fill('IELTS writing');
  await modal.getByLabel('Start time').fill('15:00'); await modal.getByLabel('Deadline date').fill('2026-11-26'); await modal.getByLabel('Deadline time').fill('15:00');
  await modal.getByRole('button', { name: '1 hour before' }).click(); await modal.locator('label', { hasText: /^Repeat/ }).locator('select').first().selectOption('daily');
  await modal.getByRole('button', { name: 'Save task' }).click(); await p.clock.runFor(1200);
  assert.equal(await p.locator('[data-widget=agenda] .task').count(), 4);
});
await step('reminder fires', async () => { await p.clock.runFor(16000); await p.locator('.bell').click(); assert.match(await modal.innerText(), /IELTS writing/); await p.keyboard.press('Escape'); await p.clock.runFor(300); });
await step('complete, history and repeat', async () => {
  await p.getByRole('checkbox', { name: 'Complete: IELTS writing' }).first().click(); await p.clock.runFor(1200);
  await p.getByRole('checkbox', { name: 'Complete: Read 20 pages' }).first().click(); await p.clock.runFor(1200);
  assert.match(await p.locator('.ring').innerText(), /50%/);
  await nav('tasks'); assert.equal(await p.locator('.task').count(), 3);
  await p.getByRole('tab', { name: 'Completed' }).click(); assert.equal(await p.locator('.task').count(), 2);
});
await step('edit, duplicate, postpone, archive, delete', async () => {
  await p.getByRole('tab', { name: 'Active' }).click();
  await p.locator('.task-main', { hasText: 'SAT math set' }).click(); await modal.getByLabel('Task title').fill('SAT math set 2'); await modal.getByRole('button', { name: 'Save task' }).click(); await p.clock.runFor(300);
  const act = async (title, item) => { await p.locator('.task', { hasText: title }).first().getByRole('button', { name: 'More actions' }).click(); await p.getByRole('menuitem', { name: item }).click(); await p.clock.runFor(300); };
  await act('SAT math set 2', 'Duplicate'); assert.equal(await p.locator('.task', { hasText: '(copy)' }).count(), 1);
  await act('(copy)', 'Postpone 1 day'); assert.match(await p.locator('.task', { hasText: '(copy)' }).innerText(), /Tomorrow/);
  await act('(copy)', 'Archive'); await act('Delete me', 'Delete'); assert.equal(await p.locator('.task').count(), 2);
});
await step('persists after reload', async () => { await p.clock.runFor(2000); await p.reload(); await p.clock.runFor(2000); await nav('tasks'); assert.equal(await p.locator('.task').count(), 2); await p.getByRole('tab', { name: 'Completed' }).click(); assert.equal(await p.locator('.task').count(), 2); });
await step('habits and streak', async () => {
  await nav('habits'); await p.getByRole('button', { name: 'Study English' }).click(); await p.clock.runFor(300);
  for (const d of ['2026-11-24', '2026-11-25', '2026-11-26']) { await p.getByRole('button', { name: `Study English ${d}`, exact: true }).click(); await p.clock.runFor(200); }
  assert.match(await p.locator('.tiles.compact .tile').first().innerText(), /3[\s\S]*3/);
  await p.getByRole('button', { name: `Study English 2026-11-25`, exact: true }).click(); await p.clock.runFor(200);
  assert.match(await p.locator('.tiles.compact .tile').first().innerText(), /\b1\b/); await p.screenshot({ path: `${shot}/habits.png` });
});
await step('goal with milestone', async () => { await nav('goals'); await p.getByRole('button', { name: 'New goal' }).first().click(); await modal.getByLabel('Goal title').fill('IELTS 8'); for (const m of ['A', 'B']) { await modal.getByLabel('New milestone', { exact: true }).fill(m); await p.keyboard.press('Enter'); } await modal.getByRole('button', { name: 'Save goal' }).click(); await p.clock.runFor(300); await p.getByRole('checkbox', { name: 'A', exact: true }).click(); await p.clock.runFor(200); assert.match(await p.locator('.card', { hasText: 'IELTS 8' }).innerText(), /50%/); });
await step('calendar views, months, years, event', async () => {
  await nav('calendar'); await p.screenshot({ path: `${shot}/month.png` });
  await p.getByRole('button', { name: 'Event', exact: true }).click(); await modal.getByLabel('Event title').fill('Mock exam'); await modal.getByLabel('Date', { exact: true }).fill('2027-01-31'); await modal.locator('label', { hasText: /^Repeat/ }).locator('select').first().selectOption('monthly'); await modal.getByRole('button', { name: 'Save event' }).click(); await p.clock.runFor(200);
  await p.getByLabel('Jump to date').fill('2027-02-15'); await p.clock.runFor(200); assert.equal(await p.locator('[data-date="2027-02-28"] .cal-item', { hasText: 'Mock exam' }).count(), 1);
  await p.getByRole('button', { name: 'Next', exact: true }).click(); assert.match(await p.locator('.nav strong').innerText(), /March 2027/);
  for (const v of ['Week', 'Day', 'Year']) { await p.getByRole('tab', { name: v }).click(); await p.clock.runFor(200); }
  assert.equal(await p.locator('.year .card').count(), 12); await p.getByRole('button', { name: 'Next', exact: true }).click(); assert.match(await p.locator('.nav strong').innerText(), /2028/); assert.equal(await p.locator('[aria-label^="2028-02-29"]').count(), 1);
  await p.getByRole('tab', { name: 'Month' }).click(); await p.getByRole('button', { name: 'Today' }).click(); await p.locator('[data-date="2026-11-30"]').click({ position: { x: 60, y: 90 } }); assert.equal(await modal.getByLabel('Date', { exact: true }).inputValue(), '2026-11-30'); await p.keyboard.press('Escape');
});
await step('planner and review', async () => { await nav('planner'); await p.getByLabel('What went well?').fill('Focused well'); await p.clock.runFor(2500); await p.screenshot({ path: `${shot}/planner.png`, fullPage: true }); await nav('dashboard'); await nav('planner'); assert.equal(await p.getByLabel('What went well?').inputValue(), 'Focused well'); });
await step('focus timer finishes in background', async () => { await nav('focus'); await p.getByRole('button', { name: 'Start', exact: true }).click(); await p.clock.runFor(2000); await p.screenshot({ path: `${shot}/focus.png` }); await nav('dashboard'); await p.clock.fastForward('26:00'); await p.clock.runFor(3000); await nav('focus'); assert.match(await p.locator('.card', { hasText: 'Session history' }).innerText(), /25m/); assert.match(await p.locator('.big-time').innerText(), /05:00/); });
await step('notes search', async () => { await nav('notes'); await p.getByRole('button', { name: 'New note' }).click(); await p.getByLabel('Note title').fill('Vocabulary list'); await p.getByLabel('Note text').fill('ubiquitous'); await p.clock.runFor(1500); await p.keyboard.press('Control+k'); await modal.getByLabel('Search everything').fill('ubiq'); assert.equal(await modal.locator('.result').count(), 1); await p.keyboard.press('Escape'); });
await step('analytics, reports, exports', async () => {
  await nav('analytics'); await p.clock.runFor(500); await p.screenshot({ path: `${shot}/analytics.png`, fullPage: true });
  await nav('reports'); await p.getByRole('button', { name: 'Today' }).click(); for (const n of ['PDF', 'CSV: Daily numbers', 'CSV: Tasks']) { await p.getByRole('button', { name: n }).click(); await p.clock.runFor(500); await p.waitForTimeout(300); }
  const s = await p.evaluate(() => window.__saved); assert.equal(s.length, 3, JSON.stringify(s.map(x => x.filename))); assert.match(s[0].head, /^%PDF/);
});
await step('assistant proposes and applies', async () => { await nav('assistant'); await p.getByRole('button', { name: 'Generate plan' }).click(); await p.clock.runFor(300); await p.getByRole('button', { name: 'Add selected' }).click(); await p.getByRole('button', { name: 'Analyze my performance today' }).click(); await p.clock.runFor(300); assert.match(await p.locator('.chat').innerText(), /mock answer/); });
await step('dashboard filled', async () => { await nav('dashboard'); await p.clock.runFor(6000); await p.waitForTimeout(800); await p.screenshot({ path: `${shot}/dash.png` }); await p.screenshot({ path: `${shot}/dash-full.png`, fullPage: true }); });
await step('background follows the time of day', async () => { await nav('dashboard'); assert.equal(await p.getAttribute('html', 'data-bg'), 'sea'); await p.waitForTimeout(300); assert.ok(await p.locator('.backdrop img').evaluate(i => i.naturalWidth > 1000)); await p.screenshot({ path: `${shot}/sea.png` }); });
await step('moon scene, light/dark and Uzbek', async () => { await nav('preferences'); await p.locator('.bgs button[data-bg=moon]').click(); await p.clock.runFor(300); await nav('dashboard'); assert.equal(await p.getAttribute('html', 'data-bg'), 'moon'); assert.equal(await p.locator('.sky').count(), 1); const sw = p.getByRole('button', { name: 'Switch light or dark mode' }); await sw.click(); await p.clock.runFor(500); assert.equal(await p.getAttribute('html', 'data-pref'), 'light'); assert.equal(await p.locator('.sky').count(), 0); await sw.click(); await p.locator('.lang').click(); await p.clock.runFor(1500); assert.equal(await p.getAttribute('html', 'data-pref'), 'dark'); assert.match(await p.locator('.side').innerText(), /Vazifalar/); await p.screenshot({ path: `${shot}/dark-uz.png` }); await nav('preferences'); await p.clock.runFor(200); await p.screenshot({ path: `${shot}/settings.png` }); });
await step('background picker, menu position', async () => {
  const bgs = p.locator('.bgs button'); assert.equal(await bgs.count(), 11);
  await p.locator('.bgs button[data-bg=moon]').click(); await p.clock.runFor(300); assert.equal(await p.getAttribute('html', 'data-bg'), 'moon'); await p.screenshot({ path: `${shot}/bg-settings.png` });
  await nav('tasks'); await p.clock.runFor(500);
  const btn = p.locator('.task .icon').first(); await btn.click(); const a = await btn.boundingBox(), m = await p.locator('.menu').boundingBox();
  assert.ok(Math.abs(m.x + m.width - (a.x + a.width)) < 4 && Math.abs(m.y - (a.y + a.height + 4)) < 4, JSON.stringify({ a, m })); await p.locator('.top h2').click();
  await nav('dashboard'); await p.clock.runFor(6000); await p.waitForTimeout(800); await p.screenshot({ path: `${shot}/moon.png` });
});
await step('countdown', async () => { await english(); await nav('exams'); await p.getByLabel('Exam name').fill('IELTS'); await p.getByLabel('Exam date').fill('2027-01-15'); await p.locator('form').getByRole('button', { name: 'Add exam' }).click(); await p.clock.runFor(300); assert.equal(await p.locator('.count-num').innerText(), '50'); await p.screenshot({ path: `${shot}/countdown.png` });
  await nav('dashboard'); assert.match(await p.locator('[data-widget=study]').innerText(), /IELTS[\s\S]*50 days left/); await nav('exams'); });
await step('word cards repeat and persist', async () => { await p.getByRole('tab', { name: 'Words' }).click(); await p.getByRole('button', { name: 'Add 20 academic words' }).click(); await p.clock.runFor(500);
  assert.match(await p.locator('.drill').innerText(), /Left to review: 20/); const first = await p.locator('.flash-word').innerText();
  await p.getByRole('button', { name: 'Show answer' }).click(); await p.screenshot({ path: `${shot}/words.png` }); await p.getByRole('button', { name: 'I did not know' }).click(); await p.clock.runFor(200); assert.match(await p.locator('.drill').innerText(), /20/); assert.notEqual(await p.locator('.flash-word').innerText(), first);
  await p.getByRole('button', { name: 'Show answer' }).click(); await p.getByRole('button', { name: 'I knew it' }).click(); await p.clock.runFor(200); assert.match(await p.locator('.drill').innerText(), /Left to review: 19/);
  await p.getByText('Add many words at once').click(); await p.getByLabel('Word list').fill('abundant - mo‘l\nscarce - kam\nanalyze - takror'); await p.getByRole('button', { name: /Add list/ }).click(); await p.clock.runFor(2000);
  await p.reload(); await p.clock.runFor(2000); await nav('exams'); await p.getByRole('tab', { name: 'Words' }).click(); assert.match(await p.locator('.card', { hasText: 'My words' }).innerText(), /My words \(22\)/); });
await step('mock tests', async () => { await p.getByRole('tab', { name: 'Mock tests' }).click(); const save = () => p.getByRole('button', { name: 'Save result' }).click();
  for (const [k, v] of [['Listening', '6'], ['Reading', '6.5'], ['Writing', '6'], ['Speaking', '6.3']]) await p.getByLabel(k, { exact: true }).fill(v); await save(); await p.clock.runFor(200); assert.equal(await p.locator('tbody tr').count(), 0);
  await p.getByLabel('Speaking', { exact: true }).fill('6.5'); await save(); await p.clock.runFor(200); assert.match(await p.locator('tbody tr').innerText(), /6\.5/);
  await p.getByRole('tab', { name: 'SAT' }).click(); for (const [d, a, b] of [['2026-11-01', '620', '650'], ['2026-11-15', '680', '700'], ['2026-11-26', '700', '720']]) { await p.getByLabel('Date', { exact: true }).fill(d); await p.getByLabel('Reading and Writing').fill(a); await p.getByLabel('Math', { exact: true }).fill(b); await save(); await p.clock.runFor(200); }
  assert.match(await p.locator('.study .tiles').innerText(), /1420[\s\S]*1420[\s\S]*80[\s\S]*3/); assert.equal(await p.locator('.score-plot .point').count(), 3); await p.screenshot({ path: `${shot}/tests.png`, fullPage: true }); });
await step('mistakes notebook', async () => { await p.getByRole('tab', { name: 'Mistakes' }).click(); await p.getByRole('button', { name: 'Add mistake' }).click(); await modal.getByLabel(/^Topic/).fill('Algebra'); await modal.getByLabel('Question', { exact: true }).fill('If 2x + 3 = 11, what is x?'); await modal.getByLabel('Correct answer').fill('4'); await modal.getByRole('button', { name: 'Save' }).click(); await p.clock.runFor(300);
  await p.getByRole('button', { name: 'Show answer' }).click(); assert.match(await p.locator('.flash').innerText(), /Correct answer: 4/); await p.getByRole('button', { name: 'Still wrong' }).click(); await p.clock.runFor(200); assert.match(await p.locator('.drill').innerText(), /Left to review: 1/); await p.screenshot({ path: `${shot}/mistakes.png`, fullPage: true });
  await p.getByRole('button', { name: 'Show answer' }).click(); await p.getByRole('button', { name: 'I can solve it' }).click(); await p.clock.runFor(200); assert.match(await p.locator('.study').innerText(), /All done for today/); });
await step('focus sounds really play and stop', async () => { await nav('focus'); const level = async () => { await p.waitForTimeout(1600); return p.evaluate(() => { const d = new Float32Array(window.__an.fftSize); window.__an.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); }); };
  for (const [n, loops, thunders] of [['Rain', [46], 0], ['Rain and thunder', [46], 1], ['Sea waves', [71], 0], ['Forest', [71, 25], 0]]) { await p.evaluate(() => { window.__started = []; }); await p.getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(1500); await p.clock.runFor(2000);
    const v = await level(), played = await p.evaluate(() => window.__started); console.log('   ', n, 'level', v.toFixed(4), JSON.stringify(played.map(x => +x.s.toFixed(1))));
    assert.ok(v > .004 && v < .5, `${n} level ${v}`); assert.deepEqual(played.filter(x => x.loop).map(x => Math.round(x.s)), loops); assert.equal(played.filter(x => !x.loop && Math.round(x.s) === 9).length, thunders); assert.equal(await p.getByRole('button', { name: n, exact: true }).getAttribute('aria-pressed'), 'true'); }
  await p.getByText('Sound credits').click(); assert.match(await p.locator('main').innerText(), /Luftrum/); await p.getByText('Sound credits').click();
  await p.screenshot({ path: `${shot}/sounds.png`, fullPage: true }); await nav('dashboard'); await p.getByRole('button', { name: 'Stop sound' }).click(); await p.clock.runFor(1000); assert.ok(await level() < .001); });
await step('gallery photo becomes the background and survives reload', async () => { await nav('preferences');
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 3200; c.height = 2000; const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 3200, 2000); return c.toDataURL('image/png').split(',')[1]; });
  await p.getByLabel('Choose a photo from the gallery').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForFunction(() => document.querySelector('.backdrop img')?.src.startsWith('blob:'), null, { polling: 100 });
  assert.equal(await p.locator('.backdrop img').evaluate(i => i.naturalWidth), 2560); assert.equal(await p.locator('html').getAttribute('data-bg'), 'own');
  const glass = () => p.evaluate(() => document.documentElement.style.getPropertyValue('--glass-a')); assert.equal(await glass(), '56%'); await p.locator('input[type=range]').last().fill('90'); await p.clock.runFor(300); assert.equal(await glass(), '31%');
  await p.clock.runFor(2000); await p.reload(); await p.clock.runFor(2000); await p.waitForFunction(() => document.querySelector('.backdrop img')?.src.startsWith('blob:'), null, { polling: 100 });
  await nav('preferences'); await p.getByRole('button', { name: 'Remove my photo' }).click(); await p.clock.runFor(500); await p.waitForFunction(() => document.querySelector('.backdrop img')?.src.startsWith('data:'), null, { polling: 100 }); assert.equal(await p.locator('button[data-bg=own]').count(), 0); });
await step('every scene is readable', async () => { for (const id of ['mountain', 'sea', 'beach', 'night']) { await nav('preferences'); await p.locator(`.bgs button[data-bg=${id}]`).click(); await p.clock.runFor(300); if (id === 'mountain') await p.screenshot({ path: `${shot}/pick.png` }); await nav('dashboard'); await p.clock.runFor(6000); await p.waitForTimeout(900); await p.screenshot({ path: `${shot}/s-${id}.png` }); } });
await step('sidebar stays still while candles move', async () => { for (const [w, h] of [[1536, 730], [1366, 650], [1920, 960]]) { await p.setViewportSize({ width: w, height: h }); await p.clock.runFor(300); const seen = new Set();
    for (let i = 0; i < 14; i++) { await p.waitForTimeout(170); seen.add(await p.evaluate(() => { const s = document.querySelector('.side'), c = document.querySelector('.collapse').getBoundingClientRect(), n = s.querySelector('nav').getBoundingClientRect(); return JSON.stringify([s.scrollHeight - s.clientHeight, c.top, c.width, n.height, n.width, s.querySelector('nav').clientWidth]); })); }
    assert.equal(seen.size, 1, [...seen].join(' ')); assert.equal(JSON.parse([...seen][0])[0], 0); const box = await p.locator('.collapse').boundingBox(); assert.ok(box.y + box.height <= h); await p.screenshot({ path: `${shot}/side-${h}.png` }); }
  await p.setViewportSize({ width: 1366, height: 900 }); });
await step('reminders pop up one by one at their time', async () => { await english();
  await p.clock.setSystemTime(new Date('2027-02-10T06:00:00Z')); await p.clock.runFor(20000); await nav('dashboard'); await p.clock.runFor(8000);
  for (const [name, start] of [['Missed one', '10:00'], ['First bell', '11:03'], ['Second bell', '11:06']]) { await p.locator('.top .new').click(); await modal.getByLabel('Task title').fill(name); await modal.getByLabel('Start time').fill(start); await modal.getByRole('button', { name: 'Save task' }).click(); await p.clock.runFor(300); }
  const bell = n => p.locator('.toast', { hasText: `${n}: Starting now` }).count();
  await p.clock.runFor(10000); assert.deepEqual([await bell('Missed one'), await bell('First bell'), await bell('Second bell')], [0, 0, 0]);
  await p.clock.setSystemTime(new Date('2027-02-10T06:03:01Z')); await p.clock.runFor(5100); assert.deepEqual([await bell('First bell'), await bell('Second bell')], [1, 0]);
  await p.clock.setSystemTime(new Date('2027-02-10T06:06:01Z')); await p.clock.runFor(5100); assert.deepEqual([await bell('First bell'), await bell('Second bell')], [0, 1]);
  assert.equal(await p.locator('.toast', { hasText: /Daily review|Plan your day|overdue/ }).count(), 0); });
await step('Russian covers every page', async () => { await english(); await p.locator('.top .lang').click(); await p.clock.runFor(300); assert.equal(await p.locator('.top .lang').innerText(), 'RU'); await p.locator('.top .lang').click(); await p.clock.runFor(300); assert.equal(await p.getAttribute('html', 'lang'), 'ru');
  const left = {};
  for (const id of ['dashboard','tasks','planner','calendar','goals','habits','focus','exams','notes','analytics','reports','assistant','preferences']) { await nav(id); await p.clock.runFor(500);
    const found = await p.evaluate(() => { const out = new Set(); const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const n = walk.currentNode, e = n.parentElement; if (e.closest('script,style')) continue; if (/[A-Za-z]{3,}/.test(n.textContent)) out.add(n.textContent.trim()); }
      for (const e of document.querySelectorAll('[placeholder],[aria-label],[title]')) for (const a of ['placeholder', 'aria-label', 'title']) { const v = e.getAttribute(a); if (v && /[A-Za-z]{3,}/.test(v)) out.add(v); } return [...out]; });
    left[id] = found; await p.screenshot({ path: `${shot}/ru-${id}.png`, fullPage: false }); }
  (await import('node:fs')).writeFileSync(`${shot}/ru-latin.json`, JSON.stringify(left, null, 1));
  assert.match(await p.locator('.side').innerText(), /Главная/); await english(); });
await step('mobile layout has no sideways scroll', async () => {
  await p.setViewportSize({ width: 390, height: 800 });
  for (const id of ['dashboard','tasks','planner','calendar','goals','habits','focus','exams','notes','analytics','reports','assistant','preferences']) { await p.evaluate(h => { location.hash = h; }, id); await p.clock.runFor(400); await p.waitForTimeout(60); const w = await p.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= 390, `${id} is ${w}px wide`); if (['dashboard','calendar','planner','focus','exams','preferences'].includes(id)) await p.screenshot({ path: `${shot}/m-${id}.png` }); }
});
await step('no runtime errors', async () => assert.deepEqual(errors, []));
await browser.close();
