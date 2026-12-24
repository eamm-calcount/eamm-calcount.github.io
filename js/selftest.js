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
  console.log(pass ? 'SELFTEST OK' : 'SELFTEST FALLA', r, r2);
  window.selftest = !!pass;
})();
