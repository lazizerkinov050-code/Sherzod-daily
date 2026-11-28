// Bundles the app into one self-contained page: node build.mjs
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const esbuild = createRequire('/opt/npm-tools/node_modules/')('esbuild');
const bundle = async standalone => (await esbuild.build({ entryPoints: ['src/app.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', jsx: 'automatic', loader: { '.txt': 'text' }, nodePaths: ['/opt/npm-tools/node_modules'], define: { 'process.env.NODE_ENV': '"production"', __STANDALONE__: String(standalone) }, legalComments: 'none', charset: 'utf8' })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
// Painted backgrounds from tools/scenes.py: embedded in the single page, separate files in the phone build.
const SCENES = ['mountain', 'sea', 'beach', 'night'];
const art64 = Object.fromEntries(SCENES.map(n => [n, 'data:image/jpeg;base64,' + readFileSync(`assets/bg-${n}.jpg`).toString('base64')]));
const js = await bundle(false);
const css = readFileSync('src/style.css', 'utf8');
writeFileSync('dist/lifeos.html', `<title>Sherzod Daily</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@600;650;700&display=swap">
<style>
${css}</style>
<div id="root"></div>
<script>window.SD_BG=${JSON.stringify(art64)}</script>
<script>${js}</script>
`);
console.log('dist/lifeos.html', (js.length / 1024 | 0) + ' KB js');

// Installable phone build: a static folder for any HTTPS host (needed to package it for Google Play).
const phone = await bundle(true), dir = 'dist/phone'; mkdirSync(dir, { recursive: true });
const about = 'Sherzod Daily — vazifalar, kunlik reja, kalendar, odatlar, maqsadlar va kundalik uchun bepul ilova.';
// Public address and Google Search Console ownership tag (the tag must stay on the site).
const site = 'https://genuine-stardust-2552c0.netlify.app/';
writeFileSync(dir + '/index.html', `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="google-site-verification" content="4Gzn2Yj9yAOfogxOVktDfRgJ8Heub86aOIUYZFNYt54" /><link rel="canonical" href="${site}">
<title>Sherzod Daily — kunlik reja, vazifa va odatlar</title><meta name="description" content="${about}"><meta property="og:type" content="website"><meta property="og:title" content="Sherzod Daily"><meta property="og:description" content="${about}"><meta name="theme-color" content="#0d0a24"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box}body{background:#0d0a24}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style><style>
${css}</style></head><body><div id="root"><div style="font:16px/1.6 system-ui,sans-serif;color:#fbf4ff;background:#0d0a24;border-radius:16px;max-width:640px;margin:15vh auto;padding:20px;text-align:center"><h1>Sherzod Daily</h1><p>${about}</p><p>Kunni rejalashtiring, vazifalarni belgilang, odatlar va maqsadlarni kuzating, kundalik yozing. Ma'lumotlar faqat sizning qurilmangizda saqlanadi.</p><noscript><p>Ilova ishlashi uchun brauzerda JavaScript yoqilgan bo'lishi kerak.</p></noscript></div></div><script>window.SD_BG=${JSON.stringify(Object.fromEntries(SCENES.map(n => [n, `bg-${n}.jpg`])))}</script><script>${phone}</script><script>if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js')</script></body></html>
`);
writeFileSync(dir + '/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`);
writeFileSync(dir + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${site}</loc></url>\n<url><loc>${site}privacy.html</loc></url>\n</urlset>\n`);
writeFileSync(dir + '/manifest.webmanifest', JSON.stringify({ id: './', name: 'Sherzod Daily', short_name: 'Sherzod Daily', description: 'Vazifalar, odatlar, kalendar va kundalik', lang: 'uz', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#0d0a24', theme_color: '#0d0a24', categories: ['productivity'],
  icons: [192, 512].flatMap(s => [{ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' }, { src: `maskable-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'maskable' }]) }, null, 2));
for (const n of SCENES) copyFileSync(`assets/bg-${n}.jpg`, `${dir}/bg-${n}.jpg`);
const version = createHash('sha256').update(readFileSync(dir + '/index.html', 'utf8') + Object.values(art64).join('')).digest('hex').slice(0, 10);
writeFileSync(dir + '/sw.js', `const C='sherzod-daily-${version}',FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png',${SCENES.map(n => `'bg-${n}.jpg'`)}];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('sherzod-daily-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(w=>w[0]?w[0].focus():self.clients.openWindow('./')))});
`);
const sharp = createRequire('/opt/npm-tools/node_modules/')('sharp');
const art = scale => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#14103f"/><stop offset=".6" stop-color="#43196b"/><stop offset="1" stop-color="#a8386a"/></linearGradient><radialGradient id="g"><stop stop-color="#ffd27a" stop-opacity=".8"/><stop offset="1" stop-color="#ff8a45" stop-opacity="0"/></radialGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff6a2b"/><stop offset=".55" stop-color="#ffc23d"/><stop offset="1" stop-color="#fff6cf"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#s)"/><g transform="translate(256 256) scale(${scale}) translate(-256 -256)"><circle cx="330" cy="150" r="120" fill="url(#g)"/><circle cx="330" cy="150" r="62" fill="#fff0bd"/><circle cx="308" cy="132" r="13" fill="#eec283" opacity=".6"/><circle cx="350" cy="166" r="18" fill="#eec283" opacity=".6"/>
<g fill="#fff"><circle cx="110" cy="100" r="5"/><circle cx="190" cy="156" r="3"/><circle cx="430" cy="266" r="4"/><circle cx="74" cy="220" r="3"/></g>
${[[142, 306, 56, '#ff8fab'], [218, 240, 62, '#b79bff'], [296, 332, 58, '#ffe3b0']].map(([x, y, w, c]) => `<circle cx="${x}" cy="${y - 38}" r="64" fill="url(#g)"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${440 - y}" rx="10" fill="${c}"/><path d="M${x} ${y - 70}c9 20 20 29 20 45a20 20 0 0 1-40 0c0-16 11-25 20-45Z" fill="url(#f)"/>`).join('')}
<rect x="90" y="436" width="260" height="12" rx="6" fill="#ffb457" opacity=".6"/></g></svg>`;
for (const s of [192, 512]) { await sharp(Buffer.from(art(1))).resize(s, s).png().toFile(`${dir}/icon-${s}.png`); await sharp(Buffer.from(art(.78))).resize(s, s).png().toFile(`${dir}/maskable-${s}.png`); }
writeFileSync(dir + '/privacy.html', `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sherzod Daily — Maxfiylik siyosati</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 16px}</style></head><body>
<h1>Sherzod Daily — Maxfiylik siyosati / Privacy Policy</h1>
<p>Sherzod Daily siz kiritgan vazifa, odat, maqsad, qayd va sozlamalarni faqat qurilmangizdagi xotirada saqlaydi. Ilova ularni serverga yubormaydi, uchinchi tomonlarga bermaydi, reklama va kuzatuv vositalaridan foydalanmaydi. Hosting xizmati sahifa yuklanganda odatiy texnik jurnallarni (masalan, IP manzil) yuritishi mumkin.</p>
<p>"Google Calendar'ga qo'shish" tugmasini bossangiz, o'sha yozuv nomi, vaqti va tavsifi Google Calendar'ga ochiladi. "Gemini'da so'rash" tugmasi savolingiz va siz belgilagan yozuvlarni nusxalab, Google Gemini'ni ochadi; matnni o'zingiz qo'yib yubormaguningizcha hech narsa yuborilmaydi. Ma'lumotlarni Sozlamalar bo'limidan o'chirishingiz yoki ilova xotirasini tozalashingiz mumkin.</p>
<p>Sherzod Daily stores your tasks, habits, goals, notes and settings only on your device. The app does not send them to a server, share them with third parties, or use ads or tracking. The hosting service may keep standard technical logs (such as IP address) when pages load. If you use "Add to Google Calendar", that item's title, time and description are opened in Google Calendar. The "Ask in Gemini" button copies your question and the records you tick, then opens Google Gemini; nothing is sent until you paste it there yourself. You can delete your data in Settings or by clearing the app's storage.</p>
<p>Aloqa / Contact: <b>EMAILINGIZNI_YOZING</b></p></body></html>
`);
console.log(dir, 'version', version);
