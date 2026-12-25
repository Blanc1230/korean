// 離線逐詞拆解。原則：把分詞結果重新組合，能組回原文才可以稱為「確定」。
import { attach, spec, batchim, dec, com, chain, copula, ruleText, isHangul } from './conj.js';
import { WORDS, JOSA, ENDS, COLLOC, jamoZh, COUNT, isNum, SHORT } from '../content/words.js';
import { CARDS } from '../content/minicards.js';

const VERB = new Set(['VV', 'VA', 'VX', 'VCN', 'XSV', 'XSA', 'VCP']);
const isN = (p) => /^(NN|NP|NR|XR|XPN|XSN|SL|SN|SH)/.test(p), isJ = (p) => p[0] === 'J', isE = (p) => p[0] === 'E';
const DPOS = { NNG: 'NBR', NNP: 'N', NNB: 'BN', NP: 'P', NR: 'R', XR: 'NDX', XPN: 'X', XSN: 'X', VV: 'V', VA: 'A', VX: 'WYV', VCN: 'A', MAG: 'D', MAJ: 'D', MM: 'MR', IC: 'I', NRX: 'RNB' };
export const POSZH = { N: '名詞', V: '動詞', A: '形容詞', D: '副詞', M: '冠形詞', X: '接詞', B: '依存名詞', I: '感嘆詞', P: '代名詞', R: '數詞', W: '補助動詞', Y: '補助形容詞', C: '是', E: '詞尾', J: '助詞' };
export const STATUS = { sure: '確定', maybe: '可能', unknown: '不認識' };
const LEM = { 내: '나', 제: '저', 네: '너', 니: '너', 전: '저', 난: '나' };

// ---- 重新組合 ----
const add = (s, text, role) => ({ ...s, text: s.text + text, roles: [...s.roles, ...Array(text.length).fill(role)] });
function synth(toks, dict) {
  let st = [{ text: '', roles: [], v: null, rules: [] }];
  const closeV = (s) => (s.v ? { ...s, text: s.text + s.v.text, roles: [...s.roles, ...s.v.own.map((o) => (o === 's' ? s.v.role : o))], v: null } : s);
  for (let i = 0; i < toks.length; i++) {
    const { text, pos } = toks[i], next = [];
    for (let s of st) {
      if (VERB.has(pos)) {
        s = closeV(s);
        if (pos === 'VCP') { next.push({ ...s, v: { text: '이', own: ['e'], cls: 'C', role: 'e' } }); next.push({ ...s, v: { text: '', own: [], cls: 'C0', role: 'e' } }); continue; }
        const lem = pos === 'XSV' || pos === 'XSA' ? lemmaOf(toks, i) : text;
        const cs = new Set(text.endsWith('하') ? ['여'] : [...dict.classes(lem), ...dict.classes(text)]);
        for (const cls of cs) next.push({ ...s, v: { text, own: Array(text.length).fill('s'), cls, role: 'v' } });
      } else if (isE(pos) && s.v) {
        const v = s.v;
        if (v.cls === 'C0') { // 이 已縮寫
          const p = s.text[s.text.length - 1], sp = spec(text);
          if (/^[에예]요/.test(text)) next.push({ ...s, v: { text: '예요', own: ['e', 'e'], cls: '', role: 'e' }, rules: [...s.rules, '이에요→예요'] }, { ...s, v: { text: '에요', own: ['e', 'e'], cls: '', role: 'e' }, rules: [...s.rules, '에요＊'] });
          else if (sp.k === 'A' && sp.coda === 'ㅆ') next.push({ ...s, v: { text: '였', own: ['e'], cls: '', role: 'e' }, rules: [...s.rules, '이＋었→였'] });
          else if (sp.k === 'U' && sp.coda && p && !batchim(p)) { const r = attach(p, '', sp, ['s']); next.push({ ...s, text: s.text.slice(0, -1) + r.text, roles: [...s.roles.slice(0, -1), 'x', ...Array(r.text.length - 1).fill('e')], v: { text: '', own: [], cls: 'C0', role: 'e' } }); }
          else if (sp.k === 'S' && text[0] === 'ㅂ' && p && !batchim(p)) { const r = attach(p, '', sp, ['s']); next.push({ ...s, text: s.text.slice(0, -1) + r.text, roles: [...s.roles.slice(0, -1), 'x', ...Array(r.text.length - 1).fill('e')], v: { text: '', own: [], cls: 'C0', role: 'e' } }); }
          else next.push({ ...s, v: { text, own: Array(text.length).fill('e'), cls: '', role: 'e' } });
          continue;
        }
        if (v.cls === 'C' && /^[에예]요/.test(text)) { next.push({ ...s, v: { text: '이에요', own: ['e', 'e', 'e'], cls: '', role: 'e' } }); continue; }
        if (/시$/.test(v.text) && v.own[v.own.length - 1] === 'e' && /^[어아]요/.test(text)) { next.push({ ...s, v: { ...v, text: v.text.slice(0, -1) + '세' + text.slice(1), own: [...v.own, 'e'] }, rules: [...s.rules, '시＋어요→세요'] }); }
        const r = attach(v.text, v.cls === 'C' ? '' : v.cls, spec(text), v.own);
        next.push({ ...s, v: { text: r.text, own: r.owner, cls: '', role: v.role }, rules: r.rule ? [...s.rules, r.rule] : s.rules });
        if (r.alt) next.push({ ...s, v: { text: r.alt, own: [...v.own, ...Array(Math.max(0, r.alt.length - v.own.length)).fill('e')].slice(0, r.alt.length), cls: '', role: v.role }, rules: s.rules });
        // 口語／書寫：按字面直接接
        if (v.text === '말' && /^(아|어)(요?)$/.test(text)) next.push({ ...s, v: { text: '마' + text.slice(1), own: ['x', ...(text.length > 1 ? ['e'] : [])], cls: '', role: v.role }, rules: [...s.rules, '말＋아→마'] });
        if (r.text !== v.text + text && !/^[ㄱ-ㅎ]/.test(text) && !(/^[으은을음]/.test(text) && !batchim(v.text))) next.push({ ...s, v: { text: v.text + text, own: [...v.own, ...Array(text.length).fill('e')], cls: '', role: v.role } });
      } else {
        s = closeV(s);
        const gen = { 나: '내', 저: '제', 너: '네' }[s.text];
        if (text === '의' && pos === 'JKG' && gen) next.push({ ...s, text: gen, roles: ['x'], rules: [...s.rules, s.text + '＋의→' + gen] });
        if (text === '가' && s.text === '누구') next.push({ ...s, text: '누가', roles: ['n', 'j'], rules: [...s.rules, '누구＋가→누가'] });
        if (text === '이' && pos === 'JKS' && /[거것]$/.test(s.text)) next.push({ ...s, text: s.text.slice(0, -1) + '게', roles: [...s.roles.slice(0, -1), 'x'], rules: [...s.rules, '것이→게'] });
        const role = isN(pos) ? 'n' : isJ(pos) ? 'j' : isE(pos) ? 'e' : 'o';
        if (/^[ㄱ-ㅎ]$/.test(text) && s.text && !batchim(s.text)) { // 난、뭘、이건
          const p = s.text[s.text.length - 1], r = attach(p, '', { k: 'U', coda: text, t: '' }, ['s']);
          next.push({ ...s, text: s.text.slice(0, -1) + r.text, roles: [...s.roles.slice(0, -1), 'x'], rules: [...s.rules, '收音' + text] });
        } else next.push(add(s, text, role));
      }
    }
    const seen = new Set(); st = next.filter((s) => { const k = s.text + '|' + (s.v ? s.v.text + s.v.cls + s.v.own.join('') : ''); return seen.has(k) ? false : seen.add(k); }).slice(0, 60);
  }
  return st.map(closeV);
}
function lemmaOf(toks, i) { let s = toks[i].text; for (let k = i - 1; k >= 0 && /^(NNG|XR|XPN|MAG|NNP)$/.test(toks[k].pos); k--) s = toks[k].text + s; return s; }
const pieces = (text, roles) => { const out = []; [...text].forEach((c, i) => { const p = out[out.length - 1]; if (p && p.role === roles[i] && roles[i] !== 'x') p.t += c; else out.push({ t: c, role: roles[i] }); }); return out; };

// ---- 其他可能的拆法 ----
const FIN = ['아', '아요', '아서', '아도', '아야', '으니까', '으면', '으면서', '으려고', '으러', '은', '을', '을게', '을게요', '을까', '을까요', '을래', '을래요', '으세요', '습니다', 'ㅂ니다', '고', '지만', '는', '는데', '은데', '네', '네요', '지', '지요', '죠', '기', '게', '자', '니', '나', '나요', '거든', '거든요', '잖아', '잖아요', '느라고', '다가', '다', 'ㄴ다', '는다', '던', '던데', '는지', '구나', '고파', '고파요', '자마자', '더라고', '더라고요', '더라', 'ㄹ걸', 'ㄹ수록', '으라고', '자고', '냐고', '다고', 'ㄴ다고', '는다고'];
const COMBO = [[], ['았'], ['겠']].flatMap((p) => FIN.map((f) => [...p, f]));
function altVerbs(core, dict, combo = COMBO) {
  const out = new Map();
  for (let k = 0; k < core.length; k++) {
    if (!isHangul(core[k])) break; const on = Math.floor((core.charCodeAt(k) - 0xac00) / 588);
    for (const { st, cls } of dict.bucket(core.slice(0, k), on)) {
      if (st.length > core.length || out.has(st)) continue;
      const a = dec(core[k])[1], b = dec(st[st.length - 1])[1];
      for (const c of combo) { if (st.length + c.length - 1 > core.length + 1) continue; const r = chain(st, cls, c); if (r.text === core) { out.set(st, { st, cls, ends: c }); break; } }
    }
  }
  return [...out.values()];
}

const dict0 = (p) => p.dict;
// 修正分詞工具常見的錯誤
function prep(T, core, prev, next, dict) {
  T = T.map((t) => ({ ...t }));
  const last = prev && prev.toks[prev.toks.length - 1];
  // 「자기 전에」的 자기 是 자다＋기；「두 시니까」的 시 是量詞
  if (/기$/.test(core) && core.length > 1 && next && next.toks[0] && next.toks[0].text === '전' && !VERB.has((T[0] || {}).pos)) { const a = altVerbs(core, dict).find((x) => x.ends.length === 1 && x.ends[0] === '기'); if (a) T = [{ text: a.st, pos: 'VV' }, { text: '기', pos: 'ETN' }]; }
  if (core === '두' && next && COUNT[(next.core || '').slice(0, 1)]) T = [{ text: '두', pos: 'MM' }];
  if (/^시[니인이였지라]/.test(core) && prev && isNum({ text: prev.core }) && !(T[1] && T[1].pos === 'VCP')) T = [{ text: '시', pos: 'NNB' }, { text: '이', pos: 'VCP' }, ...(/니까$/.test(core) ? [{ text: '니까', pos: 'EC' }] : T.filter((x) => isE(x.pos) && x.text !== '시'))];
  T.forEach((t, i) => { if (t.text === '들' && t.pos === 'VV' && /^(세요|시|십시오)$/.test((T[i + 1] || {}).text || '')) t.zh = '吃、喝（敬語）'; });
  // 三級文法：살게 되다、-ㄹ 테니까、-는 편이다、-ㄹ 만하다、-아/어 보이다、들을수록
  if (/게$/.test(core) && core.length > 1 && T.length === 2 && /게$/.test(T[1].text) && next && next.toks[0] && next.toks[0].text === '되' && dict.has(core.slice(0, -1) + '다', 'VA')) T = [{ text: core.slice(0, -1), pos: 'VV' }, { text: '게', pos: 'EC' }];
  const L = last || {}, fut = L.pos === 'ETM' && /^(ㄹ|을)$/.test(L.text);
  if (fut && /^테니/.test(core)) T = [{ text: core, pos: 'EC' }];
  if (fut && T[0] && T[0].text === '만' && T[1] && T[1].text === '하') T = [{ text: '만하', pos: 'VX', zh: '值得、還可以（-ㄹ 만하다）' }, ...T.slice(2)];
  if (L.pos === 'ETM' && T[0] && T[0].text === '편' && T[1] && T[1].pos === 'VCP') T[0] = { ...T[0], zh: '算是（-는 편이다）', tag: '名詞' };
  if (/^(아|어|여)$/.test(L.text || '') && isE(L.pos) && T[0] && T[0].text === '보이') T[0] = { ...T[0], pos: 'VX', zh: '看起來（-아/어 보이다）' };
  T.forEach((t, i) => { const n = T[i + 1], p = T[i - 1]; const D = { 들: '듣', 걸: '걷', 물: '묻', 깨달: '깨닫' }; if (D[t.text] && t.pos === 'VV' && n && /^(을|은|으)/.test(n.text)) t.text = D[t.text]; if (t.text === '라고' && p && /^V[VAX]$/.test(p.pos)) t.zh = '引述「叫人…」'; });
  // 詞典沒有的語幹（만드、도우）：用變形規則找回 만들다、돕다
  if (/수록$|[냐자라다]고$|려고$/.test(core) && T.length > 1 && !(L.pos === 'ETM') && (T[0].pos !== 'VV' || !dict.has(T[0].text + '다', 'VA')) && !dict.get(T[0].text).some((e) => 'NPR'.includes(e.pos) && e.lv <= 2)) { const a = altVerbs(core, dict)[0]; if (a) T = [{ text: a.st, pos: 'VV' }, ...a.ends.map((e) => ({ text: e, pos: 'EC' }))]; }
  if (/려고$/.test(core) && T.some((x) => x.pos === 'VCP')) { const a = altVerbs(core, dict)[0]; if (a) T = [{ text: a.st, pos: 'VV' }, { text: '으려고', pos: 'EC' }]; }
  // 名字後面加了 이：수진이의 → 수진 + 이 + 의
  if (T[0] && T[0].pos === 'NNP' && T.length === 2 && /^이(의|가|는|를|도|랑|만|한테|에게|하고)$/.test(T[1].text)) T = [T[0], { text: '이', pos: 'XSN' }, { text: T[1].text.slice(1), pos: 'JX' }];
  const nc = (next && next.core) || '';
  if (T[0] && T[0].pos === 'NNP' && T[1] && T[1].text === '이' && !isJ(T[1].pos) && T[2] && isJ(T[2].pos)) T[1] = { ...T[1], pos: 'XSN', zh: '名字後面的 이，語氣親切', tag: '詞尾' };
  if (core === '나' && T[0] && T[0].pos === 'VV' && /^(줘|주[세시]|봤|보[고면이])/.test(nc)) T = [{ text: '나', pos: 'NP' }];
  if (/^달라/.test(core) && /^(아|어|여)$/.test(L.text || '') && T[0] && /^달$/.test(T[0].text)) T[0] = { ...T[0], pos: 'VX', zh: '請（人）幫我…（-아/어 달라고 하다）' };
  // 자나 봐、칠 줄 알다、말걸 그랬어요
  if (/나$/.test(core) && core.length > 1 && /^(봐|보[다네니지]|봅|봤)/.test(nc) && !(T[0] && T[0].pos === 'VV' && T[0].text + '나' === core)) { const a = altVerbs(core, dict).find((v) => v.ends[v.ends.length - 1] === '나' && v.st + '나' === core) || altVerbs(core, dict).find((v) => v.ends[v.ends.length - 1] === '나'); if (a) T = [{ text: a.st, pos: 'VV' }, ...a.ends.map((x) => ({ text: x, pos: 'EC' }))]; }
  if (T.length === 1 && !VERB.has((T[0] || {}).pos) && /^(줄|뻔[하했할한해]|수밖에)/.test(nc)) { const a = altVerbs(core, dict).find((x) => x.ends.length === 1 && x.ends[0] === '을'); if (a) T = [{ text: a.st, pos: 'VV' }, { text: 'ㄹ', pos: 'ETM' }]; }
  // 자 버렸어요、끝내 버렸어요：語幹＋아/어 已經縮寫，看起來像名詞
  if (T.length === 1 && !VERB.has((T[0] || {}).pos) && /^(버[리렸려릴린]|놓|놨|놔|뒀|두[었어세고])/.test(nc)) { const a = altVerbs(core, dict, [['아']])[0]; if (a) T = [{ text: a.st, pos: 'VV', fix: 1 }, { text: '아', pos: 'EC' }]; }
  if (/[가-힣]가$/.test(core) && /^(봐|봅|봤|보[다네니지])/.test(nc) && !T.some((x) => VERB.has(x.pos))) { const a = altVerbs(core, dict, [['ㄴ가']])[0]; if (a) T = [{ text: a.st, pos: 'VA' }, { text: 'ㄴ가', pos: 'EF' }]; }
  if (/^[뻔척체][하해했할한합]/.test(core) && L.pos === 'ETM' && !(T[1] && T[1].text === '하')) { const c = COMBO.find((x) => chain(core[0] + '하', '여', x).text === core); if (c) T = [{ text: core[0], pos: 'NNB' }, { text: '하', pos: 'XSV' }, ...c.map((x) => ({ text: x, pos: 'EC' }))]; }
  // 보네요、배우네요：동사也可以直接接這些詞尾
  if (/(네요?|잖아요?|거든요?|더라고요?|더라)$/.test(core) && T.length > 1 && !VERB.has(T[0].pos) && !T.some((x) => x.pos === 'VCP' || VERB.has(x.pos))) { const a = altVerbs(core, dict).find((x) => core.startsWith(x.st)); if (a) { const noun = T[0].text === a.st && dict.get(a.st).some((x) => x.pos === 'N' && x.lv <= 2); T = [{ text: a.st, pos: 'VV', ...(noun && !isJ(L.pos || '') ? { orNoun: a.st } : {}) }, ...a.ends.map((x) => ({ text: x, pos: 'EF' }))]; } }
  if (core === '말걸' && /^그[랬러]/.test(nc)) T = [{ text: '말', pos: 'VX' }, { text: 'ㄹ걸', pos: 'EF' }];
  if (L.pos === 'ETM' && T[0] && /^(뻔|척|체)$/.test(T[0].text) && T[1] && T[1].text === '하') T = [{ text: T[0].text + '하', pos: 'VX', zh: T[0].text === '뻔' ? '差點（-ㄹ 뻔하다）' : `假裝（-는 ${T[0].text}하다）` }, ...T.slice(2)];
  if (L.pos === 'ETM' && T[0] && T[0].text === '줄' && /^(알|아[는세십]|압|몰|모르)/.test(nc)) T[0] = { ...T[0], pos: 'NNB', zh: /^(ㄹ|을)$/.test(L.text) ? '方法（-ㄹ 줄 알다：會…）' : '以為（-는 줄 알다）', tag: '名詞' };
  if (/걸$/.test(L.text || '') && isE(L.pos) && T[0] && T[0].text === '그러') T[0] = { ...T[0], zh: '就好了、表示後悔' };
  if (core === '자라고' && /^[하했해합]/.test(nc)) T = [{ text: '자', pos: 'VV' }, { text: '라고', pos: 'EC', zh: '引述「叫人…」' }];
  if (/기로$/.test(core) && /^[하했해합]/.test(nc) && !VERB.has((T[0] || {}).pos)) { const a = altVerbs(core.slice(0, -1), dict).find((x) => x.ends.length === 1 && x.ends[0] === '기'); if (a) T = [{ text: a.st, pos: 'VV' }, { text: '기', pos: 'ETN' }, { text: '로', pos: 'JKB' }]; }
  if (core === '죽을' && /^(만들|먹|끓|드[시셨세])/.test(nc)) T = [{ text: '죽', pos: 'NNG' }, { text: '을', pos: 'JKO' }];
  if (T.length === 1 && !VERB.has((T[0] || {}).pos) && (/^테니/.test(nc) || /^만[하해한합]/.test(nc))) { const a = altVerbs(core, dict).find((x) => x.ends.length === 1 && x.ends[0] === '을'); if (a) T = [{ text: a.st, pos: 'VV' }, { text: 'ㄹ', pos: 'ETM' }]; }
  if (core === '멀' && T.length === 2) T = [{ text: '멀', pos: 'VA' }, { text: 'ㄹ', pos: 'ETM' }];
  T.forEach((t, i) => {
    const p = i ? T[i - 1] : last, n = T[i + 1];
    if (/^(MAG|IC|MM)$/.test(t.pos) && n && /^(JKO|JKS|JKB)$/.test(n.pos)) t.pos = 'NNG';
    if (/^V[VA]$/.test(t.pos) && p && /^(아|어|여)$/.test(p.text) && isE(p.pos) && /^(보|주|드리|버리|놓|두)$/.test(t.text)) t.pos = 'VX';
    if (t.text === '보' && p && /^(나|ㄴ가|은가|는가)$/.test(p.text) && isE(p.pos)) { t.pos = 'VX'; t.guess = true; }
    if (t.text === '씩' && i) t.pos = 'XSN';
    if (t.text === '하' && t.pos === 'VX' && p && /^(기|긴)$|^(ㄴ|은|는|도)$/.test(p.text)) t.pos = 'VV';
    if (core === '네' && next && next.toks[0] && /^NN/.test(next.toks[0].pos) && !/[,.!?]/.test(t.end || '')) t.pos = 'NP';
    if (COUNT[t.text] && isN(t.pos) && isNum(p)) t.count = COUNT[t.text];
    else if (t.pos === 'NR' && t.text.length === 1 && !(n && isN(n.pos)) && !(next && next.toks[0] && COUNT[next.toks[0].text])) t.pos = 'NRX';
  });
  for (let i = T.length - 2; i > 0; i--) if (/^(아야|어야|여야)$/.test(T[i].text) && T[i + 1].text === '지') T.splice(i, 2, { text: T[i].text + '지', pos: 'EF' });
  T.forEach((t, i) => { const p = i ? T[i - 1] : last; if (t.text === '보' && p && /^(ㄹ까|을까)$/.test(p.text)) { t.pos = 'VX'; t.zh = '怕會…（-ㄹ까 봐）'; } if (t.text === '하' && t.pos === 'VX' && i > 1 && T[i - 2].text === '싶') t.zh = '（講第三者）想'; if (t.text === '하' && T.length === 1 && core === '하') { t.pos = 'IC'; t.zh = '唉（嘆氣）'; } });
  const m = T.length; // ㄴ/는 + 데 → 는데
  if (m >= 3 && T[m - 1].text === '데' && T[m - 1].pos === 'NNB' && T[m - 2].pos === 'ETM') T.splice(m - 2, 2, { text: T[m - 2].text + '데', pos: 'EC' });
  for (let i = T.length - 2; i >= 0; i--) if (/^(으?니)$/.test(T[i].text) && T[i + 1].text === '까') T.splice(i, 2, { text: T[i].text + '까', pos: 'EC' });
  T.forEach((t) => { if (/^V[VA]$/.test(t.pos) && !dict.has(t.text + '다', 'VA') && /우$/.test(t.text)) { const c = t.text.slice(0, -1), d = dec(c[c.length - 1] || ' '); if (d && !d[2]) { const b = c.slice(0, -1) + com(d[0], d[1], 'ㅂ'); if (dict.has(b + '다', 'VA')) t.text = b; } } });
  // 詞典沒有的「X어주다／보여주다」拆開
  for (let i = 0; i < T.length; i++) { const t = T[i]; if (!/^V[VA]$/.test(t.pos) || dict.has(t.text + '다', 'VA')) continue; const sp = splitAux(t.text, dict); if (sp) T.splice(i, 1, ...sp); }
  // 名詞＋助詞拆錯
  if (T.length > 1 && !/^N|^V|^XR|^S/.test(T[0].pos)) for (let k = core.length - 1; k > 0; k--) { const a = core.slice(0, k), b = core.slice(k); if (JOSA.has(b) && dict.get(a).some((e) => e.pos === 'N' && e.lv <= 2) && okJosa(a, b)) return [{ text: a, pos: 'NNG' }, { text: b, pos: 'JX' }]; }
  return T;
}
const okJosa = (a, b) => { const f = batchim(a); return /^(은|이|을|과|아|이랑|으로|이나)$/.test(b) ? !!f : /^(는|가|를|와|야|랑|나)$/.test(b) ? !f : b === '로' ? !f || f === 'ㄹ' : true; };
function splitAux(st, dict) {
  for (const x of ['버리', '드리', '주', '보', '놓', '지', '가', '오']) if (st.endsWith(x) && st.length > x.length) {
    const h = st.slice(0, -x.length), on = (c) => Math.floor((c.charCodeAt(0) - 0xac00) / 588);
    for (let k = Math.max(0, h.length - 2); k < h.length; k++) for (const { st: v, cls } of dict.bucket(h.slice(0, k), on(h[k]))) if (chain(v, cls, ['어']).text === h) return [{ text: v, pos: 'VV' }, { text: '어', pos: 'EC' }, { text: x, pos: 'VX' }];
  }
  return null;
}
export class Parser {
  constructor(garu, dict) { this.g = garu; this.dict = dict; }
  // lex: 個人詞庫 {詞: [{pos, zh}]}；picks: {詞: {zh}} 使用者選過的意思
  parse(text, lex = {}, picks = {}) {
    const segs = segment(text), words = [];
    const run = segs.filter((s) => s.kind === 'w'); let str = '', at = 0;
    for (const s of run) { s.at = at; str += s.core + (s.end || '') + ' '; at = [...str].length; }
    let toks = [];
    if (run.length) try { toks = this.g.analyze(str).tokens; } catch (e) { toks = []; }
    for (const s of run) { const len = [...s.core].length; s.toks = toks.filter((t) => t.start >= s.at && t.start < s.at + len && !/^S[FPSEOW]$/.test(t.pos)).map((t) => ({ text: t.text, pos: t.pos })); }
    run.forEach((s, i) => { s.toks = prep(s.toks, s.core, run[i - 1], run[i + 1], dict0(this)); });
    const stems = run.map((s) => s.toks.filter((t) => isN(t.pos) || VERB.has(t.pos) || t.pos === 'MAG').map((t) => t.text));
    run.forEach((s, i) => { s.next = run[i + 1] && run[i + 1].toks; s.near = [...(stems[i - 2] || []), ...(stems[i - 1] || []), ...(stems[i + 1] || []), ...(stems[i + 2] || [])]; });
    for (const s of segs) words.push(s.kind === 'w' ? this.word(s, lex, picks) : misc(s));
    cards(run, words.filter((w) => w.toks));
    return { text, words, polite: politeness(run) };
  }
  gloss(w, posSet, lex) {
    const mine = (lex[w] || []).filter((e) => !e.pos || posSet.includes(e.pos) || posSet === '*').map((e) => ({ w, pos: e.pos || 'N', zh: [e.zh], lv: 0, hom: -1, mine: true }));
    const hand = (WORDS.get(w) || []).filter((e) => posSet.includes(e.pos)).map((e) => ({ w, pos: e.pos, zh: [e.zh], lv: 0, hom: -2, hand: true }));
    const d = this.dict.get(w).filter((e) => posSet.includes(e.pos));
    const by = (a, b) => posSet.indexOf(a.pos) - posSet.indexOf(b.pos); if (posSet !== 'NVADMPRIB') { hand.sort(by); if (hand.length) hand.splice(1, 9, ...hand.slice(1)); }
    return { mine, hand, d };
  }
  word(s, lex, picks) {
    const core = s.core, dict = this.dict, next = s.next; let T = s.toks;
    const W = { ko: s.raw, core, toks: T, pieces: [], parts: [], steps: null, rules: [], cands: [], cards: [], note: '', zh: '', status: 'sure' };
    if (!/[가-힣]/.test(core)) { const num = /^[\d.,:%~\-]+$/.test(core); return { ...W, zh: num ? '數字' : '英文／符號', pieces: [{ t: core, role: 'o' }], parts: [{ ko: core, role: 'o', tag: num ? '數字' : '英文', zh: '照原文' }] }; }
    // 個人詞庫有整個詞
    if (lex[core]) return { ...W, zh: lex[core][0].zh, pieces: [{ t: core, role: roleOf(lex[core][0].pos) }], parts: lex[core].map((e) => ({ ko: core, role: roleOf(e.pos), tag: POSZH[e.pos] || '詞', zh: e.zh })), note: '這個詞在你自己的詞庫裏。', mine: true };
    // 合併：名詞+하다／되다；連續名詞在詞典裏是一個詞
    T = merge(T, dict, lex); W.toks = T; s.toks = T;
    const hv = T.findIndex((t) => /^V[VA]$/.test(t.pos));
    if (hv === 0) for (const a of altVerbs(core, dict)) { const w = a.st + '다'; if (a.st !== T[0].text && COLLOC.some((c) => c.w === w && s.near.some((x) => c.c.includes(x)))) { const T2 = [{ text: a.st, pos: 'VV' }, ...T.slice(1)]; if (synth(T2, dict).some((r) => r.text === core)) { T = T2; W.fixed = true; W.toks = T; s.toks = T; break; } } }
    const unk = T.some((t) => (isN(t.pos) || VERB.has(t.pos) || t.pos === 'IC' || t.pos === 'MAG') && !/^S|VCP/.test(t.pos) && !dict.has(t.text, 'NVADMPRIBX') && !dict.has(t.text + '다', 'VAWY') && !LEM[t.text] && !lex[t.text]);
    if (unk && T[0] && T[0].pos !== 'NNP') { const a = altVerbs(core, dict)[0]; if (a) { T = [{ text: a.st, pos: dict.has(a.st + '다', 'V') ? 'VV' : 'VA' }, ...a.ends.map((e) => ({ text: e, pos: 'EC' }))]; W.toks = T; s.toks = T; W.status = 'maybe'; W.note = '分詞工具不認識這個詞，這是用變形規則推算出來的，請留意。'; } }
    const whole = (a) => { T = [{ text: a.st, pos: dict.has(a.st + '다', 'V') ? 'VV' : 'VA' }, ...a.ends.map((e) => ({ text: e, pos: 'EC' }))]; W.toks = T; s.toks = T; };
    const odd = T.length > 1 && !VERB.has(T[0].pos) && !T[0].verb && (isE(T[1].pos) || (T[1].pos === 'VCP' && T[0].text.length === 1 && !/^(NP|NNB)$/.test(T[0].pos)));
    const rareN = T.length > 1 && /^NN/.test(T[0].pos) && T[1].pos === 'VCP' && !WORDS.has(T[0].text) && !lex[T[0].text] && !dict.get(T[0].text).some((e) => 'NBRP'.includes(e.pos) && e.lv <= 2);
    const done = T.length === 1 && !VERB.has(T[0].pos) && !T[0].verb && batchim(core) === 'ㄴ' && core.length <= 2 && next && next[0] && /^(후|다음|뒤|적|덕분)$/.test(next[0].text);
    if (done) { const a = altVerbs(core, dict).filter((x) => x.ends.length === 1 && x.ends[0] === '은'); if (a.length) { T = [{ text: a[0].st, pos: 'VV' }, { text: 'ㄴ', pos: 'ETM' }]; W.toks = T; s.toks = T; W.fixed = true; } }
    if (T.length > 1 && !done && (odd || rareN || (/^(MAG|MM|IC)$/.test(T[0].pos) && !isJ(T[1].pos) && T.length < 4))) { const a = altVerbs(core, dict); if (a.length) { whole(a[0]); if (a.length > 1) W.status = 'maybe'; } }
    let res = synth(T, dict).find((r) => r.text === core);
    if (!res) { const a = altVerbs(core, dict)[0]; if (a) { whole(a); res = synth(T, dict).find((r) => r.text === core); if (res) { W.status = 'maybe'; W.note = '分詞工具不認識這個詞，這是用變形規則推算出來的，請留意。'; } } }
    if (res) { W.pieces = pieces(core, res.roles); W.rules = [...new Set(res.rules)]; } else { W.pieces = fallback(core, T); W.status = 'maybe'; W.note = '這個寫法和標準變形有些不同，可能是口語、縮寫或打錯字。'; }
    // 逐個語素
    const glos = [];
    T.forEach((t, i) => {
      const { text, pos } = t;
      if (isJ(pos)) { W.parts.push({ ko: text, role: 'j', tag: '助詞', zh: JOSA.get(text) || strip(dict.get(text).find((e) => e.pos === 'J')) || '助詞' }); return; }
      if (isE(pos)) { const ko = showEnd(T, i, dict); W.parts.push({ ko: '-' + ko, role: 'e', tag: '詞尾', zh: t.zh || endZh(text, dict) }); if (!ENDS.has(text) && !dict.get('-' + text).length && W.status === 'sure') { W.status = 'maybe'; } return; }
      if (pos === 'VCP') { W.parts.push({ ko: '이다', role: 'e', tag: '是', zh: '是' }); glos.push('是'); return; }
      const verb = VERB.has(pos) || t.verb, lem = verb ? text + '다' : LEM[text] && pos === 'NP' ? LEM[text] : text;
      let set = t.guess ? 'Y' : t.verb ? 'VA' : DPOS[pos] || 'NVADMPRIB'; if (pos === 'SL' || pos === 'SN') { W.parts.push({ ko: text, role: 'o', tag: '英文／數字', zh: '照原文' }); return; }
      if (t.zh) { W.parts.push({ ko: lem, role: verb ? 'v' : t.tag ? 'n' : 'o', tag: t.tag || t.pos === 'VV' ? t.tag || '動詞' : verb ? '補助動詞' : '感嘆詞', zh: t.zh, lem }); glos.push(firstOf(t.zh)); return; }
      if (t.count) { W.parts.push({ ko: text, role: 'n', tag: '量詞', zh: t.count, lem }); glos.push(t.count.split(/[、；]/)[0]); return; }
      let g = this.gloss(lem, set, lex), wide = false;
      if (!g.mine.length && !g.hand.length && !g.d.length) { g = this.gloss(lem, verb ? 'VAWY' : 'NDMPRIBX', lex); wide = true; }
      const role = verb ? 'v' : isN(pos) ? 'n' : 'o', pk = picks[lem];
      const common = g.d.filter((e) => e.lv <= 2), rare = g.d.filter((e) => e.lv > 2);
      const P = { ko: lem, role, tag: '', zh: '', lem };
      const known = pk || (g.mine.length && { pos: g.mine[0].pos, zh: g.mine.map((e) => e.zh[0]).join('／') });
      const say = known && COLLOC.find((c) => c.w === lem && c.c.some((x) => s.near.includes(x)) && !known.zh.includes(c.zh.split('、')[0]) && !c.zh.includes(known.zh));
      if (say) { P.tag = POSZH[known.pos] || tagOf(pos); P.cands = [{ lem, pos: known.pos, zh: say.zh }, { lem, pos: known.pos, zh: known.zh }]; P.zh = say.zh + '／' + known.zh; P.note = '你之前存的是「' + known.zh + '」，但從上下文看，這次像是「' + say.zh + '」。'; }
      else if (pk) { P.zh = pk.zh; P.tag = POSZH[pk.pos] || tagOf(pos); P.note = '按照你之前選的意思。'; P.more = g.d.length > 1 ? g.d : []; }
      else if (g.mine.length) { P.zh = g.mine.map((e) => e.zh[0]).join('／'); P.tag = POSZH[g.mine[0].pos] || tagOf(pos); P.note = '來自你的詞庫。'; P.more = g.d.length > 1 ? g.d : []; }
      else if (g.hand.length) { P.zh = g.hand[0].zh[0]; P.tag = POSZH[g.hand[0].pos]; P.more = g.d.filter((e) => e.pos === g.hand[0].pos); }
      else if (g.d.length) {
        const close = common.length === 1 && common[0].lv === 2 ? rare.filter((e) => e.lv === 3) : [];
        const pool = common.length ? [...common, ...close] : rare, near = s.near.concat(T.filter((x) => x !== t).map((x) => x.text));
        const hit = COLLOC.find((c) => c.w === lem && c.c.some((x) => near.includes(x) || near.some((n) => n.length > 1 && x.length > 1 && n.startsWith(x))) && pool.some((e) => c.hom === e.hom));
        P.tag = POSZH[pool[0].pos];
        if (hit) { P.zh = hit.zh; P.note = '從同一句的其他字，可以肯定是這個意思。'; P.more = g.d.filter((e) => e.hom !== hit.hom); }
        else if (distinct(pool).length > 1) { P.cands = distinct(pool).map((e) => ({ lem, pos: e.pos, zh: first(e), full: e.zh.map(tidy) })); P.zh = P.cands.map((c) => c.zh).join('／'); P.more = common.length ? rare : []; }
        else { P.zh = short(pool[0]); P.full = pool[0].zh.map(tidy); P.more = common.length ? rare : []; }
        if (wide && W.status === 'sure') W.status = 'maybe';
        if (!hit && !common.length && role === 'n' && text.length <= 2 && W.status === 'sure') { W.status = 'maybe'; W.note = '這個詞比較少見，可能還有詞典沒有收錄的意思。'; }
      } else { P.unk = true; P.tag = '不認識'; P.zh = '詞典裏找不到'; }
      if (P.cands) { W.cands.push(...P.cands); if (W.status === 'sure') W.status = 'maybe'; }
      if (P.unk) { W.status = 'unknown'; if (looksName(T, i)) { W.name = text; W.note = `詞典裏找不到「${text}」，看起來像人名。`; } else W.note = `詞典裏找不到「${text}」。不要猜，可以問 AI 或自己加入詞庫。`; }
      W.parts.push(P); glos.push(P.unk ? '？' : P.cands ? P.zh : firstOf(P.zh));
    });
    // 名詞＋하고：可能是「和」，也可能是「做…，然後」
    const asV = T.length === 2 && T[0].verb && /하$/.test(T[0].text) && T[1].text === '고', asN = T.length === 2 && /^NN/.test(T[0].pos) && T[1].text === '하고' && dict.has(T[0].text + '하다', 'V');
    if ((asV || asN) && next && next[0] && /^NN/.test(next[0].pos)) { const n = asV ? T[0].text.slice(0, -1) : T[0].text, vz = asV ? glos[0] : ((WORDS.get(n + '하다') || []).find((x) => x.pos === 'V') || { zh: '做' + firstOf(glos[0]) }).zh.split('、')[0], e = dict.get(n).filter((x) => x.pos === 'N' && x.lv <= 2)[0], hw = (WORDS.get(n) || []).find((x) => x.pos === 'N'); if (e || hw) { const z = hw ? hw.zh : first(e); W.cands.push({ lem: n + '하고', pos: 'N', zh: `和${z.split(/[、；]/)[0]}（名詞＋하고）`, alt: true }, { lem: n + '하다', pos: 'V', zh: vz + '，然後…', alt: true }); if (W.status === 'sure') { W.status = 'maybe'; W.note = `「하고」可能是「和」，也可能是「做…，然後」，要看上下文。`; } if (!W.cards.includes('rang')) W.cards.push('rang'); } }
    if (T[0] && T[0].orNoun) { const e = dict.get(T[0].orNoun).filter((x) => x.pos === 'N' && x.lv <= 2)[0]; W.cands.push({ lem: T[0].orNoun, pos: 'N', zh: first(e) + '（名詞＋이다）', alt: true }); if (W.status === 'sure') { W.status = 'maybe'; W.note = `「${T[0].orNoun}」可以是動詞，也可以是名詞，要看上下文。`; } }
    if (W.status === 'unknown') W.pieces = markUnknown(W.pieces, W.parts);
    // 其他拆法（只列常用詞）
    if (T[0] && T[0].fix) W.fixed = true;
    const headV = T.find((t) => VERB.has(t.pos) || t.verb), lemNow = headV && headV.pos !== 'VCP' ? headV.text : '';
    const heads = T.filter((t) => (isN(t.pos) && !/^(XSN|XPN|SN|NNB)$/.test(t.pos)) || /^(VV|VA|MAG|MM)$/.test(t.pos)).length;
    if ((heads >= 3 || T.filter((t) => t.pos === 'MAG').length > 1) && W.status === 'sure') { W.status = 'maybe'; W.note = '這裏沒有空格，幾個詞連在一起，拆法未必準確。'; }
    if (SHORT[core] && !(T[0] && T[0].pos === 'NP') && !(T[1] && isJ(T[1].pos) && T.length === 2 && /[거것]/.test(T[0].text)) && !(core === '한' && ((next && next[0] && (next[0].pos === 'NNB' || COUNT[next[0].text])) || (T[0] && T[0].text === '하')))) { W.cands.push({ lem: SHORT[core][0], pos: core === '한' ? 'V' : 'P', zh: SHORT[core][1], alt: true }); if (W.status === 'sure') { W.status = 'maybe'; W.note = `「${core}」可能有幾個意思，要看上下文。`; } }
    if (!W.fixed && !picks[lemNow + '다'] && !T.some((t) => t.pos === 'NP' || t.pos === 'VCP' || t.pos === 'VX') && T.length && T[0].pos !== 'NNB' && !T[0].count) {
      const whole = dict.get(core).filter((e) => 'NDIMP'.includes(e.pos) && e.lv <= 2), single = T.length === 1 && !headV && !/^NNG$/.test(T[0].pos), lvNow = headV ? Math.min(9, ...dict.get(lemNow + '다').filter((e) => 'VA'.includes(e.pos)).map((e) => e.lv)) : 2, handNow = !headV && WORDS.has(T[0].text);
      if (!single) for (const a of altVerbs(core, dict)) {
        if (a.st === lemNow) continue; if (!headV && T.length > 1 && T[0].text.length > 1) continue;
        if (T.length > 2 && headV && a.st.length > headV.text.length + 1) continue;
        const e = dict.get(a.st + '다').filter((x) => 'VA'.includes(x.pos) && x.lv <= (headV || (T.length === 1 && core.length > 1) ? 2 : 1)); if (!e.length) continue;
        const h = (WORDS.get(a.st + '다') || [])[0];
        const lvA = Math.min(...e.map((x) => x.lv)); if (handNow || lvA > lvNow || (lemNow && WORDS.has(lemNow + '다') && !WORDS.has(a.st + '다'))) { (W.rare ||= []).push({ lem: a.st + '다', zh: h ? h.zh : first(e[0]) }); continue; }
        W.cands.push({ lem: a.st + '다', pos: e[0].pos, zh: h ? h.zh : first(e[0]), alt: true, how: [a.st, ...a.ends].join(' + ') });
        if (W.status === 'sure') { W.status = 'maybe'; W.note = `最可能是「${lemNow ? lemNow + '다' : T[0].text}」，但寫法相同的還有其他詞。`; }
      }
      if (headV && whole.length && !(T.length === 1)) { const top = WORDS.has(lemNow + '다') ? 0 : lvNow; for (const e of whole.filter((x) => x.lv > top)) (W.rare ||= []).push({ lem: core, zh: first(e) }); const near = whole.filter((x) => x.lv <= top && !(T[1] && T[1].pos === 'ETM' && next && next[0] && /^(줄|뻔|척|체|수|테|적|때|후|다음|뒤|동안|덕분|만)/.test(next[0].text))); for (const e of near) W.cands.push({ lem: core, pos: e.pos, zh: first(e), alt: true }); if (near.length && W.status === 'sure') W.status = 'maybe'; }
    }
    if (W.status === 'maybe' && !W.note) W.note = W.cands.length ? '有幾個意思，全部列出來讓你選。' : '不能完全肯定，請留意。';
    W.zh = glos.join('＋') || W.parts.map((p) => p.zh).join('＋');
    W.fn = T.filter((t) => isE(t.pos) || isJ(t.pos)).map((t) => (isJ(t.pos) ? JOSA.get(t.text) || '' : t.zh || endZh(t.text, dict))).filter(Boolean).map((x) => x.split(/[，、；（]/)[0]).join('・');
    if (headV || W.rules.length) W.steps = stepList(T, core, dict);
    return W;
  }
}
const roleOf = (p) => ('VAWY'.includes(p) ? 'v' : p === 'J' ? 'j' : p === 'E' ? 'e' : 'NPRB'.includes(p) ? 'n' : 'o');
const tagOf = (p) => POSZH[(DPOS[p] || 'N')[0]] || '詞';
const tidy = (z) => z.replace(/^＊/, '');
const first = (e) => tidy(e.zh[0]).split('、')[0];
const short = (e) => { const a = []; for (const z of e.zh.slice(0, 3)) for (const x of tidy(z).split('、').slice(0, 2)) if (!a.includes(x)) a.push(x); return a.slice(0, 3).join('、'); };
const firstOf = (z) => z.split(/[、；（]/)[0];
const strip = (e) => (e ? tidy(e.zh[0]) : '');
const distinct = (l) => { const seen = new Set(); return l.filter((e) => { const k = first(e); return seen.has(k) ? false : seen.add(k); }); };
const endZh = (t, dict) => ENDS.get(t) || (t.endsWith('요') && ENDS.has(t.slice(0, -1)) ? ENDS.get(t.slice(0, -1)) + '（客氣）' : '') || strip(dict.get('-' + t)[0]) || '詞尾';
const looksName = (T, i) => { const n = T[i + 1], t = T[i]; return (t.pos === 'NNP' && (!n || isJ(n.pos) || /^(씨|님)$/.test(n.text) || (n.text === '이' && T[i + 2] && isJ(T[i + 2].pos)))) || (n && (/^(JKV)$/.test(n.pos) || /^(씨|님)$/.test(n.text))); };
function markUnknown(ps, parts) { const u = parts.filter((p) => p.unk).map((p) => p.ko); return ps.map((p) => (p.role !== 'e' && p.role !== 'j' && u.some((x) => x.startsWith(p.t) || p.t.startsWith(x) || p.t.includes(x)) ? { ...p, role: 'u' } : p)); }
function showEnd(T, i, dict) { // 顯示正確的 아／어／여
  const sp = spec(T[i].text); if (sp.k !== 'A') return T[i].text; const p = T[i - 1]; if (!p) return T[i].text;
  if ((VERB.has(p.pos) || p.verb) && p.text.endsWith('하')) return (sp.coda ? '였' : '여') + sp.t;
  if (p.pos === 'VCP') return T[i].text; let b = false;
  if (VERB.has(p.pos) || p.verb) { let x = p.text, d = dec(x[x.length - 1]); if (d && d[1] === 'ㅡ' && !d[2] && x.length > 1) d = dec(x[x.length - 2]); b = !!d && 'ㅏㅗㅑ'.includes(d[1]); }
  return com('ㅇ', b ? 'ㅏ' : 'ㅓ', sp.coda) + sp.t;
}
function stepList(T, core, dict) {
  const k = T.findIndex((t) => VERB.has(t.pos) || t.verb); if (k < 0) return T.length > 1 ? [T.map((t) => t.text).join(' + '), '→ ' + core] : null;
  if (T.length === 1) return null; const ends = T.map((t, i) => (isE(t.pos) ? showEnd(T, i, dict) : t.text));
  const out = [ends.join(' + ')]; const stem = T.slice(0, k + 1).map((t) => t.text).join('');
  if (T.filter((t) => isE(t.pos)).length > 1 && isE(T[k + 1].pos)) { const cls = dict.classes(T[k].text)[0]; const m = chain(T[k].text, T[k].text.endsWith('하') ? '여' : cls, [T[k + 1].text]).text; const mid = T.slice(0, k).map((t) => t.text).join('') + m; if (T[k].pos !== 'VCP' && core.startsWith(mid) && mid !== core) out.push('→ ' + mid + ' + ' + T.slice(k + 2).map((t, j) => ends[k + 2 + j]).join(' + ')); }
  out.push('→ ' + core); return out;
}
function merge(T, dict, lex) {
  const out = [];
  for (let i = 0; i < T.length; i++) {
    let t = T[i];
    if (t.pos === 'XSV' || t.pos === 'XSA') { let k = out.length - 1, s = t.text; let best = -1; while (k >= 0 && /^(NNG|NNP|XR|MAG|XPN|XSN)$/.test(out[k].pos)) { s = out[k].text + s; if (dict.has(s + '다', 'VA') || lex[s + '다']) best = k; k--; } if (best >= 0) { const stem = out.splice(best).map((x) => x.text).join('') + t.text; out.push({ text: stem, pos: t.pos === 'XSV' ? 'VV' : 'VA', verb: true }); continue; } out.push({ ...t, pos: t.pos === 'XSV' ? 'VV' : 'VA' }); continue; }
    const p = out[out.length - 1];
    if (p && /^(NNG|NNP|XPN|XR)$/.test(p.pos) && /^(NNG|NNP|XSN|NNB)$/.test(t.pos) && (dict.has(p.text + t.text, 'N') || lex[p.text + t.text])) { out[out.length - 1] = { text: p.text + t.text, pos: 'NNG' }; continue; }
    if (p && p.pos === 'MAG' && t.pos === 'VV' && t.text === '하' && dict.has(p.text + '하다', 'VA')) { out[out.length - 1] = { text: p.text + '하', pos: 'VV', verb: true }; continue; }
    if (p && p.pos === 'NNG' && VERB.has(t.pos) && t.pos !== 'VCP' && dict.has(p.text + t.text + '다', 'VA')) { out[out.length - 1] = { text: p.text + t.text, pos: t.pos === 'VA' ? 'VA' : 'VV', verb: true }; continue; }
    out.push({ ...t });
  }
  return out;
}
function fallback(core, T) { // 組合不了：由左到右盡量對字
  const ps = []; let r = core;
  for (const t of T) { const role = isJ(t.pos) ? 'j' : isE(t.pos) ? 'e' : VERB.has(t.pos) || t.verb ? 'v' : isN(t.pos) ? 'n' : 'o'; if (r.startsWith(t.text)) { ps.push({ t: t.text, role }); r = r.slice(t.text.length); } else break; }
  if (r) ps.push({ t: r, role: 'x' }); return ps;
}
function misc(s) {
  if (s.kind === 'jamo') { const z = jamoZh(s.raw); return { ko: s.raw, core: s.raw, zh: z ? firstOf(z) : '？', status: z ? 'sure' : 'unknown', pieces: [{ t: s.raw, role: z ? 'o' : 'u' }], parts: [{ ko: s.raw, role: z ? 'o' : 'u', tag: '網絡用語', zh: z || '詞典裏找不到' }], cands: [], cards: [], rules: [], steps: null, note: z ? '只適合聊天，功課和電郵不要用。' : '' }; }
  return { ko: s.raw, core: s.raw, zh: s.kind === 'url' ? '網址' : '符號', status: 'sure', skip: true, pieces: [{ t: s.raw, role: 'o' }], parts: [], cands: [], cards: [], rules: [], steps: null, note: '' };
}
// 切開：韓文詞、網絡用語（ㅋㅋ ㅠㅠ）、網址、符號
export function segment(text) {
  const out = [];
  for (const raw of text.normalize('NFC').split(/\s+/).filter(Boolean)) {
    if (/^(https?:\/\/|www\.)/i.test(raw)) { out.push({ kind: 'url', raw }); continue; }
    for (const m of raw.matchAll(/([ㄱ-ㅎㅏ-ㅣ]+)|([가-힣A-Za-z0-9](?:[가-힣A-Za-z0-9%'’\-]|:(?=\d))*(?:\.\d+)?)([.,!?~…:]*)|([^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9]+)/g)) {
      if (m[1]) { const g = m[1].match(/[ㅋㅎ]+|[ㅠㅜ]+|[^ㅋㅎㅠㅜ]+/g); if (jamoZh(m[1])) out.push({ kind: 'jamo', raw: m[1] }); else for (const x of g) out.push({ kind: 'jamo', raw: x }); }
      else if (m[2]) out.push({ kind: 'w', raw: m[2] + (m[3] || ''), core: m[2], end: (m[3] || '').replace(/[~…:]/g, '') });
      else if (/\S/.test(m[4])) out.push({ kind: 'sym', raw: m[4] });
    }
  }
  return out;
}
function politeness(run) {
  for (let i = run.length - 1; i >= 0; i--) { const T = run[i].toks, l = T[T.length - 1]; if (!l) continue; const s = T.map((t) => t.text).join('');
    if (/(습니다|ㅂ니다|습니까|ㅂ니까|십시오)$/.test(s)) return '正式客氣（합니다體）'; if (/요$/.test(s)) return T.some((t) => isE(t.pos) && /^(으?시|으?셨|으?세요|으?셔)/.test(t.text)) ? '客氣，有尊敬對方' : '客氣（해요體）'; if (l.pos === 'EF' || l.pos === 'EC') return '半語（對朋友、比你年紀小的人）'; if (i === run.length - 1) continue; }
  return '';
}
function cards(run, words) {
  let S = ''; const pos = [];
  run.forEach((s, i) => { for (const t of s.toks) { pos.push([S.length, i]); S += t.text + '/' + t.pos + ' '; } });
  for (const c of CARDS) { for (const m of S.matchAll(c.re)) { const hit = new Set(pos.filter(([p]) => p >= m.index && p < m.index + m[0].length).map(([, i]) => i)); for (const i of hit) if (words[i] && !words[i].cards.includes(c.id)) words[i].cards.push(c.id); } }
}
