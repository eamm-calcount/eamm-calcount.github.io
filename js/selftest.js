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
  console.log(pass ? 'SELFTEST OK' : 'SELFTEST FALLA', r, r2);
  window.selftest = !!pass;
})();
