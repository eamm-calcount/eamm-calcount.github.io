// Plan de comidas: platos hechos con la base de alimentos, con los gramos ajustados a las kcal y la proteína
// de cada comida del perfil. Se puede cambiar un plato, cambiar un alimento por otro parecido, pasarlo al diario
// y sacar la lista de la compra. Se guarda en Store 'plan' = {fecha: {idComida: {n, items:[{food, g, unit}], done}}}.

// Platos: [nombre, tipo, [[nombre exacto en BASE, gramos], ...]]. Tipos: des(ayuno), com(ida), cen(a), snk (tentempié).
const DISHES = [
  ['Avena con plátano y leche', 'des', [['Avena (copos)', 50], ['Leche semidesnatada', 250], ['Plátano / banana', 100]]],
  ['Tostadas con huevo y tomate', 'des', [['Pan integral', 70], ['Huevo entero', 100], ['Tomate', 80], ['Aceite de oliva', 5]]],
  ['Yogur griego con arándanos y nueces', 'des', [['Yogur griego natural (estilo Grecia)', 200], ['Arándanos', 80], ['Nueces', 15], ['Miel', 10]]],
  ['Tostada con aguacate y pavo', 'des', [['Pan integral', 70], ['Aguacate / palta', 50], ['Pechuga de pavo (fiambre)', 60]]],
  ['Tortitas de arroz con crema de cacahuete', 'des', [['Tortitas de arroz', 30], ['Crema de cacahuete / maní', 20], ['Plátano / banana', 100], ['Leche semidesnatada', 200]]],
  ['Revuelto de huevos con espinacas y queso', 'des', [['Huevo entero', 150], ['Espinacas crudas', 60], ['Queso mozzarella', 30], ['Aceite de oliva', 5]]],
  ['Queso batido con avena y fresas', 'des', [['Queso fresco batido 0%', 250], ['Avena (copos)', 40], ['Fresas / frutillas', 120]]],
  ['Tostada con jamón, tomate y zumo', 'des', [['Pan blanco', 80], ['Jamón serrano', 40], ['Tomate', 80], ['Aceite de oliva', 5], ['Zumo / jugo de naranja', 200]]],
  ['Batido de proteína con avena y plátano', 'des', [['Leche semidesnatada', 300], ['Proteína whey (polvo, típica)', 30], ['Avena (copos)', 40], ['Plátano / banana', 100]]],
  ['Wrap de huevo y queso', 'des', [['Tortilla de trigo (wrap)', 60], ['Huevo entero', 100], ['Queso mozzarella', 30], ['Tomate', 50]]],

  ['Pollo con arroz y brócoli', 'com', [['Pechuga de pollo a la plancha', 150], ['Arroz blanco cocido', 200], ['Brócoli cocido', 150], ['Aceite de oliva', 10]]],
  ['Lentejas con verduras', 'com', [['Lentejas cocidas', 300], ['Zanahoria', 60], ['Cebolla', 40], ['Pimiento rojo', 50], ['Aceite de oliva', 10], ['Pan integral', 40]]],
  ['Salmón con patata y judías verdes', 'com', [['Salmón cocinado', 150], ['Patata cocida', 250], ['Judías verdes cocidas', 150], ['Aceite de oliva', 5]]],
  ['Pasta con atún y tomate', 'com', [['Pasta cocida', 220], ['Atún al natural (lata, escurrido)', 80], ['Tomate', 150], ['Aceite de oliva', 10]]],
  ['Ternera con boniato y ensalada', 'com', [['Filete de ternera a la plancha', 150], ['Boniato / batata cocido', 250], ['Lechuga', 60], ['Tomate', 100], ['Aceite de oliva', 10]]],
  ['Garbanzos con espinacas y huevo', 'com', [['Garbanzos cocidos', 250], ['Espinacas crudas', 80], ['Huevo entero', 50], ['Aceite de oliva', 10]]],
  ['Bowl de quinoa con tofu', 'com', [['Quinoa cocida', 200], ['Tofu firme', 150], ['Pimiento rojo', 60], ['Calabacín / zucchini', 100], ['Aceite de oliva', 10]]],
  ['Arroz integral con gambas y verduras', 'com', [['Arroz integral cocido', 200], ['Gambas / camarones cocidos', 150], ['Pimiento rojo', 60], ['Champiñones', 80], ['Aceite de oliva', 10]]],
  ['Muslo de pollo con cuscús', 'com', [['Muslo de pollo sin piel, cocinado', 150], ['Cuscús cocido', 200], ['Calabacín / zucchini', 120], ['Aceite de oliva', 5]]],
  ['Lomo de cerdo con patata y ensalada', 'com', [['Lomo de cerdo cocinado', 150], ['Patata cocida', 250], ['Lechuga', 60], ['Tomate', 100], ['Aceite de oliva', 10]]],
  ['Pollo asado con verduras', 'com', [['Pollo asado con piel', 200], ['Brócoli cocido', 150], ['Calabacín / zucchini', 120], ['Aceite de oliva', 10]]],
  ['Alubias con arroz', 'com', [['Alubias / judías blancas cocidas', 200], ['Arroz blanco cocido', 120], ['Cebolla', 40], ['Pimiento rojo', 50], ['Aceite de oliva', 10]]],

  ['Merluza con verduras y patata', 'cen', [['Merluza / pescado blanco cocinado', 200], ['Calabacín / zucchini', 150], ['Pimiento rojo', 80], ['Patata cocida', 150], ['Aceite de oliva', 10]]],
  ['Tortilla francesa con ensalada', 'cen', [['Huevo entero', 150], ['Lechuga', 80], ['Tomate', 120], ['Pan integral', 40], ['Aceite de oliva', 10]]],
  ['Ensalada de atún y huevo', 'cen', [['Lechuga', 100], ['Tomate', 120], ['Pepino', 80], ['Atún al natural (lata, escurrido)', 80], ['Huevo entero', 50], ['Aceite de oliva', 10], ['Pan integral', 40]]],
  ['Salmón con brócoli', 'cen', [['Salmón cocinado', 150], ['Brócoli cocido', 200], ['Aceite de oliva', 5]]],
  ['Wrap de pollo y aguacate', 'cen', [['Tortilla de trigo (wrap)', 60], ['Pechuga de pollo a la plancha', 120], ['Lechuga', 40], ['Tomate', 60], ['Aguacate / palta', 40]]],
  ['Revuelto de gambas y champiñones', 'cen', [['Huevo entero', 100], ['Gambas / camarones cocidos', 100], ['Champiñones', 120], ['Aceite de oliva', 10]]],
  ['Tofu salteado con verduras y arroz', 'cen', [['Tofu firme', 150], ['Brócoli cocido', 120], ['Pimiento rojo', 60], ['Arroz integral cocido', 120], ['Aceite de oliva', 10]]],
  ['Pizza margarita con ensalada', 'cen', [['Pizza margarita', 200], ['Lechuga', 80], ['Tomate', 80]]],
  ['Sardinas con tostada y tomate', 'cen', [['Sardinas en aceite (lata, escurridas)', 85], ['Pan integral', 60], ['Tomate', 120]]],
  ['Pollo con hummus y verduras', 'cen', [['Pechuga de pollo a la plancha', 120], ['Hummus', 60], ['Zanahoria', 100], ['Pepino', 100], ['Pan integral', 40]]],
  ['Pescado blanco con boniato', 'cen', [['Merluza / pescado blanco cocinado', 200], ['Boniato / batata cocido', 200], ['Judías verdes cocidas', 120], ['Aceite de oliva', 5]]],
  ['Pollo con calabacín y queso', 'cen', [['Pechuga de pollo a la plancha', 150], ['Calabacín / zucchini', 200], ['Queso mozzarella', 30], ['Aceite de oliva', 5]]],

  ['Yogur con manzana', 'snk', [['Yogur natural', 125], ['Manzana', 150]]],
  ['Almendras y pera', 'snk', [['Almendras', 25], ['Pera', 150]]],
  ['Batido de proteína', 'snk', [['Proteína whey (polvo, típica)', 30], ['Leche semidesnatada', 250]]],
  ['Tostada de pavo', 'snk', [['Pan integral', 40], ['Pechuga de pavo (fiambre)', 40]]],
  ['Requesón con arándanos', 'snk', [['Requesón / cottage', 150], ['Arándanos', 80]]],
  ['Plátano con crema de cacahuete', 'snk', [['Plátano / banana', 120], ['Crema de cacahuete / maní', 15]]],
  ['Kiwi y nueces', 'snk', [['Kiwi', 150], ['Nueces', 15]]],
  ['Hummus con zanahoria', 'snk', [['Hummus', 60], ['Zanahoria', 120]]],
  ['Queso curado y nueces', 'snk', [['Queso curado', 30], ['Nueces', 20]]],
  ['Huevos duros con pepino', 'snk', [['Huevo entero', 100], ['Pepino', 100]]],
  ['Queso batido con fresas', 'snk', [['Queso fresco batido 0%', 200], ['Fresas / frutillas', 120]]],
  ['Chocolate negro y café con leche', 'snk', [['Chocolate negro 70-85%', 20], ['Café espresso', 30], ['Leche semidesnatada', 100]]],
];

const byName = new Map(base.map(f => [f.name, f]));
const slotType = ic => ({sunrise:'des', bowl:'com', moon:'cen'})[ic] || 'snk';
const carbShare = its => { const t = sum(its); return t.kcal ? t.c * 4 / t.kcal : 0 };
const CARB_MAX = {keto:.12, low:.35}; // parte de las kcal que pueden venir de hidratos en cada dieta

// Secciones de la lista de la compra: el primer alimento de cada sección de foods.js.
const SHOP_CAT = [['Carne y pescado', 'Pechuga de pollo a la plancha'], ['Huevos y lácteos', 'Huevo entero'],
  ['Cereales, pan y patatas', 'Arroz blanco cocido'], ['Legumbres y tofu', 'Lentejas cocidas'], ['Fruta', 'Plátano / banana'],
  ['Verdura', 'Brócoli cocido'], ['Despensa', 'Aceite de oliva'], ['Otros', 'Tortilla de patatas']].map(([n, f]) => [n, BASE.findIndex(r => r[0] === f)]);
const catOf = f => { const i = f.src === 'base' ? BASE.findIndex(r => r[0] === f.name) : -1; return i < 0 ? 'Otros' : SHOP_CAT.filter(c => c[1] <= i).pop()[0] };
// Lo cocido se compra en crudo: equivalencia por las kcal.
const RAW = {'Arroz blanco cocido':'Arroz blanco crudo', 'Pasta cocida':'Pasta cruda', 'Arroz integral cocido':'Arroz blanco crudo'};

// Platos posibles para un tipo de comida y la dieta del perfil, más las recetas propias en comida y cena.
function dishPool(type) {
  const pool = DISHES.filter(d => d[1] === type).map(([n, , its]) => ({n, items:its.filter(([f]) => byName.has(f)).map(([f, g]) => ({food:byName.get(f), g}))}));
  if (type === 'com' || type === 'cen') for (const r of custom) if (r.src === 'recipe' && r.per?.kcal > 0)
    pool.push({n:r.name, recipe:true, items:[{food:r, g:r.yieldG && r.servings ? r.yieldG / r.servings : 300}]});
  const max = CARB_MAX[profile?.diet];
  if (!max) return pool;
  const ok = pool.filter(d => carbShare(d.items) <= max);
  return ok.length ? ok : pool.sort((a, b) => carbShare(a.items) - carbShare(b.items)).slice(0, 3);
}

// Redondeo para cocinar: huevos y piezas enteras, lo pequeño de 5 en 5, lo demás de 10 en 10.
function roundG(food, g) {
  const u = food.units?.[0];
  if (u && ['huevo', 'unidad'].includes(u[0]) && u[1] <= 200) return {g:Math.max(1, Math.round(g / u[1])) * u[1], unit:u[0]};
  return {g:g < 30 ? Math.max(5, Math.round(g / 5) * 5) : Math.round(g / 10) * 10, unit:null};
}

// Ajusta los gramos a las kcal y macros de la comida (t = {kcal, p, c, f}). Cada alimento va al grupo de su macro
// principal y se busca un factor por grupo: mínimos cuadrados por coordenadas sobre proteína, hidratos, grasa y kcal
// (kcal y proteína pesan más), con un tirón suave hacia la receta original y límites para que el plato siga siendo
// razonable. La verdura y lo muy ligero (< 50 kcal/100 g) se quedan en su ración. Al final se cuadran las kcal.
function fitDish(d, t) {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), W = [2, 1, 1, 3];
  const mk = it => { const p = it.food.per; return [p.p * 4, p.c * 4, p.f * 9].map(v => v * it.g / 100) };
  const grp = it => { const v = mk(it); return v.indexOf(Math.max(...v)) };
  const fix = it => it.food.per.kcal < 50, kc = it => it.food.per.kcal * it.g / 100;
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], tg = [t.p * 4, t.c * 4, t.f * 9, t.kcal], lam = .002 * t.kcal * t.kcal, x = [1, 1, 1];
  for (const it of d.items) {
    const v = mk(it);
    if (fix(it)) { for (let m = 0; m < 3; m++) tg[m] -= v[m]; tg[3] -= kc(it); continue }
    const g = grp(it); for (let m = 0; m < 3; m++) A[m][g] += v[m]; A[3][g] += kc(it);
  }
  for (let k = 0; k < 60; k++) for (let g = 0; g < 3; g++) {
    let num = lam, den = lam;
    for (let m = 0; m < 4; m++) { let r = tg[m]; for (let h = 0; h < 3; h++) if (h !== g) r -= A[m][h] * x[h]; num += W[m] * A[m][g] * r; den += W[m] * A[m][g] ** 2 }
    x[g] = cl(num / den, .3, 3.5);
  }
  const kcal = d.items.reduce((a, it) => a + (fix(it) ? 0 : kc(it) * x[grp(it)]), 0), s = cl(tg[3] / (kcal || 1), .75, 1.33);
  return {n:d.n, recipe:d.recipe, done:false, items:d.items.map(it => ({food:it.food, ...roundG(it.food, fix(it) ? it.g : cl(it.g * x[grp(it)] * s, it.g * .3, it.g * (it.g >= 150 ? 1.6 : 2.2)))}))};
}
const mealTarget = sh => { const G = goals(); return {kcal:G.kcal * sh, p:G.p * sh, c:G.c * sh, f:G.f * sh} };

// Lo lejos que queda un día de su objetivo (kcal y proteína pesan más).
function dayErr(P) {
  const t = sum(MEALS.flatMap(m => P[m[0]]?.items || [])), G = goals(), r = (v, g) => Math.abs(v - g) / (g || 1);
  return 2 * r(t.kcal, G.kcal) + 1.5 * r(t.p, G.p) + r(t.c, G.c) + r(t.f, G.f);
}
// Platos posibles para una comida, sin repetir en la semana (used) ni los que se quieren cambiar (avoid).
function options(m, used, avoid) {
  const type = slotType(m[2]), pool = dishPool(type), u = used[type] ||= new Set();
  let o = pool.filter(x => !u.has(x.n) && !avoid.has(x.n));
  if (!o.length) { u.clear(); o = pool.filter(x => !avoid.has(x.n)) }
  return (o.length ? o : pool).map(x => fitDish(x, mealTarget(m[3])));
}
// Rellena un día probando combinaciones y quedándose con la que mejor cuadra el día entero.
// Respeta las comidas ya pasadas al diario.
function genDay(d, used = {}, avoid = new Set()) {
  const P = plan[d] ||= {}, todo = MEALS.filter(m => !P[m[0]]?.done);
  const O = todo.map(m => options(m, used, avoid));
  let best = P, be = Infinity;
  for (let k = 0; k < 60; k++) {
    const Q = {...P}; todo.forEach((m, i) => Q[m[0]] = O[i][Math.random() * O[i].length | 0]);
    const e = dayErr(Q); if (e < be) { be = e; best = Q }
  }
  plan[d] = best;
  for (const m of todo) used[slotType(m[2])].add(best[m[0]].n);
}
// Otro plato para una comida: uno de los 3 que mejor cuadran el día, al azar para que haya variedad.
function swapMeal(d, m) {
  const P = plan[d], cur = P[m[0]]?.n;
  const top = options(m, {}, new Set(cur ? [cur] : [])).map(x => [x, dayErr({...P, [m[0]]:x})]).sort((a, b) => a[1] - b[1]).slice(0, 3);
  P[m[0]] = top[Math.random() * top.length | 0][0];
}
function savePlan() {
  const cut = shift(ymd(new Date()), -14);
  for (const d in plan) if (d < cut) delete plan[d];
  save('plan', plan);
}

// Alimentos parecidos: mismo reparto de proteína, hidratos y grasa (y mejor de la misma sección).
function similar(food) {
  const v = f => { const k = f.per.kcal || 1; return [f.per.p * 4 / k, f.per.c * 4 / k, f.per.f * 9 / k] }, a = v(food), cat = catOf(food);
  return base.filter(f => f.name !== food.name && f.per.kcal > 0)
    .map(f => { const b = v(f); return [f, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + (catOf(f) === cat ? 0 : .15)] })
    .sort((x, y) => x[1] - y[1]).slice(0, 8).map(x => x[0]);
}

// ---------- Pantalla ----------
let pDay = null;
const macLine = t => `P ${Math.round(t.p)} · C ${Math.round(t.c)} · G ${Math.round(t.f)}`;

function renderPlan() {
  const el = $('#planBody');
  if (!profile) { el.innerHTML = `<section class="card"><p class="mut">Completa tu perfil para crear tu plan de comidas.</p></section>`; return }
  const today = ymd(new Date());
  if (!pDay || pDay < today || pDay > shift(today, 6)) pDay = today;
  const P = plan[pDay], G = goals(), t = sum(P ? Object.entries(P).filter(([id]) => MEALS.some(m => m[0] === id)).flatMap(([, m]) => m.items) : []);
  const week = Array.from({length:7}, (_, i) => shift(today, i));
  el.innerHTML = `
  <div class="pweek">${week.map(d => {
    const p = plan[d], dt = parse(d), all = p && MEALS.every(m => p[m[0]]?.done);
    return `<button data-pd="${d}" aria-selected="${d === pDay}"><small>${d === today ? 'Hoy' : dt.toLocaleDateString('es', {weekday:'short'}).replace('.', '')}</small>
      <b>${dt.getDate()}</b><i class="${all ? 'ok' : p ? 'on' : ''}"></i></button>`;
  }).join('')}</div>
  ${P ? `
  <section class="card ptot">
    <div class="ch"><div><h2>${dayLabel(pDay)}</h2><small class="mut">${longDate(pDay)}</small></div>
      <button type="button" class="ghost sm" data-act="regen"><svg class="ic s"><use href="#i-swap"/></svg>Otro menú</button></div>
    <div class="pk"><b class="num">${Math.round(t.kcal)}</b><span> / ${G.kcal} kcal</span></div>
    <div class="track"><i style="width:${Math.min(100, t.kcal / G.kcal * 100)}%"></i></div>
    <div class="mrow pmacs">${MAC.map(([k, n]) => `<div class="mc ${k}"><small>${n}</small><b class="num">${Math.round(t[k])}<span> / ${Math.round(G[k])} g</span></b>
      <div class="track"><i style="width:${Math.min(100, t[k] / G[k] * 100)}%"></i></div></div>`).join('')}</div>
  </section>
  ${MEALS.map(m => mealCard(m, P[m[0]])).join('')}
  <div class="pacts">
    <button type="button" class="btn" data-act="addday"${MEALS.every(m => !P[m[0]] || P[m[0]].done) ? ' disabled' : ''}>Pasar el día al diario</button>
    <button type="button" class="ghost" data-act="shop">🛒 Lista de la compra</button>
  </div>` : `
  <section class="card pempty">
    <div class="pe-ic" aria-hidden="true">🍽️</div>
    <h2>Sin menú para ${dayLabel(pDay).toLowerCase()}</h2>
    <p class="mut">Creamos un menú con tus ${G.kcal} kcal y ${Math.round(G.p)} g de proteína, repartido en tus ${MEALS.length} comidas${profile.diet && profile.diet !== 'eq' ? ` y adaptado a tu dieta ${DIETS[profile.diet][0].toLowerCase()}` : ''}. Puedes cambiar cualquier plato o alimento.</p>
    <button type="button" class="btn full" data-act="gen">Crear menú de la semana</button>
    <button type="button" class="ghost full" data-act="genday">Solo este día</button>
  </section>
  ${Object.keys(plan).some(d => d >= today) ? `<div class="pacts"><button type="button" class="ghost" data-act="shop">🛒 Lista de la compra</button></div>` : ''}`}`;
}

function mealCard(m, M) {
  const [id, n, ic, sh] = m, T = Math.round(goals().kcal * sh);
  if (!M) return `<section class="meal pmeal empty"><header><div class="wico"><svg class="ic"><use href="#i-${ic}"/></svg></div>
    <div class="mh"><h3>${esc(n)}</h3><small>${T} kcal</small></div><button type="button" class="ghost sm" data-gen1="${id}">Crear</button></header></section>`;
  const S = sum(M.items);
  return `<section class="meal pmeal${M.done ? ' done' : ''}"><header>
    <div class="wico"><svg class="ic"><use href="#i-${ic}"/></svg></div>
    <div class="mh"><small class="pmn">${esc(n)}</small>
      <button type="button" class="pdish" data-pick="${id}"${M.done ? ' disabled' : ''}>${M.recipe ? '🍲 ' : ''}${esc(M.n)}${M.done ? '' : '<svg class="ic s"><use href="#i-down"/></svg>'}</button>
      <small><b>${Math.round(S.kcal)}</b> / ${T} kcal · ${macLine(S)}</small></div>
    ${M.done ? '' : `<button type="button" class="icon pswap" data-swap="${id}" aria-label="Otro plato"><svg class="ic"><use href="#i-swap"/></svg></button>`}</header>
    ${M.items.map((e, i) => `<button type="button" class="item" data-it="${id}|${i}"${M.done ? ' disabled' : ''}><span class="fic" aria-hidden="true">${foodIcon(e.food)}</span>
      <span><b>${esc(e.food.name)}</b><small>${esc(fmtUnit(e))}</small></span><span>${Math.round(nut(e.food, e.g).kcal ?? 0)} kcal</span></button>`).join('')}
    <button type="button" class="pdone" data-done="${id}"${M.done ? ' disabled' : ''}>${M.done ? '✓ Está en tu diario' : '<svg class="ic s"><use href="#i-plus"/></svg>Añadir al diario'}</button>
  </section>`;
}

// Pasa comidas del plan al diario de ese día, con Deshacer.
function toDiary(ids) {
  const d = pDay, P = plan[d], ens = [], added = [];
  for (const id of ids) {
    const M = P?.[id]; if (!M || M.done) continue;
    for (const it of M.items) { const {img, ...f} = it.food; ens.push({id:uid(), meal:id, g:it.g, unit:it.unit, food:f}) }
    M.done = true; added.push(id);
  }
  if (!ens.length) return;
  (log[d] ||= []).push(...ens); save('log', log); savePlan(); buzz(); renderPlan();
  const keys = new Set(ens.map(e => e.id));
  toast(added.length > 1 ? 'Día añadido al diario' : 'Añadido al diario', () => {
    log[d] = (log[d] || []).filter(x => !keys.has(x.id));
    for (const id of added) if (P[id]) P[id].done = false;
    save('log', log); savePlan(); renderPlan();
  });
}

function pickDish(id) {
  const m = MEALS.find(x => x[0] === id), opts = dishPool(slotType(m[2])).map(d => fitDish(d, mealTarget(m[3]))), cur = plan[pDay][id].n;
  openForm('Elegir plato', `<div class="plist">${opts.map((d, j) => { const t = sum(d.items); return `<label class="popt">
      <input type="radio" name="d" value="${j}"${d.n === cur ? ' checked' : ''}><span><b>${d.recipe ? '🍲 ' : ''}${esc(d.n)}</b>
      <small>${Math.round(t.kcal)} kcal · ${macLine(t)}</small><small class="pin">${esc(d.items.map(i => i.food.name.split(/[ ,(/]/)[0]).join(', '))}</small></span></label>` }).join('')}</div>
    <button class="btn full">Usar este plato</button>`, f => {
    const d = opts[+f.get('d')]; if (!d) return false;
    plan[pDay][id] = d; savePlan(); renderPlan();
  });
}

function editItem(id, i) {
  const M = plan[pDay][id], it = M.items[i], alts = similar(it.food), kc = it.food.per.kcal * it.g / 100;
  openForm(it.food.name, `<label for="pg">Gramos</label><input id="pg" name="g" type="number" inputmode="decimal" min="1" max="3000" value="${it.g}">
    ${it.unit ? `<p class="note">${esc(fmtUnit(it))}</p>` : ''}
    <p class="note" style="margin:14px 0 6px">O cámbialo por algo parecido, con las mismas kcal:</p>
    <div class="plist">${alts.map((f, j) => { const g = roundG(f, kc / f.per.kcal * 100).g, t = nut(f, g); return `<label class="popt">
      <input type="radio" name="alt" value="${j}"><span class="fic" aria-hidden="true">${foodIcon(f)}</span><span><b>${esc(f.name)}</b>
      <small>${g} g · ${Math.round(t.kcal)} kcal · ${macLine(t)}</small></span></label>` }).join('')}</div>
    <div class="grid2" style="margin-top:16px"><button type="button" class="ghost" id="pDel">Quitar</button><button class="btn">Guardar</button></div>`, f => {
    const j = f.get('alt');
    if (j != null) { const a = alts[+j]; M.items[i] = {food:a, ...roundG(a, kc / a.per.kcal * 100)} }
    else { const g = parseFloat(f.get('g')); if (!(g > 0 && g <= 3000)) { toast('Revisa los gramos'); return false } M.items[i] = {...it, g:Math.round(g), unit:it.unit && Math.round(g) % it.food.units[0][1] === 0 ? it.unit : null} }
    savePlan(); renderPlan();
  });
  $('#pDel').onclick = () => {
    if (M.items.length < 2) { toast('Un plato necesita al menos un alimento'); return }
    M.items.splice(i, 1); savePlan(); renderPlan(); $('#gen').close();
  };
}

// ---------- Lista de la compra ----------
let shopN = 7;
const shopDone = () => { try { return new Set(JSON.parse(localStorage.getItem('cc_shop')) || []) } catch { return new Set() } };
function shopList() {
  const today = ymd(new Date()), need = new Map();
  for (let i = 0; i < shopN; i++) for (const [id, M] of Object.entries(plan[shift(today, i)] || {})) {
    if (M.done || !MEALS.some(m => m[0] === id)) continue;
    for (const it of M.items) { const k = it.food.name, x = need.get(k) || {food:it.food, g:0}; x.g += it.g; need.set(k, x) }
  }
  const groups = {};
  for (const x of need.values()) (groups[catOf(x.food)] ||= []).push(x);
  return SHOP_CAT.map(c => [c[0], (groups[c[0]] || []).sort((a, b) => a.food.name.localeCompare(b.food.name))]).filter(g => g[1].length);
}
const shopQty = x => {
  const raw = RAW[x.food.name] && byName.get(RAW[x.food.name]), u = x.food.units?.[0];
  return `${Math.round(x.g)} g` + (raw ? ` (≈ ${Math.round(x.g * x.food.per.kcal / raw.per.kcal / 10) * 10} g en crudo)` : u && x.g >= u[1] ? ` · ≈ ${Math.round(x.g / u[1] * 2) / 2} ${Math.round(x.g / u[1] * 2) === 2 ? u[0] : plural(u[0])}` : '');
};
function openShop() {
  openForm('Lista de la compra', '<div id="shopBox"></div>', () => {});
  paintShop();
}
function paintShop() {
  const L = shopList(), done = shopDone();
  $('#shopBox').innerHTML = `<div class="chips sm2" id="shopN">${[[1, 'Hoy'], [3, '3 días'], [7, '7 días']].map(([v, n]) => `<button type="button" data-n="${v}" aria-selected="${v === shopN}">${n}</button>`).join('')}</div>
    ${L.length ? L.map(([c, xs]) => `<h3 class="shc">${c}</h3>${xs.map(x => `<label class="shop${done.has(x.food.name) ? ' got' : ''}">
      <input type="checkbox" data-k="${esc(x.food.name)}"${done.has(x.food.name) ? ' checked' : ''}><span><b>${esc(x.food.name)}</b><small>${shopQty(x)}</small></span></label>`).join('')}`).join('')
      : `<p class="note" style="margin:16px 0">No hay comidas pendientes en el plan para ${shopN === 1 ? 'hoy' : `los próximos ${shopN} días`}.</p>`}
    ${L.length ? `<div class="grid2" style="margin-top:16px"><button type="button" class="ghost" id="shopClr">Desmarcar todo</button><button type="button" class="btn" id="shopShare">Compartir</button></div>` : ''}`;
}
$('#gBody').addEventListener('click', e => {
  const n = e.target.closest('#shopN [data-n]');
  if (n) { shopN = +n.dataset.n; paintShop(); return }
  if (e.target.closest('#shopClr')) { localStorage.removeItem('cc_shop'); paintShop(); return }
  if (e.target.closest('#shopShare')) {
    const txt = 'Lista de la compra (CalCount)\n' + shopList().map(([c, xs]) => `\n${c}\n` + xs.map(x => `- ${x.food.name}: ${shopQty(x)}`).join('\n')).join('\n');
    if (navigator.share) navigator.share({text:txt}).catch(() => {});
    else navigator.clipboard?.writeText(txt).then(() => toast('Lista copiada'), () => toast('No se pudo copiar'));
  }
});
$('#gBody').addEventListener('change', e => {
  const k = e.target.dataset?.k; if (k == null || !e.target.closest('#shopBox')) return;
  const s = shopDone(); e.target.checked ? s.add(k) : s.delete(k);
  localStorage.setItem('cc_shop', JSON.stringify([...s]));
  e.target.closest('.shop').classList.toggle('got', e.target.checked);
});

$('#planBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const today = ymd(new Date()), act = b.dataset.act;
  if (b.dataset.pd) { pDay = b.dataset.pd; renderPlan(); return }
  if (act === 'gen') { const used = {}; for (let i = 0; i < 7; i++) { const d = shift(today, i); if (!plan[d]) genDay(d, used) } savePlan(); buzz(); renderPlan(); toast('Menú de la semana listo') }
  else if (act === 'genday') { genDay(pDay); savePlan(); buzz(); renderPlan() }
  else if (act === 'regen') {
    const old = plan[pDay]; plan[pDay] = Object.fromEntries(Object.entries(old).filter(([, m]) => m.done));
    genDay(pDay, {}, new Set(Object.values(old).map(m => m.n))); savePlan(); renderPlan();
    toast('Menú cambiado', () => { plan[pDay] = old; savePlan(); renderPlan() });
  }
  else if (act === 'addday') toDiary(MEALS.map(m => m[0]));
  else if (act === 'shop') openShop();
  else if (b.dataset.gen1) { const m = MEALS.find(x => x[0] === b.dataset.gen1); swapMeal(pDay, m); savePlan(); renderPlan() }
  else if (b.dataset.swap) { const m = MEALS.find(x => x[0] === b.dataset.swap); swapMeal(pDay, m); savePlan(); buzz(); renderPlan() }
  else if (b.dataset.pick) pickDish(b.dataset.pick);
  else if (b.dataset.it) { const [id, i] = b.dataset.it.split('|'); editItem(id, +i) }
  else if (b.dataset.done) toDiary([b.dataset.done]);
});
