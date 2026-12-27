// Autotest: abre la app con ?test y mira la consola.
(() => {
  const ok = (c, m) => (console.assert(!!c, m), !!c);
  const foods = [...custom, ...base];
  const r = parseMeal('200 g de arroz, 2 huevos y un plátano', foods);
  let pass = ok(r.length === 3, 'tres alimentos');
  pass &= ok(r[0].food?.name.startsWith('Arroz blanco cocido') && r[0].g === 200, 'arroz 200 g');
  pass &= ok(r[1].food?.name === 'Huevo entero' && r[1].unit, 'huevos por unidad');
  pass &= ok(r[2].food?.name.startsWith('Plátano') && r[2].g > 0, 'plátano');
  const r2 = parseMeal('150gr pechuga de pollo; una taza de leche entera + xyzzy', foods);
  pass &= ok(r2[0].g === 150 && r2[0].food?.name.includes('Pechuga de pollo'), 'pechuga 150gr');
  pass &= ok(r2[1].food?.name === 'Leche entera', 'leche entera');
  pass &= ok(r2[2].food === null, 'desconocido sin alimento');
  pass &= ok(parseMeal('3 tomates', foods)[0].food?.name === 'Tomate', 'plural tomates');
  // Objetivos: Mifflin-St Jeor, ritmo, suelo mínimo, keto y Katch-McArdle (números calculados a mano).
  const near = (a, b) => Math.abs(a - b) <= 1;
  const m = calcGoals({sex:'m', age:30, h:180, w:80, act:1.55, goal:'perder', rate:.5, diet:'eq', ov:{}});
  pass &= ok(near(m.bmr, 1780) && near(m.tdee, 2759) && near(m.kcal, 2209) && m.p === 160, 'hombre perder 0,5');
  const f = calcGoals({sex:'f', age:40, h:165, w:60, act:1.2, goal:'perder', rate:1, diet:'eq', ov:{}});
  pass &= ok(f.floored && near(f.kcal, 1270), 'mujer: suelo = metabolismo basal');
  pass &= ok(calcGoals({sex:'m', age:30, h:180, w:80, act:1.55, goal:'mantener', diet:'keto', ov:{}}).c === 25, 'keto 25 g');
  pass &= ok(near(calcGoals({sex:'m', age:30, h:180, w:80, bf:20, act:1.2, goal:'mantener', diet:'eq', ov:{}}).bmr, 1752), 'Katch-McArdle');
  pass &= ok(goalDate({goal:'perder', w:80, target:75, rate:.5}) instanceof Date && goalDate({goal:'perder', w:80, target:85, rate:.5}) === null, 'fecha meta');
  // Iconos por nombre: lo concreto gana a lo general ("huevo cocido" no es un guiso, "papaya" no es una papa).
  const icons = {'Pringles':'🍟', 'Huevo cocido':'🥚', 'Arroz blanco cocido':'🍚', 'Papaya':'🥭', 'Papa cocida':'🥔', 'Panceta':'🥓',
    'Judías verdes cocidas':'🥦', 'Nam pla fish sauce':'🥫', 'Cosa rara':'🍽️'};
  pass &= ok(Object.entries(icons).every(([n, e]) => foodIcon({name:n}) === e), 'iconos de alimentos');
  // Progreso: nota del día, % de grasa (Marina EE. UU.) y gasto real.
  const G0 = {p:150, fib:30, sug:50, sat:20};
  pass &= ok(dayScore({kcal:2000, p:150, fib:30, sug:40, sat:15}, G0, 2000, 2500, 2500) === 100, 'nota perfecta');
  pass &= ok(dayScore({kcal:3000, p:0, fib:0, sug:100, sat:40}, G0, 2000, 0, 2500) === 0, 'nota cero');
  pass &= ok(Math.abs(navyBF('m', 178, 85, 38) - 16.4) < .1 && navyBF('f', 165, 75, 32) === null, 'grasa Marina');
  pass &= ok(adaptTDEE(2000, -1, 14) === 2550 && burnKcal(8, 75, 30) === 300, 'gasto real y MET');
  // Foto con IA: la respuesta se limpia (gramos negativos fuera, kcal imposibles recortadas).
  const ai = aiItems({items:[{name:'Arroz', grams:200, kcal:9999, protein:5, carbs:56, fat:1}, {name:'x', grams:-5, kcal:10}]});
  pass &= ok(ai.length === 1 && ai[0].v.kcal === 1900 && ai[0].g === 200 && aiItems({}).length === 0, 'limpieza IA');
  // Plan: todos los platos existen en la base y el ajuste cuadra las kcal (±8 %) y acerca la proteína.
  const miss = DISHES.flatMap(d => d[2].filter(([f]) => !byName.has(f)).map(([f]) => f));
  pass &= ok(!miss.length, 'platos con alimentos de la base ' + miss.join(', '));
  const fd = fitDish(dishPool('com').find(d => d.n === 'Pollo con arroz y brócoli'), {kcal:700, p:50, c:75, f:20}), ft = sum(fd.items);
  pass &= ok(Math.abs(ft.kcal - 700) < 56 && Math.abs(ft.p - 50) < 10, 'ajuste del plato ' + Math.round(ft.kcal) + ' kcal ' + Math.round(ft.p) + ' g');
  pass &= ok(roundG(byName.get('Huevo entero'), 130).g === 150 && roundG(byName.get('Aceite de oliva'), 12).g === 10, 'redondeo de gramos');
  pass &= ok(catOf(byName.get('Manzana')) === 'Fruta' && catOf(byName.get('Salmón cocinado')) === 'Carne y pescado', 'secciones de la compra');
  const L = lblClean({basis:'abc', kcal:5000, protein:-3, fat:null, barcode:'84-80 12', name:' Leche '});
  pass &= ok(L.basis === 100 && L.v.kcal === 4000 && L.v.p === null && L.v.f === null && L.code === '848012' && L.name === 'Leche', 'limpieza de etiqueta IA');
  const lc = j => { const r = lblClean(j), w = lblCheck(r); return [r.v.kcal, w.join()] };
  pass &= ok(lc({kcal:1590, protein:13, carbs:60, fat:9})[0] === 380 && lc({kcal:380, protein:13, carbs:60, fat:9})[1] === ''
    && lc({kcal:200, protein:13, carbs:60, fat:9})[1] === 'kcal' && lc({kcal:5000})[0] === 950, 'cuadre kcal/macros de la etiqueta');
  // Buscador: tabla Ciqual, plurales, género y sinónimos (papas → patata).
  const top = q => rankFoods(q, [[allFoods, 0]])[0]?.name || '';
  pass &= ok(ciq.length > 1500, 'tabla Ciqual cargada');
  pass &= ok(top('papas cocidas').startsWith('Patata cocida'), 'papas cocidas: ' + top('papas cocidas'));
  pass &= ok(/solomillo de pollo/i.test(top('solomillo de pollo')), 'solomillo de pollo: ' + top('solomillo de pollo'));
  pass &= ok(/semicurado/i.test(top('queso semicurado')), 'queso semicurado: ' + top('queso semicurado'));
  pass &= ok(rankFoods('xyzzy', [[allFoods, 0]]).length === 0, 'sin resultados basura');
  // Open Food Facts: kJ en el campo de kcal y kcal que no cuadran.
  const of = n => fromOFF({code:1, product_name:'x', nutriments:n});
  const o1 = of({'energy-kcal_100g':1674, energy_100g:1674, proteins_100g:10, carbohydrates_100g:60, fat_100g:15}), o2 = of({'energy-kcal_100g':100, proteins_100g:10, carbohydrates_100g:60, fat_100g:15});
  pass &= ok(Math.round(o1.per.kcal) === 400 && o1.warn && o2.warn.includes('no cuadran') && !of({'energy-kcal_100g':400, proteins_100g:10, carbohydrates_100g:60, fat_100g:15}).warn, 'energía de Open Food Facts');
  const o3 = of({'energy-kcal_100g':108, proteins_100g:.19, carbohydrates_100g:.5, fat_100g:1.8});
  pass &= ok(o3.warn.includes('no cuadran') && !of({'energy-kcal_100g':10, proteins_100g:.5, carbohydrates_100g:1, fat_100g:.2}).warn, 'macros casi a cero con muchas kcal');
  console.log(pass ? 'SELFTEST OK' : 'SELFTEST FALLA', r, r2);
  // Comida compartida: el enlace sobrevive a acentos y vuelve a los mismos datos.
  const txt = JSON.stringify({n:'Desayuno ñandú', i:[1, 2.5]});
  pass &= ok(b64d(b64e(txt)) === txt && !/[+/=]/.test(b64e(txt)), 'base64 de enlaces');
  const fk = {name:'Avena', brand:'', units:[], per:Object.fromEntries(KEYS.map(k => [k, k === 'kcal' ? 370 : 10]))};
  const lk = mealLink('desayuno', [{g:50, unit:null, food:fk}]), pk = JSON.parse(b64d(lk.split('#m=')[1]));
  pass &= ok(pk.i[0][0] === 'Avena' && pk.i[0][2] === 50 && pk.i[0][5][KEYS.indexOf('kcal')] === 370, 'enlace de comida');
  window.selftest = !!pass;
})();
