// 間隔複習：學完之後第 1、2、3、7、15 日，之後 30、60 日
export const DAYS = [1, 2, 3, 7, 15];
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); return today(new Date(y, m - 1, d + n, 12)); }
export const diff = (a, b) => { const f = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); };
const gap = (step) => (step < 5 ? DAYS[step] - (step ? DAYS[step - 1] : 0) : step === 5 ? 30 : 60);
export const newCard = (t = today()) => ({ step: 0, born: t, due: addDays(t, 1), last: '', ok: 0, bad: 0, hold: 0 });
// g：0 不記得、1 記得、2 很熟
export function review(c, g, t = today()) {
  const n = { ...c, last: t };
  if (g === 0) { n.bad++; n.step = 0; n.hold = Math.min(2, n.bad - 1); n.due = addDays(t, 1); return n; }
  n.ok++;
  if (n.hold > 0 && g === 1) { n.hold--; n.due = addDays(t, 1); return n; } // 常錯：同一級多練一次
  n.hold = 0; n.step = Math.min(6, n.step + (g === 2 ? 2 : 1)); n.due = addDays(t, gap(n.step)); return n;
}
export const due = (cards, t = today()) => Object.entries(cards).filter(([, c]) => c.due <= t).sort((a, b) => b[1].bad - a[1].bad || (a[1].due < b[1].due ? -1 : 1)).map(([id]) => id);
export const label = (c) => (c.step >= 5 ? '很熟' : c.bad >= 2 && c.step < 3 ? '常錯' : c.step >= 3 ? '頗穩' : '學習中');
