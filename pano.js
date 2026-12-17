(function () {
'use strict';
// Tüm akorlar panosu ve kullanıcının kendi akor sıralamaları (S.sira)
const G = window.G, S = G.S;
const $ = s => document.querySelector(s);
const { playerHtml, bindPlayer, allPats, patById, stageClose, esc, fretTxt, SHN } = G.arp;
const nn = n => G.nn(n), cn = c => G.cn(c), gc = s => CHM.getChord(s), base = s => CHM.baseName(s);
const MAXN = 32;

// ---------- küçük şema: 24 akor tek ekrana sığsın diye 4 perdelik, sayılar büyük ----------
function kucuk(c) {
  if (CHM.orient === 'v') return CHM.diagram(c, { cls: 'kv' });
  const fr = c.fr, fg = c.fg || [], pl = fr.filter(x => x > 0);
  const mx = pl.length ? Math.max.apply(null, pl) : 0, mn = pl.length ? Math.min.apply(null, pl) : 0, b = mx > 4 ? mn : 1;
  const x0 = 19, dx = 24, y0 = 8, dy = 12.6, ys = i => y0 + (5 - i) * dy, cx = f => x0 + (f - b + 0.5) * dx;
  const p = M.chordParse(base(c.n)), rp = p ? M.pcOf(p.bass || p.root) : null;
  let s = `<svg class="dg km" viewBox="0 0 120 79" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="akor şeması">`;
  for (let k = 0; k <= 4; k++) s += `<line x1="${x0 + k * dx}" x2="${x0 + k * dx}" y1="${y0}" y2="${y0 + 5 * dy}" class="${k === 0 && b === 1 ? 'nut' : 'fl'}"/>`;
  for (let i = 0; i < 6; i++) s += `<line x1="${x0}" x2="${x0 + 4 * dx}" y1="${ys(i)}" y2="${ys(i)}" class="str"/>`;
  for (let i = 0; i < 6; i++) {
    if (fr[i] < 0) s += `<path d="M${x0 - 12.5} ${ys(i) - 3.5}l7 7m0-7l-7 7" class="kx"/>`;
    else if (fr[i] === 0) s += `<circle cx="${x0 - 9}" cy="${ys(i)}" r="3.9" class="${(M.OPEN[i] % 12) === rp && i === CHM.bassIdx(c) ? 'op rt' : 'op'}"/>`;
  }
  if (b > 1) s += `<text x="${x0 - 9}" y="${y0 + 2.5 * dy + 4.5}" class="kb" text-anchor="middle">${b}</text>`;
  const by = {}; fr.forEach((f, i) => { if (f > 0 && fg[i] > 0) (by[fg[i] + ':' + f] = by[fg[i] + ':' + f] || []).push(i); });
  Object.keys(by).forEach(k => { const a = by[k]; if (a.length < 2) return; const f = +k.split(':')[1], ya = ys(Math.max.apply(null, a)), yb = ys(Math.min.apply(null, a)); s += `<rect x="${cx(f) - 6.2}" y="${ya - 6.2}" width="12.4" height="${yb - ya + 12.4}" rx="6.2" class="dot br"/>`; });
  for (let i = 0; i < 6; i++) if (fr[i] > 0) s += `<circle cx="${cx(fr[i])}" cy="${ys(i)}" r="6.2" class="dot${(M.OPEN[i] + fr[i]) % 12 === rp ? ' rt' : ''}"/>` + (fg[i] > 0 ? `<text x="${cx(fr[i])}" y="${ys(i) + 3.6}" class="fn" text-anchor="middle">${fg[i]}</text>` : '');
  return s + '</svg>';
}

// ---------- ton ve dereceler ----------
const TONS = M.CIRC.map(k => k).concat(['A', 'E', 'B', 'F#', 'C#', 'G#', 'Eb', 'Bb', 'F', 'C', 'G', 'D'].map(k => k + 'm'));
const tonAd = t => { const m = t.endsWith('m'); return nn(m ? t.slice(0, -1) : t) + (m ? ' minör' : ' majör'); };
const tonPl = t => { const m = t.endsWith('m'); return G.nnPlain(m ? t.slice(0, -1) : t) + (m ? ' minör' : ' majör'); };
const TC = {};
function tonInf(t) { if (!TC[t]) { const m = t.endsWith('m'), r = m ? t.slice(0, -1) : t, sc = M.scale(r, m ? 'min' : 'maj'); TC[t] = { m, sc, pc: sc.map(M.pcOf) }; } return TC[t]; }
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], SUF = { '7': '7', maj7: 'maj7', m7: '7', dim: '°', m7b5: 'ø7', sus2: 'sus2', sus4: 'sus4', add9: 'add9' };
const kisa = q => ['m', 'm7', 'dim', 'm7b5'].includes(q);
// akor bu tonun sesleriyle kuruluyorsa derecesi, değilse null (minörde V ve vii° için yeden kullanılır)
function derece(t, spec) {
  const p = M.chordParse(base(spec)), cp = M.chordPcs(base(spec)); if (!p || !cp) return null;
  const I = tonInf(t), r = M.pcOf(p.root); let i = I.pc.indexOf(r); const yd = (I.pc[0] + 11) % 12;
  let ok = cp.every(x => I.pc.includes(x));
  if (!ok && I.m && i === 4 && ['', '7'].includes(p.q)) ok = cp.every(x => x === yd || I.pc.includes(x));
  if (!ok && I.m && r === yd && p.q === 'dim') { i = 6; ok = cp.every(x => x === yd || I.pc.includes(x)); }
  if (!ok || i < 0) return null;
  return (kisa(p.q) ? ROM[i].toLowerCase() : ROM[i]) + (SUF[p.q] || '');
}
function tonda(t, spec) { const p = M.chordParse(base(spec)), I = tonInf(t), i = I.pc.indexOf(M.pcOf(p.root)); if (i < 0 || p.bass) return spec; const sh = String(spec).split('|')[1]; return I.sc[i] + p.q + (sh ? '|' + sh : ''); }
// bütün akorların oturduğu tonlar, en olası önce
function tonBul(ch) {
  if (new Set(ch.map(base)).size < 2) return [];
  return TONS.map((t, o) => { const d = ch.map(c => derece(t, c)); if (d.some(x => !x)) return null; const I = tonInf(t), ev = c => { const p = M.chordParse(base(c)); return M.pcOf(p.root) === I.pc[0] && kisa(p.q) === I.m; };
    return { t, d, ev: ch.some(ev), p: (ev(ch[0]) ? 4 : 0) + (ev(ch[ch.length - 1]) ? 2 : 0) + (ch.some(ev) ? 2 : 0) + (I.m ? 0 : 0.5) - o / 100 }; }).filter(Boolean).sort((a, b) => b.p - a.p);
}
function tonYazi(ch) { const r = tonBul(ch); if (!r.length) return ''; return r.filter((x, i) => i === 0 || x.ev).slice(0, 2).map(x => `<span class="tny"><b>${tonAd(x.t)}</b> ${x.d.join(' – ')}</span>`).join(''); }

// ---------- pano ----------
const KR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], KRm = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const BLM = { '': 'Majör', m: 'Minör', '7': 'Dominant 7', m7: 'Minör 7', maj7: 'Majör 7', sus4: 'sus4', sus2: 'sus2', dim: 'Eksik', m7b5: 'Yarı eksik' };
const TUR = { mm: ['Majör ve minör', ['', 'm'], 'Temel'], yed: ['Yedililer (7, m7, maj7)', ['7', 'm7', 'maj7'], 'Yedililer'], sus: ['sus2 ve sus4', ['sus4', 'sus2'], 'sus2/sus4'], eks: ['Eksik akorlar', ['dim', 'm7b5'], 'Eksik'], bas: ['add9 ve slash', [], 'add9/slash'], hep: ['Hepsi', ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', 'dim', 'm7b5'], 'Hepsi'] };
const DZ = { krom: ['Kromatik (Do’dan Si’ye)', 'Kromatik'], cember: ['Beşliler çemberi', 'Beşliler'], kolay: ['Önce açık akorlar', 'Açık önce'] };
const gor = () => S.sira.gor;
function kokler(q) {
  const ks = kisa(q) || q === '7' ? KRm : KR, d = gor().dz;
  if (d === 'cember') { const off = kisa(q) ? 9 : 0; return M.CIRC.map(k => ks[(M.pcOf(k) + off) % 12]); }
  if (d === 'kolay') { const z = k => { const c = gc(k + q); return c.fam !== 'bar' ? 0 : c.barre || 0.5; }; return ks.slice().sort((a, b) => z(a) - z(b)); }
  return ks;
}
function karo(spec) {
  const t = gor().ton; let dr = null; if (t) { dr = derece(t, spec); if (dr) { const y = tonda(t, spec); if (gc(y)) spec = y; } }
  const c = gc(spec);
  return `<button class="akt${t ? (dr ? ' icte' : ' dis') : ''}" data-a="akt" data-n="${c.n}">${gor().b ? CHM.diagram(c) : kucuk(c)}<span class="akn${M.chordParse(base(c.n)).q.length > 1 ? ' uz' : ''}"><b>${cn(c.n)}</b>${dr ? `<em>${dr}</em>` : ''}</span></button>`;
}
function izgara() {
  const T = TUR[gor().tur] || TUR.mm;
  const blok = (ad, list) => `<h2 class="sec">${ad}</h2><div class="akg${gor().b ? ' b' : ''}">${list.map(karo).join('')}</div>`;
  let h = T[1].map(q => blok(BLM[q], kokler(q).map(k => k + q))).join('');
  if (gor().tur === 'bas' || gor().tur === 'hep') h += blok('add9 ve slash (bas notalı)', CHORDS.filter(c => c.fam === 'sla' || /add9/.test(c.n)).map(c => c.n));
  return h;
}
G.screens.akorlar = function () {
  const g = gor(), op = (o, v) => o.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('');
  const tons = `<option value="">Ton seçilmedi</option><optgroup label="Majör">${op(TONS.slice(0, 12).map(t => [t, tonPl(t)]), g.ton)}</optgroup><optgroup label="Minör">${op(TONS.slice(12).map(t => [t, tonPl(t)]), g.ton)}</optgroup>`;
  const sec = (ad, v, id, o) => `<label><span>${ad}</span><b>${v}</b><select id="${id}">${o}</select></label>`;
  return { t: 'Tüm akorlar', cat: 'akor', h: `<div class="ak"><section class="akl"><div class="akf">${sec('Göster', (TUR[g.tur] || TUR.mm)[2], 'akf1', op(Object.keys(TUR).map(k => [k, TUR[k][0]]), g.tur))}${sec('Diz', (DZ[g.dz] || DZ.krom)[1], 'akf2', op(Object.keys(DZ).map(k => [k, DZ[k][0]]), g.dz))}${sec('Ton', g.ton ? tonPl(g.ton) : 'Seçilmedi', 'akf3', tons)}<button class="btn ghost" data-a="akboy" aria-pressed="${!!g.b}" aria-label="${g.b ? 'Küçük şemalar' : 'Büyük şemalar'}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${g.b ? '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>' : '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'}</svg></button></div>${izgara()}</section><aside class="akd" id="akd"></aside></div>`,
    after: () => {
      [['#akf1', 'tur'], ['#akf2', 'dz'], ['#akf3', 'ton']].forEach(([s, k]) => { $(s).onchange = e => { gor()[k] = e.target.value; G.save(); G.rerender(); }; });
      SEC = -1; cizD(); G.onStop(dur);
    } };
};
G.actions.akboy = () => { gor().b = gor().b ? 0 : 1; G.save(); G.rerender(); };
const cal = n => { const c = gc(n); if (c && Aud.init()) Aud.strum(c.fr); };
G.actions.akt = (d, el) => {
  if (!T()) { cal(d.n); G.actions.chord({ n: d.n, add: 1 }); return; }
  if (!ekle(d.n)) return; if (!(sch && sch.running)) cal(d.n);
  if (el) { el.classList.remove('vur'); void el.offsetWidth; el.classList.add('vur'); }
};

// ---------- sıralama hazırlama ----------
const T = () => S.sira.taslak;
let SEC = -1, sch = null;
function ekle(n) { const t = T(); if (t.ch.length >= MAXN) { G.modal(`<h3>Sıralama doldu</h3><p class="muted">Bir sıralamada en çok ${MAXN} akor olabilir.</p>`); return false; } t.ch.push(n); SEC = -1; G.save(); cizD(); const s = $('#aks'); if (s) s.scrollTop = s.scrollHeight; return true; }
const adOf = x => x.ad || x.ch.slice(0, 6).map(c => G.cnPlain(c)).join(' – ') + (x.ch.length > 6 ? ' …' : '');
// bir akorun sapta çalınabildiği konumlar: temel şekil ve barre şekilleri
function konumlar(spec) {
  const b = base(spec), p = M.chordParse(b), c0 = gc(b), out = [{ s: b, l: c0.fam === 'bar' ? `${SHN[c0.shape]} şekli, ${fretTxt(c0.barre)}` : 'açık konum', k: c0.fr.join() }];
  if (!p.bass) ['E', 'A', 'D'].forEach(s => { if (!CHM.SHAPES[s][p.q]) return; const c = gc(b + '|' + s); if (!c || !c.barre || out.some(o => o.k === c.fr.join())) return; out.push({ s: b + '|' + s, l: `${SHN[s]} şekli, ${fretTxt(c.barre)}`, k: c.fr.join() }); });
  return out;
}
function konum(spec) { const L = konumlar(spec), k = gc(spec).fr.join(), i = Math.max(0, L.findIndex(o => o.k === k)); return { L, i }; }
function cizD() {
  const el = $('#akd'); if (!el) return; const t = T(), n = S.sira.list.length;
  const kayit = n ? `<div class="akk"><h3>Sıralamalarım</h3>${S.sira.list.map(x => `<button class="akr" data-a="go" data-s="dizi" data-p='{"id":"${x.id}"}'><b>${esc(adOf(x))}</b><span class="muted">${x.ch.length} akor</span></button>`).join('')}</div>` : '';
  if (!t) {
    el.className = 'akd';
    el.innerHTML = `<div class="akb bos"><div class="aky"><h3>Kendi sıralaman</h3><p class="muted">Akorlara çalmak istediğin sırayla dokun, yerlerini sürükleyerek değiştir, kaydet.</p></div><div class="row g"><button class="btn" data-a="akyeni">+ Sıralama yap</button><button class="btn ghost sl1" data-a="go" data-s="siralar">Sıralamalarım${n ? ` · ${n}` : ''}</button></div></div>${kayit}`;
    return;
  }
  if (SEC >= t.ch.length) SEC = -1;
  const tr = tonBul(t.ch)[0], run = !!(sch && sch.running);
  const chips = t.ch.map((c, i) => `<button class="akc${i === SEC ? ' secl' : ''}" data-a="aksec" data-i="${i}" aria-pressed="${i === SEC}">${kucuk(gc(c))}<b>${cn(base(c))}</b>${tr ? `<em>${tr.d[i]}</em>` : ''}</button>`).join('');
  let alt;
  if (SEC >= 0) {
    const c = t.ch[SEC], K = konum(c);
    alt = `<div class="akm2"><span class="muted">${SEC + 1}. akor · ${K.L[K.i].l}</span><div class="row g"><button class="btn sm ghost" data-a="akoyna" data-v="-1" aria-label="Sola al"${SEC === 0 ? ' disabled' : ''}>‹</button><button class="btn sm ghost" data-a="akoyna" data-v="1" aria-label="Sağa al"${SEC === t.ch.length - 1 ? ' disabled' : ''}>›</button>${K.L.length > 1 ? '<button class="btn sm ghost" data-a="akkonum">Konum değiştir</button>' : ''}<button class="btn sm ghost" data-a="akcog">Çoğalt</button><button class="btn sm link danger" data-a="akcik">Çıkar</button></div></div>`;
  } else alt = `<div class="row g akm1"><button class="btn sm ghost" id="akcal" data-a="akcal"${t.ch.length ? '' : ' disabled'}>${run ? '■ Durdur' : '▶ Çal'}</button><button class="btn sm ghost" data-a="akgeri"${t.ch.length ? '' : ' disabled'}>Son akoru sil</button><button class="btn sm" data-a="akkaydet"${t.ch.length ? '' : ' disabled'}>Kaydet</button></div>`;
  el.className = 'akd acik';
  el.innerHTML = `<div class="akb"><div class="akh"><span class="aki">${t.ch.length ? tonYazi(t.ch) || `<span class="muted">${t.ch.length} akor</span>` : `<b>${t.ad ? esc(t.ad) : 'Yeni sıralama'}</b>`}</span><button class="x" data-a="akkapat" aria-label="Sıralamayı bırak">✕</button></div>${t.ch.length ? `<div class="aks" id="aks">${chips}</div>` : '<p class="muted akp">Akorlara çalmak istediğin sırayla dokun.</p>'}${alt}</div>${kayit}`;
  const s = $('#aks'); if (s) surukle(s, '.akc', null, sira => { const a = t.ch.slice(); t.ch = sira.map(i => a[i]); SEC = -1; G.save(); cizD(); });
}
G.actions.akyeni = () => { if (!T()) S.sira.taslak = { id: null, ad: '', ch: [] }; G.save(); cizD(); };
G.actions.akekle = d => { if (!T()) S.sira.taslak = { id: null, ad: '', ch: [] }; G.actions.mclose(); ekle(d.n); };
G.actions.akkapat = () => { const t = T(); if (t.ch.length && !confirm(t.id ? 'Kaydetmediğin değişiklikler bırakılsın mı?' : 'Bu sıralama kaydedilmeden silinsin mi?')) return; dur(); S.sira.taslak = null; SEC = -1; G.save(); cizD(); };
G.actions.akgeri = () => { T().ch.pop(); SEC = -1; if (!T().ch.length) dur(); G.save(); cizD(); };
G.actions.aksec = d => { const i = +d.i; SEC = SEC === i ? -1 : i; dur(); if (SEC >= 0) cal(T().ch[i]); cizD(); };
G.actions.akoyna = d => { const a = T().ch, j = SEC + +d.v; if (j < 0 || j >= a.length) return; [a[SEC], a[j]] = [a[j], a[SEC]]; SEC = j; G.save(); cizD(); };
G.actions.akkonum = () => { const a = T().ch, K = konum(a[SEC]); a[SEC] = K.L[(K.i + 1) % K.L.length].s; cal(a[SEC]); G.save(); cizD(); };
G.actions.akcog = () => { const a = T().ch; if (a.length >= MAXN) return; a.splice(SEC + 1, 0, a[SEC]); SEC++; G.save(); cizD(); };
G.actions.akcik = () => { T().ch.splice(SEC, 1); SEC = -1; G.save(); cizD(); };
// hızlı dinleme: her akor iki vuruş, 80 bpm, döner
function dur() { if (sch) { sch.stop(); sch = null; } G.playing = false; document.querySelectorAll('.akc.cur').forEach(e => e.classList.remove('cur')); const b = $('#akcal'); if (b) b.textContent = '▶ Çal'; }
G.actions.akcal = () => {
  if (sch && sch.running) { dur(); return; } if (!T() || !T().ch.length) return;
  G.playing = true;
  sch = makeScheduler((i, t, api) => { const a = T() ? T().ch : []; if (!a.length) return 0.75; const j = Math.floor(i / 2) % a.length, c = gc(a[j]); Aud.strum(c.fr, t, i % 2 ? 0.26 : 0.46);
    if (i % 2 === 0) api.at(t, () => document.querySelectorAll('.akc').forEach((e, x) => e.classList.toggle('cur', x === j))); return 0.75; });
  sch.start(); const b = $('#akcal'); if (b && sch) b.textContent = '■ Durdur';
};
G.actions.akkaydet = () => {
  const t = T(); dur();
  G.modal(`<h3>Sıralamayı kaydet</h3><label>Ad<input id="akad" maxlength="60" value="${esc(t.ad || '')}" placeholder="${esc(adOf({ ch: t.ch }))}" autocomplete="off"></label><p class="muted">Boş bırakırsan akorların adı yazılır.</p><button class="btn full" data-a="akyaz">${t.id ? 'Değişikliği kaydet' : 'Kaydet'}</button>${t.id ? '<button class="btn ghost full" style="margin-top:8px" data-a="akyaz" data-y="1">Ayrı sıralama olarak kaydet</button>' : ''}`);
  const i = $('#akad'); i.onkeydown = e => { if (e.key === 'Enter') G.actions.akyaz({}); };
};
const yeniId = () => 'd' + Date.now().toString(36) + M.rnd(1296).toString(36);
G.actions.akyaz = d => {
  const t = T(), ad = ($('#akad').value || '').trim(); let x = t.id && !d.y ? bul(t.id) : null;
  if (x) { x.ad = ad; x.ch = t.ch; } else { x = { id: yeniId(), ad, ch: t.ch, bpm: 72, pat: 'a3' }; S.sira.list.unshift(x); }
  S.sira.taslak = null; SEC = -1; G.save(); G.actions.mclose(); G.go('dizi', { id: x.id });
};

// ---------- sürükleyerek sıralama (parmak ve fare) ----------
function surukle(box, sel, tut, bitti) {
  const its = [...box.querySelectorAll(sel)]; its.forEach((e, i) => { e._i = i; });
  box.addEventListener('touchstart', e => { if (e.target.closest(tut || sel)) e.stopPropagation(); }, { passive: true }); // kenardan geri kaydırma karışmasın
  box.addEventListener('pointerdown', e => {
    if (e.button) return; const h = e.target.closest(tut || sel), it = h && h.closest(sel); if (!it || !box.contains(it)) return;
    const sx = e.clientX, sy = e.clientY, r = it.getBoundingClientRect(); let on = false, gh = null;
    const mv = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (!on) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return; on = true; gh = it.cloneNode(true); gh.classList.add('gh'); gh.removeAttribute('id'); gh.style.width = r.width + 'px'; gh.style.height = r.height + 'px'; document.body.appendChild(gh); it.classList.add('bk'); }
      gh.style.transform = `translate(${r.left + ev.clientX - sx}px,${r.top + ev.clientY - sy}px)`;
      const br = box.getBoundingClientRect(); if (ev.clientY < br.top + 18) box.scrollTop -= 8; else if (ev.clientY > br.bottom - 18) box.scrollTop += 8;
      const hd = [...box.querySelectorAll(sel)], me = hd.indexOf(it);
      const j = hd.findIndex(x => { const q = x.getBoundingClientRect(); return ev.clientX >= q.left && ev.clientX <= q.right && ev.clientY >= q.top && ev.clientY <= q.bottom; });
      if (j < 0 || j === me) return; const q = hd[j].getBoundingClientRect(), m = it.getBoundingClientRect();
      const ex = Math.min(q.width * 0.35, 40), ey = Math.min(q.height * 0.35, 40);
      const ayni = Math.abs(q.top - m.top) < q.height / 2, gec = ayni ? (j > me ? ev.clientX > q.left + ex : ev.clientX < q.right - ex) : (j > me ? ev.clientY > q.top + ey : ev.clientY < q.bottom - ey);
      if (gec) box.insertBefore(it, j > me ? hd[j].nextSibling : hd[j]);
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return; ['pointermove', 'pointerup', 'pointercancel'].forEach((n, k) => removeEventListener(n, k ? up : mv));
      if (!on) return; gh.remove(); it.classList.remove('bk');
      const yut = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', yut, { capture: true, once: true }); setTimeout(() => removeEventListener('click', yut, true), 60);
      bitti([...box.querySelectorAll(sel)].map(x => x._i));
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

// ---------- kayıtlı sıralamalar ----------
const bul = id => S.sira.list.find(x => x.id === id);
G.screens.siralar = function () {
  const L = S.sira.list;
  const kart = x => `<div class="card dzc"><div class="dzh"><span class="dzt" aria-hidden="true" title="Sürükleyerek taşı"><svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg></span><button class="dza" data-a="go" data-s="dizi" data-p='{"id":"${x.id}"}'><b>${esc(adOf(x))}</b><span class="muted">${x.ch.length} akor${(() => { const r = tonBul(x.ch)[0]; return r ? ' · ' + tonAd(r.t) : ''; })()}</span></button></div><button class="dzm" data-a="go" data-s="dizi" data-p='{"id":"${x.id}"}' aria-label="${esc(adOf(x))}: aç">${x.ch.slice(0, 8).map(c => `<span>${kucuk(gc(c))}<b>${G.cnPlain(c)}</b></span>`).join('')}${x.ch.length > 8 ? `<span class="dzf">+${x.ch.length - 8}</span>` : ''}</button></div>`;
  return { t: 'Sıralamalarım', cat: 'akor', h: L.length ? `<div class="row g" style="margin-bottom:12px"><button class="btn" data-a="akbasla">+ Yeni sıralama</button></div><div class="dzl" id="dzl">${L.map(kart).join('')}</div>${L.length > 1 ? '<p class="muted">Çizgili tutamaçtan sürükleyerek listenin sırasını değiştir.</p>' : ''}` : '<div class="card"><h3>Henüz kayıtlı sıralama yok</h3><p class="muted">Tüm akorlar sayfasında akorlara çalmak istediğin sırayla dokun, sonra kaydet.</p><button class="btn" data-a="akbasla">+ Sıralama yap</button></div>',
    after: () => { const b = $('#dzl'); if (b) surukle(b, '.dzc', '.dzt', s => { const a = L.slice(); S.sira.list = s.map(i => a[i]); G.save(); G.rerender(); }); } };
};
G.actions.akbasla = () => { if (!T()) S.sira.taslak = { id: null, ad: '', ch: [] }; G.save(); G.go('akorlar'); };
// başka tona taşıma: şekli olmayan add9/slash akorlar sade hâline iner
function tasi(ch, n) {
  if (!n) return { ch, sade: false }; let sade = false;
  let r = ch.map(c => { const sh = String(c).split('|')[1], p = M.chordParse(base(c)), y = M.transposeName(base(c), n); if (sh && gc(y + '|' + sh)) return y + '|' + sh; if (gc(y)) return y; sade = true; return M.transposeName(p.root + (p.q === 'add9' ? '' : p.q), n); });
  // diyez/bemol yazımı: tam oturan ton, yoksa en çok akorun oturduğu ton
  const t = (tonBul(r)[0] || {}).t || TONS.map(k => [k, r.filter(c => derece(k, c)).length]).sort((a, b) => b[1] - a[1])[0][0];
  r = r.map(c => { const y = tonda(t, c); return gc(y) ? y : c; });
  return { ch: r, sade };
}
G.screens.dizi = function (p) {
  const x = bul(p.id); if (!x) return G.screens.siralar();
  const tr = p.tr || 0, R = tasi(x.ch, tr), bars = R.ch, P = patById(x.pat), d0 = tonBul(bars)[0];
  const pats = allPats().map(o => `<option value="${o.id}"${o.id === P.id ? ' selected' : ''}>${esc(o.name)}</option>`).join('');
  const kay = bars.length > 1 && bars.every(c => { const q = M.chordParse(base(c)); return ['', 'm', '7', 'm7'].includes(q.q) && !q.bass; });
  return { t: adOf(x), cat: 'akor', h: `<div class="dzu"><div class="aki">${tonYazi(bars) || '<span class="muted">Bu akorların hepsi tek bir tona oturmuyor.</span>'}</div><div class="dzn"><button class="btn sm ghost" data-a="dzton" data-v="-1" aria-label="Yarım ses aşağı">−</button><span>${tr ? `${tr > 0 ? '+' : '−'}${Math.abs(tr)} yarım ses` : 'Asıl ton'}</span><button class="btn sm ghost" data-a="dzton" data-v="1" aria-label="Yarım ses yukarı">+</button></div></div>
${R.sade ? '<p class="muted">Bu tonda şekli olmayan add9 ve slash akorlar sade hâliyle gösteriliyor.</p>' : ''}
<div class="dzg">${bars.map((c, i) => `<button class="akt" data-a="dzac" data-n="${c}"><i>${i + 1}</i>${CHM.diagram(gc(c))}<span class="akn"><b>${cn(base(c))}</b>${d0 ? `<em>${d0.d[i]}</em>` : ''}</span></button>`).join('')}</div>
<div class="row g dzb">${tr ? '<button class="btn sm" data-a="dzkop">Bu tonda kaydet</button><button class="btn sm ghost" data-a="dzton" data-v="0">Asıl tona dön</button>' : '<button class="btn sm" data-a="dzduz">Düzenle</button><button class="btn sm ghost" data-a="dzkop">Kopyala</button>'}<button class="btn sm ghost" data-a="dzsarki">Şarkılarım’a ekle</button>${kay ? '<button class="btn sm ghost" data-a="dzkay">Sapta kaydırarak çalış</button>' : ''}<button class="btn sm ghost" data-a="stage">Sahne görünümü</button>${tr ? '' : '<button class="btn sm link danger" data-a="dzsil">Sil</button>'}</div>
<div class="card"><label>Sağ el deseni<select id="dzp">${pats}</select></label>${playerHtml(bars, P, x.bpm)}</div>`,
    after: () => { DZP = { id: x.id, tr, bars }; bindPlayer(bars, P, { get: () => x.bpm, set: v => { x.bpm = v; } }); G.onStop(stageClose); $('#dzp').onchange = e => { x.pat = e.target.value; G.save(); G.rerender(); }; } };
};
let DZP = null;
G.actions.dzac = d => { cal(d.n); G.actions.chord({ n: d.n }); };
G.actions.dzton = d => { const v = +d.v; let n = v ? DZP.tr + v : 0; if (n > 11 || n < -11) n = 0; const y = window.scrollY; G.replace('dizi', { id: DZP.id, tr: n }); window.scrollTo(0, y); };
G.actions.dzduz = () => { const x = bul(DZP.id), t = T(); if (t && t.ch.length && t.id !== x.id && !confirm('Yarım kalan başka bir sıralama var. O silinip bu açılsın mı?')) return; if (!t || t.id !== x.id) S.sira.taslak = { id: x.id, ad: x.ad, ch: x.ch.slice() }; G.save(); G.go('akorlar'); };
G.actions.dzkop = () => { const x = bul(DZP.id), t = DZP.tr ? tonBul(DZP.bars)[0] : null; const y = { id: yeniId(), ad: DZP.tr ? (x.ad ? `${x.ad} (${t ? tonPl(t.t) : (DZP.tr > 0 ? '+' : '−') + Math.abs(DZP.tr)})` : '') : (x.ad || adOf(x)) + ' (kopya)', ch: DZP.bars.slice(), bpm: x.bpm, pat: x.pat }; S.sira.list.splice(S.sira.list.indexOf(x) + (DZP.tr ? 1 : 0), 0, y); G.save(); G.replace('dizi', { id: y.id }); };
G.actions.dzsil = () => { if (!confirm('Bu sıralama silinsin mi?')) return; if (T() && T().id === DZP.id) T().id = null; S.sira.list = S.sira.list.filter(x => x.id !== DZP.id); G.save(); G.replace('siralar', {}); };
G.actions.dzsarki = () => { const x = bul(DZP.id), s = { id: 'u' + Date.now(), name: adOf(x), txt: DZP.bars.map((c, i) => base(c) + (i % 4 === 3 && i < DZP.bars.length - 1 ? ' |' : '')).join(' '), bpm: x.bpm, kapo: 0, pat: x.pat }; S.songs.unshift(s); G.save(); G.go('song', { id: s.id }); };
G.actions.dzkay = () => G.go('slide', { custom: DZP.bars.map(base) });
})();
