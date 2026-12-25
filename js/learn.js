// 學習紀錄：出題、交卷、錯題、複習卡、縫布
import { S, save } from './store.js'; import { today, newCard, review } from './srs.js'; import { check, checkType } from './check.js'; import { GROUPS, LESSONS, BASE, RANGCARD, groupOf } from '../content/groups.js'; import { QG1, QG2, QCON, QBASE, QRANG, QTOPIK, QTOPIK2, QTOPIK3, QG4, QTOPIK4, ALLQ } from '../content/questions.js';
const QALL = [...QG1, ...QG2, ...QRANG, ...QG4], TOPIK = { g1: QTOPIK.filter((q) => q.id !== 't12'), contract: QTOPIK2, rang: [...QTOPIK3, ...QTOPIK.filter((q) => q.id === 't12')], ...Object.fromEntries([['plan', 'g4'], ['rule', 'g5'], ['time', 'g6'], ['turn', 'g7']].map(([g, k]) => [g, QTOPIK4.filter((q) => q.id.startsWith(k))])) };
export const ITEMS = Object.fromEntries([...LESSONS, ...BASE, RANGCARD].map((i) => [i.id, i]));
export const GNAME = { ...Object.fromEntries(LESSONS.map((i) => [i.id, i.name])), contract: '母音縮寫（舊紀錄）', rang: '랑／와／과（舊紀錄）' };
export const getQ = (id) => (id.startsWith('ty-') ? { id, type: 'type', g: ITEMS[id.slice(3)] ? id.slice(3) : '', ...pick(ITEMS[id.slice(3)]) } : ALLQ[id]);
// 課名不一定就是文法本身（例如「和」還是「然後」？→ 그리고）
export const answerOf = (i) => (checkType(i, i.name) ? i.name : i.type[0]);
const pick = (i) => i && { zh: i.ask, type_: 1, a: [answerOf(i)], type: 'type', item: i };
export const day = () => (S.data.days[today()] ||= {});
export const learned = () => LESSONS.filter((i) => S.data.learned[i.id]).map((i) => i.id);
export const groupDone = (g) => g.items.every((i) => S.data.learned[i.id]);
export const activeGroup = () => GROUPS.find((g) => !groupDone(g));
export const openWrong = () => Object.entries(S.data.wrong).filter(([id, w]) => !w.fixed && getQ(id));
export const stat = (g) => S.data.gstat[g] || { ok: 0, bad: 0 };
export const topikReady = (g) => g.items.every((i) => S.data.learned[i.id] && stat(i.id).ok >= 3);
export const topikOpen = () => GROUPS.some(topikReady);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const weight = (q) => { const s = stat(q.g), n = s.ok + s.bad, w = S.data.wrong[q.id]; return (1 + (n ? (s.bad / n) * 3 : 0.5) + (w && !w.fixed ? 3 : 0)) / (1 + (S.data.seen[q.id] || 0)); };
export function draw(pool, n) { const p = [...pool], out = []; while (p.length && out.length < n) { const t = p.reduce((s, q) => s + weight(q), 0); let r = Math.random() * t, i = 0; while (i < p.length - 1 && (r -= weight(p[i])) > 0) i++; out.push(p.splice(i, 1)[0]); } return out; }
export function mixed(n, gs = learned()) {
  const pool = QALL.filter((q) => gs.includes(q.g)), form = pool.some((q) => q.type === 'base'), by = (t, k) => draw(pool.filter((q) => q.type === t), k);
  const plan = n <= 5 ? [['choice', form ? 1 : 2], ['fill', 1], ['conj', 1], ['fix', 1], ['base', 1]] : n <= 8 ? [['choice', 2], ['fill', 1], ['conj', form ? 1 : 2], ['fix', 1], ['z2k', 1], ['k2z', 1], ['base', 1]] : [['choice', 2], ['fill', 2], ['conj', form ? 1 : 2], ['fix', 2], ['z2k', 1], ['k2z', 1], ['base', 1]];
  const out = plan.flatMap(([t, k]) => by(t, k)); if (out.length < n) out.push(...draw(pool.filter((q) => !out.includes(q)), n - out.length)); return shuffle(out).map((q) => q.id);
}
export const MODES = {
  mix: { t: '綜合練習', make: (n) => mixed(n) }, one: { t: '即刻試', make: (n, g) => mixed(n, [g]) },
  type: { t: '原型默寫', make: (n) => shuffle([...learned().filter((i) => groupOf(i).kind !== 'form'), ...BASE.map((b) => b.id), ...(learned().some((i) => i.startsWith('r-')) ? [] : ['rang'])]).slice(0, n).map((i) => 'ty-' + i) },
  conj: { t: '接續變形', make: (n) => draw(QALL.filter((q) => q.type === 'conj' && learned().includes(q.g)), n).map((q) => q.id) },
  fix: { t: '改錯題', make: (n) => draw(QALL.filter((q) => q.type === 'fix' && learned().includes(q.g)), n).map((q) => q.id) },
  trans: { t: '翻譯', make: (n) => shuffle(draw(QALL.filter((q) => /2/.test(q.type) && learned().includes(q.g)), n)).map((q) => q.id) },
  contract: { t: '母音縮寫專練', make: (n) => { const seen = new Set(); return draw([...QCON, ...QBASE], 110).filter((q) => { const w = q.w || q.a[0]; return !seen.has(w) && seen.add(w); }).slice(0, n).map((q) => q.id); } },
  base: { t: '找回原型', make: (n) => { const seen = new Set(); return draw(QBASE, 90).filter((q) => !seen.has(q.a[0]) && seen.add(q.a[0])).slice(0, n).map((q) => q.id); } },
  rang: { t: '랑／와／과 專練', make: (n) => shuffle([...draw(QRANG.filter((q) => q.type === 'fill'), Math.ceil(n * 0.6)), ...draw(QRANG.filter((q) => q.type !== 'fill'), Math.floor(n * 0.4))]).map((q) => q.id) },
  wrong: { t: '錯題重練', make: (n) => shuffle(openWrong().sort((a, b) => b[1].n - a[1].n).slice(0, n).map(([id]) => id)) },
  topik: { t: '仿 TOPIK 練習', make: (n) => shuffle(draw(GROUPS.filter(topikReady).flatMap((g) => TOPIK[g.id]), n)).map((q) => q.id) }
};
export function startQuiz(mode, n = 8, g) {
  const ids = MODES[mode].make(n, g); if (!ids.length) return false; const ord = {};
  for (const id of ids) { const q = getQ(id); if (q.type === 'choice') ord[id] = shuffle(q.opts); }
  S.data.quiz = { mode, title: MODES[mode].t + (g ? '：' + GNAME[g] : ''), ids, i: 0, ans: {}, ord, res: {}, stage: 'q', at: today() }; save(); return true;
}
// 批改和自評完成後才記錄
export function commit() {
  const d = S.data, z = d.quiz, t = today(), bad = {}; let ok = 0;
  for (const id of z.ids) {
    const q = getQ(id), r = z.res[id], g = q.g || 'base', st = (d.gstat[g] ||= { ok: 0, bad: 0 }); d.seen[id] = (d.seen[id] || 0) + 1;
    if (r.ok) { ok++; st.ok++; const w = d.wrong[id]; if (w && !w.fixed) { w.right = (w.right || 0) + 1; if (w.right >= 2) w.fixed = t; } }
    else { st.bad++; bad[g] = (bad[g] || 0) + 1; const w = (d.wrong[id] ||= { n: 0 }); Object.assign(w, { n: w.n + 1, last: t, given: z.ans[id] === '?' ? '' : z.ans[id], tip: r.tip || '', right: 0, fixed: '' }); }
  }
  for (const g in bad) if (bad[g] >= 2 && d.cards['g:' + g]) d.cards['g:' + g] = review(d.cards['g:' + g], 0, t);
  const pct = ok / z.ids.length;
  for (const k of ['contract', 'rang']) if (z.mode === k) { const id = 'x:' + k, c = d.cards[id]; if (!c) d.cards[id] = newCard(t); else if (c.due <= t) d.cards[id] = review(c, pct >= 0.95 ? 2 : pct >= 0.7 ? 1 : 0, t); if (!activeGroup()) day().new = 1; }
  d.sessions.push({ t, mode: z.mode, ok, n: z.ids.length }); if (d.sessions.length > 400) d.sessions.splice(0, 100);
  if (z.mode === 'wrong') day().review = 1; else if (z.mode === 'type' && !learned().length) day().review = 1; else if (z.mode !== 'one') day().practice = 1;
  d.quiz = null; save(); return { ok, n: z.ids.length };
}
export function learnItem(id) { const d = S.data, t = today(); if (!d.learned[id]) { d.learned[id] = t; d.cards['g:' + id] = newCard(t); day().new = 1; const g = groupOf(id); if (groupDone(g) && !d.sewn[g.patch]) { d.sewn[g.patch] = t; d.fresh = g.patch; } } save(); }
export function saveWord(w, e) { const d = S.data, a = (d.words[w] ||= []); if (!a.some((x) => x.zh === e.zh && x.pos === e.pos)) a.push({ ...e, ts: today() }); d.cards['w:' + w] ||= newCard(); }
// 答案更正之後，把之前判錯的題目改正
export function regrade() { let n = 0; for (const [id, w] of openWrong()) { const q = getQ(id); if (w.given && !/2/.test(q.type) && q.type !== 'type' && check(q, w.given).ok) { w.fixed = today(); w.regraded = 1; n++; const st = S.data.gstat[q.g]; if (st && st.bad) { st.bad--; st.ok++; } } } if (n) save(); return n; }
