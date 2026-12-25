// 進度存在手機（IndexedDB）。改版只會補上欄位，不會清除舊紀錄。
export const VERSION = 1;
export const fresh = () => ({ app: 'jogakbo', v: VERSION, created: '', learned: {}, sewn: {}, cards: {}, wrong: {}, words: {}, gnotes: {}, picks: {}, parses: [], days: {}, sessions: [], gstat: {}, seen: {}, quiz: null, aiDraft: null, draft: '', lastBackup: '', seenTip: false, level: 2 });
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function migrate(s) {
  const base = fresh(); if (!isObj(s)) return base; const out = { ...base, ...s };
  for (const k in base) { if (Array.isArray(base[k]) && !Array.isArray(out[k])) out[k] = []; else if (isObj(base[k]) && !isObj(out[k])) out[k] = {}; }
  // 之後的版本在這裏加轉換：if ((s.v || 0) < 2) {...}
  out.v = Math.max(VERSION, s.v || 0); return out;
}
export function readBackup(text) {
  let j; try { j = JSON.parse(text); } catch { return { error: '無法打開這個檔案，它可能不是備份檔，或者下載不完整。現有紀錄沒有改動。' }; }
  if (!isObj(j) || j.app !== 'jogakbo' || !isObj(j.cards) || !isObj(j.learned)) return { error: '這不是本 app 的備份檔。現有紀錄沒有改動。' };
  if ((j.v || 0) > VERSION) return { error: '這個備份來自較新的版本。請先更新 app，再還原。現有紀錄沒有改動。' };
  for (const c of Object.values(j.cards)) if (!isObj(c) || !/^\d{4}-\d\d-\d\d$/.test(c.due)) return { error: '備份裏的複習日期已損壞，無法還原。現有紀錄沒有改動。' };
  return { state: migrate(j), info: `${Object.keys(j.learned).length} 個文法、${Object.keys(j.words || {}).length} 個生字、${Object.keys(j.cards).length} 張複習卡` };
}
const open = () => new Promise((ok, no) => { const r = indexedDB.open('jogakbo', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => { db.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }); };
export const S = { data: fresh(), broken: false };
export async function load() {
  try { const old = await tx('readonly', (s) => s.get('state')); if (old && (old.v || 0) < VERSION) await tx('readwrite', (s) => s.put(old, 'before-v' + VERSION)); S.data = migrate(old); } catch (e) { S.broken = true; S.data = fresh(); }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
  return S.data;
}
let last = Promise.resolve();
export function save() { const snap = JSON.parse(JSON.stringify(S.data)); last = last.catch(() => {}).then(() => tx('readwrite', (s) => s.put(snap, 'state'))).catch(() => { S.broken = true; }); return last; }
export async function restore(state) { try { const cur = JSON.parse(JSON.stringify(S.data)); await tx('readwrite', (s) => s.put(cur, 'before-restore')); } catch {} S.data = state; await save(); }
