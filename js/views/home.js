import { h, raw } from '../ui.js'; import { S } from '../store.js'; import { PATCHES } from '../patches.js'; import { PATCHES2 } from '../patches2.js'; import { PATCHES3 } from '../patches3.js'; import { GROUPS, LESSONS, groupOf } from '../../content/groups.js'; import { due, today, diff } from '../srs.js'; import { day, openWrong, activeGroup } from '../learn.js';
export const off = { state: 'checking', text: '正在檢查離線功能…' };
// 哪一幅拼布：0 自動（正在學的那一幅）、1、2、3
const MORE = { 2: ['二', PATCHES2], 3: ['三', PATCHES3] }, SETS = [[1, '基礎'], [2, '三級（上）'], [3, '三級（下）']];
export const view = { n: 0 };
export const showing = () => view.n || (activeGroup() || { set: 3 }).set || 1;
export function cloth() {
  const n = showing(); return n > 1 ? lessonCloth(n) : cloth1();
}
// 每幅縫了多少塊（第一幅另有 7 塊是本來就會的）
const count = (n) => (n > 1 ? [MORE[n][1].filter((p) => S.data.learned[p.id]).length, MORE[n][1].length] : [PATCHES.filter((p) => p.id[0] === 'b' || S.data.sewn[p.id]).length, PATCHES.length]);
const svg = (cnt, inner, n) => raw(`<svg class="cloth" role="img" aria-label="你的第${n}幅拼布，已縫好 ${cnt} 塊" viewBox="0 0 390 446"><defs><pattern id="weave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 .5H4M.5 0V4" stroke="#fffaf0" stroke-width=".7" opacity=".26"/></pattern></defs><rect width="390" height="446" fill="#f7f2e6"/>${inner}</svg>`);
const needleAt = (sw) => { const L = (a, c, w) => `<path d="M${a[0]} ${a[1]}L${a[2]} ${a[3]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; return `<path d="${sw[0]}" fill="none" stroke="#a8324a" stroke-width="1.8" stroke-linecap="round"/>${L(sw[1], '#1d2333', 3.2)}${L(sw[2], '#f7f2e6', 1.2)}`; };
// 第二、三幅：每學完一課縫一塊
function lessonCloth(no) {
  const d = S.data, [cn, list] = MORE[no], next = LESSONS.find((i) => i.group.set === no && !d.learned[i.id]), pc = [], lb = [], open = []; let sew = '', cnt = 0;
  for (const p of list) {
    const on = !!d.learned[p.id], now = !on && next && next.id === p.id; if (on) cnt++;
    if (!on) open.push(`<polygon points="${p.line}" fill="none" stroke="#1d2333" stroke-opacity=".42" stroke-width="1.3" stroke-dasharray="7 5"/>`);
    if (on || now) { pc.push(`<g${d.fresh === p.id ? ' class="new"' : ''}><polygon points="${p.cloth}" fill="${p.fill}" fill-opacity="${on ? 0.93 : 0.3}" style="mix-blend-mode:multiply"/><polygon points="${p.cloth}" fill="url(#weave)"/><polygon points="${p.stitch}" fill="none" stroke="#fffaf0" stroke-opacity=".8" stroke-dasharray="4 3.5"/></g>`); const ink = on ? p.ink : '#1d2333'; lb.push(`<text x="${p.cx}" y="${p.ky}" text-anchor="middle" fill="${ink}" font-size="${p.size}" font-weight="700" lang="ko" style="font-family:var(--ko)">${p.ko}</text><text x="${p.cx}" y="${p.zy}" text-anchor="middle" fill="${ink}" font-size="13">${p.zh}</text>`); }
    if (now) sew = needleAt(p.sew);
  }
  return svg(cnt, open.join('') + pc.join('') + lb.join('') + sew, cn);
}
function cloth1() {
  const d = S.data, act = activeGroup(), is = (p) => p.id[0] === 'b' || d.sewn[p.id], pc = [], lb = [], open = [];
  for (const p of PATCHES) {
    const on = is(p), g = GROUPS.find((x) => x.patch === p.id), n = g ? g.items.filter((i) => d.learned[i.id]).length : 0, part = !on && g && (n || g === act);
    if (!on) open.push(`<polygon points="${p.line}" fill="none" stroke="#1d2333" stroke-opacity=".42" stroke-width="1.3" stroke-dasharray="7 5"/>`);
    if (on || part) pc.push(`<g${d.fresh === p.id ? ' class="new"' : ''}><polygon points="${p.cloth}" fill="${p.fill}" fill-opacity="${on ? 0.93 : 0.3 + (n / g.items.length) * 0.32}" style="mix-blend-mode:multiply"/><polygon points="${p.cloth}" fill="url(#weave)"/><polygon points="${p.stitch}" fill="none" stroke="#fffaf0" stroke-opacity=".8" stroke-dasharray="4 3.5"/></g>`);
    if (p.ko && (on || part)) lb.push(`<text x="${p.cx}" y="${p.ky}" text-anchor="middle" fill="${on ? p.ink : '#1d2333'}" font-size="${p.size}" font-weight="700" lang="ko" style="font-family:var(--ko)">${p.ko}</text><text x="${p.cx}" y="${p.zy}" text-anchor="middle" fill="${on ? p.ink : '#1d2333'}" font-size="13">${!on ? `${g.short || g.zh} ${n}/${g.items.length}` : p.zh}</text>`);
  }
  // 針線位置：每塊布一套，避開中間的文字
  const SEW = { g1: ['M22 236C70 214 96 262 142 244S196 262 214 300', [210, 292, 243, 352], [211.5, 295, 217, 305]], contract: ['M236 216C268 205 318 218 356 206S384 214 380 234', [380, 231, 367, 283], [379.4, 234, 377.2, 243]], rang: ['M106 370C132 362 186 374 214 365S240 372 238 388', [238, 385, 229, 431], [237.4, 388, 235.8, 396]], plan: ['M8 370C34 362 62 374 84 367S98 376 96 390', [96, 387, 88, 428], [95.4, 390, 93.8, 398]], rule: ['M242 312C260 303 286 314 302 305S314 312 312 324', [312, 321, 306, 350], [311.4, 324, 310.2, 331]], time: ['M330 293C346 286 362 294 374 288S386 292 385 302', [385, 300, 380, 326], [384.6, 302, 383.4, 308]], turn: ['M326 373C342 366 360 374 374 368S386 374 385 384', [385, 382, 380, 410], [384.6, 384, 383.4, 390]] };
  const sw = act && !d.sewn[act.patch] && SEW[act.id];
  const cnt = PATCHES.filter(is).length;
  return svg(cnt, open.join('') + pc.join('') + lb.join('') + (sw ? needleAt(sw) : ''), '一');
}
export function nextStep() {
  const d = S.data, t = day(), nx = LESSONS.find((i) => !d.learned[i.id]);
  if (d.quiz) return ['#quiz', '繼續還沒做完的練習']; if (nx && !t.new) return ['#learn-' + nx.id, groupOf(nx.id).items[0].id === nx.id ? (groupOf(nx.id).set > 1 ? `開始${groupOf(nx.id).n}「${groupOf(nx.id).zh}」` : `開始縫「${groupOf(nx.id).zh}」這塊布`) : `今天的新文法：${nx.name}`];
  if (!t.practice) return ['#practice', '去做今天的練習']; if (!t.review) return ['#review', '去複習和改錯']; return ['#grammar', '今天都縫完了！想多看一點嗎？'];
}
export function home() {
  const d = S.data, t = day(), nDue = due(d.cards).length, nW = openWrong().length, [to, txt] = nextStep(), first = !Object.keys(d.learned).length, act = to.startsWith('#learn') && activeGroup();
  const need = !first && (!d.lastBackup || diff(d.lastBackup, today()) >= 14);
  return h`${cloth()}<div class="title"><div><h1 lang="ko">오늘의 조각</h1><p>今天的布片，一共 60 分鐘</p></div><p class="sm" id="off" role="status">${off.text}</p></div>
<div class="tasks"><a href="${to.startsWith('#learn') ? to : '#grammar'}"><b>25<i>分</i></b><span>新文法</span><em>${t.new ? '縫好了' : ''}</em></a><a href="#practice"><b>15<i>分</i></b><span>練習</span><em>${t.practice ? '縫好了' : ''}</em></a><a href="#review"><b>20<i>分</i></b><span>複習改錯</span><em>${t.review ? '縫好了' : nDue + nW ? `${nDue + nW} 項待複習` : ''}</em></a></div>
<a class="btn main" href="${to}">${txt}</a>
${act ? h`<button class="btn" data-a="quiz" data-v="skip,8,${act.id}">這組已經會了？做跳級測驗</button>` : ''}
<div class="quilts" role="group" aria-label="選擇拼布">${SETS.map(([n, t]) => { const [a, b] = count(n); return h`<button data-a="cloth" data-v="${n}" aria-pressed="${n === showing()}"><b>第${'一二三'[n - 1]}幅</b><span>${t}</span><i>${a}／${b}</i></button>`; })}</div>
${!matchMedia('(display-mode: standalone)').matches && !navigator.standalone ? h`<p class="sm gap">還沒加到主畫面？<a href="#install">看看怎樣加</a>。加了之後才開始使用，紀錄會更安全。</p>` : ''}
${need ? h`<p class="sm gap">${d.lastBackup ? '你很久沒有備份了。' : '你還沒有備份過。'}<a href="#records">去備份</a></p>` : ''}`;
}
