import { S, load, save, restore, readBackup } from './store.js'; import { h, $, toast, ask, saveFile, copy, esc, mix } from './ui.js'; import { today, newCard, review } from './srs.js';
import { home, off, view, showing } from './views/home.js'; import { grammar, learn, compare } from './views/grammar.js'; import { practice, quiz, grade, reviewPage, rv, wrongPage } from './views/quiz.js'; import { P, parse, history, askPage, preview, saved, masked, count } from './views/parse.js'; import { records, lexicon, install, about } from './views/records.js';
import { startQuiz, commit, learnItem, saveWord, day, learned, getQ, regrade } from './learn.js'; import { parseText, engine } from './engine.js'; import { promptFor, posOf } from './aiformat.js'; import { docx, groupNotes } from './docx.js'; import { GROUPS } from '../content/groups.js'; import { POSZH } from './parse.js';
const app = $('#app'), nav = $('#nav'); const NAV = [['home', '今天'], ['grammar', '文法'], ['practice', '練習'], ['parse', '拆解'], ['records', '紀錄']];
const PAGES = { home, grammar, compare, practice, quiz, review: reviewPage, wrong: wrongPage, parse, history, ask: askPage, preview, records, lexicon, install, about };
const TAB = { compare: 'grammar', learn: 'grammar', quiz: 'practice', review: 'home', wrong: 'records', history: 'parse', ask: 'parse', preview: 'parse', saved: 'parse', lexicon: 'records', install: 'records', about: 'records' };
const route = () => { const r = location.hash.slice(1) || 'home', m = r.match(/^(learn|saved|compare)-(.+)$/); return m ? { p: m[1], a: m[2] } : { p: PAGES[r] ? r : 'home' }; };
let shown = '';
function draw(top) {
  const { p, a } = route(), y = scrollY, key = p + (a || ''); let html;
  try { html = p === 'learn' ? learn(a) : p === 'saved' ? saved(a) : p === 'compare' ? compare(a) : PAGES[p](); } catch (e) { console.error(e); html = h`<h1>這一頁出了問題</h1><p>你的紀錄沒有受影響。試試返回今天，或者關閉 app 再打開。</p><p class="sm">${e.message}</p><a class="btn" href="#home">返回今天</a>`; }
  app.className = p; app.innerHTML = String(html); const inQuiz = p === 'quiz' && S.data.quiz; document.body.classList.toggle('noNav', !!inQuiz); nav.hidden = !!inQuiz;
  nav.innerHTML = String(h`${NAV.map(([k, t]) => h`<a href="#${k}" ${(TAB[p] || p) === k ? h`aria-current="page"` : ''}>${t}</a>`)}`);
  if (top || key !== shown) scrollTo(0, 0); else scrollTo(0, y); shown = key;
  if (p === 'home' && S.data.fresh) { delete S.data.fresh; save(); }
}
const go = (x) => { if (location.hash === '#' + x) draw(true); else location.hash = x; };
addEventListener('hashchange', () => { const { p } = route(); if (p !== 'review') rv.list = null; if (p !== 'parse') P.err = ''; if (p === 'ask' ) { P.mask = null; P.edited = null; } if (p === 'preview') P.off = new Set(); draw(true); });
const stash = () => { const e = $('#ans'), z = S.data.quiz; if (e && z && z.stage === 'q') { const id = z.ids[z.i], v = e.value; if (v.trim() || z.ans[id] !== '?') z.ans[id] = v; } };
const move = (n) => { stash(); const z = S.data.quiz; z.i = Math.max(0, Math.min(z.ids.length - 1, z.i + n)); save(); draw(true); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const POSOPT = [['N', '名詞'], ['V', '動詞'], ['A', '形容詞'], ['D', '副詞'], ['P', '代名詞'], ['I', '感嘆詞'], ['M', '冠形詞'], ['J', '助詞'], ['E', '詞尾']];
async function reparse() { if (!P.res) return; const sel = P.sel; P.res = await parseText(P.res.text); P.sel = sel; draw(); }
async function wordForm(w, isNew) {
  const e = (S.data.words[w] || [])[0], part = !e && P.res && P.res.words.flatMap((x) => x.parts).find((x) => x.lem === w), pos = e ? e.pos : (Object.entries(POSZH).find(([, z]) => part && z === part.tag) || ['N'])[0];
  const { v, f } = await ask(h`<h2>${isNew ? '加一個詞' : '修改這個詞'}</h2><label for="fw">韓文（動詞、形容詞請輸入原型，例如 놀다）</label><input class="in" id="fw" name="w" lang="ko" value="${w}" autocomplete="off" autocapitalize="off"><label for="fp">詞性</label><select class="in" id="fp" name="pos">${POSOPT.map(([k, t]) => h`<option value="${k}" ${k === pos ? 'selected' : ''}>${t}</option>`)}</select><label for="fz">意思</label><input class="in zh" id="fz" name="zh" value="${e ? e.zh : part && !part.unk && !part.cands ? part.zh : ''}" autocomplete="off">`, [['save', '儲存', 'warm'], ...(S.data.words[w] ? [['del', '刪除這個詞', 'red']] : []), ['', '取消']]);
  if (v === 'save') { const nw = f.w.replace(/\s/g, ''), zh = f.zh.trim(); if (!nw || !zh) return toast('韓文和意思都要填寫'); if (w && w !== nw && S.data.words[w]) { const c = S.data.cards['w:' + w]; delete S.data.words[w]; delete S.data.cards['w:' + w]; if (c) S.data.cards['w:' + nw] = c; } const old = (S.data.words[nw] || [])[0] || {}; S.data.words[nw] = [{ ...old, pos: f.pos, zh, src: '自己', ts: today() }]; S.data.cards['w:' + nw] ||= newCard(); delete S.data.picks[nw]; toast('已儲存，下次離線也認得'); }
  else if (v === 'del') { const r = await ask(h`<h2>刪除「<span lang="ko">${w}</span>」？</h2><p>詞庫和複習卡都會一併刪除。</p>`, [['yes', '刪除', 'red'], ['', '不刪除']]); if (r.v !== 'yes') return; delete S.data.words[w]; delete S.data.cards['w:' + w]; toast('已刪除'); } else return;
  await save(); if (P.res) await reparse(); draw();
}
const A = {
  quiz(v) { const [m, n, g] = v.split(','); const run = () => { if (startQuiz(m, +n, g)) go('quiz'); else toast('暫時沒有題目'); }; if (S.data.quiz) ask(h`<h2>有一份練習還沒做完</h2><p>如果開始新的，舊的那份就會取消。</p>`, [['new', '開始新練習', 'warm'], ['old', '繼續舊的那份'], ['', '取消']]).then(({ v }) => { if (v === 'new') run(); else if (v === 'old') go('quiz'); }); else run(); },
  level(v) { S.data.level = +v; save(); draw(); }, cloth() { view.n = showing() === 2 ? 1 : 2; draw(true); },
  hint() { stash(); const z = S.data.quiz; (z.hint ||= {})[z.ids[z.i]] = 1; save(); draw(); },
  learned(v) { learnItem(v); startQuiz('one', 5, v); go('quiz'); },
  leave() { stash(); save(); go('practice'); }, prev: () => move(-1), next: () => move(1),
  opt(v) { const z = S.data.quiz; z.ans[z.ids[z.i]] = v; save(); draw(); },
  dunno() { const z = S.data.quiz, id = z.ids[z.i]; z.ans[id] = z.ans[id] === '?' ? '' : '?'; save(); if (z.ans[id] === '?' && z.i < z.ids.length - 1) { z.i++; draw(true); } else draw(); },
  submit() { stash(); const z = S.data.quiz, i = z.ids.findIndex((x) => !(z.ans[x] || '').trim()); if (i >= 0) { z.i = i; save(); draw(true); return toast(`第 ${i + 1} 題還沒回答。不會的話，可以按「不會，跳過」。`); } grade(); draw(true); },
  self(v) { const [id, g] = v.split('|'), r = S.data.quiz.res[id]; r.set = +g; r.ok = +g > 0; if (+g === 1) r.tip = '意思有些出入，看看評分重點。'; save(); draw(); },
  finish() { const m = S.data.quiz.mode, r = commit(); view.n = 0; toast(m === 'skip' ? (r.pass ? `過關了！${r.ok}／${r.n} 題正確，這一組當作已學` : `${r.ok}／${r.n} 題正確，還沒過關`) : `已儲存：${r.ok}／${r.n} 題正確`); if (m === 'skip' && !r.pass) return go('grammar'); go(m === 'wrong' || m === 'type' ? 'review' : 'home'); },
  flip() { rv.flip = true; draw(); }, skipCard() { rv.i++; rv.flip = false; draw(true); },
  rate(v) { const id = rv.list[rv.i]; S.data.cards[id] = review(S.data.cards[id], +v); rv.i++; rv.flip = false; rv.done++; if (rv.i >= rv.list.length) day().review = 1; save(); draw(true); },
  reviewDone() { day().review = 1; save(); go('home'); },
  sample() { S.data.draft = '민지야, 어제 친구랑 노느라고 답장 못 했어 ㅠㅠ 배는 괜찮아?'; draw(); },
  async parse() { const t = $('#src').value.trim(); if (!t) { P.err = '請先貼上一句韓文。'; return draw(); } S.data.draft = t; P.busy = true; P.err = ''; draw(); try { P.res = await parseText(t); P.sel = Math.max(0, P.res.words.findIndex((w) => !w.skip)); const old = S.data.parses.find((p) => p.text === t); P.id = old ? old.id : uid(); if (!old) { S.data.parses.unshift({ id: P.id, text: t, at: today(), pending: false }); if (S.data.parses.length > 300) { const k = S.data.parses.findLastIndex((p) => !p.ai && !p.pending); if (k > 0) S.data.parses.splice(k, 1); } } S.data.draft = ''; save(); } catch (e) { console.error(e); P.err = '離線詞典還沒載入。第一次使用要連接網絡，等看到「可離線使用」再試。你輸入的韓文沒有遺失。'; } P.busy = false; draw(true); },
  newParse() { P.res = null; P.id = ''; draw(true); },
  async open(v) { const p = S.data.parses.find((x) => x.id === v); P.busy = true; try { P.res = await parseText(p.text); P.sel = Math.max(0, P.res.words.findIndex((w) => !w.skip)); P.id = v; } catch { toast('離線詞典還沒載入'); } P.busy = false; go('parse'); },
  word(v) { P.sel = +v; draw(); },
  pick(v) { const c = (P.res.words[P.sel] || {}).cands[+v]; if (!c) return; S.data.picks[c.lem] = { pos: c.pos, zh: c.zh }; saveWordFrom(c.lem, c.pos, c.zh); save(); toast('記住了，也已存入詞庫'); reparse(); },
  pend() { const r = S.data.parses.find((p) => p.id === P.id); r.pending = !r.pending; save(); toast(r.pending ? '已放入「待拆解」' : '已移出'); draw(); },
  keep(v) { const pt = P.res.words[P.sel].parts.find((x) => x.lem === v); saveWordFrom(v, (Object.entries(POSZH).find(([, z]) => z === pt.tag) || ['N'])[0], pt.zh); save(); toast('已存入詞庫，明天開始複習'); },
  editWord: (v) => wordForm(v), addWord: () => wordForm('', true),
  async editNote(v) { const g = S.data.gnotes[v], { v: r, f } = await ask(h`<h2>改文法卡</h2><label for="gn">文法</label><input class="in" id="gn" name="name" lang="ko" value="${g.name}"><label for="gz">意思</label><input class="in zh" id="gz" name="zh" value="${g.zh}"><label for="gr">接續規則</label><textarea class="in zh" id="gr" name="rule">${g.rule}</textarea>`, [['save', '儲存', 'warm'], ['del', '刪除', 'red'], ['', '取消']]); if (r === 'save') Object.assign(g, { name: f.name.trim() || g.name, zh: f.zh, rule: f.rule }); else if (r === 'del') { delete S.data.gnotes[v]; delete S.data.cards['ai:' + v]; } save(); draw(); },
  async copyPrompt() { const ok = await copy(promptFor($('#out').value.trim())); toast(ok ? '已複製，請到 AI 那裡貼上' : '複製不了。請打開「查看拆解指令」，長按文字自行複製。'); },
  readReply() { const t = $('#reply').value; if (!t.trim()) return toast('請先貼上 AI 的回覆'); S.data.aiDraft = { pid: P.id, raw: t }; save(); go('preview'); },
  async copyFix() { toast((await copy(P.rep.errors.map((e) => e.fix).join('\n'))) ? '已複製' : '複製不了，請自行輸入這段文字'); },
  patch() { const t = $('#patch').value; if (!t.trim()) return toast('請先貼上補充的部分'); const d = S.data.aiDraft, sec = [...t.matchAll(/^[#>*\s]*[[［【]\s*([A-E])\s*[\]］】]/gm)].map((m) => m[1]); let raw = d.raw; if (!sec.length) return toast('找不到 [A] 至 [E] 標題，請連同標題一起貼上'); for (const s of sec) raw = raw.replace(new RegExp(`^[#>*\\s]*[\\[［【]\\s*${s}\\s*[\\]］】][\\s\\S]*?(?=^[#>*\\s]*[\\[［【]\\s*[A-E]\\s*[\\]］】]|$(?![\\s\\S]))`, 'm'), ''); (d.old ||= []).push(d.raw); d.raw = raw.trim() + '\n' + t.trim(); save(); draw(true); },
  saveAI() { const d = S.data, D = P.rep.data, rec = d.parses.find((p) => p.id === d.aiDraft.pid); let n = 0; D.b.forEach((b, i) => { if (P.off.has('b' + i) || !b.zh) return; const pos = posOf(b.pos); let w = b.base.replace(/\s/g, ''); if ('VA'.includes(pos) && !w.endsWith('다')) w += '다'; if (!w || /^[-–]/.test(w)) return; saveWord(w, { pos, zh: b.zh, src: 'AI', ex: rec ? rec.text : '' }); n++; }); D.c.forEach((c, i) => { if (P.off.has('c' + i)) return; const same = Object.entries(d.gnotes).find(([, g]) => g.name === c.name), id = same ? same[0] : uid(); d.gnotes[id] = { ...c, ex: D.e.ex, src: 'AI', ts: today() }; d.cards['ai:' + id] ||= newCard(); n++; }); if (rec) { rec.ai = D; rec.raw = d.aiDraft.raw; rec.pending = false; } d.aiDraft = null; save(); toast(`已存入 ${n} 張卡，明天開始複習`); P.res ? reparse().then(() => go('parse')) : go('lexicon'); },
  async docx(v) { const g = GROUPS.find((x) => x.id === v) || GROUPS[0]; const ok = await saveFile(`조각보-${g.file}.docx`, new Blob([docx(groupNotes(g), `${g.n} ${g.zh}`)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); if (ok) toast('Word 筆記準備好了'); },
  async backup() { const d = { ...S.data, exported: new Date().toISOString() }; const ok = await saveFile(`jogakbo-backup-${today()}.json`, new Blob([JSON.stringify(d)], { type: 'application/json' })); if (ok) { S.data.lastBackup = today(); save(); draw(); toast('備份檔準備好了，記得存入「檔案」或傳給自己'); } },
  update() { waiting && waiting.postMessage({ type: 'skip' }); }
};
const saveWordFrom = (w, pos, zh) => { S.data.words[w] = [{ pos, zh, src: '離線詞典', ex: P.res ? P.res.text : '', ts: today() }]; S.data.cards['w:' + w] ||= newCard(); };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v); });
document.addEventListener('input', (e) => { const t = e.target; if (t.id === 'ans') { stash(); clearTimeout(t._s); t._s = setTimeout(save, 400); const z = S.data.quiz, l = $('#left'); if (l) { const n = z.ids.filter((x) => !(z.ans[x] || '').trim()).length; l.textContent = n ? `還有 ${n} 題未答` : '全部答完，可以交卷'; } } else if (t.id === 'src') { S.data.draft = t.value; clearTimeout(A._t); A._t = setTimeout(save, 400); } else if (t.id === 'out') { P.edited = t.value; $('#pp').textContent = promptFor(t.value); } else if (t.id === 'reply') { S.data.aiDraft = { pid: P.id, raw: t.value }; clearTimeout(A._t); A._t = setTimeout(save, 400); } });
document.addEventListener('change', async (e) => {
  const t = e.target; if (t.dataset.c === 'mask') { P.mask[+t.dataset.v] = t.checked; P.edited = null; const m = masked(); $('#out').value = m; $('#pp').textContent = promptFor(m); }
  if (t.dataset.c === 'sel') { t.checked ? P.off.delete(t.dataset.v) : P.off.add(t.dataset.v); $('#cnt').textContent = '存入 ' + count(P.rep.data); }
  if (t.id === 'restore' && t.files[0]) { const r = readBackup(await t.files[0].text()); t.value = ''; if (r.error) return ask(h`<h2>無法還原</h2><p>${r.error}</p>`, [['', '知道了']]); const a = await ask(h`<h2>用這個備份取代現在的紀錄？</h2><p>備份裡有 ${r.info}。</p><p>手機裡現在的紀錄會被取代。為了安全，可以先匯出一次備份。</p>`, [['yes', '還原', 'warm'], ['', '取消']]); if (a.v === 'yes') { await restore(r.state); P.res = null; toast('還原完成'); go('home'); } }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.id === 'ans' && e.target.tagName === 'INPUT') { e.preventDefault(); const z = S.data.quiz; if (z.i < z.ids.length - 1) move(1); } });
addEventListener('visibilitychange', () => { if (document.hidden) { stash(); save(); } else if (S.today && S.today !== today()) { S.today = today(); rv.list = null; draw(); } });
// ---- 離線 ----
let waiting = null; const setOff = (s, t) => { off.state = s; off.text = t; document.querySelectorAll('#off').forEach((x) => (x.textContent = t)); };
const askSW = (sw, m) => new Promise((ok) => { const c = new MessageChannel(), t = setTimeout(() => ok(null), 20000); c.port1.onmessage = (e) => { clearTimeout(t); ok(e.data); }; sw.postMessage(m, [c.port2]); });
async function offline() {
  if (!('serviceWorker' in navigator)) return setOff('none', '這個瀏覽器不支援離線功能');
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'progress' && off.state !== 'ready') setOff('loading', `準備離線內容 ${e.data.p}%`); });
  let re = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (re) location.reload(); });
  try {
    const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const had = !!r.active; if (!had) setOff('loading', '準備離線內容…');
    const newer = (w) => { waiting = w; re = true; const b = $('#bar'); b.hidden = false; b.innerHTML = '<span>有新版本，你的進度不會受影響。</span><button data-a="update">更新</button>'; };
    if (r.waiting && navigator.serviceWorker.controller) newer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) newer(w); if (w.state === 'redundant' && !r.active) setOff('error', '離線內容還沒下載完，請連接網絡後再打開一次'); }); });
    if (r.installing && !had) r.installing.addEventListener('statechange', (e) => { if (e.target.state === 'redundant') setOff('error', '離線內容還沒下載完，請連接網絡後再打開一次'); });
    const g = await navigator.serviceWorker.ready, c = await askSW(g.active, { type: 'check' }); setOff(c && c.ok ? 'ready' : 'error', c && c.ok ? '可離線使用' : '離線內容不完整，請連接網絡後再打開一次');
  } catch (e) { setOff('error', navigator.onLine ? '無法啟用離線功能' : '還沒下載離線內容，請先連接網絡'); }
}
await load(); if (!S.data.created) { S.data.created = today(); save(); } S.today = today(); const rg = regrade(); draw(true); if (rg) toast(`已更正 ${rg} 題之前判錯的答案`); offline(); setTimeout(() => engine().catch(() => {}), 1500);
