// Persistence. Items are packed into "shard" documents under the viewer's private path,
// so years of data stay well inside document limits. Falls back to this browser's storage.
export type Kind = 'tasks'|'events'|'goals'|'habits'|'sessions'|'notes'|'reviews'|'settings'|'exams'|'cards'|'scores'|'mistakes';
export type Data = Record<Kind, Record<string, any>>;
export const KINDS: Kind[] = ['tasks','events','goals','habits','sessions','notes','reviews','settings','exams','cards','scores','mistakes'];
type Shards = Record<string, Record<string, any>>;
export type Status = { mode: 'loading'|'cloud'|'local'; saving: number; error: string; stale: boolean };
const LIMIT = 150_000, HARD = 230_000, LS = 'lifeos.v1';
const size = (v: unknown) => new TextEncoder().encode(JSON.stringify(v) ?? '').length;
const kindOf = (shard: string) => shard.slice(0, shard.lastIndexOf('-')) as Kind;

export function createStore() {
  let shards: Shards = {};
  const pending: Record<string, Record<string, any>> = {};   // not yet sent
  const flying: Record<string, Record<string, any>> = {};    // being sent
  const exists = new Set<string>();
  let col: any = null;
  let status: Status = { mode: 'loading', saving: 0, error: '', stale: false };
  const subs = new Set<() => void>();
  let snapshot: { data: Data; status: Status };
  const build = () => {
    const data = Object.fromEntries(KINDS.map(k => [k, {}])) as Data;
    for (const sid of Object.keys(shards).sort()) {
      const bucket = data[kindOf(sid)]; if (!bucket) continue;
      for (const [id, v] of Object.entries(shards[sid])) if (v) bucket[id] = v;
    }
    snapshot = { data, status: { ...status } };
  };
  build();
  const emit = () => { build(); subs.forEach(f => f()); };
  const saveLocal = () => { try { localStorage.setItem(LS, JSON.stringify(shards)); status.error = ''; } catch { status.error = 'local'; } };

  async function flush(sid: string) {
    if (flying[sid] || !pending[sid]) return;
    const batch = flying[sid] = pending[sid]; delete pending[sid];
    status.saving++; emit();
    let ok = false;
    try {
      const ref = col.doc(sid);
      if (exists.has(sid)) await ref.update({ items: batch });
      else { await ref.set({ items: shards[sid] }); exists.add(sid); }
      ok = true; status.error = '';
    } catch (e: any) {
      status.error = e?.code || 'unavailable';
      pending[sid] = { ...batch, ...pending[sid] };
    }
    delete flying[sid]; status.saving--; emit();
    if (ok) flush(sid); else setTimeout(() => flush(sid), 8000);
  }
  const place = (kind: Kind, id: string, value: any) => {
    const mine = Object.keys(shards).filter(s => kindOf(s) === kind);
    let sid = mine.find(s => id in shards[s]);
    const bytes = size(value);
    if (bytes > HARD) { status.error = 'too_big'; emit(); return; }
    let moved = '';
    if (sid && value && size(shards[sid]) - size(shards[sid][id]) + bytes > HARD) { moved = sid; sid = undefined; }
    if (!sid) sid = mine.find(s => s !== moved && size(shards[s]) + bytes < LIMIT);
    if (!sid) { let n = 0; while (`${kind}-${n}` in shards) n++; sid = `${kind}-${n}`; }
    for (const [s, v] of (moved ? [[moved, null], [sid, value]] : [[sid, value]]) as [string, any][]) {
      shards[s] = { ...shards[s], [id]: v };
      if (col) pending[s] = { ...pending[s], [id]: v };
    }
    if (col) { if (moved) flush(moved); flush(sid); } else saveLocal();
  };

  return {
    subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
    get: () => snapshot,
    put(kind: Kind, item: { id: string; [k: string]: any }) { place(kind, item.id, JSON.parse(JSON.stringify(item))); emit(); },
    remove(kind: Kind, id: string) { place(kind, id, null); emit(); },
    retry() { Object.keys(pending).forEach(flush); },
    wipe() { for (const k of KINDS) for (const id of Object.keys(snapshot.data[k])) place(k, id, null); emit(); },
    async init() {
      const claude = (window as any).claude;
      let db: any = null, id: string | null = null;
      try { if (claude?.use) { const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]); db = d; id = u ? await u.id() : null; } } catch { /* fall through to local */ }
      if (!db || !id) {
        try { shards = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { shards = {}; }
        status = { ...status, mode: 'local' }; emit(); return;
      }
      col = db.collection(`data/users/${id}`);
      const timer = setTimeout(() => { status.stale = true; emit(); }, 10000);
      col.onSnapshot((q: any) => {
        const next: Shards = {};
        for (const d of q.docs) { if (!KINDS.includes(kindOf(d.id))) continue; next[d.id] = { ...(d.data()?.items || {}) }; exists.add(d.id); }
        for (const src of [flying, pending]) for (const [s, p] of Object.entries(src)) next[s] = { ...next[s], ...p };
        shards = next;
        // A cached, empty first answer is not proof the account is empty.
        if (q.metadata?.fromCache && !q.docs.length) return;
        clearTimeout(timer); status.mode = 'cloud'; status.stale = false; emit();
      }, (e: any) => { clearTimeout(timer); status.error = e?.code || 'unavailable'; status.stale = true; emit(); });
    },
  };
}
export const store = createStore();
