// Nature backgrounds: painted scenes bundled with the app, or the person's own photos kept on this device.
import React, { useEffect, useState } from 'react';
export const SCENES = ['mountain', 'sea', 'beach', 'night'] as const;
export type SceneId = typeof SCENES[number];
export const SCENE_NAMES: Record<SceneId, string> = { mountain: 'Mountain lake', sea: 'Day sea', beach: 'Sunset beach', night: 'Moonlit mountains' };
export const isScene = (v: string): v is SceneId => (SCENES as readonly string[]).includes(v);
export const sceneForTime = (time: string): SceneId => { const h = +time.slice(0, 2); return h >= 5 && h < 11 ? 'mountain' : h >= 11 && h < 17 ? 'sea' : h >= 17 && h < 20 ? 'beach' : 'night'; };
export type PictureId = SceneId | 'own';
export const isPicture = (v: string): v is PictureId => v === 'own' || isScene(v);
export const resolveBg = (bg: string, time: string) => bg === 'auto' ? sceneForTime(time) : bg;
// Preferred light or dark look and accent colour for each scene.
export const SCENE_LOOK: Record<PictureId, { dark: boolean; accent: string }> = { own: { dark: true, accent: '#7dd3fc' }, mountain: { dark: false, accent: '#0f766e' }, sea: { dark: false, accent: '#0369a1' }, beach: { dark: true, accent: '#ff7a59' }, night: { dark: true, accent: '#ffb52e' } };
const builtin = (id: PictureId): string => (window as any).SD_BG?.[id] || '';

const store = <T,>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, fail) => {
  const open = indexedDB.open('sherzod-daily', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('photos');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => { const db = open.result, req = run(db.transaction('photos', mode).objectStore('photos')); req.onsuccess = () => { ok(req.result); db.close(); }; req.onerror = () => { fail(req.error); db.close(); }; };
});
const own: Partial<Record<PictureId, string>> = {};
const subs = new Set<() => void>();
let loaded = false, ready = false;
const emit = () => subs.forEach(f => f());
async function load() {
  if (loaded) return; loaded = true;
  for (const id of [...SCENES, 'own'] as PictureId[]) try { const blob = await store<Blob | undefined>('readonly', s => s.get(id)); if (blob) own[id] = URL.createObjectURL(blob); } catch { /* storage unavailable: keep painted scenes */ }
  ready = true; emit();
}
export function useScenes() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(n => n + 1); subs.add(f); void load(); f(); return () => { subs.delete(f); }; }, []);
  return { ready, src: (id: PictureId) => own[id] || builtin(id), custom: (id: PictureId) => !!own[id] };
}
// Shrinks large camera photos so the app stays fast.
export async function setPhoto(id: PictureId, file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((ok, fail) => c.toBlob(b => b ? ok(b) : fail(new Error('encode')), 'image/jpeg', .86));
    await store('readwrite', s => s.put(blob, id));
    if (own[id]) URL.revokeObjectURL(own[id]!); own[id] = URL.createObjectURL(blob); emit();
  } finally { URL.revokeObjectURL(url); }
}
export async function clearPhoto(id: PictureId) {
  await store('readwrite', s => s.delete(id));
  if (own[id]) URL.revokeObjectURL(own[id]!); delete own[id]; emit();
}
export function Backdrop({ id }: { id: PictureId }) {
  const { src } = useScenes();
  return <div className={'backdrop ' + id} aria-hidden="true">{src(id) && <img key={src(id)} src={src(id)} alt="" />}</div>;
}
