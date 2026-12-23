// Pantallas y arranque. Los datos se cargan con Store.init() (js/store.js) antes de pintar.
let profile = null, log = {}, custom = [], recent = [];
const save = (k, v) => Store.set(k, v);
let day = ymd(new Date());

const goals = () => profile ? calcGoals(profile) :
  {kcal:2000, p:120, c:225, f:65, fib:28, sug:50, sat:22, na:2300, k:3000, ca:1000, fe:12, mg:350, vc:80};
window.calcGoals = calcGoals; // para pruebas

// ---------- Vista del día ----------
const bar = (n, v, g, u, k, lim) => {
  const over = lim && v > g;
  return `<div class="bar ${k}${over ? ' over' : ''}"><div class="bl"><span>${n}</span><span>${fmt(v)} / ${fmt(g)} ${u}${lim ? ' máx' : ''}</span></div>
  <div class="track${lim != null ? ' light' : ''}"><i style="width:${g ? Math.min(100, v / g * 100) : 0}%"></i></div></div>`;
};
function renderDay() {
  const items = log[day] || [], t = sum(items), G = goals();
  $('#dateLbl').textContent = dayLabel(day);
  $('#todayBtn').hidden = day === ymd(new Date());
  const ring = $('#ring');
  ring.style.setProperty('--pc', Math.min(1, t.kcal / G.kcal));
  ring.style.setProperty('--rc', t.kcal > G.kcal ? 'var(--over)' : 'var(--cal)');
  $('#eaten').textContent = Math.round(t.kcal);
  $('#goalK').textContent = G.kcal;
  const left = Math.round(G.kcal - t.kcal);
  $('#left').textContent = left >= 0 ? `Te quedan ${left} kcal` : `Te pasaste ${-left} kcal`;
  $('#macros').innerHTML = MAC.map(([k, n, u]) => bar(n, t[k], G[k], u, k)).join('');
  $('#micros').innerHTML = MIC.map(([k, n, u, lim]) => bar(n, t[k], G[k], u, k, lim)).join('');
  $('#meals').innerHTML = MEALS.map(([m, n]) => {
    const es = items.filter(e => e.meal === m);
    return `<section class="meal"><header><h3>${n}</h3><span>${Math.round(sum(es).kcal)} kcal</span>
      <button class="add" data-add="${m}" aria-label="Añadir a ${n}">+</button></header>
      ${es.map(e => `<button class="item" data-e="${e.id}"><span><b>${esc(e.food.name)}</b>
        <small>${esc([e.food.brand, fmtUnit(e)].filter(Boolean).join(' · '))}</small></span>
        <span>${Math.round(nut(e.food, e.g).kcal ?? 0)} kcal</span></button>`).join('')}</section>`;
  }).join('');
}
$('#prevDay').onclick = () => { day = shift(day, -1); renderDay() };
$('#nextDay').onclick = () => { day = shift(day, 1); renderDay() };
$('#todayBtn').onclick = () => { day = ymd(new Date()); renderDay() };
$('#meals').onclick = e => {
  const a = e.target.closest('[data-add]'), it = e.target.closest('[data-e]');
  if (a) openAdd(a.dataset.add, 'buscar');
  if (it) { const en = (log[day] || []).find(x => x.id === it.dataset.e); if (en) openQty(en.food, en) }
};
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 'des' : h < 17 ? 'com' : h < 20 ? 'sna' : 'cen' };
$('#dockScan').onclick = () => openAdd(mealNow(), 'escanear');
$('#dockSearch').onclick = () => openAdd(mealNow(), 'buscar');

// ---------- Pestañas Diario / Perfil ----------
function view(v) {
  $$('nav.tabs button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#v-hoy').hidden = v !== 'hoy'; $('#v-perfil').hidden = v !== 'perfil';
  $('.dock').hidden = v !== 'hoy'; $('.top').hidden = v !== 'hoy';
  if (v === 'perfil') renderProfile(); else renderDay();
  scrollTo(0, 0);
}
$$('nav.tabs button').forEach(b => b.onclick = () => view(b.dataset.v));

// ---------- Diálogos ----------
const mealOpts = sel => MEALS.map(([m, n]) => `<option value="${m}"${m === sel ? ' selected' : ''}>${n}</option>`).join('');
$$('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('#add').addEventListener('close', stopScan);

let tab = 'buscar';
function openAdd(meal, t) {
  $('#addMeal').innerHTML = mealOpts(meal);
  $('#q').value = ''; $('#offRes').innerHTML = ''; $('#cf').reset(); $('#crMsg').textContent = 'Copia los datos de la etiqueta. Solo hace falta el nombre y las calorías.';
  renderResults();
  $('#add').showModal();
  setTab(t);
}
function setTab(t) {
  tab = t;
  $$('.seg button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  for (const s of ['buscar','escanear','crear']) $('#t-' + s).hidden = s !== t;
  if (t === 'escanear') startScan(); else stopScan();
  if (t === 'buscar') setTimeout(() => $('#q').focus(), 50);
}
$$('.seg button').forEach(b => b.onclick = () => setTab(b.dataset.t));

// ---------- Búsqueda ----------
const resRow = (f, i, list) => `<button class="res" data-i="${i}" data-l="${list}">${f.img ? `<img src="${esc(f.img)}" alt="" loading="lazy">` : ''}
  <span><b>${esc(f.name)}${f.src === 'custom' ? '<span class="tag">mío</span>' : ''}</b>
  <small>${esc([f.brand, f.per.kcal != null ? Math.round(f.per.kcal) + ' kcal/100 g' : 'sin calorías', f.per.p != null ? 'P ' + fmt(f.per.p) + ' · C ' + fmt(f.per.c) + ' · G ' + fmt(f.per.f) : ''].filter(Boolean).join(' · '))}</small></span></button>`;
let shown = [], offShown = [];
function renderResults() {
  const q = norm($('#q').value.trim());
  if (!q) {
    shown = recent.slice(0, 20);
    $('#results').innerHTML = shown.length ? '<p class="sect">Recientes</p>' + shown.map((f, i) => resRow(f, i, 'l')).join('') : '<p class="note">Escribe para buscar entre alimentos comunes y los tuyos.</p>';
    return;
  }
  const words = q.split(/\s+/);
  const hit = f => { const s = norm(f.name + ' ' + (f.brand || '')); return words.every(w => s.includes(w)) };
  shown = [...custom.filter(hit), ...base.filter(hit), ...recent.filter(f => f.src === 'off' && hit(f))].slice(0, 40);
  $('#results').innerHTML = shown.length ? shown.map((f, i) => resRow(f, i, 'l')).join('') : '<p class="note">Nada en los alimentos comunes. Prueba en internet o créalo.</p>';
}
$('#q').oninput = renderResults;
$('#q').onkeydown = e => { if (e.key === 'Enter') searchOFF() };
$('#t-buscar').onclick = e => {
  const r = e.target.closest('.res'); if (!r) return;
  openQty((r.dataset.l === 'l' ? shown : offShown)[r.dataset.i]);
};


async function searchOFF() {
  const q = $('#q').value.trim(); if (!q) return;
  $('#offRes').innerHTML = '<p class="note">Buscando…</p>';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&fields=${OFF_FIELDS}`);
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    offShown = (d.products || []).map(fromOFF).filter(f => f.per.kcal != null);
    $('#offRes').innerHTML = offShown.length ? '<p class="sect">Productos de marca</p>' + offShown.map((f, i) => resRow(f, i, 'o')).join('') : '<p class="note">No se encontró nada. Puedes crearlo en la pestaña Crear.</p>';
  } catch {
    $('#offRes').innerHTML = '<p class="note">No se pudo buscar en internet. Revisa la conexión o espera un minuto (la base limita las búsquedas seguidas).</p>';
  }
}
$('#offBtn').onclick = searchOFF;

async function lookup(code) {
  code = code.replace(/\D/g, '');
  if (code.length < 6) { $('#scanMsg').textContent = 'Ese código no parece de un producto.'; return }
  const mine = custom.find(f => f.code === code) || recent.find(f => f.code === code);
  if (mine) { openQty(mine); return }
  $('#scanMsg').textContent = `Buscando ${code}…`;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
    const d = await r.json();
    if (d.status === 1 && d.product) {
      const f = fromOFF({...d.product, code});
      if (f.per.kcal == null) return notFound(code, f, 'El producto existe pero no tiene calorías. Complétalo con la etiqueta:');
      $('#scanMsg').textContent = 'Apunta al código de barras del envase.';
      openQty(f);
    } else notFound(code, null, 'Este producto no está en la base. Créalo una vez y la próxima vez saldrá al escanearlo:');
  } catch {
    $('#scanMsg').textContent = 'Sin conexión: no se pudo buscar el producto.';
  }
}
function notFound(code, f, msg) {
  $('#scanMsg').textContent = 'Apunta al código de barras del envase.';
  setTab('crear');
  $('#crMsg').textContent = msg;
  $('#cCode').value = code;
  if (f) { $('#cName').value = f.name; $('#cBrand').value = f.brand; for (const k of KEYS) { const el = $('#c_' + k); if (el && f.per[k] != null) el.value = +f.per[k].toFixed(2) } }
}
$('#codeForm').onsubmit = e => { e.preventDefault(); lookup($('#code').value) };

// ---------- Escáner (BarcodeDetector nativo de Chrome Android) ----------
let stream = null, scanning = false, track = null, torchOn = false;
async function startScan() {
  if (stream) return;
  if (!('BarcodeDetector' in window)) { $('#scanMsg').textContent = 'Este navegador no puede leer códigos. Usa Chrome en Android o escribe el número abajo.'; return }
  try {
    const want = ['ean_13','ean_8','upc_a','upc_e','qr_code','code_128'];
    const ok = await BarcodeDetector.getSupportedFormats();
    const det = new BarcodeDetector({formats:want.filter(f => ok.includes(f))});
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment', width:{ideal:1280}, height:{ideal:720}}});
    if (tab !== 'escanear' || !$('#add').open) return stopScan();
    track = stream.getVideoTracks()[0];
    $('#torch').hidden = !(track.getCapabilities?.().torch);
    const v = $('#vid'); v.srcObject = stream; await v.play();
    scanning = true; $('#scanMsg').textContent = 'Apunta al código de barras del envase.';
    const tick = async () => {
      if (!scanning) return;
      try {
        const r = await det.detect(v);
        if (r.length) { navigator.vibrate?.(60); stopScan(); lookup(r[0].rawValue); return }
      } catch {}
      setTimeout(tick, 120);
    };
    tick();
  } catch (e) {
    stopScan();
    $('#scanMsg').textContent = e.name === 'NotAllowedError' ? 'Sin permiso de cámara. Actívalo en los ajustes del navegador para esta web.' : 'No se pudo abrir la cámara.';
  }
}
function stopScan() {
  scanning = false; torchOn = false;
  stream?.getTracks().forEach(t => t.stop()); stream = null; track = null;
  $('#vid').srcObject = null;
}
$('#torch').onclick = async () => { try { torchOn = !torchOn; await track.applyConstraints({advanced:[{torch:torchOn}]}) } catch { toast('Linterna no disponible') } };

// ---------- Crear alimento ----------
$('#cf').onsubmit = e => {
  e.preventDefault();
  const num = id => { const v = parseFloat($('#' + id).value); return isFinite(v) ? v : null };
  const k = 100 / (num('cBase') || 100);
  const per = Object.fromEntries(KEYS.map(x => { const v = num('c_' + x); return [x, v == null ? null : v * k] }));
  if (per.na == null && num('c_salt') != null) per.na = num('c_salt') * 400 * k;
  for (const x of ['p','c','f']) per[x] ??= 0;
  const baseG = num('cBase') || 100;
  const f = {id:'c' + Date.now(), src:'custom', name:$('#cName').value.trim(), brand:$('#cBrand').value.trim(),
    code:$('#cCode').value.replace(/\D/g, ''), per, units:baseG !== 100 ? [['porción', baseG]] : []};
  if (f.code) custom = custom.filter(x => x.code !== f.code);
  custom.unshift(f); save('custom', custom);
  toast('Alimento guardado');
  openQty(f);
};

// ---------- Cantidad ----------
let cur = null;
function openQty(food, entry) {
  cur = {food, entry};
  $('#qName').textContent = food.name;
  $('#qBrand').textContent = food.brand || '';
  $('#qUnit').innerHTML = ['<option value="1">gramos (g)</option>', ...food.units.map(([n, g], i) => `<option value="${g}" data-n="${esc(n)}">${esc(n)} = ${fmt(g)} g</option>`)].join('');
  if (entry) {
    const ui = food.units.findIndex(u => u[0] === entry.unit);
    $('#qUnit').selectedIndex = ui + 1;
    $('#qAmt').value = +(entry.g / (ui >= 0 ? food.units[ui][1] : 1)).toFixed(2);
  } else if (food.units.length) { $('#qUnit').selectedIndex = 1; $('#qAmt').value = 1 }
  else { $('#qUnit').selectedIndex = 0; $('#qAmt').value = 100 }
  $('#qMeal').innerHTML = mealOpts(entry ? entry.meal : $('#add').open ? $('#addMeal').value : mealNow());
  $('#qOk').textContent = entry ? 'Guardar' : 'Añadir';
  $('#qDel').hidden = !entry;
  preview();
  $('#qty').showModal();
}
const grams = () => (parseFloat($('#qAmt').value) || 0) * parseFloat($('#qUnit').value);
function preview() {
  const n = nut(cur.food, grams());
  $('#qPrev').innerHTML = `<div class="big">${Math.round(n.kcal ?? 0)} kcal</div><small>${fmt(grams())} g</small>
    <div class="macros">${MAC.map(([k, nm]) => `<span><b style="background:var(--${k})"></b>${nm} ${fmt(n[k])} g</span>`).join('')}</div>
    <div class="micl">${MIC.map(([k, nm, u]) => `<span>${nm}<span>${n[k] == null ? 'sin dato' : fmt(n[k]) + ' ' + u}</span></span>`).join('')}</div>`;
}
$('#qAmt').oninput = preview; $('#qUnit').onchange = preview;
$('#qf').onsubmit = e => {
  e.preventDefault();
  const g = grams(); if (!(g > 0)) { toast('Pon una cantidad'); return }
  const opt = $('#qUnit').selectedOptions[0];
  const unit = opt.dataset.n || null, meal = $('#qMeal').value;
  const list = log[day] ||= [];
  if (cur.entry) Object.assign(list.find(x => x.id === cur.entry.id), {g, unit, meal});
  else {
    const {img, ...food} = cur.food; // no guardar la imagen en el diario
    list.push({id:Date.now().toString(36) + Math.random().toString(36).slice(2, 6), meal, g, unit, food});
    recent = [cur.food, ...recent.filter(f => !(f.name === cur.food.name && (f.brand || '') === (cur.food.brand || '')))].slice(0, 60);
    save('recent', recent);
  }
  save('log', log);
  $('#qty').close(); $('#add').close();
  toast(cur.entry ? 'Guardado' : 'Añadido');
  renderDay();
};
$('#qDel').onclick = () => {
  log[day] = (log[day] || []).filter(x => x.id !== cur.entry.id);
  save('log', log); $('#qty').close(); renderDay(); toast('Eliminado');
};

// ---------- Perfil ----------
const P_IDS = {sex:'sex', age:'age', h:'hgt', w:'wgt', act:'act', goal:'goal'};
function readProfile() {
  const n = id => { const v = parseFloat($('#' + id).value); return isFinite(v) ? v : null };
  const p = {sex:$('#sex').value, age:n('age'), h:n('hgt'), w:n('wgt'), act:+$('#act').value, goal:$('#goal').value,
    ov:{kcal:n('oK'), p:n('oP'), c:n('oC'), f:n('oF')}};
  for (const k in p.ov) if (p.ov[k] == null) delete p.ov[k];
  return p;
}
function showGoals() {
  const p = readProfile();
  const G = p.age && p.h && p.w ? calcGoals(p) : null;
  $('#goalView').innerHTML = [['kcal','kcal'],['p','Proteínas'],['c','Carbos'],['f','Grasas']]
    .map(([k, n]) => `<div><b>${G ? G[k] : '–'}</b><small>${n}${k === 'kcal' ? '' : ' (g)'}</small></div>`).join('');
}
function renderProfile() {
  $('#welcome').hidden = !!profile;
  if (profile) {
    for (const [k, id] of Object.entries(P_IDS)) $('#' + id).value = profile[k];
    const o = profile.ov || {};
    $('#oK').value = o.kcal ?? ''; $('#oP').value = o.p ?? ''; $('#oC').value = o.c ?? ''; $('#oF').value = o.f ?? '';
  }
  showGoals();
  $('#myFoods').innerHTML = custom.length ? custom.map((f, i) => `<div class="res"><span><b>${esc(f.name)}</b>
    <small>${esc([f.brand, Math.round(f.per.kcal) + ' kcal/100 g', f.code].filter(Boolean).join(' · '))}</small></span>
    <button class="ghost danger" data-del="${i}">Borrar</button></div>`).join('') : '<p class="note">Aún no has creado ninguno.</p>';
}
$('#pf').oninput = showGoals;
$('#pf').onsubmit = e => { e.preventDefault(); profile = readProfile(); save('profile', profile); toast('Objetivos guardados'); view('hoy') };
$('#myFoods').onclick = e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const f = custom[b.dataset.del];
  if (!confirm(`¿Borrar "${f.name}" de tus alimentos? Lo que ya registraste en el diario no cambia.`)) return;
  custom.splice(b.dataset.del, 1); save('custom', custom); renderProfile();
};

// ---------- Copia de seguridad ----------
$('#expBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({app:'calcount', v:2, profile, log, custom, recent})], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `calcount-copia-${ymd(new Date())}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('#impBtn').onclick = () => $('#impFile').click();
$('#impFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!['calcount','fitcal','mi-nutri'].includes(d.app) || typeof d.log !== 'object') throw 0;
    if (!confirm('Esto reemplaza todos los datos de este móvil por los de la copia. ¿Seguir?')) return;
    profile = d.profile ?? null; log = d.log || {}; custom = d.custom || []; recent = d.recent || [];
    save('profile', profile); save('log', log); save('custom', custom); save('recent', recent);
    toast('Copia restaurada'); renderProfile();
  } catch { toast('Ese archivo no es una copia válida') }
};

// ---------- Arranque ----------
Store.init().then(d => {
  profile = d.profile ?? null; log = d.log || {}; custom = d.custom || []; recent = d.recent || [];
  if (profile) view('hoy'); else view('perfil');
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
