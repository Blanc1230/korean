// 拆解指令和檢查 AI 回覆
export const promptFor = (text) => `你是韓語老師。請用繁體中文的書面白話文（不要用廣東話口語），拆解最後的韓文原文。學生程度約 TOPIK I。
請嚴格按照以下格式回覆。五個標題照抄，不要加其他標題、表格、粗體或開場白。不肯定的地方寫「不確定」，不要猜測。

[A]
翻譯：（全句自然翻譯）
語氣：（一句講清楚）
[B]
（每個詞一行，用｜分開 7 格，沒有就寫 -）
原文｜原型｜詞性｜意思｜助詞｜詞尾｜變形和縮寫過程
[C]
（每個文法一行，用｜分開 3 格）
文法｜意思｜接續規則
[D]
場景：
對象：（可以對誰使用）
敬語或半語：
常見錯誤：
[E]
例句1：韓文｜中文
例句2：韓文｜中文
例句3：韓文｜中文
造句1：（出一題造句練習）
造句2：（出一題造句練習）

原文：
${text}`;
const NAMES = { A: '全句翻譯和語氣', B: '逐詞拆解', C: '文法重點', D: '怎樣運用', E: '例句和造句' };
const POSMAP = [[/補助動/, 'W'], [/動詞|동사/, 'V'], [/形容|형용/, 'A'], [/代名|대명/, 'P'], [/依存|依賴|의존/, 'B'], [/名詞|명사|固有/, 'N'], [/副詞|부사/, 'D'], [/冠|관형/, 'M'], [/感嘆|感歎|감탄/, 'I'], [/數詞|수사/, 'R'], [/助詞|조사/, 'J'], [/詞尾|語尾|어미/, 'E']];
export const posOf = (s) => (POSMAP.find(([r]) => r.test(s || '')) || [0, 'N'])[1];
const none = (s) => !s || /^[-–—－無无\u5187]$/.test(s.trim());
export function readReply(raw) {
  const errors = [], data = { a: { trans: '', tone: '' }, b: [], c: [], d: {}, e: { ex: [], tasks: [] } };
  const err = (sec, msg, fix) => errors.push({ sec, msg, fix });
  const txt = (raw || '').normalize('NFC').replace(/\r/g, '').replace(/```\w*/g, '').replace(/\*\*|__/g, '').replace(/[［【]/g, '[').replace(/[］】]/g, ']').replace(/\|/g, '｜');
  if (!txt.trim()) { err('', '還沒有貼上任何內容。', '請回到 AI，複製整段回覆，再貼一次。'); return { ok: false, usable: false, errors, data }; }
  const sec = {}; let cur = null;
  for (const line of txt.split('\n')) {
    const l = line.trim().replace(/^[#>\s]+/, ''), m = l.match(/^\[\s*([A-Ea-eＡ-Ｅ])\s*\]\s*(.*)$/) || l.match(/^([A-E])\s*[.、:：)]\s*(.*)$/);
    if (m) { cur = m[1].normalize('NFKC').toUpperCase(); sec[cur] ||= []; if (m[2] && /[:：｜]/.test(m[2])) sec[cur].push(m[2]); continue; }
    if (cur && l) sec[cur].push(l.replace(/^[-•・*]\s+/, '').replace(/^\d+[.)、]\s*(?=[^\s])/, ''));
  }
  const have = Object.keys(sec);
  if (!have.length) { err('', '找不到 [A] 至 [E] 的標題。', '請回到 AI，說：「請按照我指定的 [A] 至 [E] 格式，重新回覆一次。」'); return { ok: false, usable: false, errors, data }; }
  const ask = (s, what) => `請補上 [${s}] ${what || NAMES[s]}，格式不變，其他部分不用重複。`;
  for (const s of 'ABCDE') if (!sec[s]) err(s, `缺少 [${s}] ${NAMES[s]}。`, ask(s));
  const val = (arr, re) => { const i = (arr || []).findIndex((l) => re.test(l)); if (i < 0) return ''; let v = arr[i].replace(re, '').replace(/^\s*[:：]\s*/, ''); if (!v && arr[i + 1] && !/^[^：:]{1,8}[：:]/.test(arr[i + 1])) v = arr[i + 1]; return v.replace(/^[（(](全句自然翻譯|一句講清楚)[)）]$/, '').trim(); };
  if (sec.A) { data.a.trans = val(sec.A, /^(全句)?(自然)?翻譯/); data.a.tone = val(sec.A, /^語氣/); if (!data.a.trans) err('A', '[A] 找不到「翻譯：」。', ask('A', '「翻譯：」和「語氣：」')); }
  const cells = (l) => l.replace(/^｜|｜$/g, '').split('｜').map((x) => x.trim());
  const skip = (c) => /^(原文|文法)$/.test(c[0]) || c.every((x) => /^:?-{2,}:?$/.test(x) || !x);
  if (sec.B) {
    let badRow = 0;
    for (const l of sec.B) { if (!l.includes('｜')) { if (/[가-힣]/.test(l)) badRow++; continue; } const c = cells(l); if (skip(c)) continue; if (c.length < 4 || !/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(c[0])) { badRow++; continue; }
      data.b.push({ w: c[0], base: none(c[1]) ? c[0] : c[1].replace(/\s*[（(].*$/, ''), pos: c[2] || '', zh: c[3] || '', josa: none(c[4]) ? '' : c[4], end: none(c[5]) ? '' : c[5], change: none(c[6]) ? '' : c.slice(6).join('｜') }); }
    if (!data.b.length) err('B', '[B] 沒有一行讀得到。每個詞要佔一行，用｜分開。', ask('B', '每個詞一行，用｜分開 7 格')); else if (badRow) err('B', `[B] 有 ${badRow} 行格式不對，已經略過。`, ask('B', '每個詞一行，用｜分開 7 格'));
  }
  if (sec.C) {
    for (const l of sec.C) { if (!l.includes('｜')) continue; const c = cells(l); if (skip(c) || !/[가-힣]/.test(c[0])) continue; data.c.push({ name: c[0], zh: c[1] || '', rule: none(c[2]) ? '' : c.slice(2).join('｜') }); }
    if (!data.c.length) err('C', '[C] 沒有一行讀得到。', ask('C', '文法重點，每行用｜分開 3 格')); else if (data.c.some((x) => !x.rule)) err('C', '[C] 缺少「接續規則」。', ask('C', '的接續規則'));
  }
  if (sec.D) { const D = [['scene', /^(適用)?場景/, '場景'], ['who', /^對象/, '對象'], ['polite', /^(敬語或半語|敬語|半語)/, '敬語或半語'], ['mistake', /^常見錯誤/, '常見錯誤']], miss = []; for (const [k, r, n] of D) { data.d[k] = val(sec.D, r); if (!data.d[k]) miss.push(n); } if (miss.length) err('D', `[D] 缺少「${miss.join('」「')}」。`, ask('D', `「${miss.join('」「')}」`)); }
  if (sec.E) {
    for (const l of sec.E) { const m = l.match(/^例句\s*[\d１-３]*\s*[:：.]?\s*(.+)$/); if (m && m[1].includes('｜')) { const [ko, zh] = cells(m[1]); data.e.ex.push({ ko, zh }); continue; } const p = l.match(/^造句(?:練習)?\s*[\d１-３]*\s*[:：.]?\s*(.+)$/); if (p) data.e.tasks.push(p[1]); }
    if (data.e.ex.length < 3) err('E', `[E] 需要 3 句例句，現在讀到 ${data.e.ex.length} 句。`, ask('E', '3 句例句，格式「例句1：韓文｜中文」')); if (data.e.tasks.length < 2) err('E', `[E] 需要 2 題造句，現在讀到 ${data.e.tasks.length} 題。`, ask('E', '2 題造句，格式「造句1：題目」'));
  }
  return { ok: !errors.length, usable: !!(data.a.trans || data.b.length || data.c.length), errors, data };
}
// 提示可能是私人資料的內容
export function privacy(text, names = []) {
  const out = []; for (const n of names) out.push({ t: n, k: '看起來像人名', to: '○○' });
  for (const [re, k, to] of [[/https?:\/\/\S+|www\.\S+/g, '網址', '（網址）'], [/[\w.+-]+@[\w-]+\.[\w.]+/g, '電郵', '（電郵）'], [/(?:\+?\d[\d\-\s]{6,}\d)/g, '號碼', '（號碼）'], [/@[\w.]{2,}/g, '帳號', '（帳號）'], [/[가-힣]{1,8}(?:대학교|고등학교|대학원|중학교)/g, '學校', '○○학교'], [/[가-힣]{1,6}(?:동|로|길)\s?\d+(?:-\d+)?(?:번지|호)?/g, '地址', '（地址）']]) for (const m of text.matchAll(re)) if (!out.some((o) => o.t.includes(m[0].trim()))) out.push({ t: m[0].trim(), k, to });
  return out;
}
