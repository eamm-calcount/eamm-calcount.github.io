// Datos y cálculos de nutrición.
// [clave, nombre, icono]. 'com' y 'sna' conservan sus claves antiguas para no tocar el diario guardado.
const MEALS = [['des','Desayuno','sunrise'],['sn1','Snack 1','apple'],['com','Almuerzo','bowl'],['sna','Snack 2','cup'],['cen','Cena','moon']];
const MAC = [['p','Proteínas','g'],['c','Carbohidratos','g'],['f','Grasas','g']];
// cuarto valor: 1 = es un límite máximo (pasarse es malo)
const MIC = [['fib','Fibra','g',0],['sug','Azúcar','g',1],['sat','Grasa saturada','g',1],['na','Sodio','mg',1],
  ['k','Potasio','mg',0],['ca','Calcio','mg',0],['fe','Hierro','mg',0],['mg','Magnesio','mg',0],['vc','Vitamina C','mg',0]];
const KEYS = ['kcal','p','c','f',...MIC.map(m => m[0])];

// ---------- Alimentos ----------
const base = BASE.map((r, i) => ({id:'b'+i, name:r[0], src:'base',
  per:Object.fromEntries(KEYS.map((k, j) => [k, r[j+1]])), units:r[14] ? [[r[14], r[15]]] : []}));
const nut = (food, g) => Object.fromEntries(KEYS.map(k => [k, food.per[k] == null ? null : food.per[k] * g / 100]));
function sum(entries) {
  const t = Object.fromEntries(KEYS.map(k => [k, 0]));
  for (const e of entries) { const n = nut(e.food, e.g); for (const k of KEYS) t[k] += n[k] ?? 0 }
  return t;
}
const fmt = v => v == null ? '–' : (Math.abs(v) < 10 && Math.round(v*10) % 10 ? v.toFixed(1) : String(Math.round(v)));
const fmtUnit = e => { const u = e.unit && e.food.units.find(x => x[0] === e.unit); return u ? `${fmt(e.g / u[1])} ${u[0]} (${fmt(e.g)} g)` : `${fmt(e.g)} g` };
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------- Objetivos (Mifflin-St Jeor) ----------
function calcGoals(p) {
  const bmr = 10*p.w + 6.25*p.h - 5*p.age + (p.sex === 'm' ? 5 : -161);
  const auto = Math.round(bmr * p.act * ({perder:0.8, mantener:1, ganar:1.1}[p.goal]));
  const o = p.ov || {};
  const kcal = o.kcal || auto;
  const prot = o.p ?? Math.round(p.w * (p.goal === 'perder' ? 2 : 1.8));
  const fat = o.f ?? Math.round(kcal * 0.25 / 9);
  const carb = o.c ?? Math.max(0, Math.round((kcal - prot*4 - fat*9) / 4));
  const m = p.sex === 'm';
  return {kcal, p:prot, c:carb, f:fat, fib:Math.round(kcal/1000*14), sug:Math.round(kcal*0.1/4), sat:Math.round(kcal*0.1/9),
    na:2300, k:m?3400:2600, ca:1000, fe:m?8:18, mg:m?400:310, vc:m?90:75};
}

// ---------- Open Food Facts ----------
const OFF_FIELDS = 'code,product_name,product_name_es,brands,nutriments,serving_quantity,serving_size,product_quantity,quantity,image_front_small_url'; // OFF omite product_quantity si no se pide también quantity
function fromOFF(p) {
  const n = p.nutriments || {};
  const g = k => { const v = parseFloat(n[k + '_100g']); return isFinite(v) ? v : null };
  const mgr = k => { const v = g(k); return v == null ? null : v * 1000 }; // OFF guarda minerales en gramos
  let kcal = g('energy-kcal'); if (kcal == null && g('energy') != null) kcal = g('energy') / 4.184;
  let na = mgr('sodium'); if (na == null && g('salt') != null) na = g('salt') * 400;
  const units = [];
  const sq = parseFloat(p.serving_quantity), pq = parseFloat(p.product_quantity);
  if (sq > 0) units.push([`ración${p.serving_size ? ' (' + p.serving_size + ')' : ''}`, sq]);
  // shortcut: ml se trata como g (densidad 1); suficiente para bebidas normales
  if (pq > 0 && pq !== sq) units.push([`envase entero (${p.quantity || pq + ' g'})`, pq]);
  return {id:'o' + p.code, code:String(p.code || ''), src:'off', name:(p.product_name_es || p.product_name || 'Producto sin nombre').trim(),
    brand:(p.brands || '').split(',')[0].trim(), img:p.image_front_small_url || '', units,
    per:{kcal, p:g('proteins'), c:g('carbohydrates'), f:g('fat'), fib:g('fiber'), sug:g('sugars'), sat:g('saturated-fat'),
      na, k:mgr('potassium'), ca:mgr('calcium'), fe:mgr('iron'), mg:mgr('magnesium'), vc:mgr('vitamin-c')}};
}
