// Datos y cálculos de nutrición.
// Comidas de cada persona: profile.meals = [{id, n:nombre, t:'HH:MM', s:fracción de kcal}].
// MEALS = [[id, nombre, icono, fracción, hora]], ordenadas por hora. Lo rellena setMeals() al cargar o guardar el perfil.
// Las claves antiguas (des, sn1, com, sna, cen) se reutilizan para no perder lo ya registrado.
const OLD_MEALS = {des:'Desayuno', sn1:'Media mañana', com:'Almuerzo', sna:'Merienda', cen:'Cena'};
// Sugerencias: [nombre, hora, peso para repartir kcal, clave antigua]
const MEAL_SUG = [['Desayuno','08:00',3,'des'],['Media mañana','11:00',1,'sn1'],['Almuerzo','14:00',4,'com'],['Comida','14:00',4,'com'],
  ['Merienda','17:30',1,'sna'],['Pre-entreno','18:00',1],['Post-entreno','19:30',1.5],['Snack','16:00',1],['Cena','21:00',3,'cen'],['Recena','23:00',1]];
const mealIcon = (n, t) => /cena/i.test(n) ? 'moon' : /almuerzo|comida/i.test(n) ? 'bowl' : +t.slice(0, 2) < 11 ? 'sunrise' : /entreno/i.test(n) ? 'bolt' : 'apple';
let MEALS = [];
const setMeals = p => { MEALS = (p?.meals || defMeals()).map(m => [m.id, m.n, mealIcon(m.n, m.t), m.s, m.t]) };
// Reparto por pesos (comida principal pesa más que un snack); suma 1.
function shareMeals(list) {
  const w = list.map(m => (MEAL_SUG.find(x => x[0] === m.n) || [, , 1.5])[2]), tot = w.reduce((a, b) => a + b, 0);
  return list.map((m, i) => ({...m, s:+(w[i] / tot).toFixed(3)}));
}
const defMeals = () => shareMeals([['Desayuno','08:00','des'],['Almuerzo','14:00','com'],['Cena','21:00','cen']].map(([n, t, id]) => ({id, n, t})));
const MAC = [['p','Proteínas','g'],['c','Carbohidratos','g'],['f','Grasas','g']];
// cuarto valor: 1 = es un límite máximo (pasarse es malo)
const MIC = [['fib','Fibra','g',0],['sug','Azúcar','g',1],['sat','Grasa saturada','g',1],['na','Sodio','mg',1],
  ['k','Potasio','mg',0],['ca','Calcio','mg',0],['fe','Hierro','mg',0],['mg','Magnesio','mg',0],['vc','Vitamina C','mg',0]];
const KEYS = ['kcal','p','c','f',...MIC.map(m => m[0])];

// ---------- Alimentos ----------
const base = BASE.map((r, i) => ({id:'b'+i, name:r[0], src:'base',
  per:Object.fromEntries(KEYS.map((k, j) => [k, r[j+1]])), units:r[14] ? [[r[14], r[15]]] : []}));
// Tabla oficial CIQUAL (ANSES) traducida: aparte de base, porque el plan usa los índices de BASE.
const ciq = (window.CIQ || []).map(r => ({id:'c'+r[0], name:r[1], src:'ciq',
  per:Object.fromEntries(KEYS.map((k, j) => [k, r[j+2]])), units:[]}));
const allFoods = [...base, ...ciq];
const nut = (food, g) => Object.fromEntries(KEYS.map(k => [k, food.per[k] == null ? null : food.per[k] * g / 100]));
function sum(entries) {
  const t = Object.fromEntries(KEYS.map(k => [k, 0]));
  for (const e of entries) { const n = nut(e.food, e.g); for (const k of KEYS) t[k] += n[k] ?? 0 }
  return t;
}
const fmt = v => v == null ? '–' : (Math.abs(v) < 10 && Math.round(v*10) % 10 ? v.toFixed(1) : String(Math.round(v)));
const fmtUnit = e => { if (e.food.src === 'quick') return 'Ingreso manual'; const u = e.unit && e.food.units.find(x => x[0] === e.unit); return u ? `${fmt(e.g / u[1])} ${Math.abs(e.g / u[1] - 1) < .05 ? u[0] : plural(u[0])} (${fmt(e.g)} g)` : `${fmt(e.g)} g` };
// Plural de las medidas: huevo → huevos, unidad → unidades, ración → raciones.
const plural = w => /s$/.test(w) || /\s/.test(w) ? w : /[aeiouáéó]$/.test(w) ? w + 's' : w.replace(/ón$/, 'on') + 'es';
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------- Objetivos ----------
const DIETS = {eq:['Equilibrada','Reparto clásico: 30 % grasas, el resto hidratos'], prot:['Alta en proteína','Más proteína para cuidar el músculo'],
  low:['Baja en hidratos','Hidratos al 25 %, más grasas'], keto:['Keto','Unos 25 g de hidratos al día'], lowfat:['Baja en grasa','Grasas al 20 %, más hidratos']};
const ageOf = p => p.birth ? Math.floor((Date.now() - new Date(p.birth)) / 31557600000) : p.age;
// BMR: Katch-McArdle si hay % de grasa, si no Mifflin-St Jeor. Ritmo (kg/semana) -> déficit o superávit de rate*7700/7 kcal.
function calcGoals(p) {
  const age = ageOf(p), m = p.sex === 'm';
  const lbm = p.bf ? p.w * (1 - p.bf / 100) : null;
  const bmr = Math.round(lbm ? 370 + 21.6 * lbm : 10*p.w + 6.25*p.h - 5*age + (m ? 5 : -161));
  const tdee = Math.round(bmr * p.act);
  const floor = Math.max(bmr, m ? 1500 : 1200);
  let auto, floored = false;
  if (p.rate == null) auto = Math.round(tdee * ({perder:0.8, mantener:1, ganar:1.1}[p.goal])); // perfiles de antes de la v2.1
  else {
    const d = p.goal === 'mantener' ? 0 : p.rate * 7700 / 7 * (p.goal === 'perder' ? -1 : 1);
    auto = Math.round(tdee + d);
    if (p.goal === 'perder' && auto < floor) { auto = floor; floored = true }
  }
  const o = p.ov || {}, diet = p.diet || 'eq';
  const kcal = o.kcal || auto;
  // Proteína por kg; al perder peso se calcula sobre el peso deseado si es menor.
  const pw = p.goal === 'perder' && p.target && p.target < p.w ? p.target : p.w;
  const gk = {perder:2, mantener:1.6, ganar:1.8}[p.goal] + (diet === 'prot' ? 0.4 : 0);
  const prot = o.p ?? Math.round(pw * (diet === 'keto' ? 1.8 : gk));
  let carb, fat;
  if (diet === 'keto') { carb = o.c ?? 25; fat = o.f ?? Math.round((kcal - prot*4 - carb*4) / 9) }
  else if (diet === 'low') { carb = o.c ?? Math.round(kcal * .25 / 4); fat = o.f ?? Math.round((kcal - prot*4 - carb*4) / 9) }
  else {
    fat = o.f ?? Math.round(kcal * (p.diet == null ? .25 : diet === 'lowfat' ? .2 : .3) / 9);
    carb = o.c ?? Math.round((kcal - prot*4 - fat*9) / 4);
  }
  fat = Math.max(0, fat); carb = Math.max(0, carb);
  const old = age > 50;
  return {kcal, p:prot, c:carb, f:fat, bmr, tdee, floored,
    fib:Math.round(kcal/1000*14), sug:Math.round(kcal*0.1/4), sat:Math.round(kcal*0.1/9),
    na:2300, k:m?3400:2600, ca:(m ? age > 70 : old) ? 1200 : 1000, fe:m || old ? 8 : 18, mg:m ? (age > 30 ? 420 : 400) : (age > 30 ? 320 : 310), vc:m?90:75};
}
// Nota del día 0–100: kcal 40 (llena a ±5 %, cero a ±30 %), proteína 25, agua 15, fibra 10, azúcar y saturadas 5 + 5 (llenas bajo el máximo, cero al doble).
function dayScore(t, G, kcalGoal, ml, mlGoal) {
  const r = Math.abs(t.kcal - kcalGoal) / (kcalGoal || 1), part = (v, g) => g ? Math.min(1, v / g) : 0;
  const lim = (v, g) => g ? Math.max(0, Math.min(1, 2 - v / g)) : 1;
  return Math.round(40 * Math.max(0, 1 - Math.max(0, r - .05) / .25) + 25 * part(t.p, G.p) + 15 * part(ml, mlGoal)
    + 10 * part(t.fib, G.fib) + 5 * lim(t.sug, G.sug) + 5 * lim(t.sat, G.sat));
}
// % de grasa con la fórmula de la Marina de EE. UU. (cm). La mujer necesita la cadera.
function navyBF(sex, h, waist, neck, hip) {
  if (!h || !waist || !neck) return null;
  const v = sex === 'f' ? (hip ? 495 / (1.29579 - .35004 * Math.log10(waist + hip - neck) + .221 * Math.log10(h)) - 450 : null)
    : waist > neck ? 495 / (1.0324 - .19077 * Math.log10(waist - neck) + .15456 * Math.log10(h)) - 450 : null;
  return v && v > 2 && v < 65 ? v : null;
}
// Gasto real: lo comido menos lo que explica el cambio de peso (7700 kcal por kg).
const adaptTDEE = (avgKcal, dKg, days) => avgKcal - dKg * 7700 / days;
// Actividades con su MET (Compendium of Physical Activities 2024, valores redondeados).
const EXER = [['Caminar', 3.5, '🚶'], ['Caminar rápido', 4.3, '🚶'], ['Correr suave (8 km/h)', 8.3, '🏃'], ['Correr (10 km/h)', 9.8, '🏃'],
  ['Correr rápido (12 km/h)', 11.5, '🏃'], ['Bicicleta tranquila', 4, '🚴'], ['Bicicleta intensa', 8, '🚴'], ['Bici estática', 6.8, '🚴'],
  ['Pesas / gimnasio', 5, '🏋️'], ['Pesas intenso', 6, '🏋️'], ['HIIT / circuito', 8, '⚡'], ['Natación', 6, '🏊'], ['Fútbol', 7, '⚽'],
  ['Baloncesto', 6.5, '🏀'], ['Pádel / tenis', 7, '🎾'], ['Yoga / estiramientos', 2.5, '🧘'], ['Pilates', 3, '🧘'], ['Bailar', 5, '💃'],
  ['Senderismo', 6, '🥾'], ['Elíptica', 5, '🏃'], ['Remo', 7, '🚣'], ['Boxeo / artes marciales', 7.8, '🥊'], ['Saltar a la comba', 11, '🪢'],
  ['Subir escaleras', 8, '🪜'], ['Tareas de casa', 3, '🧹']];
// Ejercicio: kcal = MET × kg × horas (Compendium of Physical Activities).
const burnKcal = (met, kg, min) => Math.round(met * kg * min / 60);

// Fecha estimada para llegar al peso deseado.
function goalDate(p) {
  if (p.goal === 'mantener' || !p.rate || !p.target || p.target === p.w) return null;
  if ((p.goal === 'perder') !== (p.target < p.w)) return null;
  const d = new Date(); d.setDate(d.getDate() + Math.ceil(Math.abs(p.w - p.target) / p.rate * 7)); return d;
}

// ---------- Open Food Facts ----------
const OFF_FIELDS = 'code,product_name,product_name_es,brands,nutriments,serving_quantity,serving_size,product_quantity,quantity,image_front_small_url'; // OFF omite product_quantity si no se pide también quantity
function fromOFF(p) {
  const n = p.nutriments || {};
  const g = k => { const v = parseFloat(n[k + '_100g']); return isFinite(v) ? v : null };
  const mgr = k => { const v = g(k); return v == null ? null : v * 1000 }; // OFF guarda minerales en gramos
  const {kcal, warn} = offEnergy(g);
  let na = mgr('sodium'); if (na == null && g('salt') != null) na = g('salt') * 400;
  const units = [];
  const sq = parseFloat(p.serving_quantity), pq = parseFloat(p.product_quantity);
  if (sq > 0) units.push([`ración${p.serving_size ? ' (' + p.serving_size + ')' : ''}`, sq]);
  // shortcut: ml se trata como g (densidad 1); suficiente para bebidas normales
  if (pq > 0 && pq !== sq) units.push([`envase entero (${p.quantity || pq + ' g'})`, pq]);
  const f = {id:'o' + p.code, code:String(p.code || ''), src:'off', name:(p.product_name_es || p.product_name || 'Producto sin nombre').trim(),
    brand:(p.brands || '').split(',')[0].trim(), img:p.image_front_small_url || '', units, warn,
    per:{kcal, p:g('proteins'), c:g('carbohydrates'), f:g('fat'), fib:g('fiber'), sug:g('sugars'), sat:g('saturated-fat'),
      na, k:mgr('potassium'), ca:mgr('calcium'), fe:mgr('iron'), mg:mgr('magnesium'), vc:mgr('vitamin-c')}};
  // Azúcares dentro de hidratos y saturadas dentro de grasas: si no, el dato está mal.
  if (f.per.sug != null && f.per.c != null && f.per.sug > f.per.c + .5) f.per.sug = null;
  if (f.per.sat != null && f.per.f != null && f.per.sat > f.per.f + .5) f.per.sat = null;
  return f;
}
// Open Food Facts lo rellena la comunidad: a veces pone los kJ en el campo de kcal o unas kcal que no cuadran con los macros.
// Se elige la energía que cuadra con 4·P + 4·C + 9·G + 2·fibra (+7·alcohol) y se avisa si ninguna cuadra.
function offEnergy(g) {
  const P = g('proteins'), C = g('carbohydrates'), F = g('fat');
  const at = P == null || C == null || F == null ? null : 4*P + 4*C + 9*F + 2*(g('fiber') || 0) + 7*.789*(g('alcohol') || 0);
  const kj = g('energy-kj') ?? g('energy'), kc = g('energy-kcal');
  const cand = [kc, kj == null ? null : kj / 4.184].filter(v => v != null && v >= 0);
  if (!cand.length) return {kcal:at, warn:at == null ? '' : 'El producto no trae calorías: calculadas con sus macros.'};
  if (at == null) return {kcal:cand[0], warn:''};
  // Macros casi a cero con muchas calorías: falta algún macro o está mal puesto (p. ej. «solomillo de pollo» con 0,19 g de proteína).
  if (at < 20) return {kcal:cand[0], warn:cand[0] - at > 30 ? `Los macros de este producto (≈ ${Math.round(at)} kcal) no cuadran con sus ${Math.round(cand[0])} kcal: revisa la etiqueta.` : ''};
  const off = v => Math.abs(v - at) / Math.max(at, 1);
  if (P + C + F <= 102 && off(cand[0]) <= .2) return {kcal:cand[0], warn:''};
  const best = cand.reduce((a, b) => off(b) < off(a) ? b : a);
  if (P + C + F > 102) return {kcal:best, warn:'Los macros de este producto suman más de 100 g: revisa la etiqueta.'};
  if (off(best) > .2 && Math.abs(best - at) > 15) return {kcal:best, warn:`Las calorías (${Math.round(best)}) no cuadran con sus macros (≈ ${Math.round(at)} kcal): revisa la etiqueta.`};
  return {kcal:best, warn:best !== cand[0] ? 'Corregidas las calorías: venían en kJ.' : ''};
}

// ---------- Registro por texto o voz ----------
// "200 g de arroz, 2 huevos y un plátano" -> [{text, food, g, unit}]. food es null si no se reconoce.
const NUMW = {un:1, una:1, uno:1, medio:.5, media:.5, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9, diez:10, doce:12};
// [patrón, unidad, gramos]. Gramos null = usar la medida del alimento si la tiene.
const UNITW = [[/^(g|gr|grs|gramos?)$/, 'g', 1], [/^(kg|kilos?)$/, 'g', 1000], [/^(ml|mililitros?)$/, 'g', 1], [/^(l|litros?)$/, 'g', 1000],
  [/^tazas?$/, 'taza', 240], [/^vasos?$/, 'vaso', 250], [/^cucharadas?$/, 'cucharada', 15], [/^cucharaditas?$/, 'cucharadita', 5],
  [/^(rebanadas?|rodajas?|lonchas?|lonjas?)$/, 'rebanada', 30], [/^latas?$/, 'lata', null], [/^platos?$/, 'plato', null],
  [/^(racion|raciones|porcion|porciones)$/, 'raci', null], [/^(unidad|unidades|piezas?)$/, 'unidad', null], [/^punados?$/, 'puñado', 30],
  [/^filetes?$/, 'filete', null], [/^yogures?$/, 'yogur', null]];
const STOP = new Set(['de','del','la','el','los','las','unos','unas','con','al','en','mi','para','tipo']);
// Raíz simple para que plural y singular coincidan: tomates/tomate -> tomat, huevos/huevo -> huevo.
const stem = w => w.length > 3 ? w.replace(/(es|s)$/, '').replace(/e$/, '') : w;
const toks = s => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP.has(w)).map(stem);

// ---------- Buscador ----------
// Palabras de Hispanoamérica o de uso común → la que usa la base (en singular).
const SYN = {papa:'patata', banana:'platano', banano:'platano', palta:'aguacate', durazno:'melocoton', frutilla:'fresa', choclo:'maiz',
  elote:'maiz', frijol:'alubia', poroto:'alubia', arveja:'guisante', camaron:'gamba', jitomate:'tomate', cacahuate:'cacahuete', mani:'cacahuete',
  york:'cocido', jugo:'zumo', puerco:'cerdo', yogurt:'yogur', betabel:'remolacha', zapallo:'calabaza', ejote:'judia', chicharo:'guisante'};
// Raíz para buscar: plural y género fuera (cocidas, cocido → cocid).
const sk = w => { w = stem(w); return w.length > 4 ? w.replace(/[ao]$/, '') : w };
const qToks = q => norm(q).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w))
  .map(w => sk(SYN[w.replace(/(es|s)$/, '')] || SYN[w] || w));
const ftCache = new WeakMap();
const fToks = f => { let t = ftCache.get(f); if (!t) ftCache.set(f, t = norm(f.name + ' ' + (f.brand || '')).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map(sk)); return t };
const SRC_W = {custom:3, recipe:3, base:2, ciq:0};
// Todas las palabras deben empezar alguna palabra del alimento; gana la coincidencia exacta, al principio y el nombre corto.
function rankFoods(q, lists) {
  const qt = qToks(q); if (!qt.length) return [];
  const out = [], seen = new Set();
  for (const [list, bonus] of lists) for (const f of list) {
    const k = fkey(f); if (seen.has(k)) continue;
    const ft = fToks(f); let sc = 0, ok = true;
    for (const t of qt) { const i = ft.findIndex(w => w.startsWith(t)); if (i < 0) { ok = false; break } sc += (ft[i] === t ? 3 : 1) + (i === 0 ? 2 : 0) }
    if (!ok) continue;
    seen.add(k);
    sc += bonus + (SRC_W[f.src] ?? 1) - ft.length * .35 - (/\bcrud/.test(norm(f.name)) ? .5 : 0);
    out.push([f, sc]);
  }
  return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function parseMeal(text, foods) {
  const idx = foods.map(f => ({f, t:toks(f.name + ' ' + (f.brand || ''))}));
  return norm(text).split(/\s*(?:,|;|\n|\+|\by\b|\bmas\b)\s*/).map(x => x.trim()).filter(Boolean).map(part => {
    const w = part.split(/\s+/); let n = null, unit = null, ug = null;
    const m = w[0].match(/^(\d+(?:[.,]\d+)?)([a-z]*)$/);
    if (m) { n = parseFloat(m[1].replace(',', '.')); w.shift(); if (m[2]) w.unshift(m[2]) } // "200g" -> 200 + g
    else if (NUMW[w[0]] != null) { n = NUMW[w[0]]; w.shift(); if (w[0] === 'y' && w[1] === 'medio') { n += .5; w.splice(0, 2) } }
    const u = w.length > 1 && UNITW.find(([re]) => re.test(w[0]));
    if (u) { [, unit, ug] = u; w.shift() }
    const q = toks(w.join(' '));
    let food = null, best = 0;
    for (const {f, t} of idx) {
      const hit = q.filter(x => t.includes(x)).length; if (!hit) continue;
      // más palabras acertadas, menos palabras de sobra, y premio si el nombre empieza igual
      const sc = hit / q.length - (t.length - hit) * .04 + (t[0] === q[0] ? .1 : 0);
      if (sc > best) { best = sc; food = f }
    }
    if (best < .45) food = null;
    let g = null, un = null;
    if (food) {
      if (unit === 'g') g = (n ?? 100) * ug;
      else {
        const fu = unit ? food.units.find(([nm]) => norm(nm).startsWith(unit)) : food.units[0];
        if (fu) { g = (n ?? 1) * fu[1]; un = fu[0] } else g = (n ?? 1) * (ug ?? 100);
      }
    }
    return {text:part, food, g, unit:un};
  });
}

// Icono de cada alimento por su nombre, como en Fitia (emoji en un círculo suave en lugar de la foto del envase).
// El orden importa: lo más concreto va antes ("patatas fritas" antes que "patata").
const FOOD_ICONS = [
  ['🍟', 'patatas fritas|papas fritas|pringles|chips|snack|nachos'], ['🥜', 'mantequilla de cacahuete|crema de cacahuete|cacahuete|mani'],
  ['🫓', 'tortilla de trigo|tortilla de maiz|wrap|arepa|pan de pita|fajita'], ['🍔', 'hamburguesa'], ['🌭', 'salchicha|perrito|hot dog|frankfurt'],
  ['🍕', 'pizza'], ['🌮', 'taco|burrito|quesadilla'], ['🥪', 'sandwich|bocadillo|sandwic'], ['🍣', 'sushi|maki'], ['🥟', 'empanada|empanadilla|dumpling'],
  ['🥘', 'paella|guiso|cocido madrileno|cocido de|estofado|potaje|fabada'], ['🍜', 'sopa|caldo|ramen|crema de'], ['🥗', 'ensalada|lechuga|espinaca|rucula|canonigo|kale'],
  ['🍫', 'chocolate|cacao|nutella|nocilla|kit kat|bombon'], ['🥣', 'cereal|corn flakes|choco flakes|flakes|muesli|granola|avena|copos|porridge|yogur|kefir|skyr|yogurt|yoghurt|yaourt'],
  ['🍪', 'galleta|oreo|cookie'], ['🍩', 'donut|dona|rosquilla'], ['🥐', 'croissant|cruasan|bolleria|magdalena|napolitana|ensaimada|muffin'],
  ['🍰', 'tarta|pastel|bizcocho|flan|natilla|brownie|cheesecake'], ['🍦', 'helado'], ['🍬', 'azucar|caramelo|gominola|golosina|chuche'], ['🍯', 'miel|mermelada|sirope'],
  ['🍗', 'pollo|pavo|muslo|alita|contramuslo|chicken|poulet|turkey'], ['🥓', 'bacon|beicon|panceta|tocino'], ['🍖', 'jamon|chorizo|salchichon|fuet|salami|lomo embuchado|embutido|mortadela|fiambre'],
  ['🥩', 'ternera|res|vaca|buey|cerdo|lomo|filete|carne|chuleta|solomillo|cordero|entrecot|costilla'],
  ['🦐', 'gamba|langostino|marisco|mejillon|calamar|pulpo|sepia|almeja|cangrejo'],
  ['🐟', 'pescado|merluza|bacalao|salmon|atun|sardina|dorada|lubina|trucha|caballa|boqueron|anchoa|rape|pez'],
  ['🥚', 'huevo|tortilla|clara'], ['🧀', 'queso|requeson|mozzarella|burrata|cuajada|cheese|fromage|cheddar|parmesan'], ['🧈', 'mantequilla|margarina'], ['🫒', 'aceite|aceituna|oliva'],
  ['🥛', 'leche|milk|lait|batido|bebida de avena|bebida de soja|bebida de almendra'], ['🍝', 'pasta|espagueti|macarron|fideo|tallarin|lasana|lasagna|ravioli|tortellini|gnocchi'],
  ['🍚', 'arroz|rice|riz|quinoa|cuscus|bulgur'], ['🫘', 'lenteja|garbanzo|alubia|judias? blancas?|frijol|legumbre|hummus|soja|edamame|tofu'],
  ['🍞', 'pan|bread|pain|tostada|biscote|baguette|chapata|panecillo|picos'], ['🥔', 'patata|papas?\\b|pure|boniato|batata|yuca'], ['🍿', 'palomitas'], ['🌽', 'maiz'],
  ['🥑', 'aguacate|guacamole'], ['🍅', 'tomate|gazpacho|salmorejo'], ['🥒', 'pepino|calabacin|pepinillo'], ['🥕', 'zanahoria'], ['🫑', 'pimiento'],
  ['🧅', 'cebolla|puerro'], ['🧄', 'ajo'], ['🍆', 'berenjena'], ['🍄', 'champinon|seta'], ['🥦', 'brocoli|coliflor|verdura|judias? verdes?|alcachofa|esparrago|col|repollo|guisante|acelga'],
  ['🍌', 'platano|banana'], ['🍎', 'manzana'], ['🍐', 'pera'], ['🍊', 'naranja|mandarina|clementina'], ['🍋', 'limon|lima'], ['🍇', 'uva|pasa'],
  ['🍓', 'fresa|frambuesa|frutos rojos'], ['🫐', 'arandano|mora'], ['🍉', 'sandia'], ['🍈', 'melon'], ['🍍', 'pina'], ['🥭', 'mango|papaya'],
  ['🍑', 'melocoton|albaricoque|nectarina|ciruela'], ['🍒', 'cereza'], ['🥝', 'kiwi'], ['🥥', 'coco'], ['🌰', 'nuez|nueces|almendra|avellana|anacardo|pistacho|fruto seco|frutos secos|semilla|chia|lino'],
  ['☕', 'cafe|capuchino|espresso|latte'], ['🍵', 'te |infusion|matcha'], ['🧃', 'zumo|jugo|juice|jus'], ['🥤', 'refresco|soda|coca|cola|fanta|sprite|bebida|energetica|monster|red bull|aquarius|isotonica'],
  ['🍺', 'cerveza'], ['🍷', 'vino'], ['💧', 'agua'], ['🥫', 'salsa|sauce|ketchup|mayonesa|mostaza|tomate frito|conserva'], ['💪', 'proteina|whey|barrita'],
].map(([e, k]) => [e, new RegExp(`\\b(${k.trim()})`)]);
const foodIcon = f => {
  const n = norm(f.name || '') + ' ';
  return (FOOD_ICONS.find(([, re]) => re.test(n)) || [f.src === 'recipe' ? '🍲' : '🍽️'])[0];
};
