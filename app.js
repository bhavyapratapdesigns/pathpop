{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('svgvault:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('svgvault:' + k, JSON.stringify(v)); } catch {} }
};

/* ---------- toast, copy, download ---------- */
let toastT;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2200);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
  catch { toast('Copy was blocked here. Select the code and copy it by hand.'); }
}
let dl = null;
try { window.claude?.use?.('downloads').then(d => { dl = d; }).catch(() => {}); } catch {}
async function save(filename, data) {
  if (dl) {
    try { await dl.save({ filename, data }); toast('Saved ' + filename); }
    catch (e) { if (e?.code !== 'declined') toast('Could not save the file here (' + (e?.code || 'error') + ')'); }
    return;
  }
  // Plain hosting: normal browser download.
  const blob = data instanceof Blob ? data : new Blob([data], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function svgToPng(svg, maxSide) {
  return new Promise((res, rej) => {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    let w = parseFloat(doc.getAttribute('width')), h = parseFloat(doc.getAttribute('height'));
    const vb = (doc.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    if (!w || !h) { w = vb[2] || 512; h = vb[3] || 512; }
    const k = maxSide ? Math.max(1, maxSide / Math.max(w, h)) : 1;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? res(b) : rej(new Error('PNG failed')), 'image/png');
    };
    img.onerror = () => rej(new Error('PNG failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
const fmtBytes = n => n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB';

/* ---------- routing ---------- */
const views = ['icons', 'text', 'image'];
function route() {
  const h = location.hash.slice(1);
  const v = views.includes(h) ? h : 'icons';
  views.forEach(x => { $('v-' + x).hidden = x !== v; });
  document.querySelectorAll('#tabs a').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  moveInd();
  if (v === 'text') renderText();
  if (h === 'library') requestAnimationFrame(() => $('library').scrollIntoView());
  else if (views.includes(h)) scrollTo(0, 0);
}
addEventListener('hashchange', route);
function moveInd() {
  const a = document.querySelector('#tabs a[aria-current]'), ind = $('ind');
  if (!a) return;
  ind.style.left = a.offsetLeft + 'px'; ind.style.width = a.offsetWidth + 'px';
}
// Keep the sticky search bar right under the sticky nav, whatever its height.
const navRO = new ResizeObserver(() => {
  const nw = $('navwrap'), sticky = getComputedStyle(nw).position === 'sticky';
  document.documentElement.style.setProperty('--navh', (sticky ? nw.offsetHeight : 0) + 'px');
  moveInd();
});
navRO.observe(document.body);
document.fonts?.ready.then(moveInd);

/* ---------- icons ---------- */
let icons = [];
const INKS = ['#141414', '#2f45ff', '#e5484d', '#0d9488', '#f59e0b'];
const DEF = { q: '', type: 'all', cat: 'All', color: '#141414', size: 32, stroke: 2, brand: false };
const g = { ...DEF, ...store.get('lib', {}), q: '' };
const icoById = n => icons.find(i => i.s === 'ui' && i.n === n);

function iconSVG(ic, o = {}) {
  const size = o.size || 24, color = o.color || 'currentColor', sw = o.stroke ?? 2;
  let pre = '', vb = '0 0 24 24';
  if (o.bgMode && o.bgMode !== 'none') {
    vb = '-5 -5 34 34';
    pre = o.bgMode === 'circle'
      ? `<circle cx="12" cy="12" r="17" fill="${o.bg}"/>`
      : `<rect x="-5" y="-5" width="34" height="34" rx="7" fill="${o.bg}"/>`;
  }
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${vb}"`;
  if (ic.s === 'ui')
    return `${head} fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${pre ? pre.replace('/>', ' stroke="none"/>') : ''}${ic.b}</svg>`;
  return `${head}>${pre}<path fill="${color}" d="${ic.b}"/></svg>`;
}

function saveLib() { store.set('lib', { type: g.type, cat: g.cat, color: g.color, size: g.size, stroke: g.stroke, brand: g.brand }); }
function catList() {
  return ['All', ...new Set(icons.filter(i => g.type === 'all' || i.s === g.type).map(i => i.c))];
}
function renderPanel() {
  const cs = catList(); if (!cs.includes(g.cat)) g.cat = 'All';
  $('chips').innerHTML = cs.map(c => `<button class="chip" type="button" data-c="${esc(c)}" aria-pressed="${c === g.cat}">${esc(c)}</button>`).join('');
  $('fType').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === g.type));
  $('fSw').innerHTML = INKS.map(c => `<button type="button" data-ink="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === g.color}"></button>`).join('') +
    `<input type="color" id="gColor" value="${g.color}" aria-label="Custom colour">`;
  $('gSize').value = $('gSizeO').textContent = g.size;
  $('gStroke').value = $('gStrokeO').textContent = g.stroke;
  $('gBrand').checked = g.brand;
}
function filtered() {
  const q = g.q.trim().toLowerCase();
  return icons.filter(i =>
    (g.type === 'all' || i.s === g.type) && (g.cat === 'All' || i.c === g.cat) &&
    (!q || i.l.toLowerCase().includes(q) || i.n.includes(q) || i.c.toLowerCase().includes(q)));
}
function renderStatus(n) {
  $('count').textContent = `${n} of ${icons.length} icons`;
  const act = [];
  if (g.type !== 'all') act.push(['type', g.type === 'ui' ? 'UI icons' : 'Brand logos']);
  if (g.cat !== 'All') act.push(['cat', g.cat]);
  $('actives').innerHTML = act.map(([k, l]) => `<span class="active">${esc(l)}<button type="button" data-clear="${k}" aria-label="Remove filter ${esc(l)}">✕</button></span>`).join(' ');
  $('fBadge').hidden = !act.length; $('fBadge').textContent = act.length;
}
function renderGrid() {
  const list = filtered();
  renderStatus(list.length);
  const grid = $('grid');
  grid.style.setProperty('--sz', g.size + 'px');
  grid.style.color = g.color;
  grid.classList.toggle('branded', g.brand);
  grid.classList.toggle('selecting', selecting);
  grid.innerHTML = list.length ? list.map(i => {
    const col = g.brand && i.h ? '#' + i.h : 'currentColor';
    const id = i.s + ':' + i.n;
    return `<button class="ico" type="button" data-id="${esc(id)}" title="${esc(i.l)}"${selecting ? ` aria-pressed="${picked.has(id)}"` : ''}>${iconSVG(i, { color: col, stroke: g.stroke })}<span>${esc(i.l)}</span></button>`;
  }).join('') : `<div class="empty"><strong>Nothing here yet</strong>No icons match “${esc(g.q)}”. Try a shorter word or clear your filters.</div>`;
}
function setPanel(open) {
  $('fPanel').hidden = !open; $('pScrim').hidden = !open; $('fOpen').setAttribute('aria-expanded', open);
  if (open) renderPanel();
}
$('fOpen').addEventListener('click', () => setPanel($('fPanel').hidden));
$('fDone').addEventListener('click', () => { setPanel(false); $('fOpen').focus(); });
document.addEventListener('click', e => { if (!$('fPanel').hidden && !e.composedPath().some(n => n.id === 'fPanel' || n.id === 'fOpen')) setPanel(false); });
$('q').addEventListener('input', e => { g.q = e.target.value; $('clearq').hidden = !g.q; renderGrid(); });
$('clearq').addEventListener('click', e => { e.preventDefault(); $('q').value = g.q = ''; $('clearq').hidden = true; renderGrid(); $('q').focus(); });
addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('v-icons').hidden) { e.preventDefault(); $('library').scrollIntoView(); $('q').focus(); }
  if (e.key === 'Escape' && !$('fPanel').hidden) { setPanel(false); $('fOpen').focus(); }
});
$('fPanel').addEventListener('click', e => {
  const c = e.target.closest('.chip'), t = e.target.closest('#fType button'), ink = e.target.closest('[data-ink]');
  if (c) g.cat = c.dataset.c;
  else if (t) g.type = t.dataset.t;
  else if (ink) g.color = ink.dataset.ink;
  else return;
  saveLib(); renderPanel(); renderGrid();
});
$('fPanel').addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'gColor') { g.color = e.target.value; $('fSw').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  else if (id === 'gSize') { g.size = +e.target.value; $('gSizeO').textContent = g.size; }
  else if (id === 'gStroke') { g.stroke = +e.target.value; $('gStrokeO').textContent = g.stroke; }
  else if (id === 'gBrand') g.brand = e.target.checked;
  else return;
  saveLib(); renderGrid();
});
$('fReset').addEventListener('click', () => { Object.assign(g, DEF, { q: g.q }); saveLib(); renderPanel(); renderGrid(); });
$('actives').addEventListener('click', e => {
  const b = e.target.closest('[data-clear]'); if (!b) return;
  if (b.dataset.clear === 'type') g.type = 'all'; else g.cat = 'All';
  saveLib(); renderGrid();
});

/* hero stickers, drawn from the icon set */
function decorate() {
  document.querySelectorAll('[data-st]').forEach(el => { const ic = icoById(el.dataset.st); if (ic) el.innerHTML = iconSVG(ic, { color: el.dataset.c || '#141414', stroke: 1.75 }); });
}

/* ---------- icon studio (one icon or many) ---------- */
const ST_DEF = { style: 'outline', corners: 'round', stroke: 2, opacity: 100, size: 128, c1: '#141414', c2: '#9aa6ff', brandCol: false, grad: false, angle: 45, bg: 'none', bgc: '#d9ddff', pad: 5, shadow: false, sy: 1.5, blur: 1.5, so: 30, sc: '#141414', fmt: 'svg' };
const st = { ...ST_DEF, ...store.get('studio', {}) };
const PALS = [
  ['Ink', '#141414', '#8d8a84', '#f3f2ef'], ['Cobalt', '#2f45ff', '#9aa6ff', '#eef0ff'],
  ['Sunset', '#ff5733', '#ffc300', '#fff3e6'], ['Forest', '#0f766e', '#84cc16', '#ecfdf5'],
  ['Berry', '#be185d', '#a855f7', '#fdf2f8'], ['Ocean', '#0369a1', '#22d3ee', '#ecfeff'],
  ['Night', '#ffffff', '#818cf8', '#111827'], ['Saffron', '#ea580c', '#16a34a', '#fff7ed'],
];
let sel = [];          // icons open in the studio
let selecting = false; // selection mode in the grid
const picked = new Map();

function studioSVG(ic, o, uid, size) {
  const ui = ic.s === 'ui';
  const c1 = o.brandCol && ic.h ? '#' + ic.h : o.c1;
  const P = o.bg === 'none' ? (o.shadow ? 1.5 : 0) : o.pad;
  const W = 24 + 2 * P;
  let defs = '';
  if (o.grad) {
    const r = o.angle * Math.PI / 180, cx = Math.cos(r) * 12, cy = Math.sin(r) * 12;
    defs += `<linearGradient id="${uid}-g" gradientUnits="userSpaceOnUse" x1="${(12 - cx).toFixed(2)}" y1="${(12 - cy).toFixed(2)}" x2="${(12 + cx).toFixed(2)}" y2="${(12 + cy).toFixed(2)}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${o.c2}"/></linearGradient>`;
  }
  if (o.shadow) defs += `<filter id="${uid}-s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="${o.sy}" stdDeviation="${o.blur}" flood-color="${o.sc}" flood-opacity="${o.so / 100}"/></filter>`;
  const paint = o.grad ? `url(#${uid}-g)` : c1;
  let bg = '';
  if (o.bg === 'circle') bg = `<circle cx="12" cy="12" r="${W / 2}" fill="${o.bgc}"/>`;
  else if (o.bg !== 'none') bg = `<rect x="${-P}" y="${-P}" width="${W}" height="${W}" rx="${o.bg === 'rounded' ? (W * 0.24).toFixed(2) : 0}" fill="${o.bgc}"/>`;
  const sw = ui ? o.stroke : o.stroke / 2;
  const sharp = o.corners === 'sharp';
  const line = `stroke-width="${sw}" stroke-linecap="${sharp ? (ui ? 'square' : 'butt') : 'round'}" stroke-linejoin="${sharp ? 'miter' : 'round'}"`;
  const body = ui ? ic.b : `<path d="${ic.b}"/>`;
  let art;
  if (o.style === 'filled') art = ui ? `<g fill="${paint}" stroke="${paint}" ${line}>${body}</g>` : `<g fill="${paint}">${body}</g>`;
  else if (o.style === 'duotone') art = `<g fill="${o.c2}" fill-opacity="0.45" stroke="none">${body}</g><g fill="none" stroke="${paint}" ${line}>${body}</g>`;
  else art = `<g fill="none" stroke="${paint}" ${line}>${body}</g>`;
  const wrapAttr = (o.opacity < 100 ? ` opacity="${o.opacity / 100}"` : '') + (o.shadow ? ` filter="url(#${uid}-s)"` : '');
  if (wrapAttr) art = `<g${wrapAttr}>${art}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-P} ${-P} ${W} ${W}">${defs ? `<defs>${defs}</defs>` : ''}${bg}${art}</svg>`;
}
// Brand logos are filled shapes: "Outline" traces their edge, which reads as a line version.
const one = () => sel.length === 1;
const svgOf = (ic, size) => studioSVG(ic, st, 'pp-' + ic.n, size ?? st.size);
const compName = ic => { const n = ic.l.replace(/[^a-z0-9]+/gi, ' ').trim().split(' ').map(w => w[0].toUpperCase() + w.slice(1)).join('') + 'Icon'; return /^\d/.test(n) ? 'I' + n : n; };
const toJSX = svg => svg.replace(/ ([a-z]+(?:-[a-z]+)+)=/g, (m, a) => ' ' + a.replace(/-([a-z])/g, (x, c) => c.toUpperCase()) + '=').replace('<svg ', '<svg {...props} ');
function sprite() {
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n` + sel.map(ic => {
    const s = svgOf(ic), vb = s.match(/viewBox="([^"]+)"/)[1];
    return `  <symbol id="icon-${ic.n}" viewBox="${vb}">${s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</symbol>`;
  }).join('\n') + '\n</svg>';
}
function codeFor() {
  if (!one()) return st.fmt === 'jsx'
    ? sel.map(ic => `export function ${compName(ic)}(props) {\n  return (\n    ${toJSX(svgOf(ic))}\n  );\n}`).join('\n\n')
    : sprite();
  const svg = svgOf(sel[0]);
  if (st.fmt === 'jsx') return `export function ${compName(sel[0])}(props) {\n  return (\n    ${toJSX(svg)}\n  );\n}`;
  if (st.fmt === 'css') return `.icon-${sel[0].n} {\n  width: ${st.size}px;\n  height: ${st.size}px;\n  background: url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}") center / contain no-repeat;\n}`;
  return svg;
}
function syncControls() {
  document.querySelectorAll('#drawer [data-k]').forEach(el => {
    const k = el.dataset.k;
    if (el.classList.contains('seg')) el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st[k]));
    else if (el.type === 'checkbox') el.checked = !!st[k];
    else el.value = st[k];
  });
  const unit = { opacity: '%', angle: '°', size: '' };
  document.querySelectorAll('#drawer [data-o]').forEach(o => o.textContent = st[o.dataset.o] + (unit[o.dataset.o] || ''));
  const fmts = one() ? [['svg', 'SVG'], ['jsx', 'React'], ['css', 'CSS']] : [['svg', 'SVG sprite'], ['jsx', 'React']];
  if (!fmts.some(f => f[0] === st.fmt)) st.fmt = 'svg';
  $('dFmt').innerHTML = fmts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === st.fmt}">${l}</button>`).join('');
}
function renderStudio() {
  const stage = $('dStage');
  stage.classList.toggle('checker', st.bg === 'none');
  stage.innerHTML = one() ? svgOf(sel[0], 240) : `<div class="multi">${sel.map(ic => `<div title="${esc(ic.l)}">${svgOf(ic, 64)}</div>`).join('')}</div>`;
  $('dCode').textContent = codeFor();
  $('dUsage').textContent = one()
    ? (st.fmt === 'svg' ? 'Paste this straight into Figma, Illustrator or your HTML.' : st.fmt === 'jsx' ? 'Drop it into a React project and use it like any component.' : 'Add the class to any element.')
    : (st.fmt === 'svg' ? 'Put the sprite once in your page, then show any icon with <svg><use href="#icon-name"/></svg>.' : 'One React component per icon.');
  $('dActions').innerHTML = one()
    ? `<button class="btn blue" type="button" data-act="svg" data-src="icon">Download SVG</button><button class="btn" type="button" data-act="png" data-src="icon">PNG</button><button class="btn dark" type="button" data-act="copy" data-src="icon">Copy SVG</button><span class="hint">${st.size} × ${st.size} px · PNG at the same size</span>`
    : `<button class="btn blue" type="button" id="dZip">Download all (ZIP)</button><button class="btn" type="button" id="dSprite">Sprite</button><button class="btn dark" type="button" id="dCopyAll">Copy sprite</button><span class="hint">${sel.length} icons · ZIP has SVG and ${st.size}px PNG files</span>`;
  store.set('studio', st);
}
function openStudio(list) {
  sel = list; if (!sel.length) return;
  $('dName').textContent = one() ? sel[0].l : `${sel.length} icons`;
  $('dCat').textContent = one()
    ? (sel[0].s === 'ui' ? 'UI icon · ' : 'Brand logo · ') + sel[0].c + (sel[0].h ? ' · brand colour #' + sel[0].h : '')
    : 'Every change applies to all of them';
  $('dBrandRow').hidden = !sel.some(i => i.h);
  syncControls(); renderStudio();
  $('scrim').hidden = $('drawer').hidden = false;
  document.body.style.overflow = 'hidden';
  $('dClose').focus();
}
function closeDrawer() { $('scrim').hidden = $('drawer').hidden = true; document.body.style.overflow = ''; }
$('dClose').addEventListener('click', closeDrawer);
$('scrim').addEventListener('click', closeDrawer);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('drawer').hidden) closeDrawer(); });
$('dReset').addEventListener('click', () => { Object.assign(st, ST_DEF); syncControls(); renderStudio(); });
$('dTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  $('dTabs').querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('.s-pane').forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
  $('dPanes').scrollTop = 0;
});
$('dPanes').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  st[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
  // Turning on a gradient or picking a 2nd colour only shows if the style uses it.
  syncControls(); renderStudio();
});
$('dPanes').addEventListener('click', e => {
  const sb = e.target.closest('.seg[data-k] button, #dFmt button');
  if (sb) { const k = sb.closest('#dFmt') ? 'fmt' : sb.closest('.seg').dataset.k; st[k] = sb.dataset.v; syncControls(); renderStudio(); return; }
  const pb = e.target.closest('[data-pal]');
  if (pb) { const p = PALS[+pb.dataset.pal]; st.c1 = p[1]; st.c2 = p[2]; st.bgc = p[3]; st.brandCol = false; if (st.bg === 'none' && p[0] === 'Night') st.bg = 'rounded'; syncControls(); renderStudio(); }
});
$('dPals').innerHTML = PALS.map((p, i) => `<button type="button" data-pal="${i}"><i><b style="background:${p[1]}"></b><b style="background:${p[2]}"></b><b style="background:${p[3]}"></b></i>${p[0]}</button>`).join('');
$('dCopyCode').addEventListener('click', () => copy(codeFor()));

/* exports for a set of icons */
const enc = new TextEncoder();
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = u => { let c = 0xffffffff; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) { // files: [{name, data: Uint8Array}] stored without compression
  const parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
    parts.push(h, name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c, name);
    off += 30 + name.length + n;
  }
  const size = central.reduce((a, x) => a + x.byteLength, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e], { type: 'application/zip' });
}
$('dActions').addEventListener('click', async e => {
  const id = e.target.closest('button')?.id;
  if (id === 'dCopyAll') return copy(sprite());
  if (id === 'dSprite') return save('pathpop-sprite.svg', sprite());
  if (id === 'dZip') {
    toast(`Packing ${sel.length} icons…`);
    const files = [];
    for (const ic of sel) {
      const s = svgOf(ic);
      files.push({ name: `svg/${ic.n}.svg`, data: enc.encode(s) });
      try { files.push({ name: `png/${ic.n}.png`, data: new Uint8Array(await (await svgToPng(s, st.size)).arrayBuffer()) }); } catch {}
    }
    files.push({ name: 'sprite.svg', data: enc.encode(sprite()) });
    save(`pathpop-${sel.length}-icons.zip`, zip(files));
  }
});

/* selection mode in the grid */
function renderSelbar() {
  $('selbar').hidden = !selecting;
  $('selN').textContent = `${picked.size} selected`;
  $('selGo').disabled = !picked.size;
  $('selGo').textContent = picked.size > 1 ? `Customise ${picked.size} together` : 'Customise';
}
function setSelecting(on) {
  selecting = on; if (!on) picked.clear();
  $('selMode').setAttribute('aria-pressed', on);
  renderGrid(); renderSelbar();
}
$('selMode').addEventListener('click', () => setSelecting(!selecting));
$('selClear').addEventListener('click', () => { picked.clear(); renderGrid(); renderSelbar(); });
$('selAll').addEventListener('click', () => { filtered().forEach(i => picked.set(i.s + ':' + i.n, i)); renderGrid(); renderSelbar(); });
$('selGo').addEventListener('click', () => openStudio([...picked.values()]));
$('grid').addEventListener('click', e => {
  const b = e.target.closest('.ico'); if (!b) return;
  const [s, n] = b.dataset.id.split(':'), ic = icons.find(i => i.s === s && i.n === n); if (!ic) return;
  if (!selecting) return openStudio([ic]);
  if (picked.has(b.dataset.id)) picked.delete(b.dataset.id); else picked.set(b.dataset.id, ic);
  b.setAttribute('aria-pressed', picked.has(b.dataset.id)); renderSelbar();
});
function seg(id, key, attr, after) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    after(b.dataset[attr]);
  });
}

/* ---------- text to SVG ---------- */
const FONTS = [
  ['Inter Extra Bold', 'fonts/inter-latin-800-normal.woff'],
  ['Space Grotesk Bold', 'fonts/space-grotesk-latin-700-normal.woff'],
  ['Bebas Neue', 'fonts/bebas-neue-latin-400-normal.woff'],
  ['Playfair Display Bold', 'fonts/playfair-display-latin-700-normal.woff'],
  ['Pacifico', 'fonts/pacifico-latin-400-normal.woff'],
];
const fontCache = {};
let curFont = '0';
function renderFonts() {
  const list = FONTS.map((f, i) => [String(i), f[0], 'pp-font-' + i]);
  if (fontCache.custom) list.push(['custom', fontCache.customName, 'pp-font-custom']);
  $('tFonts').innerHTML = list.map(([v, n, fam]) =>
    `<button type="button" data-f="${v}" aria-pressed="${v === curFont}" style="font-family:'${fam}',var(--sans)">Aa ${esc(n.replace(/ (Bold|Extra Bold)$/, ''))}<small>${v === 'custom' ? 'yours' : esc((n.match(/(Extra Bold|Bold)$/) || ['Regular'])[0])}</small></button>`).join('');
}
// Load each typeface for its preview button too.
FONTS.forEach((f, i) => { try { const ff = new FontFace('pp-font-' + i, `url(${f[1]})`); ff.load().then(x => document.fonts.add(x)).catch(() => {}); } catch {} });
$('tFonts').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  curFont = b.dataset.f; renderFonts(); renderText();
});
let tAlign = 'start', textSVG = '', tBusy = 0;
async function getFont(i) {
  if (fontCache[i]) return fontCache[i];
  const buf = await (await fetch(FONTS[i][1])).arrayBuffer();
  return fontCache[i] = opentype.parse(buf);
}
async function renderText() {
  const my = ++tBusy;
  let font;
  try { font = curFont === 'custom' ? fontCache.custom : await getFont(+curFont); }
  catch { $('tStage').innerHTML = '<p class="bad">That font could not be loaded.</p>'; return; }
  if (my !== tBusy || !font) return;
  const size = +$('tSize').value, ls = +$('tSpace').value, lh = +$('tLine').value, sw = +$('tStrokeW').value;
  ['tSize', 'tSpace', 'tLine', 'tStrokeW'].forEach(k => $(k + 'O').textContent = $(k).value);
  const lines = $('tText').value.split('\n');
  const widths = lines.map(l => font.getAdvanceWidth(l, size, { letterSpacing: ls }));
  const maxW = Math.max(...widths, 1);
  const paths = lines.map((l, i) => {
    const x = tAlign === 'middle' ? (maxW - widths[i]) / 2 : tAlign === 'end' ? maxW - widths[i] : 0;
    return font.getPath(l, x, size * (0.85 + i * lh), size, { letterSpacing: ls });
  });
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  paths.forEach(p => { const b = p.getBoundingBox(); if (b.x2 > b.x1) { x1 = Math.min(x1, b.x1); y1 = Math.min(y1, b.y1); x2 = Math.max(x2, b.x2); y2 = Math.max(y2, b.y2); } });
  if (!isFinite(x1)) { $('tStage').innerHTML = '<p class="note">Type something to see it here.</p>'; textSVG = ''; $('tMeta').textContent = ''; return; }
  const pad = sw / 2 + 2, w = x2 - x1 + pad * 2, h = y2 - y1 + pad * 2;
  const dAttr = paths.map(p => p.toPathData(2)).join(' ');
  const strokeAttr = sw > 0 ? ` stroke="${$('tStroke').value}" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke"` : '';
  textSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${Math.ceil(h)}" viewBox="${(x1 - pad).toFixed(2)} ${(y1 - pad).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}"><path fill="${$('tFill').value}"${strokeAttr} d="${dAttr}"/></svg>`;
  $('tStage').innerHTML = textSVG;
  $('tMeta').textContent = `${Math.ceil(w)} × ${Math.ceil(h)} px · ${fmtBytes(new Blob([textSVG]).size)} · letters converted to outlines`;
  store.set('text', $('tText').value);
}
$('tText').value = store.get('text', 'Hello SVG');
['tText', 'tSize', 'tSpace', 'tLine', 'tFill', 'tStroke', 'tStrokeW'].forEach(k => $(k).addEventListener('input', renderText));
seg('tAlign', 'a', 'a', v => { tAlign = v; renderText(); });
$('tFontFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    fontCache.custom = opentype.parse(await f.arrayBuffer());
    fontCache.customName = f.name.replace(/\.[^.]+$/, '');
    try { const ff = new FontFace('pp-font-custom', await f.arrayBuffer()); document.fonts.add(await ff.load()); } catch {}
    curFont = 'custom'; renderFonts(); renderText();
  } catch { toast('That file is not a font this tool can read. Try a .ttf or .otf.'); }
});

/* ---------- image to SVG ---------- */
const PRESETS = {
  logo: { colors: 6, detail: 6, speck: 8, blur: 0 },
  bw: { colors: 2, detail: 7, speck: 6, blur: 1 },
  detail: { colors: 16, detail: 9, speck: 2, blur: 0 },
};
let worker = null, srcData = null, bgColor = null, imageSVG = '', traceId = 0, traceTimer;
function getWorker() {
  if (!worker) {
    worker = new Worker('trace-worker.js');
    worker.onmessage = e => { if (e.data.id === traceId) onTraced(e.data); };
  }
  return worker;
}
function loadImage(src) {
  const img = new Image();
  img.onload = () => {
    const max = 640, k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, c.width, c.height);
    srcData = x.getImageData(0, 0, c.width, c.height);
    const p = srcData.data, W = c.width, H = c.height;
    const corners = [0, W - 1, (H - 1) * W, H * W - 1].map(i => [p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]]);
    // Average the four corners: that is the most likely background.
    bgColor = corners.reduce((a, b) => a.map((v, i) => v + b[i] / 4), [0, 0, 0, 0]);
    $('iImg').src = src;
    $('iDrop').hidden = true; $('iWork').hidden = $('iDock').hidden = $('iReplace').hidden = false;
    imageSVG = ''; $('iStage').innerHTML = '';
    trace();
  };
  img.onerror = () => toast('That image could not be opened.');
  img.src = src;
}
// Popular-colour palette: count colours in coarse bins, then take the most
// common ones that are clearly different from each other. This keeps the
// flat colours of a logo and skips the in-between shades of anti-aliasing.
function palette(imgd, n) {
  const bins = new Map(), p = imgd.data;
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3] < 128 ? 0 : 1;
    const key = a ? ((p[i] >> 3) << 10) | ((p[i + 1] >> 3) << 5) | (p[i + 2] >> 3) : -1;
    let b = bins.get(key);
    if (!b) bins.set(key, b = { n: 0, r: 0, g: 0, b: 0, a });
    b.n++; b.r += p[i]; b.g += p[i + 1]; b.b += p[i + 2];
  }
  const list = [...bins.values()].sort((x, y) => y.n - x.n)
    .map(b => ({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n, a: b.a ? 255 : 0, n: b.n }));
  const pick = [];
  for (const minD of [60, 35, 18, 0]) {
    for (const c of list) {
      if (pick.length >= n) break;
      if (pick.includes(c)) continue;
      if (pick.every(q => (q.a === 0) !== (c.a === 0) || Math.hypot(q.r - c.r, q.g - c.g, q.b - c.b) > minD) && (c.a || !pick.some(q => !q.a))) pick.push(c);
    }
    if (pick.length >= n) break;
  }
  return pick.map(c => ({ r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b), a: c.a }));
}
function trace() {
  if (!srcData) return;
  clearTimeout(traceTimer);
  traceTimer = setTimeout(() => {
    const det = +$('iDetail').value;
    const thr = 2.6 - det * 0.24; // detail 1 → 2.36, detail 10 → 0.2
    const opts = {
      pal: palette(srcData, +$('iColors').value), colorquantcycles: 1,
      ltres: thr, qtres: thr, pathomit: +$('iSpeck').value,
      blurradius: +$('iBlur').value, blurdelta: 20,
      rightangleenhance: true, mincolorratio: 0, roundcoords: 1, linefilter: det < 5, viewbox: true, desc: false, strokewidth: 0
    };
    $('iMeta').textContent = 'Tracing…';
    getWorker().postMessage({ id: ++traceId, imgd: srcData, opts });
  }, 120);
}
function onTraced({ svg, error }) {
  if (error) { $('iMeta').innerHTML = '<span class="bad">Tracing failed. Try fewer colours.</span>'; return; }
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  const W = srcData.width, H = srcData.height;
  root.setAttribute('width', W); root.setAttribute('height', H);
  root.removeAttribute('version'); root.removeAttribute('desc');
  const paths = [...root.querySelectorAll('path')];
  const rgb = s => (s.match(/\d+(\.\d+)?/g) || []).map(Number);
  paths.forEach(p => { if (p.getAttribute('opacity') === '0') p.remove(); p.removeAttribute('stroke'); p.removeAttribute('stroke-width'); });
  if ($('iBg').checked && bgColor) {
    const dist = f => { const c = rgb(f); return Math.hypot(c[0] - bgColor[0], c[1] - bgColor[1], c[2] - bgColor[2]); };
    root.querySelectorAll('path').forEach(p => { if (dist(p.getAttribute('fill')) < 40 || bgColor[3] < 20 && +p.getAttribute('opacity') < 0.2) p.remove(); });
  }
  // Group paths by colour and switch to hex so recolouring is easy.
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const groups = {};
  root.querySelectorAll('path').forEach(p => {
    const h = hex(rgb(p.getAttribute('fill')));
    p.setAttribute('fill', h);
    if (p.getAttribute('opacity') === '1') p.removeAttribute('opacity');
    (groups[h] = groups[h] || []).push(p);
  });
  imageSVG = new XMLSerializer().serializeToString(root).replace(/ xmlns:xlink="[^"]*"/, '');
  window.__traceGroups = Object.keys(groups);
  renderSwatches(Object.keys(groups));
  showImageSVG();
}
function showImageSVG() {
  $('iStage').innerHTML = imageSVG;
  const n = (imageSVG.match(/<path/g) || []).length;
  $('iMeta').textContent = `${n} shapes · ${fmtBytes(new Blob([imageSVG]).size)}` + (n > 1500 ? ' · that is a lot of shapes. This image may be too detailed to trace well.' : '');
}
function renderSwatches(cols) {
  $('iSwatches').innerHTML = cols.length
    ? cols.map(c => `<label><input type="color" value="${c}" data-orig="${c}" aria-label="Recolour ${c}">${c}</label>`).join('')
    : '<span class="note">Nothing left after removing the background. Untick “Remove background”.</span>';
}
$('iSwatches').addEventListener('input', e => {
  const inp = e.target; if (!inp.dataset.orig) return;
  const from = inp.dataset.cur || inp.dataset.orig;
  imageSVG = imageSVG.split(`fill="${from}"`).join(`fill="${inp.value}"`);
  inp.dataset.cur = inp.value;
  showImageSVG();
});
['iColors', 'iDetail', 'iSpeck', 'iBlur'].forEach(k => $(k).addEventListener('input', () => { $(k + 'O').textContent = $(k).value; trace(); }));
$('iBg').addEventListener('change', trace);
seg('iPreset', 'p', 'p', v => {
  const p = PRESETS[v];
  $('iColors').value = p.colors; $('iDetail').value = p.detail; $('iSpeck').value = p.speck; $('iBlur').value = p.blur;
  ['iColors', 'iDetail', 'iSpeck', 'iBlur'].forEach(k => $(k + 'O').textContent = $(k).value);
  trace();
});
function takeFile(f) {
  if (!f || !/^image\//.test(f.type)) { toast('Please choose an image file.'); return; }
  if (f.type === 'image/svg+xml') { toast('That is already an SVG.'); return; }
  const r = new FileReader(); r.onload = () => loadImage(r.result); r.readAsDataURL(f);
}
$('iFile').addEventListener('change', e => { takeFile(e.target.files[0]); e.target.value = ''; });
$('iDrop').addEventListener('click', e => { if (!e.target.closest('#iSample')) $('iFile').click(); });
$('iReplace').addEventListener('click', () => $('iFile').click());
$('iSlide').addEventListener('input', e => $('iCmp').style.setProperty('--x', e.target.value + '%'));
$('iDrop').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('iFile').click(); } });
['dragenter', 'dragover'].forEach(ev => $('iDrop').addEventListener(ev, e => { e.preventDefault(); $('iDrop').classList.add('on'); }));
['dragleave', 'drop'].forEach(ev => $('iDrop').addEventListener(ev, e => { e.preventDefault(); $('iDrop').classList.remove('on'); }));
$('iDrop').addEventListener('drop', e => takeFile(e.dataTransfer.files[0]));
$('iSample').addEventListener('click', () => {
  // A made-up flat logo drawn on a canvas, rasterised, then traced like any upload.
  const c = document.createElement('canvas'); c.width = 480; c.height = 320;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 480, 320);
  x.fillStyle = '#2f45ff'; x.beginPath(); x.arc(120, 160, 90, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#141414'; x.beginPath(); x.moveTo(85, 110); x.lineTo(175, 160); x.lineTo(85, 210); x.closePath(); x.fill();
  x.fillStyle = '#141414'; x.font = '800 64px Geist, sans-serif'; x.fillText('Pixa', 235, 150);
  x.fillStyle = '#e5484d'; x.font = '400 36px "DM Serif Display", serif'; x.fillText('studio', 238, 200);
  loadImage(c.toDataURL('image/png'));
});

/* ---------- shared action buttons ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const src = b.dataset.src, act = b.dataset.act;
  const svg = src === 'icon' ? svgOf(sel[0]) : src === 'text' ? textSVG : imageSVG;
  if (!svg) { toast('Nothing to export yet.'); return; }
  const base = src === 'icon' ? sel[0].n : src === 'text' ? 'text-' + ($('tText').value.trim().slice(0, 20).toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'svg') : 'traced';
  if (act === 'copy') return copy(svg);
  if (act === 'svg') return save(base + '.svg', svg);
  if (act === 'png') {
    try { save(base + '.png', await svgToPng(svg, src === 'icon' ? st.size : 1024)); }
    catch { toast('Could not make a PNG.'); }
  }
});

/* ---------- boot ---------- */
$('yr').textContent = new Date().getFullYear();
renderFonts();
route();
fetch('icons.json').then(r => r.json()).then(list => { icons = list; renderPanel(); renderGrid(); decorate(); })
  .catch(() => { $('grid').innerHTML = '<div class="empty">Icons could not be loaded. If you opened the file directly, run a local web server instead.</div>'; });
}
