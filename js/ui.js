// 細工具：安全插入文字、對話框、提示
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const v = (x) => (x instanceof Raw ? x.s : Array.isArray(x) ? x.map(v).join('') : x === false || x == null ? '' : esc(x));
export const h = (st, ...a) => new Raw(st.reduce((o, s, i) => o + s + (i < a.length ? v(a[i]) : ''), ''));
// 中文句子裡的韓文自動用韓文字型和 lang
export const mix = (s) => raw(esc(s).replace(/[가-힣ㄱ-ㅎㅏ-ㅣ][가-힣ㄱ-ㅎㅏ-ㅣ ]*[가-힣ㄱ-ㅎㅏ-ㅣ]|[가-힣ㄱ-ㅎㅏ-ㅣ]/g, (m) => `<span lang="ko">${m}</span>`));
export const $ = (s, r = document) => r.querySelector(s);
let tt; export function toast(m) { document.querySelectorAll('.toast').forEach((x) => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.append(d); clearTimeout(tt); tt = setTimeout(() => d.remove(), 2600); }
// 對話框：回傳所按按鈕的值；form 欄位一併回傳
export function ask(html, buttons) {
  const d = $('#dlg'); d.innerHTML = String(h`<form method="dialog">${html}<div class="gap">${buttons.map(([val, text, cls]) => h`<button class="btn ${cls || ''}" value="${val}">${text}</button>`)}</div></form>`);
  return new Promise((ok) => { d.returnValue = ''; d.onclose = () => { const f = Object.fromEntries(new FormData($('form', d))); ok({ v: d.returnValue, f }); }; d.showModal(); });
}
export async function saveFile(name, blob) {
  const f = new File([blob], name, { type: blob.type });
  const touch = navigator.maxTouchPoints > 1 && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent);
  if (touch && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok;
}
