// Foto de la comida: la IA de Google (Gemini) reconoce el plato y estima gramos y nutrientes. Todo es editable antes de añadir.
// La clave la pone la persona (gratis en aistudio.google.com) y se queda solo en este móvil: no va en la copia de seguridad.
const AI_KEY = 'cc_gemini';
// Primero el alias que siempre apunta al Flash más nuevo; si no existe o está saturado, los siguientes.
// Alias que Google mantiene al día; Flash-Lite tiene más cupo gratis si Flash se agota
const AI_MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash'];
const aiKey = () => localStorage.getItem(AI_KEY) || '';

const AI_SCHEMA = {type:'OBJECT', properties:{
  dish:{type:'STRING'}, note:{type:'STRING'},
  items:{type:'ARRAY', items:{type:'OBJECT', properties:{
    name:{type:'STRING'}, grams:{type:'NUMBER'}, kcal:{type:'NUMBER'}, protein:{type:'NUMBER'}, carbs:{type:'NUMBER'},
    fat:{type:'NUMBER'}, fiber:{type:'NUMBER'}, sugar:{type:'NUMBER'}}, required:['name', 'grams', 'kcal', 'protein', 'carbs', 'fat']}}},
  required:['dish', 'items']};
const aiPrompt = hint => `Eres nutricionista. Analiza la foto de comida.
Separa cada alimento o bebida visible (también salsas, aceite, pan o guarniciones).
Estima los gramos de la ración que se ve, usando el plato, los cubiertos o la mano como referencia, y los nutrientes de ESA cantidad según tablas como BEDCA o USDA.
Nombres cortos en español de España (p. ej. "Arroz blanco cocido", "Pechuga de pollo a la plancha").
Si es un producto envasado con etiqueta visible, usa sus datos. Si no hay comida, devuelve items vacío y explica el motivo en note.
En note, una frase breve con lo más dudoso de la estimación.${hint ? `\nIndicación de la persona (tiene prioridad sobre lo que veas): ${hint}` : ''}`;

// Limpia la respuesta de la IA (dato externo): números razonables y nombres cortos.
function aiItems(j) {
  const n = (v, max) => Math.max(0, Math.min(max, +v || 0));
  return (Array.isArray(j?.items) ? j.items : []).map(x => {
    const g = n(x.grams, 3000), kcal = Math.min(n(x.kcal, 9000), g * 9.5); // más de 9 kcal por gramo es imposible
    return {name:String(x.name || 'Alimento').trim().slice(0, 60), g:Math.round(g), g0:g,
      v:{kcal, p:n(x.protein, g), c:n(x.carbs, g), f:n(x.fat, g), fib:n(x.fiber, g), sug:n(x.sugar, g)}, on:true};
  }).filter(x => x.g > 0);
}

// Reduce la foto a 1024 px en JPEG: sube rápido y gasta menos cuota.
function shrink(file, max = 1024, q = .82) {
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('img')) };
    img.src = url;
  });
}

const imgPart = dataUrl => ({inline_data:{mime_type:'image/jpeg', data:dataUrl.split(',')[1]}});
// Prueba la clave con una petición mínima (no gasta cupo de análisis). Devuelve null si vale.
async function aiCheck(k) {
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=50', {headers:{'x-goog-api-key':k}, signal:AbortSignal.timeout(15000)});
    if (r.ok) return null;
    const msg = (await r.json().catch(() => ({}))).error?.message || 'Error ' + r.status;
    return {code:r.status === 429 ? 'quota' : /location/i.test(msg) ? 'place' : 'key', msg};
  } catch { return {code:'net'} }
}
function paintKeyErr(e) {
  let p = $('#phKeyErr');
  if (!p) { p = document.createElement('p'); p.id = 'phKeyErr'; p.className = 'note phdet'; $('#phSave').before(p) }
  p.textContent = (AI_ERR[e.code] || AI_ERR.key) + (e.msg ? ' Google: ' + e.msg.slice(0, 220) : '');
}
const gemini = (dataUrl, hint) => geminiCall([{text:aiPrompt(hint)}, imgPart(dataUrl)], AI_SCHEMA);
// extra: opciones de generationConfig (p. ej. más resolución); si un modelo no las admite (400), se repite sin ellas.
async function geminiCall(parts, schema, extra) {
  const mk = x => JSON.stringify({contents:[{parts}],
    generationConfig:{temperature:.1, responseMimeType:'application/json', responseSchema:schema, ...x}});
  let err = {code:'fail'}, body = mk(extra);
  for (let mi = 0; mi < AI_MODELS.length; mi++) {
    const m = AI_MODELS[mi];
    let r;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {method:'POST',
        headers:{'Content-Type':'application/json', 'x-goog-api-key':aiKey()}, body, signal:AbortSignal.timeout(60000)});
    } catch (e) { throw {code:e?.name === 'TimeoutError' ? 'slow' : 'net'} }
    if (r.ok) {
      const j = await r.json(), parts = j.candidates?.[0]?.content?.parts || [];
      const txt = parts.filter(p => !p.thought).map(p => p.text || '').join('');
      try { return JSON.parse(txt) } catch { throw {code:j.promptFeedback?.blockReason ? 'blocked' : 'fail'} }
    }
    const msg = (await r.json().catch(() => ({}))).error?.message || '';
    if (r.status === 400 && extra) { extra = null; body = mk(); mi--; continue }
    if (r.status === 401 || r.status === 403 || /api key/i.test(msg)) throw {code:'key'};
    err = {code:r.status === 429 ? 'quota' : /location/i.test(msg) ? 'place' : 'fail', msg};
    if (![404, 429, 500, 503].includes(r.status)) break; // 404: modelo que ya no existe; 429/5xx: probar el siguiente
  }
  throw err;
}

// ---------- Pantalla ----------
let ph = null; // {img, items, dish, note, meal, hint}
function openPhoto(meal = mealNow()) {
  ph = {img:null, items:[], meal, hint:''};
  paintPh(aiKey() ? 'pick' : 'key');
  $('#photo').showModal();
}
const AI_ERR = {key:'La clave no es válida o está desactivada. Revísala.', quota:'Has llegado al límite gratis de Google por ahora. Prueba en un rato.',
  net:'Sin conexión. La foto con IA necesita internet.', slow:'Google ha tardado demasiado. Prueba otra vez.',
  blocked:'Google no ha querido analizar esta foto. Prueba con otra.', place:'Google no ofrece su IA gratis en tu país desde esta cuenta.', fail:'No se pudo analizar la foto. Prueba otra vez.'};

function paintPh(st, extra) {
  const B = $('#phBody');
  if (st === 'key') {
    B.innerHTML = `<div class="aihero"><div class="aiico"><svg class="ic"><use href="#i-camera"/></svg></div>
      <h3>Activa la foto con IA</h3><p class="note">Hazle una foto a tu plato y CalCount calcula las calorías y los macros. Usa la IA de Google con tu propia clave, que es gratis.</p></div>
      <ol class="steps">
        <li>Abre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> e inicia sesión con tu cuenta de Google.</li>
        <li>Pulsa <b>Create API key</b> (Crear clave) y cópiala.</li>
        <li>Pégala aquí abajo.</li></ol>
      <label for="phKey">Tu clave de Gemini</label><input id="phKey" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…" value="${esc(aiKey())}">
      <p class="note" style="margin-top:8px">Se guarda solo en este móvil. Las fotos van directamente a Google; en el plan gratis Google puede usarlas para mejorar sus modelos.</p>
      <button class="btn full" id="phSave" type="button">Guardar clave</button>`;
    $('#phSave').onclick = async () => {
      // Google da claves "AIza…" y, desde 2026, "AQ.…" (con punto): no filtrar por formato, solo limpiar lo pegado
      const k = $('#phKey').value.replace(/[\s"'“”]/g, '');
      if (k.length < 20) return toast('Pega la clave completa');
      const b = $('#phSave'); b.disabled = true; b.textContent = 'Comprobando clave…';
      const e = await aiCheck(k); b.disabled = false; b.textContent = 'Guardar clave';
      if (e && e.code !== 'net') return paintKeyErr(e);
      localStorage.setItem(AI_KEY, k); toast(e ? 'Clave guardada (sin internet para comprobarla)' : 'Clave comprobada y guardada'); paintAi(); paintPh('pick');
    };
  } else if (st === 'pick') {
    B.innerHTML = `<div class="aihero"><div class="aiico"><svg class="ic"><use href="#i-camera"/></svg></div>
      <h3>Hazle una foto a tu comida</h3><p class="note">Desde arriba, con todo el plato a la vista y buena luz. Si hay cubiertos o tu mano al lado, mejor: ayudan a calcular la ración.</p></div>
      <button class="btn full" id="phCamBtn" type="button"><svg class="ic"><use href="#i-camera"/></svg> Hacer foto</button>
      <button class="ghost full" id="phGalBtn" type="button">Elegir de la galería</button>
      <label for="phHint">Detalles (opcional)</label><input id="phHint" maxlength="200" placeholder="Ej.: frito en aceite de oliva, ración grande" value="${esc(ph.hint)}">
      <button class="linkb" id="phKeyBtn" type="button">Cambiar la clave de IA</button>`;
    $('#phCamBtn').onclick = async () => {
      ph.hint = $('#phHint').value.trim();
      const s = await camShoot({kicker:'Foto de tu comida', steps:[{label:'Tu plato', title:'Haz una foto a tu comida',
        sub:'Desde arriba, con todo el plato a la vista', confirm:'Confirmar foto', max:1280}]});
      camClose(); if (!s?.[0]) return;
      ph.img = s[0]; analyze();
    };
    $('#phGalBtn').onclick = () => { ph.hint = $('#phHint').value.trim(); $('#phGal').click() };
    $('#phKeyBtn').onclick = () => paintPh('key');
  } else if (st === 'load') {
    B.innerHTML = `<div class="phimg scan"><img src="${ph.img}" alt="Tu foto"><i></i></div>
      <p class="phmsg">Analizando tu comida…</p><p class="note" style="text-align:center">Suele tardar entre 5 y 15 segundos.</p>`;
  } else if (st === 'err') {
    B.innerHTML = `${ph.img ? `<div class="phimg"><img src="${ph.img}" alt="Tu foto"></div>` : ''}<p class="phmsg">${esc(AI_ERR[extra?.code || extra] || AI_ERR.fail)}</p>${extra?.msg ? `<p class="note phdet">Google: ${esc(extra.msg.slice(0, 220))}</p>` : ''}
      <button class="btn full" id="phRetry" type="button">${(extra?.code || extra) === 'key' ? 'Revisar la clave' : 'Intentar otra vez'}</button>
      <button class="ghost full" id="phNew" type="button">Hacer otra foto</button>`;
    $('#phRetry').onclick = () => (extra?.code || extra) === 'key' ? paintPh('key') : analyze();
    $('#phNew').onclick = () => paintPh('pick');
  } else paintResult();
}

async function takePhoto(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { ph.img = await shrink(f) } catch { return toast('No se pudo leer la foto') }
  analyze();
}
$('#phCam').onchange = $('#phGal').onchange = takePhoto;

async function analyze() {
  if (!navigator.onLine) return paintPh('err', 'net');
  paintPh('load');
  try {
    const j = await gemini(ph.img, ph.hint);
    ph.items = aiItems(j); ph.dish = String(j.dish || '').slice(0, 80); ph.note = String(j.note || '').slice(0, 300);
    if (!$('#photo').open) return; // la persona cerró mientras tanto
    paintPh('res');
  } catch (e) { if ($('#photo').open) paintPh('err', e?.code ? e : 'fail') }
}

const phVal = (x, k) => x.v[k] * x.g / (x.g0 || 1);
function paintResult() {
  const B = $('#phBody');
  if (!ph.items.length) {
    B.innerHTML = `<div class="phimg"><img src="${ph.img}" alt="Tu foto"></div><p class="phmsg">No he visto comida en la foto.</p>${ph.note ? `<p class="note" style="text-align:center">${esc(ph.note)}</p>` : ''}
      <button class="btn full" id="phNew" type="button">Hacer otra foto</button>`;
    $('#phNew').onclick = () => paintPh('pick'); return;
  }
  B.innerHTML = `<div class="phimg sm"><img src="${ph.img}" alt="Tu foto"><div><small>La IA ve</small><b>${esc(ph.dish || 'Tu comida')}</b></div></div>
    <div class="phtot" id="phTot"></div>
    <div class="phlist" id="phList">${ph.items.map((x, i) => `<div class="phit${x.on ? '' : ' off'}" data-i="${i}">
      <span class="fic" aria-hidden="true">${foodIcon({name:x.name})}</span>
      <div><input class="phn" value="${esc(x.name)}" aria-label="Nombre" maxlength="60"><small data-k="${i}"></small></div>
      <label class="phg"><input type="number" inputmode="numeric" min="1" max="3000" value="${x.g}" aria-label="Gramos de ${esc(x.name)}"><span>g</span></label>
      <button type="button" class="icon" data-rm aria-label="${x.on ? 'Quitar' : 'Volver a incluir'} ${esc(x.name)}"><svg class="ic s"><use href="#i-${x.on ? 'x' : 'plus'}"/></svg></button></div>`).join('')}</div>
    ${ph.note ? `<p class="note" style="margin-top:10px">💡 ${esc(ph.note)}</p>` : ''}
    <label for="phMeal">Añadir a</label><select id="phMeal">${mealOpts(ph.meal)}</select>
    <button class="btn full" id="phAdd" type="button"></button>
    <details class="phfix"><summary>¿Algo no cuadra? Corrige a la IA</summary>
      <input id="phHint2" maxlength="200" placeholder="Ej.: es arroz integral y son 200 g" value="${esc(ph.hint)}">
      <button class="ghost full" id="phRe" type="button">Volver a analizar</button></details>
    <p class="note" style="margin-top:12px">Es una estimación: revisa los gramos, que es lo que más cambia el resultado.</p>`;
  paintTotals();
  $('#phList').oninput = e => {
    const r = e.target.closest('[data-i]'), x = ph.items[r.dataset.i];
    if (e.target.classList.contains('phn')) x.name = e.target.value; else { x.g = Math.max(0, Math.min(3000, parseFloat(e.target.value) || 0)); paintTotals() }
  };
  $('#phList').onclick = e => {
    if (!e.target.closest('[data-rm]')) return;
    const x = ph.items[e.target.closest('[data-i]').dataset.i]; x.on = !x.on; paintResult();
  };
  $('#phMeal').onchange = e => ph.meal = e.target.value;
  $('#phRe').onclick = () => { ph.hint = $('#phHint2').value.trim(); analyze() };
  $('#phAdd').onclick = addPhoto;
}
function paintTotals() {
  const on = ph.items.filter(x => x.on && x.g > 0), T = k => on.reduce((a, x) => a + phVal(x, k), 0);
  ph.items.forEach((x, i) => { const s = $(`#phList [data-k="${i}"]`); if (s) s.textContent = `${Math.round(phVal(x, 'kcal'))} kcal · P ${fmt(phVal(x, 'p'))} · C ${fmt(phVal(x, 'c'))} · G ${fmt(phVal(x, 'f'))}` });
  $('#phTot').innerHTML = `<div><b class="num">${Math.round(T('kcal'))}</b><small>kcal</small></div>${MAC.map(([k, n]) => `<div class="${k}"><b class="num">${fmt(T(k))}<span> g</span></b><small>${n}</small></div>`).join('')}`;
  $('#phAdd').textContent = on.length ? `Añadir ${on.length === 1 ? '1 alimento' : on.length + ' alimentos'}` : 'Nada que añadir';
  $('#phAdd').disabled = !on.length;
}
function addPhoto() {
  const on = ph.items.filter(x => x.on && x.g > 0); if (!on.length) return;
  const meal = $('#phMeal').value;
  // Se guarda como alimento por 100 g, para que luego se pueda cambiar la cantidad como cualquier otro.
  const ens = on.map(x => addEntry({id:'ai' + uid(), src:'ai', name:x.name.trim() || 'Alimento', brand:'Foto con IA',
    per:Object.fromEntries(Object.keys(x.v).map(k => [k, Math.round(x.v[k] / (x.g0 || 1) * 1000) / 10])), units:[]}, x.g, null, meal));
  $('#photo').close(); if (view.cur !== 'hoy') view('hoy');
  undoAdd(ens, `${ens.length === 1 ? '1 alimento añadido' : ens.length + ' alimentos añadidos'} a ${mealName(meal)}`);
}

// ---------- Perfil ----------
function paintAi() {
  const k = aiKey();
  $('#aiStat').textContent = k ? `Activada · clave …${k.slice(-4)} guardada solo en este móvil.` : 'Desactivada. Necesitas una clave gratis de Google.';
  $('#aiDel').hidden = !k; $('#aiKeyBtn').textContent = k ? 'Cambiar clave' : 'Activar';
}
$('#aiKeyBtn').onclick = () => { openPhoto(); paintPh('key') };
$('#aiDel').onclick = () => { if (confirm('¿Borrar la clave de IA de este móvil?')) { localStorage.removeItem(AI_KEY); paintAi(); toast('Clave borrada') } };
paintAi();

// ---------- Crear alimento con fotos de la etiqueta ----------
// Foto 1: envase (nombre y marca). Foto 2: tabla nutricional. La IA rellena el formulario y la persona lo revisa antes de guardar.
const LBL_NUM = {type:'NUMBER'};
const LBL_ORDER = ['table_text', 'readable', 'note', 'name', 'brand', 'barcode', 'basis', 'serving', 'kcal', 'protein', 'carbs', 'fat',
  'fiber', 'sugar', 'saturated', 'salt', 'sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'magnesium_mg', 'vitamin_c_mg'];
const LBL_SCHEMA = {type:'OBJECT', properties:{
  table_text:{type:'STRING'}, readable:{type:'BOOLEAN'}, note:{type:'STRING'}, name:{type:'STRING'}, brand:{type:'STRING'}, barcode:{type:'STRING'},
  basis:LBL_NUM, serving:LBL_NUM, kcal:LBL_NUM, protein:LBL_NUM, carbs:LBL_NUM, fat:LBL_NUM, fiber:LBL_NUM, sugar:LBL_NUM,
  saturated:LBL_NUM, salt:LBL_NUM, sodium_mg:LBL_NUM, potassium_mg:LBL_NUM, calcium_mg:LBL_NUM, iron_mg:LBL_NUM,
  magnesium_mg:LBL_NUM, vitamin_c_mg:LBL_NUM}, required:['table_text', 'readable'], propertyOrdering:LBL_ORDER};
const LBL_PROMPT = `Eres un lector experto de etiquetas de alimentos (España y UE). Te paso la foto del envase (si la hay) y la de la tabla de información nutricional.
1. table_text: PRIMERO copia la tabla tal cual, una fila por línea, con todas sus columnas (p. ej. "Grasas | 3,2 g | 1,0 g"). Incluye la cabecera de columnas ("Por 100 g", "Por porción (30 g)", "%IR"…). Esto te sirve para no equivocarte de fila ni de columna.
2. Después rellena los números a partir de esa transcripción, copiándolos EXACTAMENTE, sin estimar ni redondear:
- Usa siempre la columna "por 100 g" o "por 100 ml" si existe (basis = 100). Nunca la de la porción ni la del %IR/%VRN. Si solo hay valores por porción, basis = gramos o ml de esa porción.
- La coma es decimal: "3,2" = 3.2. "<0,5 g" o "trazas" = 0.
- kcal: el valor en kcal ("Valor energético … kJ / … kcal"). Si solo aparece en kJ, divide entre 4,184. No confundas kJ con kcal: el número de kJ es unas 4 veces mayor.
- fat: "Grasas"; saturated: "de las cuales saturadas". carbs: "Hidratos de carbono" totales; sugar: "de los cuales azúcares". fiber: "Fibra alimentaria". protein: "Proteínas".
- salt en gramos ("Sal"); sodium_mg solo si la etiqueta da el sodio y no la sal. Vitaminas y minerales en mg (convierte µg a mg).
- serving: gramos o ml de una porción si la etiqueta lo indica.
3. name: nombre corto del producto en español de España, sin la marca (p. ej. "Yogur griego natural"). brand: la marca. Sácalos del envase; si no hay foto del envase, de la tabla.
- No inventes: omite los campos que no aparezcan. barcode solo si se leen todos los dígitos.
- readable = false si la tabla no se lee bien; explica en note qué falla (borrosa, cortada, reflejos, no es una tabla…).`;

// Limpia la respuesta (dato externo): solo números razonables para la base indicada.
function lblClean(j) {
  const basis = Math.min(2000, Math.max(1, +j?.basis || 100));
  const n = (v, max) => { v = +v; return v == null || !isFinite(v) || v < 0 ? null : Math.min(v, max) };
  const s = (v, l) => String(v ?? '').trim().slice(0, l);
  const g = k => j?.[k] == null ? null : n(j[k], Infinity);
  const cap = (k, max) => { const v = g(k); return v == null ? null : Math.min(v, max) };
  return {readable:j?.readable !== false, note:s(j?.note, 200), name:s(j?.name, 60), brand:s(j?.brand, 40),
    code:s(j?.barcode, 20).replace(/\D/g, ''), basis, serving:cap('serving', 2000),
    v:{kcal:cap('kcal', basis * 40), p:cap('protein', basis), c:cap('carbs', basis), f:cap('fat', basis), fib:cap('fiber', basis),
      sug:cap('sugar', basis), sat:cap('saturated', basis), salt:cap('salt', basis), na:cap('sodium_mg', basis * 1000),
      k:cap('potassium_mg', basis * 100), ca:cap('calcium_mg', basis * 100), fe:cap('iron_mg', basis * 10),
      mg:cap('magnesium_mg', basis * 100), vc:cap('vitamin_c_mg', basis * 100)}};
}

// Comprueba que los números cuadran entre sí (kcal ≈ 4·P + 4·HC + 9·G + 2·fibra) y corrige lo evidente.
// Devuelve los campos dudosos para marcarlos.
function lblCheck(r) {
  const v = r.v, warn = [];
  if (v.sug != null && v.c != null && v.sug > v.c + .05) { v.sug = null; warn.push('sug') }
  if (v.sat != null && v.f != null && v.sat > v.f + .05) { v.sat = null; warn.push('sat') }
  const at = 4 * (v.p || 0) + 4 * (v.c || 0) + 9 * (v.f || 0) + 2 * (v.fib || 0);
  if (v.kcal == null && at > 0 && v.p != null && v.c != null && v.f != null) { v.kcal = Math.round(at); warn.push('kcal') }
  else if (v.kcal != null && at > 5) {
    if (v.kcal > at * 2.5 && Math.abs(v.kcal / 4.184 - at) / at < .25) v.kcal = Math.round(v.kcal / 4.184); // leyó los kJ
    const q = v.kcal / at;
    if (q < .75 || q > 1.3) warn.push('kcal');
  }
  if (v.kcal > r.basis * 9.5) { v.kcal = Math.round(r.basis * 9.5); warn.push('kcal') }
  if ((v.p || 0) + (v.c || 0) + (v.f || 0) > r.basis * 1.03) warn.push('p', 'c', 'f');
  return [...new Set(warn)];
}

// Código de barras del envase, si el navegador lo sabe leer (sin gastar IA).
async function lblBarcode(img) {
  if (!img || !('BarcodeDetector' in window)) return '';
  try {
    const im = new Image(); im.src = img; await im.decode();
    const r = await new BarcodeDetector({formats:['ean_13', 'ean_8', 'upc_a', 'upc_e']}).detect(im);
    return r[0]?.rawValue?.replace(/\D/g, '') || '';
  } catch { return '' }
}

let lbl = [null, null], lblBusy = false;
function lblReset() {
  lbl = [null, null]; lblBusy = false;
  $('#lblMsg').textContent = ''; lblThumbs();
  document.querySelectorAll('#cf .aifill, #cf .aiwarn').forEach(el => el.classList.remove('aifill', 'aiwarn'));
}
function lblThumbs() {
  const t = $('#lblTh'), has = !!lbl[1];
  t.hidden = !has;
  t.innerHTML = has ? lbl.map((x, k) => x ? `<img src="${x}" alt="${k ? 'Tabla nutricional' : 'Envase'}">` : '').join('')
    + `<button type="button" class="ghost" id="lblAgain"${lblBusy ? ' disabled' : ''}>Leer otra vez</button>` : '';
  if (has) $('#lblAgain').onclick = () => lblRead(false);
  $('#lblGo').lastChild.textContent = has ? ' Repetir fotos' : ' Tomar foto';
  $('#lblGo').disabled = lblBusy;
}
const LBL_STEPS = [
  {label:'Envase', title:'Toma una foto del envase', sub:'Muestra el nombre y la marca claramente', confirm:'Confirmar foto del envase', max:1280, optional:true},
  {label:'Información nutricional', title:'Toma una foto de la tabla nutricional', sub:'Recta, de cerca, enfocada y sin reflejos', confirm:'Confirmar foto de la tabla nutricional', max:2200, q:.92}];
$('#lblGo').onclick = async () => {
  if (lblBusy) return;
  if (!aiKey()) { toast('Primero activa la IA con tu clave gratis'); openPhoto(); return }
  const shots = await camShoot({kicker:'Crear alimento', total:3, steps:LBL_STEPS});
  if (!shots?.[1]) return camClose();
  lbl = shots; lblThumbs(); lblRead(true);
};
async function lblRead(inCam) {
  if (!lbl[1] || lblBusy) return;
  if (!navigator.onLine) { camClose(); $('#lblMsg').textContent = AI_ERR.net; return }
  lblBusy = true; lblThumbs(); $('#lblMsg').textContent = '';
  if (inCam) camReading('Leyendo', 'Leyendo la etiqueta…', 'Suele tardar entre 5 y 20 segundos', lbl[1]);
  else $('#lblMsg').innerHTML = '<span class="spin"></span> Leyendo la etiqueta…';
  const parts = [{text:LBL_PROMPT}];
  if (lbl[0]) parts.push({text:'Foto del envase:'}, imgPart(lbl[0]));
  parts.push({text:'Foto de la tabla nutricional:'}, imgPart(lbl[1]));
  const code = lblBarcode(lbl[0]);
  try {
    const r = lblClean(await geminiCall(parts, LBL_SCHEMA, {mediaResolution:'MEDIA_RESOLUTION_HIGH'}));
    if (!r.readable || (r.v.kcal == null && r.v.p == null)) throw {code:'unread', msg:r.note};
    const warn = lblCheck(r);
    r.code = (await code) || r.code;
    lblFill(r, warn); $('#lblMsg').textContent = '';
  } catch (err) {
    $('#lblMsg').textContent = err.code === 'unread' ? `No se lee bien la tabla${err.msg ? ': ' + err.msg : ''}. Pulsa «Repetir fotos» y hazla más cerca, recta y sin reflejos.`
      : (AI_ERR[err.code] || AI_ERR.fail).replace('la foto', 'la etiqueta') + (err.msg ? ' Google: ' + err.msg.slice(0, 200) : '');
  }
  camClose(); lblBusy = false; lblThumbs();
}
// Rellena el formulario y marca lo que ha puesto la IA para revisarlo (en naranja lo que no cuadra).
function lblFill(r, warn = []) {
  document.querySelectorAll('#cf .aifill, #cf .aiwarn').forEach(el => el.classList.remove('aifill', 'aiwarn'));
  const set = (id, v) => { const el = $('#' + id); if (v == null || v === '') return; el.value = typeof v === 'number' ? +v.toFixed(2) : v; el.classList.add('aifill') };
  set('cName', r.name); set('cBrand', r.brand); if (!$('#cCode').value) set('cCode', r.code);
  set('cBase', r.basis); set('cServ', r.serving);
  for (const k of ['kcal', 'p', 'c', 'f', 'fib', 'sug', 'sat', 'salt', 'k', 'ca', 'fe', 'mg', 'vc']) set('c_' + k, r.v[k]);
  if (r.v.salt == null) set('c_na', r.v.na);
  warn.forEach(k => $('#c_' + k)?.classList.add('aiwarn'));
  if (['fib', 'sug', 'sat', 'salt', 'na', 'k', 'ca', 'fe', 'mg', 'vc'].some(k => r.v[k] != null)) $('#cf details').open = true;
  $('#crMsg').textContent = warn.length
    ? 'Revisa los campos en naranja: los números no cuadran del todo (calorías frente a macros). Compáralos con la etiqueta y pulsa «Guardar alimento».'
    : 'Listo. Revisa los datos marcados y pulsa «Guardar alimento».';
  if (!r.name) $('#cName').focus();
  $('#crMsg').scrollIntoView({behavior:'smooth', block:'start'});
}
$('#cf').addEventListener('input', e => e.target.classList.remove('aifill', 'aiwarn'));
