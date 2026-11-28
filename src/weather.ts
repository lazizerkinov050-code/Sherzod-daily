// Weather for a district of Uzbekistan from Open-Meteo (open-meteo.com): free without a key for non-commercial use.
import { UZ } from './uzplaces';
// r and d point into the district list; r = -1 is the phone's own position outside the listed area.
export type Place = { r: number; d: number; lat: number; lon: number; gps?: boolean };
export type Day = { date: string; code: number; max: number; min: number; rain: number | null; sunrise: string; sunset: string };
export type Forecast = { key: string; at: number; temp: number; feels: number; humidity: number; wind: number; code: number; day: boolean; days: Day[] };

export const placeOf = (r: number, d: number): Place | null => { const x = UZ[r]?.[2][d]; return x ? { r, d, lat: x[2], lon: x[3] } : null; };
export const validPlace = (p: any): p is Place => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && (p.r === -1 || !!UZ[p.r]?.[2][p.d]);
const km = (a: number, b: number, c: number, d: number) => Math.hypot((c - a) * 111, (d - b) * 111 * Math.cos(a * Math.PI / 180));
// The phone's position, rounded to about a kilometre, named after the closest listed district.
export const nearest = (lat: number, lon: number): Place => {
  let best = { r: -1, d: 0, far: 60 };
  UZ.forEach(([, , list], r) => list.forEach((x, d) => { const far = km(lat, lon, x[2], x[3]); if (far < best.far) best = { r, d, far }; }));
  return { r: best.r, d: best.d, lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, gps: true };
};
export const placeKey = (p: Place) => `${p.lat},${p.lon}`;
export const forecastUrl = (p: Place) => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  latitude: String(p.lat), longitude: String(p.lon), current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset', timezone: 'Asia/Tashkent', forecast_days: '7', wind_speed_unit: 'ms',
});
// Throws unless the answer really holds a forecast, so a broken reply never turns into made-up numbers.
export const readForecast = (j: any, key: string, at: number): Forecast => {
  const num = (v: unknown) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('bad forecast'); return v; };
  const c = j?.current, x = j?.daily;
  if (!c || !Array.isArray(x?.time) || !x.time.length) throw new Error('bad forecast');
  const days: Day[] = x.time.map((date: string, i: number) => ({ date: String(date), code: num(x.weather_code?.[i]), max: num(x.temperature_2m_max?.[i]), min: num(x.temperature_2m_min?.[i]),
    rain: typeof x.precipitation_probability_max?.[i] === 'number' ? x.precipitation_probability_max[i] : null, sunrise: String(x.sunrise?.[i] || '').slice(11, 16), sunset: String(x.sunset?.[i] || '').slice(11, 16) }));
  return { key, at, temp: num(c.temperature_2m), feels: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m), wind: num(c.wind_speed_10m), code: num(c.weather_code), day: c.is_day !== 0, days };
};
// World Meteorological Organization weather codes -> a picture and a plain name.
export type Sky = 'clear'|'partly'|'cloud'|'fog'|'drizzle'|'rain'|'snow'|'storm';
export const describe = (code: number): [Sky, string] =>
  code === 0 ? ['clear', 'Clear sky'] : code === 1 ? ['clear', 'Mostly clear'] : code === 2 ? ['partly', 'Partly cloudy'] : code === 3 ? ['cloud', 'Cloudy'] :
  code === 45 || code === 48 ? ['fog', 'Fog'] : code >= 51 && code <= 57 ? ['drizzle', 'Light drizzle'] : code === 65 || code === 82 ? ['rain', 'Heavy rain'] :
  code >= 61 && code <= 67 ? ['rain', 'Rain'] : code === 80 || code === 81 ? ['rain', 'Rain showers'] : code === 75 || code === 86 ? ['snow', 'Heavy snow'] :
  (code >= 71 && code <= 77) || code === 85 ? ['snow', 'Snow'] : code >= 95 ? ['storm', 'Thunderstorm'] : ['cloud', 'Cloudy'];
export const degrees = (v: number) => `${Math.round(v) || 0}°`;
// A forecast is refreshed after half an hour; its "now" reading is only shown while it is under three hours old.
export const stale = (f: Forecast | null, key: string, now: number) => !f || f.key !== key || now - f.at > 30 * 6e4 || f.at > now + 6e4;
export const current = (f: Forecast, now: number) => now - f.at < 3 * 36e5;
