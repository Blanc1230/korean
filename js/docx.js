// 小型 Word（.docx）產生器：不需要任何外部程式庫
const enc = new TextEncoder(); let CT;
const crc = (b) => { if (!CT) { CT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CT[n] = c >>> 0; } } let c = ~0; for (let i = 0; i < b.length; i++) c = CT[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = typeof text === 'string' ? enc.encode(text) : text, c = crc(d), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5a21, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    parts.push(new Uint8Array(h.buffer), n, d);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true); e.setUint16(14, 0x5a21, true); e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, n.length, true); e.setUint32(42, off, true);
    cen.push(new Uint8Array(e.buffer), n); off += 30 + n.length + d.length;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, cs, true); z.setUint32(16, off, true);
  const all = [...parts, ...cen, new Uint8Array(z.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
}
const x = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const runs = (s, o = {}) => (String(s).match(/[가-힣ㄱ-ㅎㅏ-ㅣ][가-힣ㄱ-ㅎㅏ-ㅣ .,!?~]*|[^가-힣ㄱ-ㅎㅏ-ㅣ]+/g) || ['']).map((t) => { const ko = /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(t); return `<w:r><w:rPr>${ko ? '<w:rFonts w:ascii="Batang" w:hAnsi="Batang" w:eastAsia="Batang" w:hint="eastAsia"/>' : ''}${o.b ? '<w:b/>' : ''}${o.c ? `<w:color w:val="${o.c}"/>` : ''}<w:sz w:val="${(o.s || 22) + (ko && !o.s ? 2 : 0)}"/><w:lang w:eastAsia="${ko ? 'ko-KR' : 'zh-HK'}"/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`; }).join('');
const para = (s, o = {}, p = '') => `<w:p><w:pPr>${p}</w:pPr>${runs(s, o)}</w:p>`;
const cell = (s, w, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:tcMar><w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar></w:tcPr>${para(s, { s: 20, b: o.b }, '<w:spacing w:after="0"/>')}</w:tc>`;
// blocks: ['h1'|'h2'|'h3'|'p'|'li'|'ko'|'small', text] 或 ['table', widths, rows]
export function docx(blocks, title) {
  const body = blocks.map(([k, a, b]) => {
    if (k === 'table') return `<w:tbl><w:tblPr><w:tblW w:w="${a.reduce((s, n) => s + n, 0)}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="8A8F9C"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${a.map((n) => `<w:gridCol w:w="${n}"/>`).join('')}</w:tblGrid>${b.map((r, i) => `<w:tr><w:trPr><w:cantSplit/>${i ? '' : '<w:tblHeader/>'}</w:trPr>${r.map((c, j) => cell(c, a[j], { fill: i ? '' : 'F6D5A8', b: !i || !j })).join('')}</w:tr>`).join('')}</w:tbl><w:p><w:pPr><w:spacing w:after="80"/></w:pPr></w:p>`;
    if (k[0] === 'h') return para(a, { b: true, s: { h1: 40, h2: 30, h3: 24 }[k], c: k === 'h2' ? '2B4478' : '1D2333' }, `<w:pStyle w:val="Heading${k[1]}"/><w:keepNext/><w:spacing w:before="${k === 'h1' ? 0 : k === 'h2' ? 360 : 200}" w:after="100"/><w:outlineLvl w:val="${+k[1] - 1}"/>`);
    if (k === 'li') return para('・' + a, {}, '<w:spacing w:after="50"/><w:ind w:left="280" w:hanging="220"/>');
    if (k === 'ko') return para(a, { s: 28, b: true }, '<w:keepNext/><w:spacing w:before="140" w:after="20"/>');
    if (k === 'small') return para(a, { s: 18, c: '555B6B' }, '<w:spacing w:after="80"/>');
    return para(a, {}, '<w:spacing w:after="90" w:line="300" w:lineRule="auto"/>');
  }).join('');
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const st = (id, name, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>${extra}</w:style>`;
  return zip([
    ['[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
    ['_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
    ['docProps/core.xml', H + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(title)}</dc:title></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['word/styles.xml', H + `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft JhengHei"/><w:sz w:val="22"/><w:lang w:val="en-US" w:eastAsia="zh-HK"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${st('Heading1', 'heading 1')}${st('Heading2', 'heading 2')}${st('Heading3', 'heading 3')}</w:styles>`],
    ['word/document.xml', H + `<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="600" w:footer="600" w:gutter="0"/></w:sectPr></w:body></w:document>`]
  ]);
}
export function groupNotes(G) {
  const b = [['h1', `${G.n}：${G.zh}`], ['ko', G.items.map((i) => i.name).join('、')], ['p', G.intro], ['h2', G.compare.title], ['table', [1838, ...G.compare.cols.map(() => Math.floor(7800 / G.compare.cols.length))], [[G.compare.head || '', ...G.compare.cols], ...G.compare.rows]], ['h3', G.pickTitle], ...G.pick.map(([q, a]) => ['li', `${q} → ${a}`]), ['h3', G.sameTitle], ...G.same.map(([a, b]) => ['li', `${a}　${b}`])];
  for (const i of G.items) {
    b.push(['h2', `${i.name}　${i.zh}`], ['p', i.feel], ['h3', '接續規則'], ['table', [2400, 2838, 4400], [['前面', '怎樣接', '例子'], ...i.rules]], ['h3', '留意'], ...i.limits.map((t) => ['li', t]), ['h3', '什麼時候用、對誰用'], ['p', i.scene], ['p', i.polite], ['h3', '常見錯誤'], ...i.wrong.map(([w, r, y]) => ['li', `✗ ${w}　✓ ${r}　${y}`]), ['h3', '例句']);
    for (const e of i.ex) b.push(['ko', e.ko], ['p', `${e.zh}（${e.who}）`], ['small', e.words.map(([k, z]) => `${k}：${z}`).join('　｜　')]);
  }
  b.push(['h2', '自己寫筆記'], ...Array(6).fill(['p', '＿'.repeat(38)])); return b;
}
