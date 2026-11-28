// Bundles the app into one self-contained page: node build.mjs
import { ICONS, svg as iconSvg } from './tools/icons.mjs';
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const esbuild = createRequire('/opt/npm-tools/node_modules/')('esbuild');
const bundle = async standalone => (await esbuild.build({ entryPoints: ['src/app.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', jsx: 'automatic', loader: { '.txt': 'text' }, nodePaths: ['/opt/npm-tools/node_modules'], define: { 'process.env.NODE_ENV': '"production"', __STANDALONE__: String(standalone) }, legalComments: 'none', charset: 'utf8' })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
// Painted backgrounds from tools/scenes.py: embedded in the single page, separate files in the phone build.
const SCENES = ['mountain', 'sea', 'beach', 'night'];
const art64 = Object.fromEntries(SCENES.map(n => [n, 'data:image/jpeg;base64,' + readFileSync(`assets/bg-${n}.jpg`).toString('base64')]));
// Nature recordings (tools/sounds.py): embedded in the single page, separate files in the phone build.
const SOUNDS = ['rain', 'thunder', 'waves', 'birds', 'stream'];
const sound = Object.fromEntries(SOUNDS.map(n => [n, readFileSync(`assets/snd-${n}.mp3`)]));
const soundVersion = createHash('sha256').update(Buffer.concat(Object.values(sound))).digest('hex').slice(0, 10);
const js = await bundle(false);
const css = readFileSync('src/style.css', 'utf8');
writeFileSync('dist/lifeos.html', `<title>Sherzod Daily</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@600;650;700&display=swap">
<style>
${css}</style>
<div id="root"></div>
<script>window.SD_BG=${JSON.stringify(art64)}</script>
<script>window.SD_SND=${JSON.stringify(Object.fromEntries(SOUNDS.map(n => [n, 'data:audio/mpeg;base64,' + sound[n].toString('base64')])))}</script>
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
<title>Sherzod Daily — kunlik reja, vazifa va odatlar</title><meta name="description" content="${about}"><meta property="og:type" content="website"><meta property="og:title" content="Sherzod Daily"><meta property="og:description" content="${about}"><meta name="theme-color" content="#0d0a24"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="sunset-192.png"><link rel="apple-touch-icon" href="sunset-192.png">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box}body{background:#0d0a24}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style><style>
${css}</style></head><body><div id="root"><div style="font:16px/1.6 system-ui,sans-serif;color:#fbf4ff;background:#0d0a24;border-radius:16px;max-width:640px;margin:15vh auto;padding:20px;text-align:center"><h1>Sherzod Daily</h1><p>${about}</p><p>Kunni rejalashtiring, vazifalarni belgilang, odatlar va maqsadlarni kuzating, kundalik yozing. Ma'lumotlar faqat sizning qurilmangizda saqlanadi.</p><noscript><p>Ilova ishlashi uchun brauzerda JavaScript yoqilgan bo'lishi kerak.</p></noscript></div></div><script>window.SD_BG=${JSON.stringify(Object.fromEntries(SCENES.map(n => [n, `bg-${n}.jpg`])))};window.SD_SND=${JSON.stringify(Object.fromEntries(SOUNDS.map(n => [n, `snd-${n}.mp3`])))}</script><script>${phone}</script><script>if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js')</script></body></html>
`);
writeFileSync(dir + '/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`);
writeFileSync(dir + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${site}</loc></url>\n<url><loc>${site}privacy.html</loc></url>\n</urlset>\n`);
writeFileSync(dir + '/manifest.webmanifest', JSON.stringify({ id: './', name: 'Sherzod Daily', short_name: 'Sherzod Daily', description: 'Vazifalar, odatlar, kalendar va kundalik', lang: 'uz', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#0d0a24', theme_color: '#0d0a24', categories: ['productivity'],
  icons: [192, 512].flatMap(s => [{ src: `sunset-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' }, { src: `sunset-mask-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'maskable' }]) }, null, 2));
for (const n of SCENES) copyFileSync(`assets/bg-${n}.jpg`, `${dir}/bg-${n}.jpg`);
for (const n of SOUNDS) copyFileSync(`assets/snd-${n}.mp3`, `${dir}/snd-${n}.mp3`);
copyFileSync('assets/SOUNDS.md', dir + '/SOUNDS.md');
const version = createHash('sha256').update(readFileSync(dir + '/index.html', 'utf8') + Object.values(art64).join('') + ICONS[4][1]).digest('hex').slice(0, 10);
writeFileSync(dir + '/sw.js', `const C='sherzod-daily-${version}',A='sherzod-sound-${soundVersion}',SOUNDS=[${SOUNDS.map(n => `'snd-${n}.mp3'`)}],FILES=['./','index.html','manifest.webmanifest','sunset-192.png','sunset-512.png',${SCENES.map(n => `'bg-${n}.jpg'`)}];
self.addEventListener('install',e=>e.waitUntil(Promise.all([caches.open(C).then(c=>c.addAll(FILES)),caches.open(A).then(c=>Promise.all(SOUNDS.map(f=>c.match(f).then(r=>r||c.add(f))))).catch(()=>{})]).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>(x.startsWith('sherzod-daily-')&&x!==C)||(x.startsWith('sherzod-sound-')&&x!==A)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
if(e.request.url.endsWith('.mp3')){e.respondWith(caches.open(A).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(n=>{if(n.status===200)c.put(e.request,n.clone());return n}))));return}e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(w=>w[0]?w[0].focus():self.clients.openWindow('./')))});
`);
const sharp = createRequire('/opt/npm-tools/node_modules/')('sharp');
const art = iconSvg(ICONS[4][1]);
for (const s of [192, 512]) { await sharp(Buffer.from(art)).resize(s, s).png().toFile(`${dir}/sunset-${s}.png`); await sharp(Buffer.from(art)).resize(s, s).png().toFile(`${dir}/sunset-mask-${s}.png`); }
writeFileSync(dir + '/privacy.html', `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sherzod Daily — Maxfiylik siyosati</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 16px}</style></head><body>
<h1>Sherzod Daily — Maxfiylik siyosati / Privacy Policy</h1>
<p>Sherzod Daily siz kiritgan vazifa, odat, maqsad, qayd va sozlamalarni faqat qurilmangizdagi xotirada saqlaydi. Ilova bu yozuvlarni serverga yubormaydi, uchinchi tomonlarga bermaydi, reklama va kuzatuv vositalaridan foydalanmaydi. Hosting xizmati sahifa yuklanganda odatiy texnik jurnallarni (masalan, IP manzil) yuritishi mumkin.</p>
<p>"Google Calendar'ga qo'shish" tugmasini bossangiz, o'sha yozuv nomi, vaqti va tavsifi Google Calendar'ga ochiladi. "Gemini'da so'rash" tugmasi savolingiz va siz belgilagan yozuvlarni nusxalab, Google Gemini'ni ochadi; matnni o'zingiz qo'yib yubormaguningizcha hech narsa yuborilmaydi. Ob-havo uchun tuman tanlasangiz yoki joylashuvingizga ruxsat bersangiz, faqat o'sha joy koordinatalari (joylashuv taxminan 1 km aniqlikda) Open-Meteo xizmatiga yuboriladi; u texnik jurnallarni 90 kungacha saqlaydi. Ma'lumotlarni Sozlamalar bo'limidan o'chirishingiz yoki ilova xotirasini tozalashingiz mumkin.</p>
<p>Sherzod Daily stores your tasks, habits, goals, notes and settings only on your device. The app does not send these records to a server, share them with third parties, or use ads or tracking. The hosting service may keep standard technical logs (such as IP address) when pages load. If you use "Add to Google Calendar", that item's title, time and description are opened in Google Calendar. The "Ask in Gemini" button copies your question and the records you tick, then opens Google Gemini; nothing is sent until you paste it there yourself. If you choose a district for the weather or allow your location, only that place's coordinates (your location rounded to about 1 km) are sent to the Open-Meteo service, which keeps technical logs for up to 90 days. You can delete your data in Settings or by clearing the app's storage.</p>
<p>Aloqa / Contact: <b>EMAILINGIZNI_YOZING</b></p></body></html>
`);
console.log(dir, 'version', version);
