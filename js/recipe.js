// Recetas: ingredientes con sus gramos -> se guarda como un alimento propio (src 'recipe') con valores por 100 g.
// Se registra por gramos, por ración o la receta entera, y los macros se reparten en proporción.
let rEdit = null, rIng = [], rImg = null, rFound = [];

function openRecipe(r = null) {
  rEdit = r;
  rIng = r ? r.ing.map(x => ({...x})) : [];
  rImg = r?.img || null;
  $('#rTitle').textContent = r ? 'Editar receta' : 'Crear receta';
  $('#rName').value = r?.name || '';
  $('#rMeal').innerHTML = mealOpts(r?.meal || ($('#add').open ? $('#addMeal').value : mealNow()));
  $('#rYield').value = r?.yieldG || '';
  $('#rServ').value = r?.servings || 1;
  $('#rQ').value = ''; $('#rRes').innerHTML = '';
  $('#rDel').hidden = !r;
  paintPhoto(); paintIng();
  $('#recipe').showModal();
  $('#recipe .body').scrollTop = 0;
}

// ---------- Foto (miniatura cuadrada de 240 px para no llenar el móvil) ----------
function paintPhoto() {
  $('#rImg').hidden = !rImg; if (rImg) $('#rImg').src = rImg;
  $('#rPhotoTxt').hidden = !!rImg;
}
$('#rPhoto').onchange = e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
    const S = 240, c = Object.assign(document.createElement('canvas'), {width:S, height:S}), m = Math.min(im.width, im.height);
    c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, S, S);
    rImg = c.toDataURL('image/jpeg', .8); URL.revokeObjectURL(url); paintPhoto();
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('No se pudo leer esa foto') };
  im.src = url;
};

// ---------- Buscar ingredientes ----------
function ingFoods() {
  const seen = new Set();
  return [...favs, ...custom, ...recent, ...allFoods].filter(f => f.id !== rEdit?.id && !seen.has(fkey(f)) && seen.add(fkey(f)));
}
const ingRow = (f, i) => {
  const [g, u] = defPortion(f);
  return `<button type="button" class="rr" data-i="${i}"><span><b>${esc(f.name)}</b><small>${esc([f.brand, Math.round(f.per.kcal ?? 0) + ' kcal/100 g', u ? '1 ' + u + ' = ' + fmt(g) + ' g' : ''].filter(Boolean).join(' · '))}</small></span><svg class="ic s"><use href="#i-plus"/></svg></button>`;
};
function paintFound(extra = '') {
  $('#rRes').innerHTML = rFound.map(ingRow).join('') + extra;
}
$('#rQ').oninput = () => {
  const q = norm($('#rQ').value.trim());
  if (!q) { rFound = []; $('#rRes').innerHTML = ''; return }
  const words = q.split(/\s+/);
  rFound = ingFoods().filter(f => { const s = norm(f.name + ' ' + (f.brand || '')); return words.every(w => s.includes(w)) }).slice(0, 8);
  paintFound(`<button type="button" class="ghost sm rweb" data-web>Buscar «${esc($('#rQ').value.trim())}» en internet</button>`);
};
$('#rQ').onkeydown = e => { if (e.key === 'Enter') e.preventDefault() };
$('#rRes').onclick = async e => {
  if (e.target.closest('[data-web]')) {
    const q = $('#rQ').value.trim();
    $('#rRes').innerHTML = '<p class="note pad">Buscando…</p>';
    try { rFound = (await fetchOFF(q)).slice(0, 12); paintFound(rFound.length ? '' : '<p class="note pad">No se encontró nada.</p>') }
    catch { $('#rRes').innerHTML = '<p class="note pad">No se pudo buscar en internet.</p>' }
    return;
  }
  const b = e.target.closest('[data-i]'); if (!b) return;
  const {img, ...food} = rFound[b.dataset.i]; // sin foto dentro de la receta
  rIng.push({food, g:defPortion(food)[0]});
  $('#rQ').value = ''; rFound = []; $('#rRes').innerHTML = '';
  paintIng(); buzz();
  $$('#rIng .ri input').at(-1)?.select();
};

// ---------- Lista de ingredientes y tabla en vivo ----------
function paintIng() {
  $('#rCount').textContent = rIng.length ? rIng.length + (rIng.length === 1 ? ' ingrediente' : ' ingredientes') : '';
  $('#rIng').innerHTML = rIng.length ? rIng.map((x, i) => `<div class="ri" data-i="${i}">
      <span class="vn"><b>${esc(x.food.name)}</b><small>${esc(x.food.brand || '')}</small></span>
      <label class="vg"><input type="number" inputmode="decimal" min="0" step="any" value="${+(+x.g).toFixed(1)}" aria-label="Gramos de ${esc(x.food.name)}"><span>g</span></label>
      <b class="vk">${Math.round(nut(x.food, x.g).kcal ?? 0)}</b>
      <button type="button" class="icon" data-x aria-label="Quitar ${esc(x.food.name)}"><svg class="ic s"><use href="#i-x"/></svg></button></div>`).join('')
    : '<p class="note pad">Busca abajo cada ingrediente y pon los gramos que usas.</p>';
  paintNut();
}
$('#rIng').oninput = e => {
  const r = e.target.closest('.ri'); if (!r) return;
  const x = rIng[r.dataset.i]; x.g = parseFloat(e.target.value) || 0;
  r.querySelector('.vk').textContent = Math.round(nut(x.food, x.g).kcal ?? 0);
  paintNut();
};
$('#rIng').onclick = e => {
  const r = e.target.closest('.ri'); if (!r || !e.target.closest('[data-x]')) return;
  const [x] = rIng.splice(r.dataset.i, 1), i = +r.dataset.i;
  paintIng();
  toast(`${x.food.name} quitado`, () => { rIng.splice(i, 0, x); paintIng() });
};
$('#rYield').oninput = $('#rServ').oninput = () => paintNut();

// Totales de la receta. Un nutriente sin dato en ningún ingrediente queda como «sin dato».
function recipeCalc() {
  const tot = Object.fromEntries(KEYS.map(k => [k, null]));
  let raw = 0;
  for (const x of rIng) {
    raw += x.g;
    const n = nut(x.food, x.g);
    for (const k of KEYS) if (n[k] != null) tot[k] = (tot[k] ?? 0) + n[k];
  }
  const yieldG = parseFloat($('#rYield').value) || raw, serv = Math.max(1, parseFloat($('#rServ').value) || 1);
  return {tot, raw, yieldG, serv, portion:yieldG / serv};
}
function paintNut() {
  const {tot, raw, yieldG, serv, portion} = recipeCalc();
  $('#rYield').placeholder = raw ? fmt(raw) : '';
  if (!raw) { $('#rNut').innerHTML = ''; return }
  const v = (k, d) => tot[k] == null ? '–' : fmt(tot[k] / d);
  const col = [[1, 'Total'], [serv, 'Ración'], [yieldG / 100, '100 g']];
  const row = (nm, k, u) => `<tr><th>${nm}${u ? ` <small>${u}</small>` : ''}</th>${col.map(([d]) => `<td>${v(k, d)}</td>`).join('')}</tr>`;
  $('#rNut').innerHTML = `<div class="prev">
    <div class="rsum"><div><div class="big">${Math.round(tot.kcal ?? 0)}</div><small>kcal en total</small></div>
      <div><div class="big">${Math.round((tot.kcal ?? 0) / serv)}</div><small>kcal por ración (${fmt(portion)} g)</small></div></div>
    <div class="macros">${MAC.map(([k, nm]) => `<span><b style="background:var(--${k})"></b>${nm} ${fmt(tot[k] ?? 0)} g</span>`).join('')}</div>
    <table class="rtab"><thead><tr><th></th>${col.map(c => `<td>${c[1]}</td>`).join('')}</tr></thead><tbody>
      ${row('Calorías', 'kcal', 'kcal')}${MAC.map(([k, nm]) => row(nm, k, 'g')).join('')}
      ${MIC.map(([k, nm, u]) => row(nm, k, u)).join('')}</tbody></table>
    <p class="note" style="margin-top:8px">Peso total ${fmt(yieldG)} g${yieldG !== raw ? ` (crudo ${fmt(raw)} g)` : ''} · ${fmt(serv)} ${serv === 1 ? 'ración' : 'raciones'}</p></div>`;
}

// ---------- Guardar, editar, borrar ----------
$('#rf').onsubmit = e => {
  e.preventDefault();
  const name = $('#rName').value.trim();
  if (!name) { toast('Ponle un nombre a la receta'); $('#rName').focus(); return }
  if (!rIng.some(x => x.g > 0)) { toast('Añade al menos un ingrediente con gramos'); $('#rQ').focus(); return }
  rIng = rIng.filter(x => x.g > 0);
  const {tot, yieldG, serv, portion} = recipeCalc();
  const per = Object.fromEntries(KEYS.map(k => [k, tot[k] == null ? null : tot[k] * 100 / yieldG]));
  const f = {id:rEdit?.id || 'r' + uid(), src:'recipe', name, brand:'', meal:$('#rMeal').value, img:rImg, per,
    units:[['ración', +portion.toFixed(1)], ['receta entera', +yieldG.toFixed(1)]],
    ing:rIng, yieldG:parseFloat($('#rYield').value) || null, servings:serv};
  const i = custom.findIndex(x => x.id === f.id);
  if (i >= 0) custom[i] = f; else custom.unshift(f);
  save('custom', custom);
  // Las copias en favoritos y recientes se actualizan para que no se queden con los valores viejos.
  favs = favs.map(x => x.id === f.id ? f : x); save('favs', favs);
  recent = recent.map(x => x.id === f.id ? f : x); save('recent', recent);
  $('#recipe').close(); buzz();
  toast(rEdit ? 'Receta actualizada' : 'Receta guardada · está en Creados');
  if ($('#add').open) { $('#q').value = ''; setFilt('mine') }
};
$('#rDel').onclick = () => {
  if (!rEdit || !confirm(`¿Borrar la receta «${rEdit.name}»? Lo que ya registraste en el diario no cambia.`)) return;
  custom = custom.filter(x => x.id !== rEdit.id); save('custom', custom);
  favs = favs.filter(x => x.id !== rEdit.id); save('favs', favs);
  $('#recipe').close(); toast('Receta borrada');
  if ($('#add').open) renderResults();
};
$('#qEdit').onclick = () => { const r = custom.find(x => x.id === cur.food.id); $('#qty').close(); if (r) openRecipe(r) };
