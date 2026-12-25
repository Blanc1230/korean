import { attach, chain, spec, dec, com, ruleText, batchim } from './conj.js'; import { ALT } from '../content/alts.js';
export const norm = (s) => (s || '').normalize('NFC').replace(/[\s.,!?~'"“”‘’「」（）()\-–·。，！？、]/g, '');
const typeNorm = (s) => (s || '').normalize('NFC').replace(/[\s\-~～–]/g, '').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/[／,，、·・]/g, '/');
export const checkType = (item, given) => { const g = typeNorm(given); return !!g && item.type.some((t) => typeNorm(t) === g); };
// ---- 寬鬆比對：寫法不同，但同樣正確 ----
// 縮寫或不縮寫都常見的組合，統一成縮寫。오아 本身是錯的；배우어、마시어 雖然拼寫法容許，
// 但沒有人這樣說，而且「母音縮寫」正是要練的，所以都不放寬。
const VJ = { 'ㅗㅏ': 'ㅘ', 'ㅜㅓ': 'ㅝ', 'ㅚㅓ': 'ㅙ', 'ㅐㅓ': 'ㅐ', 'ㅔㅓ': 'ㅔ' };
const shrink = (s) => { let o = ''; for (const ch of s) { const d = dec(ch), p = o && dec(o[o.length - 1]), v = d && p && !p[2] && d[0] === 'ㅇ' && p[0] !== 'ㅇ' && VJ[p[1] + d[1]]; o = v ? o.slice(0, -1) + com(p[0], v, d[2]) : o + ch; } return o; };
export function lax(s, fix) {
  s = shrink(norm(s).replace(/하여/g, '해').replace(/하였/g, '했').replace(/놓아/g, '놔').replace(/놓았/g, '놨')).replace(/거같/g, '것같').replace(/재밌/g, '재미있');
  if (!fix) return s; s = s.replace(/니까/g, '니').replace(/(해요|합니다)$/, '하@').replace(/(돼요|됩니다)$/, '되@').replace(/(이에요|예요|입니다)$/, '이@');
  // 먹어요＝먹습니다。갔아요、맛있아요 這種母音錯的不處理
  const m = s.match(/^(.*[가-힣])(아요|어요|습니다)$/), b = m && batchim(m[1]); if (!b || b === 'ㄹ') return s;
  const v = dec(m[1][m[1].length - 1])[1], ok = 'ㅏㅗㅑ'.includes(v) && b !== 'ㅆ' ? '아요' : '어요'; return m[2] === '습니다' || m[2] === ok ? m[1] + '@' : s;
}
// 口語可以省略的 을／를：옷을 사요 → 옷 사요（먹을 때 這種不是賓語，不處理）
const BOUND = /^(때|거|것|걸|게|수|줄|만|뻔|테|까|정도|뿐|텐|사람|생각|예정|계획|시간|필요|적)/;
export const objs = (a) => { const w = a.replace(/[.,!?]/g, '').split(' '); return w.map((x, i) => (x.length > 1 && /[을를]$/.test(x) && !!batchim(x.slice(0, -1)) === x.endsWith('을') && w[i + 1] && !BOUND.test(w[i + 1]) ? i : -1)).filter((i) => i >= 0); };
const drops = (a) => { let out = [a]; for (const i of objs(a)) out = out.flatMap((s) => [s, s.split(' ').map((x, k) => (k === i ? x.replace(/[을를](?=[.,!?]*$)/, '') : x)).join(' ')]); return out; };
function also(q, given) {
  if (!/^(fix|fill|conj)$/.test(q.type) || !norm(given)) return null; const fix = q.type === 'fix', L = (s) => lax(s, fix), g = L(given), blank = (a) => (q.type === 'fill' ? [a, q.q.replace(/\(　+\)/, a).replace(/（.*?）/g, '')] : fix ? drops(a) : [a]), has = (l) => l.some((a) => blank(a).some((v) => L(v) === g));
  if (fix && L(q.q) === g) return null; // 原本的錯句，不可以因為寬鬆而過關
  const drill = /^c-/.test(q.g) && !fix; // 母音縮寫專練：「還沒縮寫」正是要練的，不放寬
  if (!drill && has(q.a)) return `這樣寫也正確。也可以寫：${q.a[0]}`;
  if (drill) return (ALT[q.id] || []).some((a) => norm(a) === norm(given)) ? `這是書面寫法，也正確。聊天時會縮寫成 ${q.a[0]}。` : null;
  return has(ALT[q.id] || []) ? `這樣${fix ? '改' : '寫'}也正確！這一題主要想練的是：${q.a[0]}` : null;
}
export function check(q, given) {
  if (q.type === 'choice') return { ok: given === q.a, why: q.why };
  if (q.type === 'type') return { ok: checkType(q, given), why: q.why || '' };
  if (q.type === 'k2z' || q.type === 'z2k') return { self: true, same: q.type === 'z2k' && !!norm(given) && q.ref.some((r) => lax(r, true) === lax(given, true)) };
  const g = norm(given), hit = q.a.find((a) => norm(a) === g) || (q.full && q.a.find((a) => norm(q.full + a) === g)) || (q.type === 'fill' && q.q.includes('(') && q.a.find((a) => norm(q.q.replace(/\(　+\)/, a).replace(/（.*?）/g, '')) === g));
  if (q.type === 'base' && !hit && q.a.some((a) => norm(a) === g + '다')) return { ok: true, why: rule(q), note: `正確！原型記得加上 다：${q.a[0]}` };
  if (hit && q.type === 'conj' && /^c-/.test(q.g) && hit !== q.a[0]) return { ok: true, why: rule(q), note: `這是書面寫法，也正確。聊天時會縮寫成 ${q.a[0]}。` };
  if (hit) { const sp = given.trim().replace(/[.!?。！？]+$/, '').replace(/\s+/g, ' '); return { ok: true, why: q.why || rule(q), note: sp !== hit && norm(sp) === norm(hit) && /\s/.test(hit + sp) && q.type !== 'fix' ? `正確！請留意空格：${hit}` : '' }; }
  const other = also(q, given); if (other) return { ok: true, why: q.why || rule(q), note: other };
  return { ok: false, why: q.why || rule(q), tip: diagnose(q, given) };
}
export const rule = (q) => (q.rule ? ruleText(q.rule) : q.st ? (batchim(q.st) ? '有收音，按規則直接接上去。' : '沒有特別變化，直接接上去。') : '');
// 推測錯在哪裏
export function diagnose(q, given) {
  const g = norm(given); if (!g) return ''; if (q.type === 'base') return /다$/.test(g) ? '想一想縮寫之前，語幹最後是什麼母音。' : '原型以 다 結尾。';
  if (/[았었였겠했갔왔]\S*(느라|는바람|어서|아서)/.test(g)) return '前面加了過去式（았/었）。這個文法前面不用加。';
  if (/[가-힣]바람$/.test(g) && q.g === 'baram') return '少了 에：-는 바람에。';
  if (q.st) {
    const ends = q.end.split('+'), st = q.st, un = [];
    const raw = (e) => { const s = spec(e); return s.k === 'A' ? ['아', '어', '여'].map((x) => { const d = dec(x); return com(d[0], d[1], s.coda) + s.t; }) : s.k === 'U' ? ['으' + s.t, s.t] : [e]; };
    let forms = [st]; for (const e of ends) forms = forms.flatMap((f) => raw(e).map((r) => f + r));
    const tail = q.g === 'baram' ? '바람에' : norm(q.tail || '');
    if (q.cls && q.cls !== '여' && (norm(chain(st, '', ends).text + tail) === g || forms.some((f) => f + tail === g))) return `「${st}다」是不規則變化，不能直接接上去。`;
    if (batchim(st) === 'ㄹ' && g.startsWith(st)) return '語幹的 ㄹ 還沒脫落。';
    if (forms.some((f) => f + tail === g)) return q.rule && /→|脫落/.test(q.rule) ? '還沒縮寫。' : '아／어 或 으 選錯了，看看語幹最後的母音和收音。';
    if (g.startsWith(norm(st).slice(0, 1))) return '看看接續規則：有沒有收音、最後的母音是什麼。';
  }
  if (q.g === 'rang') return '看看前面的詞有沒有收音。';
  return '';
}
