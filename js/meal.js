// Comidas del diario: deslizar un alimento para borrarlo, menú ⋮ de cada comida
// (repetir lo de ayer, copiar, pegar, compartir, vaciar) y abrir enlaces de comidas compartidas.

const inMeal = (e, m) => m === '_otras' ? !MEALS.some(x => x[0] === e.meal) : e.meal === m;
const mealEntries = (m, d = day) => (log[d] || []).filter(e => inMeal(e, m));
const mealTitle = m => m === '_otras' ? 'Otras' : mealName(m);
const nAl = n => `${n} ${n === 1 ? 'alimento' : 'alimentos'}`;
const kcalOf = es => Math.round(sum(es).kcal);

// Añade copias (ids nuevos) a una comida del día abierto, con Deshacer.
function putEntries(src, m, msg) {
  if (!src.length) return;
  const d = day, add = src.map(x => ({...x, id:uid(), meal:m})), ids = new Set(add.map(x => x.id));
  (log[d] ||= []).push(...add); save('log', log); buzz(); renderDay();
  toast(msg(add.length), () => { log[d] = (log[d] || []).filter(x => !ids.has(x.id)); if (!log[d].length) delete log[d]; save('log', log); renderDay() });
}
// Quita entradas del día abierto; Deshacer deja la lista como estaba.
function dropEntries(ids, msg) {
  const d = day, prev = [...(log[d] || [])];
  log[d] = prev.filter(x => !ids.has(x.id)); if (!log[d].length) delete log[d];
  save('log', log); buzz(); renderDay();
  toast(msg, () => { log[d] = prev; save('log', log); renderDay() });
}
const repeatMeal = m => putEntries(mealEntries(m, shift(day, -1)), m, n => `${nAl(n)} de ayer añadidos`);

// ---------- Deslizar para borrar (a izquierda o derecha, como Fitia) ----------
{
  const box = $('#meals'), LIM = 96;
  let it = null, x0 = 0, y0 = 0, dx = 0, mode = null, swiped = false;
  box.addEventListener('pointerdown', e => {
    it = e.target.closest('.swr .item'); if (!it || e.button > 0) return it = null;
    x0 = e.clientX; y0 = e.clientY; dx = 0; mode = null;
  });
  box.addEventListener('pointermove', e => {
    if (!it) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!mode) { if (Math.abs(mx) < 10 && Math.abs(my) < 10) return; mode = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (mode === 'x') { it.setPointerCapture(e.pointerId); it.parentNode.classList.add('on') } }
    if (mode !== 'x') return;
    dx = mx; it.style.transition = 'none'; it.style.transform = `translateX(${dx}px)`;
    const w = it.parentNode; w.classList.toggle('arm', Math.abs(dx) > LIM); w.classList.toggle('r', dx < 0);
  });
  const end = () => {
    if (!it) return;
    const el = it, w = el.parentNode; it = null;
    if (mode !== 'x') return;
    swiped = true; setTimeout(() => swiped = false, 50); // el click que sigue al gesto no abre la ficha
    el.style.transition = '';
    if (Math.abs(dx) > LIM) {
      el.style.transform = `translateX(${dx < 0 ? -110 : 110}%)`; w.style.height = w.offsetHeight + 'px';
      requestAnimationFrame(() => w.classList.add('gone'));
      const en = (log[day] || []).find(x => x.id === el.dataset.e);
      setTimeout(() => en ? dropEntries(new Set([en.id]), `${en.food.name} eliminado`) : renderDay(), 220);
    } else { el.style.transform = ''; w.classList.remove('arm', 'on') }
  };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  box.addEventListener('click', e => { if (swiped) { e.stopPropagation(); e.preventDefault() } }, true);
}

// ---------- Menú ⋮ de cada comida ----------
const CLIP = 'cc_mclip';
const getClip = () => { try { const c = JSON.parse(localStorage.getItem(CLIP)); return c?.items?.length ? c : null } catch { return null } };
function openMealMenu(m) {
  const es = mealEntries(m), y = m === '_otras' ? [] : mealEntries(m, shift(day, -1)), clip = m === '_otras' ? null : getClip();
  const opt = (act, ic, t, sub, cls = '') => `<button type="button" class="${cls}" data-mm="${act}"><svg class="ic"><use href="#i-${ic}"/></svg><span><b>${t}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
  $('#mmTitle').textContent = mealTitle(m);
  $('#mmList').innerHTML = [
    y.length && opt('rep', 'left', 'Repetir lo de ayer', `${nAl(y.length)} · ${kcalOf(y)} kcal`),
    es.length && opt('copy', 'copy', 'Copiar comida', `${nAl(es.length)} · ${kcalOf(es)} kcal`),
    clip && opt('paste', 'paste', 'Pegar comida', `${clip.n}: ${nAl(clip.items.length)} · ${kcalOf(clip.items)} kcal`),
    es.length && opt('share', 'share', 'Compartir comida', 'Como imagen o como enlace'),
    es.length && opt('clear', 'trash', 'Vaciar comida', 'Quita todos sus alimentos', 'danger'),
  ].filter(Boolean).join('') || '<p class="note mmempty">Esta comida está vacía. Añade algo con + o copia antes otra comida para pegarla aquí.</p>';
  $('#mmList').onclick = e => {
    const a = e.target.closest('[data-mm]')?.dataset.mm; if (!a) return;
    if (a === 'share') return shareMenu(m, es);
    $('#mmenu').close();
    if (a === 'rep') repeatMeal(m);
    else if (a === 'copy') { localStorage.setItem(CLIP, JSON.stringify({n:mealTitle(m), items:es})); buzz(); toast(`${mealTitle(m)} copiado: pégalo en otra comida con ⋮ → Pegar`) }
    else if (a === 'paste') putEntries(getClip().items, m, n => `${nAl(n)} pegados en ${mealTitle(m)}`);
    else if (a === 'clear') dropEntries(new Set(es.map(x => x.id)), `${mealTitle(m)} vaciado`);
  };
  $('#mmenu').showModal();
}
$('#mmenu').addEventListener('click', e => { if (e.target === $('#mmenu')) $('#mmenu').close() }); // tocar fuera cierra

// ---------- Compartir: imagen o enlace ----------
function shareMenu(m, es) {
  $('#mmTitle').textContent = 'Compartir ' + mealTitle(m).toLowerCase();
  $('#mmList').innerHTML = `<button type="button" data-sh="img"><svg class="ic"><use href="#i-image"/></svg><span><b>Imagen</b><small>Una tarjeta con lo que comiste, para WhatsApp o redes</small></span></button>
    <button type="button" data-sh="link"><svg class="ic"><use href="#i-share"/></svg><span><b>Enlace</b><small>Quien lo abra puede añadir esta comida a su CalCount</small></span></button>`;
  $('#mmList').onclick = async e => {
    const a = e.target.closest('[data-sh]')?.dataset.sh; if (!a) return;
    $('#mmenu').close();
    try { a === 'img' ? await shareImage(m, es) : await shareLink(m, es) }
    catch (err) { if (err?.name !== 'AbortError') toast('No se pudo compartir') }
  };
}
// Texto en base64 apto para URL (con acentos).
const b64e = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
function mealLink(m, es) {
  const d = {v:1, n:mealTitle(m), d:day, k:KEYS, i:es.map(e => [e.food.name, e.food.brand || '', Math.round(e.g), e.unit || '', e.food.units || [], KEYS.map(k => r1(e.food.per[k]))])};
  return location.origin + location.pathname + '#m=' + b64e(JSON.stringify(d));
}
function mealText(m, es) {
  const T = sum(es);
  return `${mealTitle(m)} · ${longDate(day)}\n` + es.map(e => `• ${e.food.name} — ${fmtUnit(e)} · ${Math.round(nut(e.food, e.g).kcal ?? 0)} kcal`).join('\n') +
    `\nTotal: ${Math.round(T.kcal)} kcal · P ${Math.round(T.p)} g · C ${Math.round(T.c)} g · G ${Math.round(T.f)} g`;
}
async function shareLink(m, es) {
  const url = mealLink(m, es), text = mealText(m, es);
  if (navigator.share) return navigator.share({title:`${mealTitle(m)} en CalCount`, text, url});
  await navigator.clipboard.writeText(text + '\n' + url); toast('Enlace copiado');
}
async function shareImage(m, es) {
  const blob = await mealCard(m, es), name = `calcount-${mealTitle(m).toLowerCase().replace(/\s+/g, '-')}-${day}.png`;
  const file = new File([blob], name, {type:'image/png'});
  if (navigator.canShare?.({files:[file]})) return navigator.share({files:[file], title:`${mealTitle(m)} en CalCount`});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Imagen descargada');
}
// Tarjeta PNG 1080 px: cabecera roja con la comida, lista de alimentos y totales con macros.
async function mealCard(m, es) {
  const W = 1080, P = 72, RH = 112, rows = es.slice(0, 14), more = es.length - rows.length;
  const H = 330 + rows.length * RH + (more ? 70 : 0) + 330 + 110;
  const cv = Object.assign(document.createElement('canvas'), {width:W, height:H}), g = cv.getContext('2d');
  const F = (w, s) => `${w} ${s}px Outfit, system-ui, sans-serif`;
  await Promise.all([document.fonts.load(F(700, 40)), document.fonts.load(F(500, 40))]).catch(() => {});
  const logo = new Image(); logo.src = 'logo-192.png'; await logo.decode().catch(() => {});
  const fit = (t, max) => { if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…' };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) };

  g.fillStyle = '#f4f4f5'; g.fillRect(0, 0, W, H);
  const hd = g.createLinearGradient(0, 0, W, 300); hd.addColorStop(0, '#ff3b41'); hd.addColorStop(1, '#b8141a');
  g.fillStyle = hd; g.fillRect(0, 0, W, 300);
  g.fillStyle = '#ffffff22'; g.beginPath(); g.arc(W - 60, 40, 220, 0, 7); g.fill();
  if (logo.complete && logo.naturalWidth) { g.save(); g.beginPath(); g.arc(W - P - 56, 118, 56, 0, 7); g.clip(); g.drawImage(logo, W - P - 112, 62, 112, 112); g.restore() }
  g.fillStyle = '#fff'; g.font = F(600, 34); g.globalAlpha = .9; g.fillText('CalCount', P, 92); g.globalAlpha = 1;
  g.font = F(700, 76); g.fillText(fit(mealTitle(m), W - P * 2 - 150), P, 186);
  g.font = F(500, 34); g.globalAlpha = .88; g.fillText(longDate(day), P, 244); g.globalAlpha = 1;

  let y = 330;
  rr(P / 2, y - 30, W - P, rows.length * RH + (more ? 70 : 0) + 30, 36); g.fillStyle = '#fff'; g.fill();
  rows.forEach((e, i) => {
    const top = y + i * RH;
    if (i) { g.fillStyle = '#ececef'; g.fillRect(P, top - 2, W - P * 2, 2) }
    const k = Math.round(nut(e.food, e.g).kcal ?? 0) + ' kcal';
    g.font = F(700, 38); const kw = g.measureText(k).width;
    g.fillStyle = '#111113'; g.textAlign = 'right'; g.fillText(k, W - P, top + 62); g.textAlign = 'left';
    g.font = F(600, 38); g.fillText(fit(e.food.name, W - P * 2 - kw - 40), P, top + 50);
    g.font = F(400, 30); g.fillStyle = '#74747a'; g.fillText(fit(fmtUnit(e), W - P * 2 - kw - 40), P, top + 90);
  });
  y += rows.length * RH;
  if (more) { g.font = F(500, 32); g.fillStyle = '#74747a'; g.fillText(`y ${nAl(more)} más`, P, y + 44); y += 70 }

  const T = sum(es); y += 40;
  rr(P / 2, y, W - P, 290, 36); g.fillStyle = '#111113'; g.fill();
  g.fillStyle = '#ffffffaa'; g.font = F(500, 32); g.fillText('Total', P + 8, y + 66);
  g.fillStyle = '#fff'; g.font = F(800, 96); g.fillText(Math.round(T.kcal), P + 4, y + 168);
  const kw = g.measureText(Math.round(T.kcal)).width; g.font = F(500, 40); g.fillText(' kcal', P + 4 + kw, y + 168);
  const mw = (W - P * 2 - 40) / 3;
  [['p', 'Proteínas', '#a78bfa'], ['c', 'Carbohidratos', '#fbbf24'], ['f', 'Grasas', '#60a5fa']].forEach(([key, n, col], i) => {
    const x = P + 8 + i * (mw + 12);
    g.fillStyle = col; rr(x, y + 200, 14, 14, 7); g.fill();
    g.fillStyle = '#ffffffaa'; g.font = F(500, 28); g.fillText(n, x + 26, y + 214);
    g.fillStyle = '#fff'; g.font = F(700, 38); g.fillText(Math.round(T[key]) + ' g', x, y + 262);
  });
  g.fillStyle = '#9a9aa0'; g.font = F(500, 28); g.textAlign = 'center';
  g.fillText('Registrado con CalCount · eamm-calcount.github.io', W / 2, H - 48);
  return new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('png')), 'image/png'));
}

// ---------- Abrir un enlace compartido (#m=...) ----------
function openShared() {
  let d = null;
  try { d = JSON.parse(b64d(location.hash.slice(3))) } catch {}
  history.replaceState(null, '', location.pathname + location.search);
  // Datos de fuera: se validan tipos y tamaños antes de usarlos.
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const num = v => typeof v === 'number' && isFinite(v) && v >= 0 ? v : null;
  const keys = Array.isArray(d?.k) ? d.k : KEYS;
  const items = (Array.isArray(d?.i) ? d.i : []).slice(0, 40).map(r => Array.isArray(r) && {
    g:Math.min(5000, num(r[2]) || 100), unit:str(r[3], 40) || null,
    food:{name:str(r[0], 120) || 'Alimento', brand:str(r[1], 80), src:'shared',
      units:(Array.isArray(r[4]) ? r[4] : []).filter(u => Array.isArray(u) && typeof u[0] === 'string' && num(u[1])).slice(0, 8).map(u => [u[0].slice(0, 40), u[1]]),
      per:Object.fromEntries(KEYS.map(k => { const j = keys.indexOf(k); return [k, j < 0 || !Array.isArray(r[5]) ? null : num(r[5][j])] }))}
  }).filter(x => x && x.food.per.kcal != null);
  if (!items.length) return toast('Ese enlace de comida no es válido');
  if (view.cur !== 'hoy') view('hoy');
  const T = sum(items);
  openForm('Comida compartida', `<p class="note">${esc(str(d.n, 40) || 'Comida')}${typeof d.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.d) ? ' · ' + esc(longDate(d.d)) : ''}</p>
    <div class="shl">${items.map(e => `<div><span><b>${esc(e.food.name)}</b><small>${esc(fmtUnit(e))}</small></span><span>${Math.round(nut(e.food, e.g).kcal)} kcal</span></div>`).join('')}</div>
    <p class="shtot"><b>${Math.round(T.kcal)} kcal</b> · P ${Math.round(T.p)} g · C ${Math.round(T.c)} g · G ${Math.round(T.f)} g</p>
    <label for="shm">Añadir a</label><select id="shm" name="m">${mealOpts(mealNow())}</select>
    <button class="btn full">Añadir a mi diario</button>`,
    fd => putEntries(items, fd.get('m'), n => `${nAl(n)} añadidos a ${mealName(fd.get('m'))}`));
}
