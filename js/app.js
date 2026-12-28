// Pantallas y arranque. Los datos se cargan con Store.init() (js/store.js) antes de pintar.
let profile = null, log = {}, custom = [], recent = [], water = {}, favs = [], weights = {}, meas = {}, exer = {}, plan = {};
let ready = false; // hasta cargar los datos no se guarda nada: un guardado temprano pisaría lo guardado con listas vacías
const save = (k, v) => {
  if (!ready) return toast('Cargando tus datos… prueba otra vez');
  if (k === 'log' || k === 'profile' || k === 'exer') syncWidget();
  return Store.set(k, v);
};
const APP_VER = '2.12';

// ---------- App Android (carpeta android/) ----------
// Dentro de la app existe window.CalCountAndroid: widget de la pantalla de inicio, descargas y compartir.
const AND = window.CalCountAndroid;
// Totales de HOY (no del día que se esté mirando) para el widget: [consumido, objetivo].
function syncWidget() {
  if (!AND || !ready) return;
  const d = ymd(new Date()), t = sum(log[d] || []), G = goals(), r = Math.round;
  AND.setToday(JSON.stringify({d, kcal:[r(t.kcal), r(G.kcal + bonus(d))], p:[r(t.p), r(G.p)], c:[r(t.c), r(G.c)], f:[r(t.f), r(G.f)]}));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncWidget() });
const blob64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(b) });
// Descarga un archivo; en la app Android lo guarda en Descargas (los enlaces blob no descargan en un WebView).
async function saveBlob(blob, name) {
  if (AND) return AND.saveFile(await blob64(blob), name, blob.type.split(';')[0]) ? toast('Guardado en Descargas') : null;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// El WebView no trae navigator.share: lo hace el puente con el menú Compartir de Android (comida, plan, enlaces).
if (AND) {
  Object.defineProperty(navigator, 'canShare', {configurable:true, value:() => true});
  Object.defineProperty(navigator, 'share', {configurable:true, value:async d => d.files?.length
    ? AND.shareFile(await blob64(d.files[0]), d.files[0].name, d.files[0].type, d.title || '')
    : AND.shareText([d.text, d.url].filter(Boolean).join('\n'), d.title || '')});
}
let day = ymd(new Date());

const goals = () => profile ? calcGoals(profile) :
  {kcal:2000, p:120, c:225, f:65, fib:28, sug:50, sat:22, na:2300, k:3000, ca:1000, fe:12, mg:350, vc:80};
window.calcGoals = calcGoals; // para pruebas

// ---------- Diario ----------
const waterGoal = () => profile?.w ? Math.round(profile.w * 35 / 250) * 250 : 2500;
const bar = (n, v, g, u, k, lim) => {
  const over = lim && v > g;
  return `<div class="bar ${k}${over ? ' over' : ''}"><div class="bl"><span>${n}</span><span>${fmt(v)} / ${fmt(g)} ${u}${lim ? ' máx' : ''}</span></div>
  <div class="track"><i style="width:${g ? Math.min(100, v / g * 100) : 0}%"></i></div></div>`;
};
const dayKcal = d => sum(log[d] || []).kcal;
// Días seguidos con algo registrado, contando hasta hoy (o hasta ayer si hoy aún está vacío).
function streak() {
  let d = ymd(new Date()), n = 0;
  if (!(log[d] || []).length) d = shift(d, -1);
  while ((log[d] || []).length) { n++; d = shift(d, -1) }
  return n;
}
function renderWeek() {
  const t = ymd(new Date()), m = monday(day), G = goals().kcal;
  $('#days').innerHTML = Array.from({length:7}, (_, i) => {
    const d = shift(m, i), k = dayKcal(d), has = (log[d] || []).length;
    const cls = ['d', has && 'has', has && k >= G * .9 && k <= G * 1.1 && 'hit', d === t && 'today', d > t && 'fut'].filter(Boolean).join(' ');
    return `<button class="${cls}" data-d="${d}"${d === day ? ' aria-current="date"' : ''} aria-label="${esc(longDate(d))}">
      <small>${'LMXJVSD'[i]}</small><b>${parse(d).getDate()}</b><i></i></button>`;
  }).join('');
}
function renderDay() {
  if (window.checkBadges) checkBadges(); // progress.js; avisa de insignias nuevas
  const items = log[day] || [], t = sum(items), G = goals(), today = ymd(new Date());
  $('#dateLbl').textContent = dayLabel(day);
  $('#dateSub').textContent = longDate(day);
  $('#todayBtn').hidden = day === today;
  const s = streak(); $('#streak span').textContent = s; $('#streak').classList.toggle('on', s > 0);
  $('#streak').title = s === 1 ? '1 día seguido registrando' : `${s} días seguidos registrando`;
  renderWeek();

  const burn = burned(day), KG = G.kcal + bonus(day), left = Math.round(KG - t.kcal);
  $('#kLeft').textContent = Math.abs(left);
  $('#kLbl').textContent = left >= 0 ? 'kcal restantes' : 'kcal de más';
  $('#kcalCard').classList.toggle('over', left < 0);
  $('#kGoal').textContent = KG; $('#kEaten').textContent = Math.round(t.kcal);
  const kf = $('#kGauge .fg'); kf.getBoundingClientRect(); kf.style.strokeDashoffset = 100 - Math.min(1, t.kcal / KG) * 100;
  // Tarjeta limpia como Fitia: solo una línea si el ejercicio suma kcal al objetivo (la nota del día está en Progreso).
  $('#kPills').innerHTML = bonus(day) ? `<button type="button" class="kp" data-go="ex"><span>🔥</span>Objetivo con <b>+${bonus(day)}</b> kcal de ejercicio</button>` : '';
  $('#kPills').hidden = !bonus(day);

  if (!$('#macs').children.length) $('#macs').innerHTML = MAC.map(([k, n]) => `<div class="mc ${k}"><small>${n}</small><b class="num"></b><div class="track"><i></i></div></div>`).join('');
  for (const [k] of MAC) {
    const el = $(`.mc.${k}`), v = Math.round(t[k]), g = Math.round(G[k]);
    el.classList.toggle('over', v > g);
    el.querySelector('b').innerHTML = `${v}<span> / ${g} g</span>`;
    el.querySelector('i').style.width = Math.min(100, v / g * 100) + '%';
  }

  const w = water[day] || 0, wg = waterGoal();
  $('#wNow').textContent = w; $('#wGoal').textContent = wg;
  $('#glasses').innerHTML = Array.from({length:Math.ceil(wg / 250)}, (_, i) => `<i${i < w / 250 ? ' class="on"' : ''}></i>`).join('');
  $('#wMinus').disabled = !w;

  renderExercise();
  $('#micros').innerHTML = MIC.map(([k, n, u, lim]) => bar(n, t[k], G[k], u, k, lim)).join('');
  // Lo registrado en una comida que la persona ya quitó de su lista sale en "Otras", para no perderlo.
  const ids = new Set(MEALS.map(x => x[0])), lost = items.some(e => !ids.has(e.meal));
  $('#meals').innerHTML = [...MEALS, ...(lost ? [['_otras', 'Otras', 'cup', 0]] : [])].map(([m, n, ic, sh]) => {
    const es = items.filter(e => m === '_otras' ? !ids.has(e.meal) : e.meal === m), T = sum(es), k = Math.round(T.kcal), mg = Math.round(G.kcal * sh);
    return `<section class="meal${es.length ? '' : ' empty'}"><header>
        <div class="wico"><svg class="ic"><use href="#i-${ic}"/></svg></div>
        <div class="mh"><h3>${esc(n)}</h3><small><b>${k}</b>${mg ? ` / ${mg}` : ''} kcal${es.length ? `<i>·</i>P ${Math.round(T.p)} | C ${Math.round(T.c)} | G ${Math.round(T.f)}` : ''}</small></div>
        <button class="mdots" data-mmenu="${m}" aria-label="Opciones de ${esc(n)}"><svg class="ic"><use href="#i-dots"/></svg></button>
        ${m === '_otras' ? '' : `<button class="madd" data-add="${m}" aria-label="Añadir a ${esc(n)}"><svg class="ic"><use href="#i-plus"/></svg></button>`}</header>
      ${!es.length && m !== '_otras' && (log[shift(day, -1)] || []).some(e => e.meal === m) ? `<button class="copy" data-copy="${m}"><svg class="ic s"><use href="#i-left"/></svg>Repetir lo de ayer</button>` : ''}
      ${es.map(e => `<div class="swr"><div class="swbg" aria-hidden="true"><span><svg class="ic s"><use href="#i-x"/></svg>Eliminar</span><span>Eliminar<svg class="ic s"><use href="#i-x"/></svg></span></div><button class="item" data-e="${e.id}"><span class="fic" aria-hidden="true">${foodIcon(e.food)}</span><span><b>${esc(e.food.name)}</b>
        <small>${esc(e.food.brand || ({quick:'Ingreso manual', custom:'Creado por ti', recipe:'Receta'}[e.food.src] ?? 'Genérico'))}</small></span>
        <span class="ikc"><small>${esc(fmtUnit(e))}</small>${Math.round(nut(e.food, e.g).kcal ?? 0)} kcal</span></button></div>`).join('')}</section>`;
  }).join('');
}
const goDay = d => { day = d; renderDay() };
// La app puede quedar abierta de un día para otro: al pasar la medianoche, si se estaba viendo «hoy», pasa al nuevo hoy.
// Sin esto lo apuntado por la mañana se guardaba en el día anterior.
let today0 = day;
function rollDay() {
  const t = ymd(new Date()); if (t === today0) return;
  if (day === today0) goDay(t);
  today0 = t;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') rollDay() });
addEventListener('focus', rollDay); addEventListener('pageshow', rollDay);
setInterval(rollDay, 60000);
$('#days').onclick = e => { const b = e.target.closest('[data-d]'); if (b) goDay(b.dataset.d) };
$('#prevWeek').onclick = () => goDay(shift(day, -7));
$('#nextWeek').onclick = () => goDay(shift(day, 7));
$('#todayBtn').onclick = () => goDay(ymd(new Date()));
// Deslizar la tira de la semana cambia de semana.
let sx = null;
$('#week').addEventListener('touchstart', e => sx = e.touches[0].clientX, {passive:true});
$('#week').addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) goDay(shift(day, dx < 0 ? 7 : -7)) });
$('#meals').onclick = e => {
  const a = e.target.closest('[data-add]'), it = e.target.closest('[data-e]');
  if (a) openAdd(a.dataset.add, 'buscar');
  const cp = e.target.closest('[data-copy]');
  if (cp) repeatMeal(cp.dataset.copy); // meal.js
  const mm = e.target.closest('[data-mmenu]'); if (mm) openMealMenu(mm.dataset.mmenu);
  if (it) { const en = (log[day] || []).find(x => x.id === it.dataset.e); if (en) openQty(en.food, en) }
};
// La comida que toca ahora: la última cuya hora ya pasó (o la primera del día si aún es pronto).
const mealNow = () => { const t = new Date().toTimeString().slice(0, 5); return (MEALS.filter(m => m[4] <= t).pop() || MEALS[0])[0] };

// Agua: vasos de 250 ml por día.
function addWater(ml) {
  const prev = water[day] || 0, v = Math.max(0, prev + ml);
  water[day] = v; if (!v) delete water[day];
  save('water', water); buzz(); renderDay();
  if (ml > 0) toast(`+${ml} ml de agua`, () => { water[day] = prev; if (!prev) delete water[day]; save('water', water); renderDay() });
}
$('#wPlus').onclick = () => addWater(250);
$('#kPills').onclick = e => { const g = e.target.closest('[data-go]')?.dataset.go; if (g === 'prog') view('prog'); else if (g === 'ex') openExercise() };

// Ejercicio: {id, n, ico, min, kcal} por día. Kcal = MET × peso × horas, o las que dé el reloj.
function renderExercise() {
  const ex = exer[day] || [], k = burned(day), mins = ex.reduce((a, x) => a + (x.min || 0), 0);
  $('#exSub').innerHTML = ex.length ? `<b>${k}</b> kcal · ${mins} min${bonus(day) ? ' · sumadas a tu objetivo' : ''}` : 'Suma lo que quemas y come con más margen';
  $('#exList').innerHTML = ex.map(x => `<div class="item"><span class="fic" aria-hidden="true">${x.ico || '🔥'}</span><span><b>${esc(x.n)}</b><small>${x.min ? x.min + ' min' : 'Sin duración'}</small></span>
    <span>${x.kcal} kcal</span><button class="icon" data-exdel="${x.id}" aria-label="Borrar ${esc(x.n)}"><svg class="ic s"><use href="#i-x"/></svg></button></div>`).join('');
}
function openExercise() {
  const kg = Object.entries(weights).sort().at(-1)?.[1] || profile?.w || 70;
  openForm('Añadir ejercicio', `<label for="xa">Actividad</label><select id="xa" name="a">${EXER.map(([n, met], i) => `<option value="${i}">${n}</option>`).join('')}<option value="-1">Otra (escribo las kcal)</option></select>
    <div class="grid2"><div><label for="xm">Minutos</label><input id="xm" name="min" type="number" inputmode="numeric" min="1" max="600" value="30"></div>
    <div><label for="xk">Kcal quemadas</label><input id="xk" name="kcal" type="number" inputmode="numeric" min="1" max="5000"></div></div>
    <p class="note" id="xn" style="margin-top:8px"></p>
    <label class="chk"><input type="checkbox" name="add" ${profile?.addEx === false ? '' : 'checked'}><span>Sumar las kcal quemadas a mi objetivo del día</span></label>
    <button class="btn full">Añadir</button>`, f => {
    const i = +f.get('a'), a = EXER[i], min = parseInt(f.get('min')) || 0, kcal = parseInt(f.get('kcal')) || (a && min ? burnKcal(a[1], kg, min) : 0);
    if (!(kcal > 0 && kcal < 5000)) { toast('Escribe los minutos o las kcal'); return false }
    const add = !!f.get('add'); if (profile && (profile.addEx !== false) !== add) { profile = {...profile, addEx:add}; save('profile', profile) }
    (exer[day] ||= []).push({id:uid(), n:a ? a[0] : 'Ejercicio', ico:a ? a[2] : '🔥', min, kcal}); save('exer', exer);
    buzz(); toast(`+${kcal} kcal de ejercicio`); renderDay();
  });
  // Calcula al vuelo; si la persona escribe las kcal (p. ej. del reloj), mandan las suyas.
  let manual = false;
  const calc = () => { const a = EXER[+$('#xa').value], m = parseInt($('#xm').value) || 0;
    $('#xn').textContent = a ? `${a[0]}: MET ${a[1]} × ${fmtKg(kg)} kg × ${m} min${manual ? ' · usas tus kcal' : ''}` : 'Escribe las kcal que te marca el reloj o la máquina.';
    if (!manual) $('#xk').value = a && m ? burnKcal(a[1], kg, m) : '' };
  $('#xa').onchange = $('#xm').oninput = calc; $('#xk').oninput = () => { manual = !!$('#xk').value; calc() }; calc();
}
$('#exAdd').onclick = openExercise;
$('#exList').onclick = e => {
  const b = e.target.closest('[data-exdel]'); if (!b) return;
  const list = exer[day], i = list.findIndex(x => x.id === b.dataset.exdel), x = list[i];
  list.splice(i, 1); if (!list.length) delete exer[day]; save('exer', exer); renderDay();
  toast('Ejercicio borrado', () => { (exer[day] ||= []).splice(i, 0, x); save('exer', exer); renderDay() });
};
$('#wMinus').onclick = () => addWater(-250);

// Botón + y su menú.
$('#fab').onclick = () => $('#actions').showModal();
$('#actions').onclick = e => {
  if (e.target === $('#actions')) return $('#actions').close(); // tocar fuera cierra
  const b = e.target.closest('[data-act]'); if (!b) return;
  $('#actions').close();
  if (view.cur !== 'hoy') view('hoy');
  const act = b.dataset.act;
  if (act === 'agua') addWater(250); else if (act === 'ejercicio') openExercise(); else if (act === 'peso') { view('prog'); openWeight() }
  else if (act === 'foto') openPhoto(); else { openAdd(mealNow(), b.dataset.act); if (b.dataset.act === 'voz') startVoice() }
};

// ---------- Pestañas ----------
const VIEWS = ['hoy', 'plan', 'prog', 'perfil'];
function view(v) {
  view.cur = v;
  $$('nav.tabs button[data-v]').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  for (const x of VIEWS) $('#v-' + x).hidden = x !== v;
  $('#top').hidden = v !== 'hoy';
  if (v === 'perfil') renderProfile(); else if (v === 'hoy') renderDay(); else if (v === 'prog') renderProgress(); else if (v === 'plan') renderPlan();
  scrollTo(0, 0);
}
$$('nav.tabs button[data-v]').forEach(b => b.onclick = () => view(b.dataset.v));

// ---------- Instalar en la pantalla de inicio ----------
// Android/Chrome: botón con el aviso nativo. iPhone: pasos de Safari (Safari borra los datos de webs no instaladas sin uso en 7 días).
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => !!AND || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; paintInstall() });
addEventListener('appinstalled', () => { installEvt = null; paintInstall() });
// En iPhone no existe un botón "Instalar" que una web pueda pulsar: solo Safari (o Chrome desde iOS 16.4) puede añadirla
// a la pantalla de inicio, y no desde navegadores dentro de apps (Instagram, WhatsApp, TikTok…).
const iosInApp = isIOS && /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly|BytedanceWebview|GSA\/|Twitter|LinkedInApp|WhatsApp/i.test(navigator.userAgent);
const iosOther = isIOS && /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(navigator.userAgent);
function installHTML() {
  const share = '<svg class="ic s" style="vertical-align:-3px"><use href="#i-share"/></svg>';
  if (iosInApp) return `<p class="note">Estás dentro de otra app. Para instalarla tienes que abrirla en <b>Safari</b>:</p>
    <ol><li>Toca <b>⋯</b> o ${share} arriba o abajo y elige <b>Abrir en Safari</b></li><li>O copia el enlace y pégalo en Safari</li></ol>
    <button class="btn sm" data-copylink style="margin-top:10px">Copiar enlace</button>`;
  if (isIOS) return `<ol><li>Toca <b>Compartir</b> ${share}${iosOther ? ' en la barra de direcciones' : ' (en iOS 26 está dentro de <b>⋯</b>, abajo a la derecha)'}</li>
    <li>Baja y toca <b>Añadir a pantalla de inicio</b> (si no sale, toca <b>Ver más</b>)</li>
    <li>Deja activado <b>Abrir como app web</b> y toca <b>Añadir</b></li><li>Abre CalCount desde el icono nuevo</li></ol>
    <p class="note" style="margin-top:8px">En iPhone no hay botón de instalar automático: hay que hacerlo así. Instálala para que tus datos no se borren.</p>`;
  if (installEvt) return '<p class="note">Úsala como una app: pantalla completa, sin conexión y con su icono.</p><button class="btn" data-install>Instalar</button>';
  return '<ol><li>En <b>Chrome</b>, abre el menú <b>⋮</b></li><li>Toca <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b></li></ol>';
}
function paintInstall() {
  const show = !installed();
  $('#installCard').hidden = !show || !!localStorage.getItem('cc_noinstall');
  $('#installCard2').hidden = !show;
  if (show) $('#installBody').innerHTML = $('#installBody2').innerHTML = installHTML();
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-copylink]')) {
    try { await navigator.clipboard.writeText(location.origin + location.pathname); toast('Enlace copiado: pégalo en Safari') }
    catch { prompt('Copia este enlace y ábrelo en Safari:', location.origin + location.pathname) }
    return;
  }
  if (!e.target.closest('[data-install]')) return;
  if (!installEvt) { paintInstall(); return toast('Usa el menú ⋮ de Chrome > Instalar app') } // el aviso nativo solo se puede usar una vez
  installEvt.prompt(); await installEvt.userChoice; installEvt = null; paintInstall();
});
$('#installX').onclick = () => { localStorage.setItem('cc_noinstall', '1'); paintInstall() };

// ---------- Tema ----------
function setTheme(t) {
  if (t) { localStorage.setItem('cc_theme', t); document.documentElement.dataset.theme = t }
  else { localStorage.removeItem('cc_theme'); delete document.documentElement.dataset.theme }
  paintTheme();
}
function paintTheme() {
  const t = localStorage.getItem('cc_theme') || '';
  const dark = t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches);
  $('meta[name=theme-color]').content = dark ? '#000000' : '#ffffff';
  AND?.setDark(dark);
  $$('#themeSeg button').forEach(b => b.setAttribute('aria-checked', b.dataset.th === t));
}
$('#themeSeg').onclick = e => { const b = e.target.closest('[data-th]'); if (b) setTheme(b.dataset.th) };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintTheme);

// ---------- Diálogos ----------
const mealOpts = sel => MEALS.map(([m, n]) => `<option value="${m}"${m === sel ? ' selected' : ''}>${esc(n)}</option>`).join('');
const mealName = m => (MEALS.find(x => x[0] === m) || [, 'Comida'])[1];
$$('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$$('dialog.bs').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close() }));
$('#add').addEventListener('close', () => { stopScan(); stopVoice() });

// Mismo alimento = mismo nombre y marca (los ids de la tabla base pueden cambiar si la tabla crece).
const fkey = f => norm(f.name) + '|' + norm(f.brand || '');
const isFav = f => favs.some(x => fkey(x) === fkey(f));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Todo registro pasa por aquí: añade al día abierto y devuelve la entrada.
function addEntry(food, g, unit, meal) {
  const {img, ...f} = food; // la foto no se guarda en el diario
  const en = {id:uid(), meal, g, unit, food:f};
  (log[day] ||= []).push(en);
  if (food.src !== 'quick') { recent = [food, ...recent.filter(x => fkey(x) !== fkey(food))].slice(0, 60); save('recent', recent) }
  save('log', log); buzz(); renderDay();
  return en;
}
// Aviso con Deshacer para las entradas recién añadidas.
function undoAdd(ens, msg) {
  const d = day, ids = new Set(ens.map(e => e.id));
  toast(msg, () => { log[d] = (log[d] || []).filter(x => !ids.has(x.id)); save('log', log); renderDay() });
}
// Ración por defecto: la primera medida del alimento, o 100 g.
const defPortion = f => f.units.length ? [f.units[0][1], f.units[0][0]] : [100, null];

let tab = 'buscar', filt = 'rec';
function openAdd(meal, t = 'buscar') {
  $('#addMeal').innerHTML = mealOpts(meal); $('#addTitle').textContent = mealName($('#addMeal').value);
  $('#q').value = ''; $('#offRes').innerHTML = ''; $('#cf').reset(); $('#mf').reset(); $('#mCheck').textContent = '';
  $('#vText').value = ''; $('#vList').innerHTML = ''; $('#vAdd').hidden = true; $('#vMsg').textContent = '';
  $('#crMsg').textContent = 'O rellénalo a mano: solo hacen falta el nombre y las calorías.';
  lblReset();
  setFilt('rec');
  $('#add').showModal();
  setTab(t);
}
const PANELS = ['buscar', 'escanear', 'voz', 'crear', 'manual'];
function setTab(t) {
  tab = t;
  for (const s of PANELS) $('#t-' + s).hidden = s !== t;
  $('#sbar').hidden = t !== 'buscar';
  $('#apill').hidden = !['buscar', 'escanear', 'voz'].includes(t);
  markPill();
  $('#moreMenu').hidden = true; $('#moreBtn').setAttribute('aria-expanded', false);
  if (t === 'escanear') startScan(); else stopScan();
  if (t !== 'voz') stopVoice();
  if (t === 'manual') setTimeout(() => $('#m_kcal').focus(), 50);
  $('#add .body').scrollTop = 0;
}
// La flecha vuelve al buscador desde un panel; desde el buscador cierra.
$('#addBack').onclick = () => tab === 'buscar' ? $('#add').close() : setTab('buscar');
// Barra flotante (como Fitia): Recetas · Foto IA · Buscar · Código · Voz
function markPill() { $$('#apill [data-p]').forEach(b => b.toggleAttribute('aria-current', tab === 'buscar' ? b.dataset.p === (filt === 'rcp' ? 'rcp' : 'buscar') : b.dataset.p === tab)) }
$('#apill').onclick = e => {
  const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return;
  if (p === 'foto') { const m = $('#addMeal').value; $('#add').close(); openPhoto(m); return }
  if (p === 'voz') { const q = $('#q').value.trim(); setTab('voz'); if (q) $('#vText').value = q; startVoice(); return }
  if (p === 'rcp' || p === 'buscar') { if (tab !== 'buscar') setTab('buscar'); $('#q').value = ''; setFilt(p === 'rcp' ? 'rcp' : filt === 'rcp' ? 'rec' : filt); if (p === 'buscar') $('#q').focus(); return }
  setTab(p);
};
$('#moreBtn').onclick = e => { e.stopPropagation(); const m = $('#moreMenu'); m.hidden = !m.hidden; $('#moreBtn').setAttribute('aria-expanded', !m.hidden) };
$('#add').addEventListener('click', e => { if (!e.target.closest('.menuwrap')) { $('#moreMenu').hidden = true; $('#moreBtn').setAttribute('aria-expanded', false) } });
$('#moreMenu').onclick = e => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  if (b.dataset.m === 'receta') { $('#moreMenu').hidden = true; openRecipe() } else setTab(b.dataset.m);
};

// ---------- Búsqueda ----------
// Fila estilo Fitia: icono · nombre y marca · ración arriba y kcal abajo · + discreto para añadir al momento
const resRow = (f, i, list) => {
  const [g, u] = defPortion(f), k = Math.round((f.per.kcal ?? 0) * g / 100);
  const tag = f.src === 'recipe' ? '<i class="tag">Receta</i>' : f.src === 'custom' ? '<i class="tag">Mío</i>' : f.warn && f.src === 'off' ? '<i class="tag wrn">Datos dudosos</i>' : '';
  const sub = f.brand || (f.src === 'off' ? 'Producto de marca' : f.src === 'recipe' || f.src === 'custom' ? 'Creado por ti' : 'Alimento genérico');
  return `<div class="res" data-i="${i}" data-l="${list}">
  <button class="rmain"><span class="fic" aria-hidden="true">${foodIcon(f)}</span><span class="rtx"><b>${esc(f.name)}</b>
  <small>${tag}${esc(sub)}</small></span><span class="rkc"><small>${u ? '1 ' + esc(u) : fmt(g) + ' g'}</small><b>${k} kcal</b></span></button></div>`;
};
const more = (id, n) => `<button type="button" class="vmore" data-more="${id}">Ver ${n} más<svg class="ic s"><use href="#i-down"/></svg></button>`;
const openMore = new Set();
let shown = [], offShown = [];
function setFilt(f) {
  filt = f;
  $$('#chips button').forEach(b => b.setAttribute('aria-selected', b.dataset.f === f));
  openMore.clear(); renderResults(); markPill();
}
$('#chips').onclick = e => { const b = e.target.closest('[data-f]'); if (b) setFilt(b.dataset.f) };
function renderResults() {
  const q = norm($('#q').value.trim());
  $('#chips').hidden = !!q; $('#offBtn').hidden = true;
  if (!q) {
    $('#offRes').innerHTML = '';
    if (filt === 'rec') { renderRecent(); return }
    shown = filt === 'fav' ? favs : filt === 'mine' ? custom.filter(f => f.src !== 'recipe') : custom.filter(f => f.src === 'recipe');
    const empty = {fav:'Toca la estrella de un alimento para tenerlo aquí.',
      mine:'Los alimentos que crees desde el menú ⋮ aparecen aquí.', rcp:'Junta ingredientes en una receta y regístrala por raciones.'}[filt];
    const head = {fav:'Favoritos', mine:'Creados por ti', rcp:'Tus recetas'}[filt];
    $('#results').innerHTML = (filt === 'rcp' ? '<button type="button" class="ghost full newr" id="newRcp"><svg class="ic s"><use href="#i-plus"/></svg>Crear receta</button>' : '')
      + (shown.length ? `<p class="sect">${head}</p>` + shown.map((f, i) => resRow(f, i, 'l')).join('') : `<p class="note pad">${empty}</p>`);
    return;
  }
  shown = rankFoods(q, [[favs, 4], [custom, 0], [recent, 1.5], [allFoods, 0]]).slice(0, 40);
  $('#results').innerHTML = shown.length ? shown.map((f, i) => resRow(f, i, 'l')).join('') : '<p class="note pad">Nada en los alimentos comunes ni en los tuyos. Busca en internet o créalo desde ⋮.</p>';
}
// Busca en internet solo, cuando dejas de escribir. shortcut: Open Food Facts limita a ~10 búsquedas/min; la caché y la espera lo evitan casi siempre.
let offTimer = 0;
$('#q').oninput = () => {
  renderResults(); clearTimeout(offTimer);
  if ($('#q').value.trim().length >= 3) { $('#offRes').innerHTML = '<p class="note pad">Buscando también en internet…</p>'; offTimer = setTimeout(searchOFF, 700) }
};
$('#q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(offTimer); searchOFF() } };
// Pestaña Recientes: alimentos (5, "Ver más") y comidas enteras (3, "Ver más"), como Fitia.
function renderRecent() {
  pastMeals();
  shown = recent.slice(0, openMore.has('r') ? 30 : 5);
  const nR = Math.min(recent.length, 30) - shown.length, pm = pastShown.slice(0, openMore.has('m') ? 20 : 3), nM = pastShown.length - pm.length;
  $('#results').innerHTML = !recent.length && !pastShown.length ? '<p class="note pad">Aún no has registrado nada. Busca un alimento arriba.</p>'
    : (shown.length ? '<p class="sect">Ingresado recientemente</p>' + shown.map((f, i) => resRow(f, i, 'l')).join('') + (nR > 0 ? more('r', nR) : '') : '')
    + (pm.length ? '<p class="sect">Comidas recientes</p>' + pm.map(pmRow).join('') + (nM > 0 ? more('m', nM) : '') : '');
}
const pmRow = (x, i) => `<div class="res pm" data-pm="${i}">
    <button class="rmain"><span class="fic" aria-hidden="true">${foodIcon(x.es[0].food)}</span><span class="rtx"><b>${esc(mealName(x.m))} (${esc(dayLabel(x.d))})</b>
    <small>${esc(x.es.map(e => e.food.name).join(', '))}</small></span><span class="rkc"><small>${x.es.length} ${x.es.length === 1 ? 'alimento' : 'alimentos'}</small><b>${Math.round(sum(x.es).kcal)} kcal</b></span></button></div>`;
// Comidas ya registradas (últimos 30 días, sin repetidas) para volver a añadirlas enteras de un toque.
let pastShown = [];
function pastMeals() {
  const today = ymd(new Date()), seen = new Set(); pastShown = [];
  for (let i = 0; i <= 30 && pastShown.length < 20; i++) {
    const d = shift(today, -i), es = log[d] || [];
    for (const m of [...new Set(es.map(e => e.meal))].reverse()) {
      const xs = es.filter(e => e.meal === m && e.food.src !== 'quick'), key = xs.map(e => fkey(e.food) + '@' + Math.round(e.g)).sort().join(';');
      if (!xs.length || seen.has(key)) continue;
      seen.add(key); pastShown.push({d, m, es:xs});
    }
  }
}
$('#t-buscar').onclick = e => {
  if (e.target.closest('#newRcp')) { openRecipe(); return }
  const vm = e.target.closest('[data-more]'); if (vm) { openMore.add(vm.dataset.more); renderRecent(); return }
  const pm = e.target.closest('[data-pm]');
  if (pm) {
    const x = pastShown[pm.dataset.pm], meal = $('#addMeal').value;
    undoAdd(x.es.map(en => addEntry(en.food, en.g, en.unit, meal)), `${x.es.length} alimentos · ${mealName(meal)}`);
    $('#add').close(); return;
  }
  const r = e.target.closest('.res'); if (!r) return;
  const f = (r.dataset.l === 'l' ? shown : offShown)[r.dataset.i];
  if (e.target.closest('.qadd')) { // + rápido: ración por defecto, sin salir del buscador
    const [g, u] = defPortion(f), meal = $('#addMeal').value;
    undoAdd([addEntry(f, g, u, meal)], `${f.name} · ${mealName(meal)}`);
  } else openQty(f);
};

// Productos de marca de Open Food Facts (solo los que traen calorías).
// El buscador clásico encuentra mejor "producto + marca", pero a veces da 503: entonces se usa el nuevo (search.openfoodfacts.org).
async function fetchOFF(q) {
  const e = encodeURIComponent(q);
  let list;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${e}&search_simple=1&action=process&json=1&page_size=25&fields=${OFF_FIELDS}`);
    if (!r.ok) throw new Error(r.status);
    list = (await r.json()).products || [];
  } catch {
    const r = await fetch(`https://search.openfoodfacts.org/search?q=${e}&page_size=25&fields=${OFF_FIELDS}`);
    if (!r.ok) throw new Error(r.status);
    list = ((await r.json()).hits || []).map(p => ({...p, brands:[].concat(p.brands || []).map(b => b.replace(/^\w\w:/, '').replace(/-/g, ' ')).join(', ')}));
  }
  // Los productos con datos dudosos van al final: suelen ser fichas mal rellenadas en Open Food Facts.
  return list.map(fromOFF).filter(f => f.per.kcal != null).sort((a, b) => !!a.warn - !!b.warn);
}
const offCache = new Map();
async function searchOFF() {
  const q = $('#q').value.trim(); if (!q) return;
  $('#offRes').innerHTML = '<p class="note pad">Buscando también en internet…</p>'; $('#offBtn').hidden = true;
  try {
    const key = norm(q), res = offCache.get(key) || await fetchOFF(q);
    offCache.set(key, res);
    if ($('#q').value.trim() !== q) return; // ya escribiste otra cosa: esta respuesta llega tarde
    offShown = res;
    $('#offRes').innerHTML = offShown.length ? '<p class="sect">Productos de marca</p>' + offShown.map((f, i) => resRow(f, i, 'o')).join('') : '<p class="note pad">No se encontró nada. Puedes crearlo desde el menú ⋮.</p>';
  } catch {
    if ($('#q').value.trim() !== q) return;
    $('#offRes').innerHTML = '<p class="note pad">No se pudo buscar en internet. Revisa la conexión o espera un minuto (la base limita las búsquedas seguidas).</p>';
    $('#offBtn').hidden = false; $('#offBtn').textContent = 'Reintentar búsqueda en internet';
  }
}
$('#offBtn').onclick = searchOFF;

// ---------- Voz o texto ----------
// Chrome dicta con la Web Speech API; Safari/iPhone no siempre: entonces vale el micrófono del teclado.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, vItems = [];
function startVoice() {
  if (!SR) { $('#vMsg').textContent = 'Aquí no se puede dictar: usa el micrófono del teclado o escríbelo.'; $('#vText').focus(); return }
  if (rec) return;
  const before = $('#vText').value.trim();
  rec = new SR(); rec.lang = 'es-ES'; rec.interimResults = true; rec.continuous = false;
  rec.onresult = e => { $('#vText').value = (before ? before + ', ' : '') + [...e.results].map(r => r[0].transcript).join(' ') };
  rec.onerror = e => { $('#vMsg').textContent = e.error === 'not-allowed' ? 'Permite el micrófono para dictar, o escríbelo.' : 'No te he oído bien. Prueba otra vez o escríbelo.' };
  rec.onend = () => { rec = null; $('#vMic').classList.remove('on'); if ($('#vText').value.trim() !== before) analyzeVoice() };
  $('#vMic').classList.add('on'); $('#vMsg').textContent = 'Escuchando… di lo que comiste.';
  try { rec.start() } catch { rec = null; $('#vMic').classList.remove('on') }
}
function stopVoice() { if (rec) { rec.onend = null; rec.abort(); rec = null } $('#vMic').classList.remove('on') }
$('#vMic').onclick = () => rec ? rec.stop() : startVoice();
function analyzeVoice() {
  const seen = new Set(), foods = [...favs, ...custom, ...recent, ...allFoods].filter(f => !seen.has(fkey(f)) && seen.add(fkey(f)));
  vItems = parseMeal($('#vText').value, foods);
  $('#vMsg').textContent = vItems.length ? 'Revisa las cantidades antes de añadir.' : 'Escribe o dicta algo primero.';
  paintVoice();
}
const vTotal = () => {
  const ok = vItems.filter(x => x.food && x.g > 0);
  $('#vAdd').hidden = !ok.length;
  $('#vAdd').textContent = `Añadir ${ok.length === 1 ? '1 alimento' : ok.length + ' alimentos'} · ${Math.round(ok.reduce((a, x) => a + (nut(x.food, x.g).kcal ?? 0), 0))} kcal`;
};
function paintVoice() {
  const x = '<button type="button" class="icon" data-x aria-label="Quitar"><svg class="ic s"><use href="#i-x"/></svg></button>';
  $('#vList').innerHTML = vItems.map((it, i) => it.food ? `<div class="vit" data-i="${i}">
      <span class="vn"><b>${esc(it.food.name)}</b><small>«${esc(it.text)}»</small></span>
      <label class="vg"><input type="number" inputmode="decimal" min="0" step="any" value="${Math.round(it.g)}" aria-label="Gramos de ${esc(it.food.name)}"><span>g</span></label>
      <b class="vk">${Math.round(nut(it.food, it.g).kcal ?? 0)}</b>${x}</div>`
    : `<div class="vit miss" data-i="${i}"><span class="vn"><b>«${esc(it.text)}»</b><small>No lo encuentro</small></span>
      <button type="button" class="ghost sm" data-s>Buscar</button>${x}</div>`).join('');
  vTotal();
}
$('#vGo').onclick = analyzeVoice;
$('#vList').oninput = e => {
  const r = e.target.closest('.vit'); if (!r || !e.target.matches('input')) return;
  const it = vItems[r.dataset.i]; it.g = parseFloat(e.target.value) || 0; it.unit = null; // gramos a mano: sin medida
  r.querySelector('.vk').textContent = Math.round(nut(it.food, it.g).kcal ?? 0);
  vTotal();
};
$('#vList').onclick = e => {
  const r = e.target.closest('.vit'); if (!r) return;
  if (e.target.closest('[data-x]')) { vItems.splice(r.dataset.i, 1); paintVoice() }
  else if (e.target.closest('[data-s]')) { const t = vItems[r.dataset.i].text; setTab('buscar'); $('#q').value = t; renderResults() }
};
$('#vAdd').onclick = () => {
  const meal = $('#addMeal').value, ens = vItems.filter(x => x.food && x.g > 0).map(x => addEntry(x.food, x.g, x.unit, meal));
  if (!ens.length) return;
  $('#add').close();
  undoAdd(ens, `${ens.length === 1 ? '1 alimento añadido' : ens.length + ' alimentos añadidos'} a ${mealName(meal)}`);
};

// ---------- Ingreso manual ----------
const mNum = id => { const v = parseFloat($('#' + id).value); return isFinite(v) ? v : null };
// Avisa si los macros no cuadran con las calorías (4/4/9 kcal por gramo).
$('#mf').oninput = () => {
  const k = mNum('m_kcal'), m = (mNum('m_p') ?? 0) * 4 + (mNum('m_c') ?? 0) * 4 + (mNum('m_f') ?? 0) * 9;
  $('#mCheck').textContent = k && m && Math.abs(m - k) > Math.max(25, k * .15) ? `Ojo: esos macros suman ${Math.round(m)} kcal, no ${Math.round(k)}.` : '';
};
$('#mf').onsubmit = e => {
  e.preventDefault();
  const per = Object.fromEntries(KEYS.map(k => [k, null]));
  Object.assign(per, {kcal:mNum('m_kcal') ?? 0, p:mNum('m_p') ?? 0, c:mNum('m_c') ?? 0, f:mNum('m_f') ?? 0});
  // per vale para 100 g y se registra 100 g: así el diario muestra justo lo escrito.
  const food = {id:'q' + uid(), src:'quick', name:$('#mName').value.trim() || 'Ingreso rápido', brand:'', per, units:[]};
  const meal = $('#addMeal').value;
  $('#add').close();
  undoAdd([addEntry(food, 100, null, meal)], `Añadido a ${mealName(meal)}`);
};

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

// ---------- Escáner ----------
// Chrome en Android trae BarcodeDetector. Safari (iPhone) no: se carga el lector ZXing local (vendor/zxing, ~1 MB) la primera vez.
let zx = null;
const loadZXing = () => zx ||= new Promise((ok, ko) => {
  const sc = document.createElement('script'); sc.src = 'vendor/zxing/polyfill.js';
  sc.onload = () => { BarcodeDetectionAPI.setZXingModuleOverrides({locateFile: (f, pre) => f.endsWith('.wasm') ? new URL('vendor/zxing/' + f, location.href).href : pre + f}); ok() };
  sc.onerror = () => { zx = null; ko(new Error('zxing')) };
  document.head.append(sc);
});
let stream = null, scanning = false, track = null, torchOn = false, starting = false;
// Tras un fallo: pasos de permiso solo si está bloqueada; siempre Reintentar y foto.
const camHelp = (on, perm) => { $('#camHelp').hidden = !on; $('#camPerm').hidden = !perm; $('.cam').hidden = !!perm };
async function startScan() {
  if (stream || starting) return; // dos aperturas a la vez dejan la cámara ocupada
  starting = true; camHelp(false);
  try {
    if (!('BarcodeDetector' in window)) { $('#scanMsg').textContent = 'Preparando el lector…'; await loadZXing() }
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
    const denied = e.name === 'NotAllowedError' || e.name === 'SecurityError';
    camHelp(true, denied);
    $('#scanMsg').textContent = denied ? 'El navegador tiene bloqueada la cámara para CalCount.'
      : e.name === 'NotReadableError' ? 'Otra app está usando la cámara. Ciérrala y pulsa Reintentar.'
      : e.message === 'zxing' ? 'No se pudo cargar el lector. Conéctate a internet una vez o escribe el número abajo.' : 'No se pudo abrir la cámara.';
  } finally { starting = false }
}
// Si el usuario da el permiso en los ajustes, el lector arranca solo al volver.
navigator.permissions?.query({name:'camera'}).then(st => st.onchange = () => {
  if (st.state === 'granted' && tab === 'escanear' && $('#add').open) startScan();
}).catch(() => {});
$('#camRetry').onclick = () => startScan();
// Plan B sin permiso de la web: la cámara del sistema hace la foto y se lee el código de la imagen.
$('#camPic').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  $('#scanMsg').textContent = 'Leyendo el código de la foto…';
  try {
    if (!('BarcodeDetector' in window)) await loadZXing();
    const bmp = await createImageBitmap(file);
    const r = await new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e','code_128']}).detect(bmp);
    const code = r[0]?.rawValue?.replace(/\D/g, '');
    if (code) { buzz(); lookup(code) }
    else $('#scanMsg').textContent = 'No encontré el código en la foto. Hazla más cerca, recta y con luz, o escribe el número abajo.';
  } catch { $('#scanMsg').textContent = 'No se pudo leer la foto. Escribe el número abajo.' }
};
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
  const baseG = num('cBase') || 100, serv = num('cServ');
  const f = {id:'c' + Date.now(), src:'custom', name:$('#cName').value.trim(), brand:$('#cBrand').value.trim(),
    code:$('#cCode').value.replace(/\D/g, ''), per, units:serv ? [['porción', serv]] : baseG !== 100 ? [['porción', baseG]] : []};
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
  const off = food.src === 'off', fix = off && !entry && $('#add').open;
  $('#qSrc').hidden = !(off || food.src === 'ciq');
  $('#qSrcT').textContent = off ? 'Open Food Facts · datos de la comunidad' : 'Tabla oficial Ciqual (ANSES)';
  $('#qWarn').hidden = !(off && food.warn); $('#qWarn').textContent = food.warn || '';
  $('#qFix').hidden = !fix;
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
  $('#qFav').setAttribute('aria-pressed', isFav(food));
  $('#qEdit').hidden = !!entry || !(food.src === 'recipe' && custom.some(x => x.id === food.id));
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
  if (cur.entry) {
    Object.assign((log[day] || []).find(x => x.id === cur.entry.id), {g, unit, meal}); save('log', log);
    $('#qty').close(); renderDay(); toast('Guardado'); return;
  }
  const en = addEntry(cur.food, g, unit, meal);
  $('#qty').close(); $('#add').close();
  undoAdd([en], `Añadido a ${mealName(meal)}`);
};
// Guarda tu versión del producto: al escanear de nuevo ese código sale la tuya (lookup mira antes tus alimentos).
$('#qFix').onclick = () => {
  const f = cur.food; $('#qty').close();
  notFound(f.code, f, 'Compara con la etiqueta y corrige lo que no coincida, o pulsa Tomar foto. Al guardar, este código usará tus datos.');
};
$('#qFav').onclick = () => {
  const f = cur.food, on = isFav(f);
  favs = on ? favs.filter(x => fkey(x) !== fkey(f)) : [f, ...favs]; save('favs', favs);
  $('#qFav').setAttribute('aria-pressed', !on); buzz();
  toast(on ? 'Quitado de favoritos' : 'Añadido a favoritos');
  if ($('#add').open) renderResults();
};
$('#qDel').onclick = () => {
  const list = log[day] || [], i = list.findIndex(x => x.id === cur.entry.id), en = list[i], d = day;
  list.splice(i, 1); save('log', log); $('#qty').close(); renderDay();
  toast('Eliminado', () => { (log[d] ||= []).splice(i, 0, en); save('log', log); renderDay() });
};

// ---------- Perfil ----------
const ACTS = {1.2:'Sedentario', 1.375:'Ligera', 1.55:'Moderada', 1.725:'Alta', 1.9:'Muy alta'};
const GOALS = {perder:'Perder grasa', mantener:'Mantener peso', ganar:'Ganar músculo'};
function renderProfile() {
  if (window.paintAi) paintAi(); // photo.js
  $('#appVer').textContent = 'Versión ' + APP_VER + ' · tus datos se quedan en este móvil';
  $('#planCard').hidden = !profile;
  if (profile) {
    const G = goals(), p = profile, gd = goalDate(p);
    $('#pfName').textContent = p.name ? `Plan de ${p.name}` : 'Tu plan';
    $('#pfSub').textContent = G.floored ? 'Tu objetivo se ha subido al mínimo seguro para tu metabolismo.' : `Mantenimiento: ${G.tdee} kcal · metabolismo basal: ${G.bmr} kcal`;
    $('#goalView').innerHTML = [['kcal','kcal'],['p','Proteínas'],['c','Carbos'],['f','Grasas']]
      .map(([k, n]) => `<div><b>${G[k]}</b><small>${n}${k === 'kcal' ? '' : ' (g)'}</small></div>`).join('');
    $('#pfData').innerHTML = [
      ['Objetivo', GOALS[p.goal] + (p.rate && p.goal !== 'mantener' ? ` · ${p.rate.toLocaleString("es")} kg/semana` : '')],
      p.target && p.goal !== 'mantener' && ['Peso deseado', `${fmt(p.target)} kg${gd ? ' · hacia el ' + gd.toLocaleDateString('es', {day:'numeric', month:'short', year:'numeric'}) : ''}`],
      ['Dieta', DIETS[p.diet || 'eq'][0]], ['Actividad', ACTS[p.act] || p.act],
      ['Tú', `${p.sex === 'm' ? 'Hombre' : 'Mujer'} · ${ageOf(p)} años · ${fmt(p.h)} cm · ${fmt(p.w)} kg${p.bf ? ` · ${fmt(p.bf)} % grasa` : ''}`],
      ['Comidas', MEALS.map(m => m[1]).join(', ')]
    ].filter(Boolean).map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
    const o = p.ov || {};
    $('#oK').value = o.kcal ?? ''; $('#oP').value = o.p ?? ''; $('#oC').value = o.c ?? ''; $('#oF').value = o.f ?? '';
  }
  $('#myFoods').innerHTML = custom.length ? custom.map((f, i) => `<div class="res"><span><b>${esc(f.name)}</b>
    <small>${esc([f.brand, Math.round(f.per.kcal) + ' kcal/100 g', f.code].filter(Boolean).join(' · '))}</small></span>
    <button class="ghost danger" data-del="${i}">Borrar</button></div>`).join('') : '<p class="note">Aún no has creado ninguno.</p>';
}
$('#pf').onsubmit = e => {
  e.preventDefault();
  const n = id => { const v = parseFloat($('#' + id).value); return isFinite(v) ? v : null };
  const ov = {kcal:n('oK'), p:n('oP'), c:n('oC'), f:n('oF')};
  for (const k in ov) if (ov[k] == null) delete ov[k];
  profile = {...profile, ov}; save('profile', profile); toast('Objetivos guardados'); renderProfile();
};
$('#redoBtn').onclick = () => openOnboarding(1);
$('#mealsBtn').onclick = () => openOnboarding('meals');
$('#myFoods').onclick = e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const f = custom[b.dataset.del];
  if (!confirm(`¿Borrar "${f.name}" de tus alimentos? Lo que ya registraste en el diario no cambia.`)) return;
  custom.splice(b.dataset.del, 1); save('custom', custom); renderProfile();
};

// ---------- Formulario genérico (hoja #gen) ----------
// onOk recibe FormData; si devuelve false la hoja sigue abierta.
function openForm(title, html, onOk) {
  $('#gTitle').textContent = title; $('#gBody').innerHTML = html;
  $('#gf').onsubmit = e => { e.preventDefault(); if (onOk(new FormData($('#gf'))) !== false) $('#gen').close() };
  $('#gen').showModal();
}

// ---------- Copia de seguridad ----------
$('#expBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({app:'calcount', v:3, profile, log, custom, recent, water, favs, weights, meas, exer, plan})], {type:'application/json'});
  saveBlob(blob, `calcount-copia-${ymd(new Date())}.json`);
};
// Diario en CSV para Excel en español: separador ";", coma decimal y BOM para los acentos.
function diaryCSV() {
  const q = v => /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  const n = (v, d = 1) => v == null ? '' : (+v.toFixed(d)).toString().replace('.', ',');
  const rows = [['Fecha','Comida','Alimento','Cantidad','Gramos','kcal','Proteína (g)','Carbohidratos (g)','Grasa (g)','Fibra (g)','Azúcar (g)','Sodio (mg)']];
  for (const d of Object.keys(log).sort()) for (const e of log[d]) {
    const t = nut(e.food, e.g);
    rows.push([d, mealName(e.meal), e.food.name, fmtUnit(e), n(e.g, 0), n(t.kcal, 0), n(t.p), n(t.c), n(t.f), n(t.fib), n(t.sug), n(t.na, 0)]);
  }
  return '\ufeff' + rows.map(r => r.map(v => q(String(v))).join(';')).join('\r\n');
}
$('#csvBtn').onclick = () => {
  if (!Object.values(log).some(a => a.length)) return toast('Aún no hay comidas en el diario');
  saveBlob(new Blob([diaryCSV()], {type:'text/csv;charset=utf-8'}), `calcount-diario-${ymd(new Date())}.csv`);
};
$('#impBtn').onclick = () => $('#impFile').click();
$('#impFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!['calcount','fitcal','mi-nutri'].includes(d.app) || typeof d.log !== 'object') throw 0;
    if (!confirm('Esto reemplaza todos los datos de este móvil por los de la copia. ¿Seguir?')) return;
    profile = d.profile ?? null; log = d.log || {}; custom = d.custom || []; recent = d.recent || []; water = d.water || {}; favs = d.favs || []; weights = d.weights || {}; meas = d.meas || {}; exer = d.exer || {};
    save('profile', profile); save('log', log); save('custom', custom); save('recent', recent); save('water', water); save('favs', favs);
    save('weights', weights); save('meas', meas); save('exer', exer);
    plan = d.plan || {}; save('plan', plan);
    if ($('#ob').open) $('#ob').close(); // restaurada desde la bienvenida (app Android)
    setMeals(profile); toast('Copia restaurada'); renderProfile(); if (!profile?.meals) openOnboarding();
  } catch { toast('Ese archivo no es una copia válida') }
};

// ---------- Arranque ----------
// Espera también a que se ejecuten los demás scripts (progress.js, plan.js…): sin caché, IndexedDB puede responder antes.
const domReady = new Promise(r => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', r, {once: true}) : r());
Promise.all([Store.init(), domReady]).then(([d]) => {
  profile = d.profile ?? null; log = d.log || {}; custom = d.custom || []; recent = d.recent || []; water = d.water || {}; favs = d.favs || [];
  weights = d.weights || {}; meas = d.meas || {}; exer = d.exer || {};
  if (profile?.w && !Object.keys(weights).length) weights[ymd(new Date())] = profile.w; // punto de partida de la gráfica (no se guarda hasta el primer registro)
  plan = d.plan || {};
  ready = true;
  setMeals(profile); paintTheme(); paintInstall(); syncWidget();
  $('#apkCard').hidden = !/Android/i.test(navigator.userAgent) || !!AND;
  view(profile ? 'hoy' : 'perfil');
  if (!profile?.meals) setTimeout(openOnboarding, document.getElementById("splash") ? window.SPLASH_MS : 0); // nuevo, o perfil de antes de elegir comidas
  if (location.hash.startsWith('#m=')) setTimeout(openShared, document.getElementById('splash') ? window.SPLASH_MS : 0); // enlace de comida compartida (meal.js)
});
if (/[?&]test/.test(location.search)) document.body.append(Object.assign(document.createElement('script'), {src:'js/selftest.js'}));
// Actualización: busca versión nueva al abrir y al volver a la app; cuando llega, recarga una vez.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).then(reg => {
    reg.update();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update() });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; Store.flush().then(() => location.reload()) } });
}
