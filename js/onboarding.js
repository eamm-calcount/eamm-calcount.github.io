// Bienvenida tipo cuestionario: datos, objetivo, ritmo, dieta y comidas de cada persona. Al final crea el plan.
// openOnboarding(0) desde el principio, (1) saltando la bienvenida, ('meals') solo para editar las comidas.
let O = {}, obStep = 0, obOnly = null, obTimer = 0;

const opt = (k, v, t, d = '') => `<button type="button" class="obo" data-k="${k}" data-v="${v}" aria-pressed="${String(O[k]) === String(v)}">
  <b>${t}</b>${d ? `<small>${d}</small>` : ''}</button>`;
const numIn = (k, lbl, min, max, ph = '') => `<label for="ob_${k}">${lbl}</label>
  <input id="ob_${k}" data-n="${k}" type="number" inputmode="decimal" step="any" min="${min}" max="${max}" placeholder="${ph}" value="${O[k] ?? ''}">`;
const RATES = {perder:[[.25,'Suave'],[.5,'Normal'],[.75,'Rápido'],[1,'Muy rápido']], ganar:[[.1,'Suave'],[.25,'Normal'],[.5,'Rápido']]};
// Ritmo recomendado: perder ≈ 0,7 % del peso por semana (redondeado a 0,25); ganar 0,25 kg.
const recRate = () => O.goal === 'ganar' ? .25 : Math.min(1, Math.max(.25, Math.round(O.w * .007 * 4) / 4));
const dmy = d => d.toLocaleDateString('es', {day:'numeric', month:'long', year:'numeric'});

const STEPS = [
  {id:'hola', btn:'Empezar', html:() => `<div class="obw">
    <img src="logo-192.png" alt="" width="96" height="96">
    <h1>${profile ? 'Personaliza tu plan' : 'Bienvenido a CalCount'}</h1>
    <p>${profile ? 'Ajusta tus datos, tu objetivo y elige qué comidas haces. Tu diario y tus alimentos se mantienen.'
      : 'Cuenta calorías, macros y micros gratis. Primero creamos tu plan a tu medida: tarda un minuto.'}</p>
    <p class="credit">Creada por <b>Elian Alejandro Montalvo Moreno</b></p></div>`},
  {id:'name', t:'¿Cómo te llamas?', s:'Para personalizar la app. Puedes dejarlo vacío.', html:() =>
    `<input id="ob_name" type="text" autocomplete="given-name" maxlength="30" placeholder="Tu nombre" value="${esc(O.name || '')}">`,
    read:() => { O.name = $('#ob_name').value.trim() }},
  {id:'sex', t:'Sexo', s:'Cambia cuánto gasta tu cuerpo en reposo.', html:() => opt('sex', 'm', 'Hombre') + opt('sex', 'f', 'Mujer'),
    ok:() => !O.sex && 'Elige una opción'},
  {id:'birth', t:'¿Cuándo naciste?', s:'Con la edad se calcula tu metabolismo.', html:() => {
    const max = new Date(); max.setFullYear(max.getFullYear() - 14);
    return `<input id="ob_birth" type="date" min="1920-01-01" max="${ymd(max)}" value="${O.birth || ''}" aria-label="Fecha de nacimiento">` },
    read:() => { O.birth = $('#ob_birth').value },
    ok:() => { const a = O.birth && ageOf(O); return !(a >= 14 && a <= 100) && 'Pon tu fecha de nacimiento (de 14 a 100 años)' }},
  {id:'body', t:'Altura y peso', s:'Tu peso de hoy. Lo podrás actualizar cuando quieras.', html:() =>
    `<div class="grid2">${numIn('h', 'Altura (cm)', 120, 230, '175')}${numIn('w', 'Peso (kg)', 30, 300, '70')}</div>
    ${numIn('bf', '% de grasa corporal (opcional)', 3, 60, 'Si lo sabes')}
    <p class="note" style="margin-top:8px">Con el % de grasa el cálculo es más preciso (fórmula de Katch-McArdle).</p>`,
    ok:() => !(O.h >= 120 && O.h <= 230) ? 'Pon tu altura en cm (120-230)' : !(O.w >= 30 && O.w <= 300) ? 'Pon tu peso en kg (30-300)'
      : O.bf != null && !(O.bf >= 3 && O.bf <= 60) && 'El % de grasa va de 3 a 60'},
  {id:'act', t:'¿Cuánto te mueves?', s:'Cuenta el trabajo y los entrenos de una semana normal.', html:() =>
    opt('act', 1.2, 'Sedentario', 'Trabajo sentado y poco ejercicio') + opt('act', 1.375, 'Ligera', '1-3 entrenos por semana') +
    opt('act', 1.55, 'Moderada', '3-5 entrenos por semana') + opt('act', 1.725, 'Alta', '6-7 entrenos por semana') +
    opt('act', 1.9, 'Muy alta', 'Trabajo físico y entreno a diario'), ok:() => !O.act && 'Elige una opción'},
  {id:'goal', t:'¿Cuál es tu objetivo?', html:() => opt('goal', 'perder', 'Perder grasa', 'Déficit de calorías y proteína alta') +
    opt('goal', 'mantener', 'Mantener peso', 'Comer lo que gastas') + opt('goal', 'ganar', 'Ganar músculo', 'Un poco más de lo que gastas'),
    ok:() => !O.goal && 'Elige una opción'},
  {id:'pace', skip:() => O.goal === 'mantener', t:'Tu meta', s:'Elige el peso al que quieres llegar y a qué ritmo.', html:() => {
    if (O.rate == null || !RATES[O.goal].some(r => r[0] === O.rate)) O.rate = recRate();
    const rec = recRate(), fast = O.goal === 'perder' ? O.rate > O.w * .01 : O.rate > .25;
    const G = calcGoals({...O, ov:{}}), gd = O.target && goalDate(O);
    return `${numIn('target', 'Peso deseado (kg)', 30, 300, O.goal === 'perder' ? String(Math.round(O.w - 5)) : String(Math.round(O.w + 3)))}
    <label>Ritmo por semana</label><div class="obr">${RATES[O.goal].map(([r, n]) => `<button type="button" class="obo" data-k="rate" data-v="${r}" aria-pressed="${O.rate === r}">
      <b>${r.toLocaleString("es")} kg</b><small>${n}${r === rec ? ' · recomendado' : ''}</small></button>`).join('')}</div>
    <div class="prev obp"><div><b class="num">${G.kcal}</b> <small>kcal al día</small></div>
      <p class="note">${gd ? `Llegarías hacia el <b>${dmy(gd)}</b>.` : 'Pon tu peso deseado para ver cuándo llegarías.'}</p>
      ${G.floored ? '<p class="warn">Ese ritmo te dejaría por debajo del mínimo seguro; tu objetivo se queda en el mínimo.</p>'
        : fast ? '<p class="warn">Ritmo exigente: cuesta más mantenerlo y puedes perder músculo.</p>' : ''}</div>` },
    ok:() => !O.target ? 'Pon tu peso deseado' : !(O.target >= 30 && O.target <= 300) ? 'El peso deseado va de 30 a 300 kg'
      : O.goal === 'perder' && O.target >= O.w ? 'Para perder grasa, el peso deseado tiene que ser menor que el actual'
      : O.goal === 'ganar' && O.target <= O.w && 'Para ganar músculo, el peso deseado tiene que ser mayor que el actual'},
  {id:'diet', t:'Tipo de dieta', s:'Cambia cómo se reparten tus macros. Lo puedes cambiar luego.', html:() =>
    Object.entries(DIETS).map(([k, [n, d]]) => opt('diet', k, n, d)).join(''), ok:() => !O.diet && 'Elige una opción'},
  {id:'meals', t:'¿Qué comidas haces?', s:'Elige las tuyas y su hora. Solo verás estas en tu diario.', btn:() => obOnly ? 'Guardar' : 'Continuar', html:mealsHTML,
    read:() => { readMeals(); normMeals() }, ok:() => !O.meals.length ? 'Elige al menos una comida'
      : O.meals.some(m => !m.n.trim()) ? 'Pon nombre a todas las comidas' : O.meals.some(m => !/^\d\d:\d\d$/.test(m.t)) && 'Pon la hora de cada comida'},
  {id:'load', btn:'', html:() => `<div class="obw"><div class="ring obring" id="obRing"></div><h1>Creando tu plan…</h1>
    <ul class="obl"><li>Calculando tu metabolismo</li><li>Ajustando tus macros</li><li>Repartiendo tus comidas</li></ul></div>`},
  {id:'done', btn:'Empezar', html:() => {
    const G = calcGoals({...O, ov:{}}), gd = goalDate(O), wg = Math.round(O.w * 35 / 250) * 250;
    return `<div class="obw" style="padding-top:8px"><h1>${O.name ? esc(O.name) + ', tu' : 'Tu'} plan está listo</h1></div>
    <div class="card obsum"><small>Calorías al día</small><b class="num">${G.kcal}</b>
      <div class="goalgrid" style="grid-template-columns:repeat(3,1fr);margin-top:14px">
        ${MAC.map(([k, n]) => `<div><b>${G[k]} g</b><small>${n}</small></div>`).join('')}</div></div>
    <div class="kv card">${[['Agua', `${(wg / 1000).toLocaleString('es')} L al día`], ['Mantenimiento', `${G.tdee} kcal`], ['Metabolismo basal', `${G.bmr} kcal`],
      gd && ['Meta', `${fmt(O.target)} kg hacia el ${dmy(gd)}`], ['Comidas', O.meals.map(m => `${m.n} ${Math.round(m.s * 100)} %`).join(' · ')]]
      .filter(Boolean).map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
    ${G.floored ? '<p class="warn">Tu objetivo se ha subido al mínimo seguro para tu metabolismo; perderás algo más despacio.</p>' : ''}
    <p class="note" style="text-align:center;margin-top:10px">Puedes cambiarlo todo en Perfil.</p>` }}
];

// ---------- Comidas ----------
function mealsHTML() {
  const sel = new Set(O.meals.map(m => m.n));
  return `<div class="chips obchips">${MEAL_SUG.map(([n]) => `<button type="button" data-meal="${esc(n)}" aria-selected="${sel.has(n)}">${n}</button>`).join('')}
    ${O.meals.filter(m => !MEAL_SUG.some(x => x[0] === m.n)).map(m => `<button type="button" data-meal="${esc(m.n)}" aria-selected="true">${esc(m.n)}</button>`).join('')}</div>
  <div class="sbar" style="padding:0;margin-top:6px"><input id="obNew" type="text" maxlength="24" placeholder="Otra comida (p. ej. Batido)">
    <button class="icon" type="button" id="obAdd" aria-label="Añadir comida"><svg class="ic"><use href="#i-plus"/></svg></button></div>
  <div class="obm">${O.meals.length ? `<div class="obmh"><span>Comida</span><span>Hora</span><span>% kcal</span></div>` : ''}
  ${O.meals.map((m, i) => `<div class="obmr" data-i="${i}">
    <input data-f="n" type="text" maxlength="24" value="${esc(m.n)}" aria-label="Nombre">
    <input data-f="t" type="time" value="${m.t}" aria-label="Hora de ${esc(m.n)}">
    <input data-f="s" type="number" inputmode="numeric" min="1" max="100" value="${Math.round(m.s * 100)}" aria-label="Porcentaje de kcal de ${esc(m.n)}">
    <button class="icon" type="button" data-rm="${i}" aria-label="Quitar ${esc(m.n)}"><svg class="ic s"><use href="#i-x"/></svg></button></div>`).join('')}
  ${O.meals.length ? `<p class="note" id="obSum"></p>` : ''}</div>`;
}
function readMeals() {
  $$('#obBody .obmr').forEach(r => {
    const m = O.meals[r.dataset.i]; if (!m) return;
    m.n = r.querySelector('[data-f=n]').value; m.t = r.querySelector('[data-f=t]').value;
    const s = parseFloat(r.querySelector('[data-f=s]').value); if (s > 0) m.s = s / 100;
  });
}
const sortMeals = () => O.meals.sort((a, b) => a.t.localeCompare(b.t));
function toggleMeal(n) {
  readMeals();
  const i = O.meals.findIndex(m => m.n === n);
  if (i >= 0) O.meals.splice(i, 1);
  else {
    if (O.meals.length >= 8) return toast('Máximo 8 comidas');
    const sg = MEAL_SUG.find(x => x[0] === n), used = new Set(O.meals.map(m => m.id));
    const id = sg?.[3] && !used.has(sg[3]) ? sg[3] : 'm' + uid();
    O.meals.push({id, n, t:sg?.[1] || '12:00', s:0});
  }
  O.meals = shareMeals(sortMeals()); paintOb();
}
function obSumNote() {
  const e = $('#obSum'); if (!e) return;
  const t = O.meals.reduce((a, m) => a + Math.round(m.s * 100), 0);
  e.textContent = t === 100 ? 'El reparto suma 100 %.' : `El reparto suma ${t} %; al guardar se ajusta para que sume 100 %.`;
}

// ---------- Flujo ----------
function openOnboarding(start = 0) {
  obOnly = start === 'meals' ? 'meals' : null;
  O = profile ? JSON.parse(JSON.stringify(profile)) : {};
  delete O.ov;
  if (O.age && !O.birth) O.birth = `${new Date().getFullYear() - O.age}-01-01`; // perfiles antiguos: solo había edad
  if (O.rate == null && O.goal && O.goal !== 'mantener' && O.w) O.rate = null;
  if (!O.meals) { // perfil antiguo: sus comidas con algo registrado + las tres principales
    const used = new Set(Object.values(log).flat().map(e => e.meal));
    O.meals = profile ? shareMeals(Object.entries(OLD_MEALS).filter(([id]) => used.has(id) || ['des', 'com', 'cen'].includes(id))
      .map(([id, n]) => ({id, n, t:MEAL_SUG.find(x => x[3] === id)[1]}))) : defMeals();
  }
  obStep = obOnly ? STEPS.findIndex(s => s.id === 'meals') : start;
  paintOb(); if (!$('#ob').open) $('#ob').showModal();
}
function paintOb() {
  const st = STEPS[obStep];
  clearTimeout(obTimer);
  const n = STEPS.length - 1;
  $('#obProg').style.width = obOnly ? '100%' : `${obStep / n * 100}%`;
  $('#obBack').style.visibility = st.id === 'load' || (obStep === 0 && !profile) ? 'hidden' : 'visible';
  $('#obBody').innerHTML = (st.t ? `<h1 class="obt">${st.t}</h1>${st.s ? `<p class="obs">${st.s}</p>` : ''}` : '') + `<div class="obc">${st.html()}</div>`;
  const b = typeof st.btn === 'function' ? st.btn() : st.btn ?? 'Continuar';
  $('#obNext').textContent = b; $('#obNext').parentElement.hidden = !b;
  $('#obBody').scrollTop = 0;
  obSumNote();
  if (st.id === 'load') {
    ring($('#obRing'), 0, 96, 8); setTimeout(() => ring($('#obRing'), 1, 96, 8), 50);
    $$('.obl li').forEach((li, i) => setTimeout(() => li.classList.add('on'), 350 + i * 450));
    obTimer = setTimeout(() => go(1), 1900);
  }
}
const visible = i => !STEPS[i].skip?.();
function go(d) {
  let i = obStep + d;
  while (STEPS[i] && !visible(i)) i += d;
  if (i < 0) return $('#ob').close();
  if (i >= STEPS.length) return finishOb();
  obStep = i; paintOb();
}
// Ordena por hora y hace que el reparto sume 100 %.
function normMeals() {
  sortMeals();
  const tot = O.meals.reduce((a, m) => a + m.s, 0) || 1;
  O.meals = O.meals.map(m => ({id:m.id, n:m.n.trim(), t:m.t, s:+(m.s / tot).toFixed(3)}));
}
function finishOb() {
  readMeals(); normMeals();
  if (obOnly) profile = {...profile, meals:O.meals};
  else {
    if (O.goal === 'mantener') { delete O.rate; delete O.target }
    if (O.bf == null) delete O.bf;
    profile = {...O, age:ageOf(O), ov:{}};
  }
  save('profile', profile); setMeals(profile);
  $('#ob').close();
  view(obOnly ? 'perfil' : 'hoy');
  toast(obOnly ? 'Comidas guardadas' : 'Plan creado');
}

$('#obNext').onclick = () => {
  const st = STEPS[obStep];
  st.read?.();
  const err = st.ok?.(); if (err) return toast(err);
  if (obOnly) return finishOb();
  go(1);
};
$('#obBack').onclick = () => obOnly ? $('#ob').close() : go(-1);
// Sin perfil no se puede cerrar con el botón Atrás del móvil: hace falta el plan para que la app tenga sentido.
$('#ob').addEventListener('cancel', e => { if (!profile) e.preventDefault() });
$('#obBody').addEventListener('click', e => {
  const o = e.target.closest('[data-k]');
  if (o) { const k = o.dataset.k, v = o.dataset.v; O[k] = k === 'act' || k === 'rate' ? +v : v;
    if (k === 'goal') O.rate = null; paintOb(); return }
  const m = e.target.closest('[data-meal]'); if (m) return toggleMeal(m.dataset.meal);
  const r = e.target.closest('[data-rm]'); if (r) { readMeals(); O.meals.splice(+r.dataset.rm, 1); paintOb(); return }
  if (e.target.closest('#obAdd')) {
    const n = $('#obNew').value.trim(); if (!n) return toast('Escribe el nombre de la comida');
    if (O.meals.some(x => norm(x.n) === norm(n))) return toast('Ya tienes esa comida');
    toggleMeal(n);
  }
});
$('#obBody').addEventListener('input', e => {
  const k = e.target.dataset.n;
  if (k) { const v = parseFloat(e.target.value); O[k] = isFinite(v) ? v : null; if (k === 'target' && STEPS[obStep].id === 'pace') paceLive() }
  if (e.target.closest('.obmr')) { readMeals(); obSumNote() }
});
$('#obBody').addEventListener('change', e => { if (e.target.dataset.f === 't') { readMeals(); sortMeals(); paintOb() } });
$('#obBody').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'obNew') { e.preventDefault(); $('#obAdd').click() } });
// En "Tu meta", al escribir el peso deseado se actualiza la fecha sin repintar el campo (que perdería el foco).
function paceLive() {
  const gd = O.target && goalDate(O), p = $('#obBody .obp .note');
  if (p) p.innerHTML = gd ? `Llegarías hacia el <b>${dmy(gd)}</b>.` : 'Pon tu peso deseado para ver cuándo llegarías.';
}
