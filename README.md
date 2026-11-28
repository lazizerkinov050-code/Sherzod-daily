# Sherzod Daily

Vazifalar, kunlik reja, kalendar, odatlar, maqsadlar, imtihonga tayyorgarlik va kundalik.

- `src/` ilova kodi, `assets/` fon rasmlari (`tools/scenes.py` chizadi)
- Ovozlar: haqiqiy yozuvlar, mualliflari `assets/SOUNDS.md`da (`tools/sounds.py` tayyorlaydi)
- Ob-havo: [Open-Meteo.com](https://open-meteo.com/) (bepul, faqat notijorat foydalanish uchun, CC BY 4.0)
- Tumanlar ro'yxati (`src/uzplaces.ts`): markazlar [geoBoundaries](https://www.geoboundaries.org/) chegaralaridan, nomlar [uzbekistan-regions-data](https://github.com/MIMAXUZ/uzbekistan-regions-data) bilan solishtirilgan
- `dist/phone/` tayyor sayt (Netlify shuni chiqaradi, `netlify.toml`)
- Yig'ish: `node build.mjs` (esbuild va sharp kerak)
- Sinovlar: `tsx --test test/calc.test.ts`, `node test/e2e.mjs <papka>`, `node test/phone.mjs <papka>`
