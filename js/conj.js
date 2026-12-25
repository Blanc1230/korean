// 韓文拆字、變形和縮寫。所有函數都是純函數，方便測試。
const LS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const TS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

export const isHangul = (c) => c >= '가' && c <= '힣';
export function dec(c) {
  const n = c.charCodeAt(0) - 0xac00;
  if (n < 0 || n > 11171) return null;
  return [LS[Math.floor(n / 588)], VS[Math.floor((n % 588) / 28)], TS[n % 28]];
}
export const com = (l, v, t = '') => String.fromCharCode(0xac00 + LS.indexOf(l) * 588 + VS.indexOf(v) * 28 + TS.indexOf(t));
export const batchim = (s) => { const d = s && dec(s[s.length - 1]); return d ? d[2] : ''; };

// ---- 詞尾分類 ----
// k: A = 아/어 開頭, U = (으) 開頭, S = 습니다／ㅂ니다, C = 直接加
export function spec(e) {
  const f = e[0], r = e.slice(1);
  if (/^(습|ㅂ)니/.test(e)) return { k: 'S', t: e.slice(1) };
  if (/^(습)/.test(e)) return { k: 'S', t: e.slice(1) };
  if (f === '아' || f === '어' || f === '여') return { k: 'A', coda: '', t: r };
  if (f === '았' || f === '었' || f === '였') return { k: 'A', coda: 'ㅆ', t: r };
  if (f === '으') return { k: 'U', coda: '', t: r };
  if ('ㄴㄹㅁㅂ'.includes(f)) return { k: 'U', coda: f, t: r };
  if (f === '은' || f === '을' || f === '음') return { k: 'U', coda: batchim(f), t: r };
  if (/^(니까|니깐|면|며|면서|려고|려면|려는|려|러|라고|세요|셔|시|십|신|실|셨|세|므로|나마)/.test(e)) return { k: 'U', coda: '', t: e };
  return { k: 'C', t: e };
}

const bright = (v) => v === 'ㅏ' || v === 'ㅗ' || v === 'ㅑ';
const HREOT = /(그|이|저|요|고|조|아무)렇$|어떻$/;

// 語幹 + 詞尾。owner 每個音節：s 語幹、e 詞尾、x 兩者縫在一起（縮寫）
// o = 語幹各音節的 owner（連續加詞尾時用）
export function attach(stem, cls, sp, o) {
  const n = stem.length, last = stem[n - 1], d = dec(last);
  const own = o ? [...o] : Array(n).fill('s');
  const head = stem.slice(0, -1), hown = own.slice(0, -1), lo = own[n - 1];
  const mix = lo === 'e' ? 'e' : 'x';
  const out = (text, owner, rule = '', alt) => ({ text, owner, rule, alt });
  const tail = (s) => Array(s.length).fill('e');
  if (!d) return out(stem + (sp.coda || '') + sp.t, [...own, ...tail((sp.coda || '') + sp.t)]);
  const [l, v, t] = d;

  if (sp.k === 'C') {
    const on = sp.t && dec(sp.t[0]) && dec(sp.t[0])[0];
    if (t === 'ㄹ' && (on === 'ㄴ' || on === 'ㅅ' || on === 'ㅂ')) return out(head + com(l, v) + sp.t, [...hown, lo, ...tail(sp.t)], 'ㄹ脫落');
    return out(stem + sp.t, [...own, ...tail(sp.t)]);
  }
  if (sp.k === 'S') {
    if (t && t !== 'ㄹ') return out(stem + '습' + sp.t, [...own, 'e', ...tail(sp.t)]);
    return out(head + com(l, v, 'ㅂ') + sp.t, [...hown, mix, ...tail(sp.t)], t === 'ㄹ' ? 'ㄹ脫落' : '收音ㅂ');
  }
  if (sp.k === 'U') {
    let H = head, L1 = last, lown = [...hown, lo], open = false, rule = '';
    const c = sp.coda, on = c || (sp.t && dec(sp.t[0]) ? dec(sp.t[0])[0] : '');
    if (cls === 'ㅂ' && t === 'ㅂ') { L1 = com(l, v) + '우'; lown = [...hown, lo, 'x']; open = true; rule = 'ㅂ變우'; }
    else if (cls === 'ㄷ' && t === 'ㄷ') { L1 = com(l, v, 'ㄹ') + '으'; lown = [...hown, lo, 'e']; open = true; rule = 'ㄷ變ㄹ'; }
    else if (cls === 'ㅅ' && t === 'ㅅ') { L1 = com(l, v) + '으'; lown = [...hown, lo, 'e']; open = true; rule = 'ㅅ脫落'; }
    else if (cls === 'ㅎ' && t === 'ㅎ') { L1 = com(l, v); open = true; rule = 'ㅎ脫落'; }
    else if (!t) open = true;
    else if (t === 'ㄹ') {
      if (c === 'ㄹ') return out(stem + sp.t, [...hown, mix, ...tail(sp.t)], 'ㄹ合併');
      if (c === 'ㅁ') return out(head + com(l, v, 'ㄻ') + sp.t, [...hown, mix, ...tail(sp.t)], 'ㄹ合併');
      if ('ㄴㅂㅅ'.includes(on) && on) { L1 = com(l, v); open = true; rule = 'ㄹ脫落'; }
      else return out(stem + sp.t, [...own, ...tail(sp.t)], '');
    } else { L1 = last + '으'; lown = [...hown, lo, 'e']; open = true; }
    if (!c) return out(H + L1 + sp.t, [...lown, ...tail(sp.t)], rule);
    const e = L1[L1.length - 1], q = dec(e);
    const lo2 = lown[lown.length - 1];
    return out(H + L1.slice(0, -1) + com(q[0], q[1], c) + sp.t, [...lown.slice(0, -1), lo2 === 'e' ? 'e' : 'x', ...tail(sp.t)], rule || (lo2 === 'e' ? '' : '收音' + c));
  }
  // ---- A：아/어 ----
  const c = sp.coda, T = sp.t, te = tail(T);
  const one = (H, ho, s, rule, alt) => out(H + s + T, [...ho, mix, ...te], rule, alt && alt + T);
  const two = (H, ho, a, b, rule, bo = 'e') => out(H + a + b + T, [...ho, lo, bo, ...te], rule);
  if (cls === '래') return one(head, hown, com(l, 'ㅐ', c), 'ㅓ＋어→ㅐ');
  if (cls === '여') return one(head, hown, com(l, 'ㅐ', c), '하＋여→해', head + '하' + com('ㅇ', 'ㅕ', c));
  if (!t) {
    if (cls === '러') return out(stem + com('ㄹ', 'ㅓ', c) + T, [...own, 'e', ...te], '러變化');
    if (cls === '르' && head) {
      const p = dec(head[head.length - 1]), a = bright(p[1]) ? 'ㅏ' : 'ㅓ';
      return out(head.slice(0, -1) + com(p[0], p[1], 'ㄹ') + com('ㄹ', a, c) + T, [...hown, mix, ...te], '르變ㄹ라／ㄹ러');
    }
    if (cls === '우') return one(head, hown, com(l, 'ㅓ', c), 'ㅜ脫落');
    if (v === 'ㅡ') {
      const p = head && dec(head[head.length - 1]), a = p && bright(p[1]) ? 'ㅏ' : 'ㅓ';
      return one(head, hown, com(l, a, c), 'ㅡ脫落');
    }
    if (v === 'ㅏ') return one(head, hown, com(l, 'ㅏ', c), 'ㅏ＋아→ㅏ');
    if (v === 'ㅓ' || v === 'ㅕ' || v === 'ㅐ' || v === 'ㅔ') return one(head, hown, com(l, v, c), v + '＋어→' + v, v === 'ㅐ' || v === 'ㅔ' ? stem + com('ㅇ', 'ㅓ', c) : undefined);
    if (v === 'ㅗ') return one(head, hown, com(l, 'ㅘ', c), 'ㅗ＋아→ㅘ', stem + com('ㅇ', 'ㅏ', c));
    if (v === 'ㅜ') return one(head, hown, com(l, 'ㅝ', c), 'ㅜ＋어→ㅝ', stem + com('ㅇ', 'ㅓ', c));
    if (v === 'ㅣ') return one(head, hown, com(l, 'ㅕ', c), 'ㅣ＋어→ㅕ', stem + com('ㅇ', 'ㅓ', c));
    if (v === 'ㅚ') return one(head, hown, com(l, 'ㅙ', c), 'ㅚ＋어→ㅙ', stem + com('ㅇ', 'ㅓ', c));
    return two(head, hown, last, com('ㅇ', bright(v) ? 'ㅏ' : 'ㅓ', c), '');
  }
  if (cls === 'ㅂ' && t === 'ㅂ') {
    const wa = n === 1 && (last === '돕' || last === '곱');
    return two(head, hown, com(l, v), com('ㅇ', wa ? 'ㅘ' : 'ㅝ', c), wa ? 'ㅂ變오＋아→와' : 'ㅂ變우＋어→워', mix);
  }
  if (cls === 'ㄷ' && t === 'ㄷ') return two(head, hown, com(l, v, 'ㄹ'), com('ㅇ', bright(v) ? 'ㅏ' : 'ㅓ', c), 'ㄷ變ㄹ');
  if (cls === 'ㅅ' && t === 'ㅅ') return two(head, hown, com(l, v), com('ㅇ', bright(v) ? 'ㅏ' : 'ㅓ', c), 'ㅅ脫落');
  if (cls === 'ㅎ' && t === 'ㅎ') {
    const nv = v === 'ㅏ' ? 'ㅐ' : v === 'ㅑ' ? 'ㅒ' : v === 'ㅕ' ? 'ㅖ' : HREOT.test(stem) ? 'ㅐ' : 'ㅔ';
    return one(head, hown, com(l, nv, c), 'ㅎ脫落＋母音變' + nv);
  }
  // 았／었／겠 後面一定用 어：갔어요，不是 갔아요
  const r = two(head, hown, last, com('ㅇ', bright(v) && t !== 'ㅆ' ? 'ㅏ' : 'ㅓ', c), '');
  if (last === '놓') r.alt = head + com('ㄴ', 'ㅘ', c) + T;
  return r;
}

// 連續加幾個詞尾：chain('하','여',['었','어요'])
export function chain(stem, cls, ends) {
  let text = stem, own = Array(stem.length).fill('s'), c = cls, rules = [], prev = '';
  for (const e of ends) {
    const sp = spec(e);
    let r;
    if (prev === '시' && /^[어아]요/.test(e)) { // 시＋어요 → 세요
      const h = text.slice(0, -1);
      r = { text: h + '세요' + e.slice(2), owner: [...own.slice(0, -1), own[own.length - 1], 'e', ...Array(e.length - 2).fill('e')], rule: '시＋어요→세요' };
    } else r = attach(text, c, sp, own);
    text = r.text; own = r.owner; if (r.rule) rules.push(r.rule);
    c = ''; prev = e;
  }
  return { text, owner: own, rules };
}

// 名詞 + 이다
export function copula(noun, e) {
  const t = batchim(noun), sp = spec(e), N = Array(noun.length).fill('s');
  const mk = (s, rule = '') => ({ text: noun + s, owner: [...N, ...Array(s.length).fill('e')], rule });
  if (e === '에요' || e === '예요' || e === '어요') return t ? mk('이에요', '이＋에요') : mk('예요', '이에요→예요');
  if (e === '야' || e === '어') return t ? mk('이야') : mk('야');
  if (sp.k === 'A' && sp.coda === 'ㅆ') return t ? mk('이었' + sp.t) : mk('였' + sp.t, '이＋었→였');
  const r = attach('이', '', sp, ['e']);
  return mk(r.text);
}

// 由詞典活用形估不規則類別
export function inferClass(stem, forms, pos) {
  const last = stem[stem.length - 1], d = dec(last);
  if (!d) return { cls: '', hit: 0, n: 0 };
  if (/(^|[^가-힣])?(그러|이러|저러|요러|고러|어쩌)$/.test(stem)) return { cls: '래', hit: 1, n: 1 };
  if (last === '하') return { cls: '여', hit: 1, n: 1 };
  const cand = d[2] === 'ㅂ' ? ['', 'ㅂ'] : d[2] === 'ㄷ' ? ['', 'ㄷ'] : d[2] === 'ㅅ' ? ['', 'ㅅ'] : d[2] === 'ㅎ' ? ['', 'ㅎ'] : last === '르' ? ['', '르', '러'] : last === '푸' ? ['', '우'] : [''];
  let best = { cls: '', hit: -1, n: forms.length };
  for (const cls of cand) {
    const S = new Set();
    for (const e of ['어', '으니', '습니다', '는', 'ㄴ', '고', '네', '지', '게']) { const r = attach(stem, cls, spec(e)); S.add(r.text); if (r.alt) S.add(r.alt); }
    const hit = forms.filter((f) => S.has(f)).length;
    if (hit > best.hit) best = { cls, hit, n: forms.length };
  }
  return best;
}

export const RULES = {
  'ㄹ脫落': '收音 ㄹ 遇到 ㄴ、ㅂ、ㅅ，ㄹ 會脫落。', 'ㄹ合併': '語幹本身有 ㄹ，和詞尾的 ㄹ 縫成一個。',
  'ㅂ變우': 'ㅂ 不規則：ㅂ 變成 우。', 'ㅂ變우＋어→워': 'ㅂ 不規則：ㅂ 變成 우，再和 어 縮成 워。', 'ㅂ變오＋아→와': '돕다、곱다 比較特別：ㅂ 變成 오，和 아 縮成 와。',
  'ㄷ變ㄹ': 'ㄷ 不規則：後面是母音，ㄷ 變成 ㄹ。', 'ㅅ脫落': 'ㅅ 不規則：後面是母音，ㅅ 脫落，但不會再縮寫。', 'ㅎ脫落': 'ㅎ 不規則：ㅎ 脫落。',
  'ㅓ＋어→ㅐ': '그러다、어쩌다 這類比較特別：和 어 縮成 ㅐ。',
  'ㅡ脫落': 'ㅡ 遇到 아／어，ㅡ 會脫落。', 'ㅜ脫落': '푸다 比較特別：ㅜ 脫落，變成 퍼。', '르變ㄹ라／ㄹ러': '르 不規則：前面多一個 ㄹ，變成 ㄹ라 或 ㄹ러。', '러變化': '러 不規則：後面加 러。',
  '하＋여→해': '하 和 여 縫在一起，縮成 해。', 'ㅏ＋아→ㅏ': '兩個 ㅏ 疊在一起，只留一個。', 'ㅗ＋아→ㅘ': 'ㅗ 和 아 縮成 ㅘ。', 'ㅜ＋어→ㅝ': 'ㅜ 和 어 縮成 ㅝ。',
  'ㅣ＋어→ㅕ': 'ㅣ 和 어 縮成 ㅕ。', 'ㅚ＋어→ㅙ': 'ㅚ 和 어 縮成 ㅙ。', 'ㅓ＋어→ㅓ': '兩個 ㅓ 疊在一起，只留一個。', 'ㅕ＋어→ㅕ': 'ㅕ 後面的 어 會消失。',
  'ㅐ＋어→ㅐ': 'ㅐ 後面的 어 會消失。', 'ㅔ＋어→ㅔ': 'ㅔ 後面的 어 會消失。', '시＋어요→세요': '敬語 시 加 어요，變成 세요。', '이＋었→였': '前面沒有收音，이 和 었 縮成 였。', '이에요→예요': '前面沒有收音，이에요 縮成 예요。', '에요＊': '很多人這樣打字，但標準寫法是 예요。', '누구＋가→누가': '누구 加 가 會變成 누가（誰）。', '말＋아→마': '말다 比較特別：和 아 縮成 마，和 아요 縮成 마요。', '것이→게': '것이 縮成 게，聊天時常常用。'
};
export const ruleText = (r) => RULES[r] || (/＋의→/.test(r) ? `「${r.split('→')[0].replace('＋', ' + ')}」縮成 ${r.split('→')[1]}。` : '') || (/^收音/.test(r) ? `語幹沒有收音，直接把 ${r.slice(2)} 放進去當收音。` : /^ㅎ脫落＋/.test(r) ? 'ㅎ 不規則：ㅎ 脫落，母音和 아／어 縮在一起。' : r);
