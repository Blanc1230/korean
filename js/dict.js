import { WORDS } from '../content/words.js';
// 離線詞典：由한국어기초사전 製成的 TSV
export class Dict {
  constructor(tsv) {
    this.map = new Map(); this.verbs = new Map();
    for (const line of tsv.split('\n')) {
      const [w, pos, lv, hom, cls, g] = line.split('\t'); if (!g) continue;
      const e = { w, pos, lv: +lv, hom: +hom, cls, zh: g.split('｜') };
      const a = this.map.get(w); if (a) a.push(e); else this.map.set(w, [e]);
    }
  }
  get(w) { return this.map.get(w) || []; }
  has(w, posSet) { return this.get(w).some((e) => posSet.includes(e.pos)) || (WORDS.get(w) || []).some((e) => posSet.includes(e.pos)); }
  classes(stem) { const s = new Set(this.get(stem + '다').filter((e) => 'VAWY'.includes(e.pos)).map((e) => e.cls)); return s.size ? [...s] : [guess(stem)]; }
  // 常用動詞索引：前面音節＋最後音節的聲母
  bucket(pre, on) {
    if (!this._b) {
      this._b = new Map();
      for (const [w, es] of this.map) {
        if (!w.endsWith('다')) continue; const v = es.filter((e) => 'VA'.includes(e.pos) && e.lv <= 2); if (!v.length) continue;
        const st = w.slice(0, -1); if (!st) continue; const c = Math.floor((st.charCodeAt(st.length - 1) - 0xac00) / 588), k = st.slice(0, -1) + '|' + c;
        for (const cls of new Set(v.map((e) => e.cls))) (this._b.get(k) || this._b.set(k, []).get(k)).push({ st, cls });
      }
    }
    return this._b.get(pre + '|' + on) || [];
  }
}
export const guess = (st) => (/하$/.test(st) ? '여' : /(스럽|롭|답|겁|쉽|렵|맙|럽)$/.test(st) ? 'ㅂ' : '');
