import init, { GaruWasm } from '../vendor/garu/garu_wasm.js';
import { Dict } from './dict.js'; import { Parser } from './parse.js'; import { S } from './store.js';
let p; const url = (u) => new URL(u, import.meta.url).href;
const get = async (u) => { const r = await fetch(url(u)); if (!r.ok) throw Error('讀取不到 ' + u); return r; };
export function engine() {
  if (!p) p = (async () => {
    const [tsv, model] = await Promise.all([get('../data/dict.tsv').then((r) => r.text()), get('../vendor/garu/base.gmdl').then((r) => r.arrayBuffer()), init({ module_or_path: url('../vendor/garu/garu_wasm_bg.wasm') })]);
    const g = new GaruWasm(new Uint8Array(model), false), parser = new Parser(g, new Dict(tsv));
    parser.sync = () => { try { g.clear_user_words(); for (const [w, es] of Object.entries(S.data.words)) if (/^[가-힣]{2,}$/.test(w) && es.some((e) => 'NP'.includes(e.pos))) g.add_user_word(w, 'NNG', 8000); } catch {} };
    return parser;
  })().catch((e) => { p = null; throw e; });
  return p;
}
export async function parseText(t) { const e = await engine(); e.sync(); return e.parse(t, S.data.words, S.data.picks); }
