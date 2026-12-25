import { attach, chain, spec, dec, com, ruleText, batchim } from './conj.js';
export const norm = (s) => (s || '').normalize('NFC').replace(/[\s.,!?~'"“”‘’「」（）()\-–·。，！？、]/g, '');
const typeNorm = (s) => (s || '').normalize('NFC').replace(/[\s\-~～–]/g, '').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/[／,，、·・]/g, '/');
export const checkType = (item, given) => { const g = typeNorm(given); return !!g && item.type.some((t) => typeNorm(t) === g); };
export function check(q, given) {
  if (q.type === 'choice') return { ok: given === q.a, why: q.why };
  if (q.type === 'type') return { ok: checkType(q, given), why: q.why || '' };
  if (q.type === 'k2z' || q.type === 'z2k') return { self: true, same: q.type === 'z2k' && q.ref.some((r) => norm(r) === norm(given)) };
  const g = norm(given), hit = q.a.find((a) => norm(a) === g) || (q.full && q.a.find((a) => norm(q.full + a) === g)) || (q.type === 'fill' && q.q.includes('(') && q.a.find((a) => norm(q.q.replace(/\(　+\)/, a).replace(/（.*?）/g, '')) === g));
  if (q.type === 'base' && !hit && q.a.some((a) => norm(a) === g + '다')) return { ok: true, why: rule(q), note: `正確！原型記得加上 다：${q.a[0]}` };
  if (hit && q.type === 'conj' && /^c-/.test(q.g) && hit !== q.a[0]) return { ok: true, why: rule(q), note: `這是書面寫法，也正確。聊天時會縮寫成 ${q.a[0]}。` };
  if (hit) { const sp = given.trim().replace(/[.!?。！？]+$/, '').replace(/\s+/g, ' '); return { ok: true, why: q.why || rule(q), note: sp !== hit && norm(sp) === norm(hit) && /\s/.test(hit + sp) && q.type !== 'fix' ? `正確！請留意空格：${hit}` : '' }; }
  return { ok: false, why: q.why || rule(q), tip: diagnose(q, given) };
}
export const rule = (q) => (q.rule ? ruleText(q.rule) : q.st ? (batchim(q.st) ? '有收音，按規則直接接上去。' : '沒有特別變化，直接接上去。') : '');
// 推測錯在哪裡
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
