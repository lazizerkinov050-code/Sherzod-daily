// A small weather button in the top bar; the forecast and the district choice open on top of the page.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as L from './lib';
import { UZ } from './uzplaces';
import * as W from './weather';
import type { Place, Forecast, Sky } from './weather';
import { useApp, Modal, Field } from './ui';
import { LuSun, LuMoon, LuCloudSun, LuCloudMoon, LuCloud, LuCloudFog, LuCloudDrizzle, LuCloudRain, LuCloudSnow, LuCloudLightning, LuLocateFixed, LuMapPin, LuRefreshCw, LuUmbrella, LuDroplets, LuWind, LuSunrise, LuSunset } from 'react-icons/lu';

const CACHE = 'sd.weather';
const readCache = (): Forecast | null => { try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { return null; } };
const icon = (sky: Sky, day = true) => ({ clear: day ? LuSun : LuMoon, partly: day ? LuCloudSun : LuCloudMoon, cloud: LuCloud, fog: LuCloudFog, drizzle: LuCloudDrizzle, rain: LuCloudRain, snow: LuCloudSnow, storm: LuCloudLightning })[sky];

function useForecast(place: Place | null) {
  const key = place ? W.placeKey(place) : '';
  const [saved, setSaved] = useState<Forecast | null>(readCache);
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState('');
  const wanted = useRef(key); wanted.current = key;
  const flying = useRef('');
  const load = useCallback(async (force = false) => {
    if (!place || flying.current === key || (!force && !W.stale(readCache(), key, Date.now()))) return;
    flying.current = key; setBusy(true);
    try {
      const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000);
      const r = await fetch(W.forecastUrl(place), { signal: stop.signal, cache: 'no-store' }).finally(() => clearTimeout(late));
      if (!r.ok) throw new Error('weather ' + r.status);
      const next = W.readForecast(await r.json(), key, Date.now());
      if (wanted.current === key) { setSaved(next); setFailed(''); try { localStorage.setItem(CACHE, JSON.stringify(next)); } catch { /* shown but not kept */ } }
    } catch { if (wanted.current === key) setFailed(key); }
    if (flying.current === key) { flying.current = ''; setBusy(false); }
  }, [key]);
  useEffect(() => {
    if (!key) { try { localStorage.removeItem(CACHE); } catch { /* nothing kept */ } setSaved(null); return; }
    const check = () => { if (!document.hidden) void load(); };
    check(); const every = setInterval(check, 5 * 6e4);
    document.addEventListener('visibilitychange', check); window.addEventListener('online', check);
    return () => { clearInterval(every); document.removeEventListener('visibilitychange', check); window.removeEventListener('online', check); };
  }, [key, load]);
  return { forecast: saved && saved.key === key ? saved : null, busy: busy && flying.current === key, failed: failed === key && !!key, load };
}

const useNames = () => {
  const { t, S } = useApp(); const i = S.lang === 'ru' ? 1 : 0;
  const district = (p: Place) => p.r < 0 ? t('My location') : UZ[p.r][2][p.d][i];
  return { i, district, full: (p: Place) => p.r < 0 ? t('My location') : `${district(p)}, ${UZ[p.r][i]}`, short: (p: Place) => district(p).replace(/ (tumani|shahri|район)$|^г\. /, '') };
};

function Picker({ place, done }: { place: Place | null; done: () => void }) {
  const a = useApp(), { t } = a, { i } = useNames();
  const [region, setRegion] = useState(place && place.r >= 0 ? String(place.r) : ''); const [finding, setFinding] = useState(false);
  const choose = (p: Place | null) => { if (p) { a.save({ place: p }); done(); } };
  const locate = () => {
    const no = () => { setFinding(false); a.toast(t('Location is not available. Choose your district from the list.')); };
    if (!navigator.geolocation) return no();
    setFinding(true);
    navigator.geolocation.getCurrentPosition(x => { setFinding(false); choose(W.nearest(x.coords.latitude, x.coords.longitude)); }, no, { timeout: 15000, maximumAge: 6e5 });
  };
  return <>
    <p>{t('Choose your district')}</p>
    <div className="form two"><Field label={t('Region')}><select value={region} onChange={e => setRegion(e.target.value)}><option value="">—</option>{UZ.map((r, n) => <option key={n} value={n}>{r[i]}</option>)}</select></Field>
      <Field label={t('District')}><select key={region} disabled={!region} value={place && String(place.r) === region ? place.d : ''} onChange={e => e.target.value && choose(W.placeOf(+region, +e.target.value))}><option value="">—</option>{region && UZ[+region][2].map((x, n) => <option key={n} value={n}>{x[i]}</option>)}</select></Field></div>
    <div className="row wrap"><button type="button" className="btn" disabled={finding} onClick={locate}><LuLocateFixed />{finding ? t('Finding your location…') : t('Use my location')}</button>{place && <button type="button" className="btn ghost" onClick={done}>{t('Cancel')}</button>}</div>
    <p className="muted small">{t('Only the coordinates of the chosen place are sent to the weather service.')}</p>
  </>;
}

export function Weather() {
  const a = useApp(), { t, S, now } = a, names = useNames();
  const place = W.validPlace(S.place) ? S.place : null;
  const { forecast: f, busy, failed, load } = useForecast(place);
  const [open, setOpen] = useState(false); const [picking, setPicking] = useState(false);
  const close = useCallback(() => { setOpen(false); setPicking(false); }, []);
  const today = L.zoned(now, 'Asia/Tashkent').date;
  const days = f ? f.days.filter(d => d.date >= today) : [];
  const first = days[0]?.date === today ? days[0] : null;
  const live = !!f && W.current(f, now);
  const Chip = live ? icon(W.describe(f.code)[0], f.day) : LuCloudSun;
  const stamp = (ms: number) => { const z = L.zoned(ms, S.tz); return `${z.date === a.today ? '' : L.fmtDate(z.date, S, false) + ' '}${L.fmtTime(z.time, S.h24)}`; };
  const clock = (x: string) => L.fmtTime(x, S.h24);
  const Now = f ? icon(W.describe(live ? f.code : first?.code ?? f.code)[0], live ? f.day : true) : LuCloudSun;
  return <>
    <button type="button" className="icon wx" aria-label={[t('Weather'), place && names.full(place), live && W.degrees(f.temp)].filter(Boolean).join(', ')} title={place ? names.full(place) : t('Weather')}
      onClick={() => { setOpen(true); void load(); }}><Chip />{live && <b className="num">{W.degrees(f.temp)}</b>}{place && <small>{names.short(place)}</small>}</button>
    {open && createPortal(<Modal title={t('Weather')} onClose={close}>
      {!place || picking ? <Picker place={place} done={() => setPicking(false)} /> : <div className="weather">
        <div className="row between wrap"><strong className="where"><LuMapPin />{names.full(place)}</strong><button type="button" className="btn sm ghost" onClick={() => setPicking(true)}>{t('Change place')}</button></div>
        {!f && <p role="status" className={failed ? 'notice bad' : 'muted'}>{failed ? t('The forecast could not be loaded. Check the internet and try again.') : t('Loading the forecast…')}</p>}
        {f && failed && <p className="notice" role="status">{t('No connection. This is the last saved forecast.')}</p>}
        {f && (live || first) && <div className="wx-now"><Now />
          <div><strong className="num">{live ? W.degrees(f.temp) : `${W.degrees(first!.min)} / ${W.degrees(first!.max)}`}</strong><span>{t(W.describe(live ? f.code : first!.code)[1])}</span>
            {live && <small className="muted">{t('Feels like')} {W.degrees(f.feels)}</small>}</div></div>}
        {f && live && <div className="wx-facts"><span><LuDroplets />{t('Humidity')} <b>{Math.round(f.humidity)}%</b></span><span><LuWind />{t('Wind')} <b>{Math.round(f.wind)} {t('m/s')}</b></span></div>}
        {first && <div className="wx-facts"><span>{t('Today')} <b className="num">{W.degrees(first.min)} / {W.degrees(first.max)}</b></span>{first.rain != null && <span><LuUmbrella />{t('Chance of rain or snow')} <b>{first.rain}%</b></span>}
          {first.sunrise && <span><LuSunrise />{t('Sunrise')} <b className="num">{clock(first.sunrise)}</b></span>}{first.sunset && <span><LuSunset />{t('Sunset')} <b className="num">{clock(first.sunset)}</b></span>}</div>}
        {first && (first.rain ?? 0) >= 50 && W.describe(first.code)[0] !== 'snow' && <p className="notice">{t('Rain is likely today: take an umbrella.')}</p>}
        {days.length > (first ? 1 : 0) && <><h3>{t('Next days')}</h3><ul className="wx-days">{days.slice(first ? 1 : 0).map(d => { const [sky, name] = W.describe(d.code), I = icon(sky); return <li key={d.date}>
          <span>{L.NAMES[S.lang].short[L.dow(d.date)]} <small className="muted">{L.fmtDate(d.date, S, false)}</small></span><span title={t(name)} role="img" aria-label={t(name)}><I /></span>
          <small className="muted num">{d.rain ? `${d.rain}%` : ''}</small><span className="num"><span className="muted">{W.degrees(d.min)}</span> / <b>{W.degrees(d.max)}</b></span></li>; })}</ul></>}
        <div className="row between wrap"><span className="muted small">{f ? `${t('Updated')} ${stamp(f.at)}` : ''}</span><button type="button" className="btn sm" disabled={busy} onClick={() => void load(true)}><LuRefreshCw />{t('Refresh')}</button></div>
        <p className="muted small"><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">{t('Weather data by Open-Meteo.com')}</a></p>
      </div>}
    </Modal>, document.body)}
  </>;
}
