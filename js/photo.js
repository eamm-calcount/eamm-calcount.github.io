// Foto de la comida: la IA de Google (Gemini) reconoce el plato y estima gramos y nutrientes. Todo es editable antes de añadir.
// La clave la pone la persona (gratis en aistudio.google.com) y se queda solo en este móvil: no va en la copia de seguridad.
const AI_KEY = 'cc_gemini';
// Primero el alias que siempre apunta al Flash más nuevo; si no existe o está saturado, los siguientes.
const AI_MODELS = ['gemini-flash-latest', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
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
function shrink(file, max = 1024) {
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', .82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('img')) };
    img.src = url;
  });
}

async function gemini(dataUrl, hint) {
  const body = JSON.stringify({contents:[{parts:[{text:aiPrompt(hint)}, {inline_data:{mime_type:'image/jpeg', data:dataUrl.split(',')[1]}}]}],
    generationConfig:{temperature:.2, responseMimeType:'application/json', responseSchema:AI_SCHEMA}});
  let err = {code:'fail'};
  for (const m of AI_MODELS) {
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
    if (r.status === 401 || r.status === 403 || /api key/i.test(msg)) throw {code:'key'};
    err = {code:r.status === 429 ? 'quota' : 'fail', msg};
    if (![404, 429, 500, 503].includes(r.status)) break; // 404: modelo que ya no existe; 429/5xx: probar el siguiente
  }
  throw err;
}

// ---------- Pantalla ----------
let ph = null; // {img, items, dish, note, meal, hint}
function openPhoto() {
  ph = {img:null, items:[], meal:mealNow(), hint:''};
  paintPh(aiKey() ? 'pick' : 'key');
  $('#photo').showModal();
}
const AI_ERR = {key:'La clave no es válida o está desactivada. Revísala.', quota:'Has llegado al límite gratis de Google por ahora. Prueba en un rato.',
  net:'Sin conexión. La foto con IA necesita internet.', slow:'Google ha tardado demasiado. Prueba otra vez.',
  blocked:'Google no ha querido analizar esta foto. Prueba con otra.', fail:'No se pudo analizar la foto. Prueba otra vez.'};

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
    $('#phSave').onclick = () => {
      const k = $('#phKey').value.trim();
      if (!/^[\w-]{30,80}$/.test(k)) return toast('Esa clave no parece correcta');
      localStorage.setItem(AI_KEY, k); toast('Clave guardada'); paintAi(); paintPh('pick');
    };
  } else if (st === 'pick') {
    B.innerHTML = `<div class="aihero"><div class="aiico"><svg class="ic"><use href="#i-camera"/></svg></div>
      <h3>Hazle una foto a tu comida</h3><p class="note">Desde arriba, con todo el plato a la vista y buena luz. Si hay cubiertos o tu mano al lado, mejor: ayudan a calcular la ración.</p></div>
      <button class="btn full" id="phCamBtn" type="button"><svg class="ic"><use href="#i-camera"/></svg> Hacer foto</button>
      <button class="ghost full" id="phGalBtn" type="button">Elegir de la galería</button>
      <label for="phHint">Detalles (opcional)</label><input id="phHint" maxlength="200" placeholder="Ej.: frito en aceite de oliva, ración grande" value="${esc(ph.hint)}">
      <button class="linkb" id="phKeyBtn" type="button">Cambiar la clave de IA</button>`;
    $('#phCamBtn').onclick = () => { ph.hint = $('#phHint').value.trim(); $('#phCam').click() };
    $('#phGalBtn').onclick = () => { ph.hint = $('#phHint').value.trim(); $('#phGal').click() };
    $('#phKeyBtn').onclick = () => paintPh('key');
  } else if (st === 'load') {
    B.innerHTML = `<div class="phimg scan"><img src="${ph.img}" alt="Tu foto"><i></i></div>
      <p class="phmsg">Analizando tu comida…</p><p class="note" style="text-align:center">Suele tardar entre 5 y 15 segundos.</p>`;
  } else if (st === 'err') {
    B.innerHTML = `${ph.img ? `<div class="phimg"><img src="${ph.img}" alt="Tu foto"></div>` : ''}<p class="phmsg">${esc(AI_ERR[extra] || AI_ERR.fail)}</p>
      <button class="btn full" id="phRetry" type="button">${extra === 'key' ? 'Revisar la clave' : 'Intentar otra vez'}</button>
      <button class="ghost full" id="phNew" type="button">Hacer otra foto</button>`;
    $('#phRetry').onclick = () => extra === 'key' ? paintPh('key') : analyze();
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
  } catch (e) { if ($('#photo').open) paintPh('err', e?.code) }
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
