/* App Presenze - web app installabile (PWA). Dati salvati solo sul dispositivo (localStorage). */
'use strict';
const VERSION = '1.0.0';
const KEY = 'presenze-v1';
const MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const GG = ['dom','lun','mar','mer','gio','ven','sab'];
const DEFAULT_PARAMS = { nome: 'PORTA FLAVIANO', paga: 95, sab: 1.5, dom: 2, fes: 2 };

/* ---------- Dati ---------- */
let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.params && s.months) return s;
  } catch (e) {}
  return { v: 1, params: { ...DEFAULT_PARAMS }, months: {} };
}
let saveTimer = null, dirty = false;
function flush() {
  clearTimeout(saveTimer);
  if (!dirty) return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); dirty = false; }
  catch (e) { toast('Errore nel salvataggio dei dati'); }
}
function save() { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(flush, 150); }
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const mkey = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;
function payParams(p) { return { paga: p.paga, sab: p.sab, dom: p.dom, fes: p.fes }; }
function getMonth(y, m, create) {
  const k = mkey(y, m);
  if (create && (!state.months[k] || !monthHasData(state.months[k])))
    state.months[k] = { par: payParams(state.params), days: (state.months[k] || {}).days || {} };
  return state.months[k];
}
function monthHasData(mo) {
  return mo && Object.values(mo.days).some(d => d.p || d.e || (d.n && d.n.trim()));
}

/* ---------- Festivi nazionali italiani ---------- */
function easter(y) { // algoritmo di Meeus/Jones/Butcher (calendario gregoriano)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
    f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const holCache = {};
function holidays(y) {
  if (holCache[y]) return holCache[y];
  const h = {
    '1-1': 'Capodanno', '1-6': 'Epifania', '4-25': 'Festa della Liberazione', '5-1': 'Festa del Lavoro',
    '6-2': 'Festa della Repubblica', '8-15': 'Ferragosto', '11-1': 'Ognissanti', '12-8': 'Immacolata Concezione',
    '12-25': 'Natale', '12-26': 'Santo Stefano'
  };
  if (y >= 2026) h['10-4'] = 'San Francesco d\'Assisi'; // festa nazionale reintrodotta dal 2026
  const e = easter(y), em = new Date(y, e.getMonth(), e.getDate() + 1);
  h[`${e.getMonth() + 1}-${e.getDate()}`] = 'Pasqua';
  h[`${em.getMonth() + 1}-${em.getDate()}`] = 'Lunedì dell\'Angelo';
  return (holCache[y] = h);
}
/* Tipo giorno: fer, sab, dom, fes. Un festivo di domenica resta "dom" per il calcolo. */
function dayInfo(y, m, d) {
  const dt = new Date(y, m, d), w = dt.getDay(), hol = holidays(y)[`${m + 1}-${d}`] || null;
  let calc = w === 0 ? 'dom' : hol ? 'fes' : w === 6 ? 'sab' : 'fer';
  let color = hol ? 'fes' : w === 0 ? 'dom' : w === 6 ? 'sab' : 'fer';
  return { w, wname: GG[w], hol, calc, color };
}
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();

/* ---------- Calcoli ---------- */
const r2 = x => Math.round(x * 100) / 100;
function calcMonth(y, m) {
  const mo = state.months[mkey(y, m)];
  const par = mo ? mo.par : payParams(state.params);
  const res = { gg: 0, units: 0, extra: 0, cnt: { fer: 0, sab: 0, dom: 0, fes: 0 }, par };
  if (!mo) { res.giornate = 0; res.tot = 0; return res; }
  const mult = { fer: 1, sab: par.sab, dom: par.dom, fes: par.fes };
  for (let d = 1; d <= daysIn(y, m); d++) {
    const v = mo.days[d]; if (!v) continue;
    if (v.p) { const c = dayInfo(y, m, d).calc; res.gg++; res.cnt[c]++; res.units += mult[c]; }
    if (v.e) res.extra += v.e;
  }
  res.giornate = r2(res.units * par.paga);
  res.extra = r2(res.extra);
  res.tot = r2(res.giornate + res.extra);
  return res;
}

/* ---------- Formattazione ---------- */
// Formato italiano con separatore delle migliaia sempre presente (es. 2.652,50)
function fmt(x, fixed) {
  const neg = x < 0, s = Math.abs(x).toFixed(2), [i, d] = s.split('.');
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = fixed ? ',' + d : (d === '00' ? '' : ',' + d.replace(/0$/, ''));
  return (neg ? '-' : '') + int + dec;
}
const eur = x => fmt(x, true) + ' €';
const num = x => fmt(x, false);
function parseNum(s) {
  if (s == null) return 0;
  s = String(s).trim().replace(/\s|€/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg) {
  const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600);
}
const $ = id => document.getElementById(id);

/* ---------- Navigazione ---------- */
const now = new Date();
let cur = { y: now.getFullYear(), m: now.getMonth() };
let curYear = now.getFullYear();
function show(v) {
  document.querySelectorAll('.view').forEach(e => e.classList.toggle('active', e.id === v));
  document.querySelectorAll('.tab button').forEach(b => b.classList.toggle('a', b.dataset.v === v));
  if (v === 'v-mese') renderMonth();
  if (v === 'v-riep') renderRiep();
  if (v === 'v-par') renderPar();
}
document.querySelectorAll('.tab button').forEach(b => b.addEventListener('click', () => show(b.dataset.v)));

/* ---------- Schermata Mese ---------- */
function shiftMonth(n) { const d = new Date(cur.y, cur.m + n, 1); cur = { y: d.getFullYear(), m: d.getMonth() }; renderMonth(); }
$('m-prev').onclick = () => shiftMonth(-1);
$('m-next').onclick = () => shiftMonth(1);

function renderMonth() {
  const { y, m } = cur, mo = state.months[mkey(y, m)];
  $('m-title').textContent = `${MESI[m]} ${y}`;
  let h = '';
  const isCur = y === now.getFullYear() && m === now.getMonth();
  for (let d = 1; d <= daysIn(y, m); d++) {
    const inf = dayInfo(y, m, d), v = (mo && mo.days[d]) || {};
    h += `<div class="d ${inf.color}${isCur && d === now.getDate() ? ' today' : ''}" data-d="${d}">
      <div class="dn">${d}<small>${inf.wname}</small></div>
      <button class="ck${v.p ? ' on' : ''}" data-act="p" aria-label="Presenza ${d}">${v.p ? '✓' : ''}</button>
      <input data-act="e" inputmode="decimal" placeholder="Extra" value="${v.e ? esc(num(v.e)) : ''}" aria-label="Extra ${d}">
      <input data-act="n" type="text" placeholder="Note" value="${v.n ? esc(v.n) : ''}" aria-label="Note ${d}">
      ${inf.hol ? `<div class="fl">${esc(inf.hol)}</div>` : ''}
    </div>`;
  }
  $('m-list').innerHTML = h;
  renderBanner();
  renderTot();
}
function renderBanner() {
  const mo = state.months[mkey(cur.y, cur.m)], b = $('m-banner');
  const p = payParams(state.params);
  if (mo && monthHasData(mo) && JSON.stringify(mo.par) !== JSON.stringify(p)) {
    b.innerHTML = `<span>Questo mese usa: paga ${eur(mo.par.paga)}, sab ×${num(mo.par.sab)}, dom ×${num(mo.par.dom)}, fest ×${num(mo.par.fes)}</span><button id="b-apply">Usa attuali</button>`;
    b.hidden = false;
    $('b-apply').onclick = () => {
      if (!confirm('Applicare i parametri attuali a questo mese? Il totale verrà ricalcolato.')) return;
      mo.par = payParams(state.params); save(); renderBanner(); renderTot();
    };
  } else b.hidden = true;
}
function renderTot() {
  const r = calcMonth(cur.y, cur.m);
  $('m-tot').innerHTML = `
    <div><span>Giornate lavorate (${r.gg} gg · ${num(r.units)} eq.)</span><b>${eur(r.giornate)}</b></div>
    <div><span>Extra</span><b>${eur(r.extra)}</b></div>
    <div class="g"><span>Totale ${MESI[cur.m]}</span><span>${eur(r.tot)}</span></div>`;
}
$('m-list').addEventListener('click', e => {
  const btn = e.target.closest('[data-act="p"]'); if (!btn) return;
  const d = btn.closest('.d').dataset.d, mo = getMonth(cur.y, cur.m, true);
  const v = mo.days[d] || (mo.days[d] = {});
  v.p = v.p ? 0 : 1;
  btn.classList.toggle('on', !!v.p); btn.textContent = v.p ? '✓' : '';
  save(); renderTot();
});
$('m-list').addEventListener('input', e => {
  const act = e.target.dataset.act; if (act !== 'e' && act !== 'n') return;
  const d = e.target.closest('.d').dataset.d, mo = getMonth(cur.y, cur.m, true);
  const v = mo.days[d] || (mo.days[d] = {});
  if (act === 'n') v.n = e.target.value;
  else { const n = parseNum(e.target.value); v.e = isNaN(n) ? 0 : r2(n); e.target.style.borderColor = isNaN(n) ? '#ff3b30' : ''; }
  save(); renderTot();
});
$('m-list').addEventListener('change', e => {
  if (e.target.dataset.act === 'e') { const d = e.target.closest('.d').dataset.d, v = state.months[mkey(cur.y, cur.m)].days[d]; e.target.value = v.e ? num(v.e) : ''; }
});

/* ---------- Riepilogo ---------- */
$('y-prev').onclick = () => { curYear--; renderRiep(); };
$('y-next').onclick = () => { curYear++; renderRiep(); };
function renderRiep() {
  $('y-title').textContent = `Anno ${curYear}`;
  let h = '<div class="rr h"><span>Mese</span><span class="r">Gg</span><span class="r">Totale</span></div>', tot = 0, n = 0;
  for (let m = 0; m < 12; m++) {
    const r = calcMonth(curYear, m), has = monthHasData(state.months[mkey(curYear, m)]);
    if (has && r.tot) { tot += r.tot; n++; }
    h += `<button class="rr${has ? '' : ' z'}" data-m="${m}"><span>${MESI[m]}</span><span class="r">${has ? r.gg : '–'}</span><span class="r">${has ? eur(r.tot) : '–'}</span></button>`;
  }
  $('r-table').innerHTML = h;
  $('r-tot').innerHTML = `<div class="g" style="border:0;margin:0;padding:0"><span>Totale anno</span><span>${eur(r2(tot))}</span></div>
    <div><span>Media mesi compilati (${n})</span><b>${n ? eur(r2(tot / n)) : '–'}</b></div>`;
}
$('r-table').addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  cur = { y: curYear, m: +b.dataset.m }; show('v-mese');
});

/* ---------- Parametri ---------- */
const PF = { nome: 'p-nome', paga: 'p-paga', sab: 'p-sab', dom: 'p-dom', fes: 'p-fes' };
function renderPar() {
  for (const [k, id] of Object.entries(PF)) $(id).value = k === 'nome' ? state.params.nome : num(state.params[k]);
  $('ver').textContent = `Versione ${VERSION}`;
}
for (const [k, id] of Object.entries(PF)) {
  $(id).addEventListener('change', e => {
    if (k === 'nome') { state.params.nome = e.target.value.trim(); save(); return; }
    const n = parseNum(e.target.value);
    if (isNaN(n) || n < 0) { toast('Valore non valido'); e.target.value = num(state.params[k]); return; }
    state.params[k] = r2(n); e.target.value = num(state.params[k]); save(); toast('Salvato');
  });
}

/* ---------- Condivisione file (PDF, backup) ---------- */
async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------- Backup ---------- */
$('b-export').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
  const d = new Date(), ts = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  shareFile(blob, `presenze-backup-${ts}.json`);
};
$('b-import').onclick = () => $('f-import').click();
$('f-import').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const s = JSON.parse(await f.text());
    if (!s || !s.params || !s.months) throw new Error();
    const n = Object.keys(s.months).length;
    if (!confirm(`Importare il backup (${n} mesi)? I dati attuali su questo iPhone verranno sostituiti.`)) return;
    state = s; dirty = true; flush(); renderPar(); toast('Backup importato');
  } catch (err) { toast('File di backup non valido'); }
});

/* ---------- PDF ---------- */
$('btn-pdf').onclick = () => {
  try { makePdf(cur.y, cur.m); } catch (e) { console.error(e); toast('Errore nella creazione del PDF'); }
};
function makePdf(y, m) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const mo = state.months[mkey(y, m)], r = calcMonth(y, m), par = r.par;
  const L = 14, R = 196, W = R - L, navy = [31, 59, 99];
  const pdfEur = eur, pdfNum = num;
  // Intestazione
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...navy);
  doc.text('Prospetto presenze mensili', L, 22);
  doc.setTextColor(110); doc.setFontSize(7); doc.setFont('helvetica', 'normal');
  doc.text('NOMINATIVO', 112, 16); doc.text('MESE / ANNO', R, 16, { align: 'right' });
  doc.setTextColor(17); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
  doc.text(state.params.nome || '', 112, 22, { maxWidth: 52 });
  doc.text(`${MESI[m].toUpperCase()} ${y}`, R, 22, { align: 'right' });
  doc.setDrawColor(...navy); doc.setLineWidth(0.6); doc.line(L, 26, R, 26);
  // Tabella
  const cols = [{ t: 'DATA', x: L + 2 }, { t: 'GIORNO', x: L + 24 }, { t: 'PRESENZA', x: L + 52, c: true }, { t: 'EXTRA', x: L + 92, r: true }, { t: 'NOTE', x: L + 98 }];
  let yy = 30; const rh = 6.3;
  doc.setFillColor(...navy); doc.rect(L, yy, W, 6, 'F');
  doc.setTextColor(255); doc.setFontSize(7.5); doc.setFont('helvetica', 'bold');
  cols.forEach(c => doc.text(c.t, c.x + (c.c ? 10 : 0), yy + 4.1, { align: c.r ? 'right' : c.c ? 'center' : 'left' }));
  yy += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  for (let d = 1; d <= daysIn(y, m); d++) {
    const inf = dayInfo(y, m, d), v = (mo && mo.days[d]) || {};
    if (inf.color === 'sab') { doc.setFillColor(230, 240, 255); doc.rect(L, yy, W, rh, 'F'); }
    else if (inf.color === 'dom' || inf.color === 'fes') { doc.setFillColor(255, 217, 221); doc.rect(L, yy, W, rh, 'F'); }
    doc.setTextColor(17);
    const ty = yy + 4.3;
    doc.text(`${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}`, cols[0].x, ty);
    doc.text(inf.wname, cols[1].x, ty);
    if (v.p) { // segno di spunta disegnato
      const cx = cols[2].x + 10; doc.setDrawColor(17); doc.setLineWidth(0.45);
      doc.line(cx - 1.6, yy + 3.2, cx - 0.4, yy + 4.4); doc.line(cx - 0.4, yy + 4.4, cx + 1.8, yy + 1.9);
    }
    if (v.e) doc.text(pdfEur(v.e), cols[3].x, ty, { align: 'right' });
    if (v.n) doc.text(doc.splitTextToSize(v.n, R - cols[4].x - 2)[0], cols[4].x, ty);
    doc.setDrawColor(221); doc.setLineWidth(0.2); doc.line(L, yy + rh, R, yy + rh);
    yy += rh;
  }
  // Riepilogo
  yy += 7; const sx = 92, mx = 160;
  const rows = [['Giorni feriali', `${r.cnt.fer} × ${pdfEur(par.paga)}`, r.cnt.fer * par.paga]];
  rows.push(['Sabati', `${r.cnt.sab} × ${pdfEur(par.paga)} × ${pdfNum(par.sab)}`, r.cnt.sab * par.paga * par.sab]);
  if (par.dom === par.fes) rows.push(['Domeniche e festivi', `${r.cnt.dom + r.cnt.fes} × ${pdfEur(par.paga)} × ${pdfNum(par.dom)}`, (r.cnt.dom + r.cnt.fes) * par.paga * par.dom]);
  else {
    rows.push(['Domeniche', `${r.cnt.dom} × ${pdfEur(par.paga)} × ${pdfNum(par.dom)}`, r.cnt.dom * par.paga * par.dom]);
    rows.push(['Festivi', `${r.cnt.fes} × ${pdfEur(par.paga)} × ${pdfNum(par.fes)}`, r.cnt.fes * par.paga * par.fes]);
  }
  rows.push(['Totale extra', '', r.extra]);
  doc.setFontSize(9.5); doc.setTextColor(17);
  rows.forEach(([a, b, c]) => { doc.text(a, sx, yy); if (b) doc.text(b, mx, yy, { align: 'right' }); doc.text(pdfEur(r2(c)), R, yy, { align: 'right' }); yy += 5.6; });
  doc.setDrawColor(...navy); doc.setLineWidth(0.6); doc.line(sx - 1, yy - 3.2, R, yy - 3.2);
  yy += 2.2; doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text('TOTALE MESE', sx, yy); doc.text(pdfEur(r.tot), R, yy, { align: 'right' });
  const nome = (state.params.nome || 'presenze').replace(/[^A-Za-z0-9]+/g, '_');
  shareFile(doc.output('blob'), `Presenze_${nome}_${y}-${String(m + 1).padStart(2, '0')}.pdf`);
}

/* ---------- Avvio ---------- */
renderMonth();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
