import { h, mix, raw } from '../ui.js'; import { S } from '../store.js'; import { GROUPS, LESSONS, BASE, CARD_LESSON } from '../../content/groups.js'; import { groupDone, topikReady, topikOpen, stat, activeGroup } from '../learn.js'; import { cardById } from '../../content/minicards.js';
export const example = (e) => h`<div class="ex"><p class="sm">${e.who}</p><p lang="ko">${e.ko}</p><p>${e.zh}</p><details><summary>逐個詞拆開看</summary><dl class="gl">${e.words.map(([k, z]) => h`<dt lang="ko">${k}</dt><dd>${mix(z)}</dd>`)}</dl></details></div>`;
const N4 = ['', '一', '兩', '三', '四', '五', '六'];
// 每組可以收合：預設打開正在學的一組，和剛剛看過的一組
let last = '';
const SETS = [[1, '第一幅拼布：基礎', '第一至第七組。已經會的，可以做跳級測驗，答對八成就算學完。'], [2, '第二幅拼布：三級（上）', '第八至第十一組，TOPIK II 三級程度。想挑戰，可以不等第一幅完成，直接開始。'], [3, '第三幅拼布：三級（下）', '第十二至第十五組，同樣是三級程度，重點是時間點、聊天語氣和心情。']];
function group(g) {
  const d = S.data, all = groupDone(g), tk = topikReady(g), n = N4[g.items.length], got = g.items.filter((i) => d.learned[i.id]).length, act = activeGroup();
  return h`<details class="grp" ${raw(g.id === last || g === act ? 'open' : '')}><summary><span class="gh"><span>${g.n}：${g.title}</span><span class="tag ${all ? 'ok' : ''}">${got}／${g.items.length}</span></span></summary><p>${mix(g.intro)}</p>
<div class="list">${g.items.map((i) => h`<a href="#learn-${i.id}"><span><span class="ko" lang="ko">${i.name}</span><small>${mix(i.zh)}</small></span><span class="tag ${d.learned[i.id] ? 'ok' : ''}">${d.learned[i.id] ? '已學' : '還沒學'}</span></a>`)}</div>
<div class="gap"><a class="btn" href="#compare-${g.id}">${n}個放在一起比較</a>${all ? h`<button class="btn warm" data-a="docx" data-v="${g.id}">匯出 Word 筆記</button>` : h`<button class="btn" data-a="quiz" data-v="skip,8,${g.id}">已經會了？做跳級測驗</button><p class="sm">學完${n}個，就可以匯出 Word 筆記。</p>`}</div>
${tk ? '' : h`<details><summary>怎樣解鎖這組的仿 TOPIK 題</summary><p class="sm">全部學完，而且每個答對 3 題就會解鎖。</p><ul class="pts sm">${g.items.map((i) => h`<li><span lang="ko">${i.name}</span>：${d.learned[i.id] ? `答對 ${Math.min(3, stat(i.id).ok)}／3` : '還沒學'}</li>`)}</ul></details>`}</details>`;
}
export function grammar() {
  return h`<h1>文法</h1><p>按一下組名，就可以打開或收起。</p>${SETS.map(([no, t, p]) => h`<div class="band"><h2>${t}</h2><p>${p}</p></div>${GROUPS.filter((g) => (g.set || 1) === no).map(group)}`)}
${topikOpen() ? h`<h2>仿 TOPIK 練習</h2><p>題目是自己編寫的仿真題，不是真題。</p><button class="btn warm" data-a="quiz" data-v="topik,10">做 10 題</button>` : ''}
<h2>專項練習</h2><div class="list"><button data-a="quiz" data-v="contract,10"><span><span class="ko" lang="ko">기다리다 → 기다려</span><small>母音縮寫</small></span><span class="tag">10 題</span></button><button data-a="quiz" data-v="rang,10"><span><span class="ko" lang="ko">랑／와／과</span><small>和…一起</small></span><span class="tag">10 題</span></button></div>
<h2>你已經會的</h2>${BASE.map((b) => h`<details class="ex"><summary><span lang="ko">${b.name}</span>　${b.ask}</summary><p lang="ko">${b.ex[0]}</p><p>${b.ex[1]}</p></details>`)}
<p class="sm gap">一共十五組，三幅拼布。</p>`;
}
const sewn = ([a, b, c]) => h`<div class="sew"><span class="cl v"><b lang="ko">${a}</b><i>語幹</i></span><span class="cl e"><b lang="ko">${b}</b><i>詞尾</i></span><span aria-hidden="true">→</span><span class="cl x"><b lang="ko">${c}</b><i>縫好</i></span></div>`;
export function learn(id) {
  const i = LESSONS.find((x) => x.id === id); if (!i) return h`<p>找不到這個文法。</p><a class="btn" href="#grammar">返回文法</a>`; const done = S.data.learned[id], form = i.group.kind === 'form'; last = i.group.id;
  return h`<a class="back" href="#grammar">返回文法</a><h1 class="big" lang="ko" ${form ? raw('style="font-size:33px"') : ''}>${i.name}</h1><p style="font-size:20px">${mix(i.zh)}</p>
<section class="band"><h2>${form ? '為什麼會這樣縮' : '母語者的感覺'}</h2><p class="feel">${mix(i.feel)}</p>${i.sew ? i.sew.map(sewn) : ''}</section>
<h2>${form ? '縫法' : '怎樣接上去'}</h2><table>${i.rules.map(([a, b, c]) => h`<tr><th>${mix(a)}</th><td>${mix(b)}<br><span lang="ko">${c}</span></td></tr>`)}</table>
<h2>要留意</h2><ul class="pts">${i.limits.map((t) => h`<li>${mix(t)}</li>`)}</ul>
<h2>什麼時候用、對誰用</h2><p>${mix(i.scene)}</p><p>${mix(i.polite)}</p>
<h2>很多人會錯</h2>${i.wrong.map(([w, r, y]) => h`<div class="ex"><p><span class="no">錯</span>　<s lang="ko">${w}</s></p><p>對　<b lang="ko">${r}</b></p><p class="sm">${mix(y)}</p></div>`)}
<h2>例句</h2>${i.ex.map(example)}
<div class="gap"><button class="btn main" data-a="learned" data-v="${id}">${done ? '再試 5 題' : '學完了，馬上試 5 題'}</button><a class="btn" href="#compare-${i.group.id}">和同組的一起比較</a></div>`;
}
export function compare(id) {
  const g = GROUPS.find((x) => x.id === id) || GROUPS[0], c = g.compare; last = g.id;
  return h`<a class="back" href="#grammar">返回文法</a><h1>${c.title}</h1><div class="scroll gap" tabindex="0"><table class="cmp" ${c.cols.length < 4 ? raw('style="width:100%"') : ''}><tr><th>${c.head || ''}</th>${c.cols.map((x) => h`<th>${mix(x)}</th>`)}</tr>${c.rows.map(([a, ...r]) => h`<tr><th>${mix(a)}</th>${r.map((x) => h`<td>${mix(x)}</td>`)}</tr>`)}</table></div>${c.cols.length < 4 ? '' : h`<p class="sm">向左滑動，看後面的內容。</p>`}
<h2>${g.pickTitle}</h2>${g.pick.map(([q, a]) => h`<div class="ex"><p>${mix(q)}</p><p style="font-size:20px">${mix(a)}</p></div>`)}
<h2>${g.sameTitle}</h2><dl class="gl">${g.same.map(([a, b]) => h`<dt>${a}</dt><dd>${mix(b)}</dd>`)}</dl>`;
}
export const mini = (id) => { const c = cardById[id]; return c && h`<div class="gc"><h3>文法卡：<span lang="ko">${c.name}</span>　${c.zh}</h3><p><b>怎樣接：</b>${mix(c.rule)}</p><p><b>什麼時候用：</b>${mix(c.use)}</p><p><b>敬語／半語：</b>${mix(c.polite)}</p><p lang="ko">${c.ex[0]}</p><p>${c.ex[1]}</p>${CARD_LESSON[id] ? h`<a href="#learn-${CARD_LESSON[id]}">看完整教學</a>` : ''}</div>`; };
