// Progreso: peso con tendencia, IMC, medidas y % de grasa, gráficas de kcal y macros, puntuación, racha, insignias
// y ajuste automático de calorías. Datos: weights {fecha: kg}, meas {fecha: {waist, neck, hip, chest, arm, thigh}}.

const wList = () => Object.entries(weights).sort((a, b) => a[0] < b[0] ? -1 : 1);
// Tendencia: media de lo pesado en los 7 días hasta cada fecha (quita el ruido del agua y la sal).
const trendOf = list => list.map(([d]) => { const from = shift(d, -6), w = list.filter(([x]) => x >= from && x <= d).map(x => x[1]); return [d, w.reduce((a, b) => a + b, 0) / w.length] });
const fmtKg = v => v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('es') ;
const shortDate = d => parse(d).toLocaleDateString('es', {day:'numeric', month:'short'}).replace('.', '');

// Kcal quemadas con ejercicio en un día, y las que se suman al objetivo (si la persona lo eligió).
const burned = d => (exer[d] || []).reduce((a, x) => a + x.kcal, 0);
const bonus = d => profile?.addEx === false ? 0 : burned(d);
const dayScoreOf = d => (log[d] || []).length ? dayScore(sum(log[d]), goals(), goals().kcal + bonus(d), water[d] || 0, waterGoal()) : null;

// ---------- Insignias ----------
function stats() {
  const G = goals(), days = Object.keys(log).filter(d => log[d].length).sort();
  let best = 0, run = 0, prev = null, hit = 0, prot = 0, perfect = 0;
  for (const d of days) {
    run = prev && shift(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d;
    const t = sum(log[d]), tg = G.kcal + bonus(d);
    if (Math.abs(t.kcal - tg) <= tg * .1) hit++;
    if (t.p >= G.p * .9) prot++;
    if ((dayScoreOf(d) ?? 0) >= 90) perfect++;
  }
  const W = wList();
  return {days:days.length, best, hit, prot, perfect, waterDays:Object.values(water).filter(v => v >= waterGoal()).length,
    weighs:W.length, lost:W.length ? Math.max(0, W[0][1] - Math.min(...W.map(x => x[1]))) : 0,
    gained:W.length ? Math.max(0, Math.max(...W.map(x => x[1])) - W[0][1]) : 0,
    recipes:custom.filter(f => f.src === 'recipe').length, exDays:Object.keys(exer).filter(d => exer[d].length).length};
}
const BADGES = [
  ['🍽️', 'Primer paso', 'Registra tu primera comida', s => s.days >= 1],
  ['🔥', 'Calentando', '3 días seguidos registrando', s => s.best >= 3],
  ['⚡', 'Semana completa', '7 días seguidos', s => s.best >= 7],
  ['🏆', 'Imparable', '30 días seguidos', s => s.best >= 30],
  ['📅', 'Constancia', '50 días registrados', s => s.days >= 50],
  ['🎯', 'En el blanco', '7 días dentro de tus kcal (±10 %)', s => s.hit >= 7],
  ['💪', 'Proteína al día', '5 días cumpliendo la proteína', s => s.prot >= 5],
  ['💯', 'Día perfecto', 'Una puntuación de 90 o más', s => s.perfect >= 1],
  ['💧', 'Hidratado', 'Cumple tu agua un día', s => s.waterDays >= 1],
  ['🌊', 'Como pez en el agua', 'Cumple tu agua 7 días', s => s.waterDays >= 7],
  ['⚖️', 'Primera pesada', 'Registra tu peso', s => s.weighs >= 1],
  ['📉', 'Primer kilo', 'Baja 1 kg desde tu primer registro', s => s.lost >= 1],
  ['🥇', 'Cinco fuera', 'Baja 5 kg', s => s.lost >= 5],
  ['📈', 'Creciendo', 'Sube 1 kg (si buscas ganar músculo)', s => profile?.goal === 'ganar' && s.gained >= 1],
  ['👨‍🍳', 'Chef', 'Crea tu primera receta', s => s.recipes >= 1],
  ['🏃', 'En movimiento', 'Registra ejercicio 5 días', s => s.exDays >= 5],
];
// Avisa una vez por cada insignia nueva. Las ya vistas se guardan en localStorage (no son datos de la persona).
function checkBadges() {
  if (!ready) return;
  const seen = JSON.parse(localStorage.getItem('cc_badges') || 'null'), s = stats(), got = BADGES.filter(b => b[3](s)).map(b => b[1]);
  if (seen == null) { localStorage.setItem('cc_badges', JSON.stringify(got)); return } // primera vez: no felicitar por lo antiguo
  const fresh = BADGES.find(b => got.includes(b[1]) && !seen.includes(b[1]));
  if (!fresh) return;
  localStorage.setItem('cc_badges', JSON.stringify(got));
  setTimeout(() => { toast(`${fresh[0]} Insignia nueva: ${fresh[1]}`); confetti() }, 400);
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = document.createElement('div'); c.className = 'confetti'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = Array.from({length:40}, (_, i) => `<i style="--x:${Math.random() * 100}vw;--d:${(.9 + Math.random() * 1.2).toFixed(2)}s;--r:${Math.random() * 720 - 360}deg;--c:${['var(--acc)', '#fff', '#ffb4b7', 'var(--c)'][i % 4]}"></i>`).join('');
  document.body.append(c); setTimeout(() => c.remove(), 2600);
}

// ---------- Gráficas (SVG a mano) ----------
function lineChart(pts, tr, target) {
  const Wd = 340, H = 160, pl = 34, pr = 10, pt = 12, pb = 24;
  const xs = pts.map(p => parse(p[0]).getTime()), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = pts.map(p => p[1]).concat(target ? [target] : []);
  const y0 = Math.floor(Math.min(...ys) - .5), y1 = Math.ceil(Math.max(...ys) + .5);
  const X = d => pl + (parse(d).getTime() - x0) / (x1 - x0 || 1) * (Wd - pl - pr), Y = v => pt + (y1 - v) / (y1 - y0 || 1) * (H - pt - pb);
  const path = a => a.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  const ticks = [y0, (y0 + y1) / 2, y1];
  const area = path(tr) + `L${X(tr.at(-1)[0]).toFixed(1)} ${H - pb}L${X(tr[0][0]).toFixed(1)} ${H - pb}Z`;
  return `<svg class="chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Gráfica de peso">
    <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".28"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map(t => `<line class="gl" x1="${pl}" x2="${Wd - pr}" y1="${Y(t)}" y2="${Y(t)}"/><text class="ax" x="${pl - 6}" y="${Y(t) + 4}" text-anchor="end">${fmtKg(t)}</text>`).join('')}
    ${target ? `<line class="tg" x1="${pl}" x2="${Wd - pr}" y1="${Y(target)}" y2="${Y(target)}"/><text class="ax tgl" x="${Wd - pr}" y="${Y(target) - 5}" text-anchor="end">Meta ${fmtKg(target)}</text>` : ''}
    <path class="ar" d="${area}"/>
    <path class="tr" d="${path(tr)}"/>
    ${pts.map(p => `<circle class="pt" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3"/>`).join('')}
    <text class="ax" x="${pl}" y="${H - 6}">${shortDate(pts[0][0])}</text><text class="ax" x="${Wd - pr}" y="${H - 6}" text-anchor="end">${shortDate(pts.at(-1)[0])}</text>
  </svg>`;
}
function barChart(days, goal) {
  const Wd = 340, H = 160, pl = 34, pr = 6, pt = 12, pb = 22, n = days.length;
  const max = Math.max(goal * 1.25, ...days.map(d => d[1])), Y = v => pt + (1 - v / max) * (H - pt - pb);
  const slot = (Wd - pl - pr) / n, bw = Math.max(3, slot * (n > 10 ? .62 : .5));
  const bars = days.map(([d, v], i) => {
    const x = pl + i * slot + (slot - bw) / 2, y = Y(v), cls = !v ? '' : Math.abs(v - goal) <= goal * .1 ? 'hit' : v > goal ? 'over' : 'under';
    const lb = n <= 7 ? 'LMXJVSD'[(parse(d).getDay() + 6) % 7] : (i % 5 === 0 || i === n - 1) ? parse(d).getDate() : '';
    return `<rect class="b ${cls}" x="${x.toFixed(1)}" y="${v ? y.toFixed(1) : H - pb - 2}" width="${bw.toFixed(1)}" height="${v ? (H - pb - y).toFixed(1) : 2}" rx="${Math.min(6, bw / 2).toFixed(1)}"><title>${shortDate(d)}: ${Math.round(v)} kcal</title></rect>
      ${lb !== '' ? `<text class="ax" x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${lb}</text>` : ''}`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Calorías por día">
    <line class="gl" x1="${pl}" x2="${Wd - pr}" y1="${Y(0)}" y2="${Y(0)}"/>
    <line class="tg" x1="${pl}" x2="${Wd - pr}" y1="${Y(goal)}" y2="${Y(goal)}"/><text class="ax" x="${pl - 6}" y="${Y(goal) + 4}" text-anchor="end">${goal}</text>
    ${bars}</svg>`;
}

// ---------- Pantalla ----------
let wRange = 90, kRange = 7;
function renderProgress() {
  const p = profile || {}, G = goals(), today = ymd(new Date()), W = wList(), s = stats();
  const cur = W.at(-1)?.[1] ?? p.w, start = W[0]?.[1] ?? p.w, tgt = p.goal !== 'mantener' ? p.target : null;
  const shownW = wRange ? W.filter(([d]) => d >= shift(today, -wRange)) : W, tr = trendOf(W).filter(([d]) => shownW.some(x => x[0] === d));
  const bmi = cur && p.h ? cur / (p.h / 100) ** 2 : null;
  const bmiCat = !bmi ? '' : bmi < 18.5 ? 'Bajo peso' : bmi < 25 ? 'Saludable' : bmi < 30 ? 'Sobrepeso' : 'Obesidad';
  // Ritmo real: cambio de la tendencia en los últimos ~14 días, en kg por semana.
  const T = trendOf(W), old = T.filter(([d]) => d <= shift(today, -10)).at(-1), rate = old && T.length ? (T.at(-1)[1] - old[1]) / ((parse(T.at(-1)[0]) - parse(old[0])) / 864e5) * 7 : null;
  const goalPct = tgt && start !== tgt ? Math.max(0, Math.min(1, (start - cur) / (start - tgt))) : null;

  // Kcal por día (la semana actual de lunes a domingo, o los últimos 30 días).
  const days = kRange === 7 ? Array.from({length:7}, (_, i) => shift(monday(today), i)) : Array.from({length:30}, (_, i) => shift(today, i - 29));
  const kd = days.map(d => [d, dayKcal(d)]), logged = days.filter(d => (log[d] || []).length);
  const avg = k => logged.length ? logged.reduce((a, d) => a + sum(log[d])[k], 0) / logged.length : 0;
  const scores = days.map(dayScoreOf).filter(x => x != null), wScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const adj = adaptive();
  const M = Object.entries(meas).sort((a, b) => a[0] < b[0] ? -1 : 1), lm = M.at(-1)?.[1], bf = lm && navyBF(p.sex, p.h, lm.waist, lm.neck, lm.hip);
  const got = BADGES.filter(b => b[3](s));

  $('#progBody').innerHTML = `
  <section class="card score">
    <div class="ringbox" id="scRing"></div>
    <div><small>Puntuación ${kRange === 7 ? 'de la semana' : 'de 30 días'}</small><b class="num">${wScore ?? '–'}<span>/100</span></b>
      <p class="note">${wScore == null ? 'Registra comidas para ver tu nota.' : wScore >= 80 ? 'Muy bien: sigue así.' : wScore >= 60 ? 'Vas bien. Revisa la proteína y el agua.' : 'Hay margen: acércate a tus kcal y bebe agua.'}</p></div>
    <div class="strk"><b class="num">🔥 ${streak()}</b><small>racha</small></div>
  </section>

  <section class="card">
    <div class="ch"><h2>Peso</h2><button class="btn sm" id="wAdd" type="button">Registrar peso</button></div>
    <div class="wstats">
      <div><b class="num">${fmtKg(cur)}<span> kg</span></b><small>Actual</small></div>
      <div><b class="num">${W.length > 1 ? (cur - start > 0 ? '+' : '') + fmtKg(cur - start) : '–'}<span> kg</span></b><small>Desde el inicio</small></div>
      <div><b class="num">${rate == null ? '–' : (rate > 0 ? '+' : '') + fmtKg(rate)}<span> kg/sem</span></b><small>Ritmo real</small></div>
    </div>
    ${goalPct != null ? `<div class="gbar"><div class="bl"><span>${fmtKg(start)} kg</span><span>${Math.round(goalPct * 100)} % · meta ${fmtKg(tgt)} kg</span></div><div class="track"><i style="width:${goalPct * 100}%"></i></div></div>` : ''}
    <div class="chips sm2" id="wRange">${[[30, '1 mes'], [90, '3 meses'], [180, '6 meses'], [0, 'Todo']].map(([v, n]) => `<button data-r="${v}" aria-selected="${v === wRange}">${n}</button>`).join('')}</div>
    ${shownW.length > 1 ? lineChart(shownW, tr, tgt) : '<p class="note pad">Pésate al menos dos días para ver la gráfica. La línea roja es tu tendencia (media de 7 días): fíate de ella, no del día a día.</p>'}
    ${W.length ? `<details class="hist"><summary>Historial (${W.length})</summary>${W.slice().reverse().slice(0, 60).map(([d, v]) => `<div class="hrow"><span>${esc(longDate(d))}</span><b>${fmtKg(v)} kg</b><button class="icon" data-wdel="${d}" aria-label="Borrar ${esc(longDate(d))}"><svg class="ic s"><use href="#i-x"/></svg></button></div>`).join('')}</details>` : ''}
  </section>

  ${adj ? `<section class="card adapt"><h2>Ajuste automático</h2>
    <p class="note">Con lo que has comido y cómo ha cambiado tu peso en ${adj.span} días, tu gasto real es de unas <b>${adj.real} kcal</b> (el cálculo inicial decía ${G.tdee}).</p>
    <p style="margin-top:8px">Objetivo recomendado: <b class="num">${adj.sug} kcal</b> <span class="mut">(ahora ${G.kcal})</span></p>
    <button class="btn sm" id="adjOk" type="button" style="margin-top:12px">Usar ${adj.sug} kcal</button></section>` : ''}

  <section class="card">
    <div class="ch"><h2>Calorías</h2><div class="seg mini" id="kRange">${[[7, 'Semana'], [30, '30 días']].map(([v, n]) => `<button type="button" data-k="${v}" aria-checked="${v === kRange}">${n}</button>`).join('')}</div></div>
    ${barChart(kd, G.kcal)}
    <div class="leg"><span><i class="hit"></i>En tu rango</span><span><i class="under"></i>Por debajo</span><span><i class="over"></i>Por encima</span></div>
    <div class="avgs">
      <div><b class="num">${Math.round(avg('kcal'))}</b><small>kcal de media</small></div>
      ${MAC.map(([k, n]) => `<div><b class="num">${Math.round(avg(k))}<span>/${G[k]} g</span></b><small>${n}</small></div>`).join('')}
    </div>
    <p class="note" style="margin-top:8px">Medias de los ${logged.length} días con comidas registradas.</p>
  </section>

  <section class="card">
    <div class="ch"><h2>Cuerpo</h2><button class="btn sm" id="mAdd" type="button">Añadir medidas</button></div>
    <div class="wstats">
      <div><b class="num">${bmi ? fmtKg(bmi) : '–'}</b><small>IMC${bmiCat ? ' · ' + bmiCat : ''}</small></div>
      <div><b class="num">${bf ? fmtKg(bf) + '<span> %</span>' : '–'}</b><small>% de grasa</small></div>
      <div><b class="num">${lm?.waist ? fmtKg(lm.waist) + '<span> cm</span>' : '–'}</b><small>Cintura</small></div>
    </div>
    ${lm ? `<div class="kv" style="margin-top:10px">${MEAS.filter(([k]) => lm[k]).map(([k, n]) => { const pv = M.slice(0, -1).reverse().find(([, x]) => x[k])?.[1][k], dv = pv ? lm[k] - pv : 0;
      return `<div><span>${n}</span><b>${fmtKg(lm[k])} cm${dv ? ` <small class="${dv < 0 ? 'dn' : 'up'}">${dv > 0 ? '+' : ''}${fmtKg(dv)}</small>` : ''}</b></div>` }).join('')}</div>
      <p class="note" style="margin-top:6px">Última: ${esc(longDate(M.at(-1)[0]))}. % de grasa con la fórmula de la Marina de EE. UU. (cintura, cuello${p.sex === 'f' ? ' y cadera' : ''}).</p>`
    : '<p class="note" style="margin-top:10px">Mide cintura y cuello (y cadera si eres mujer) para calcular tu % de grasa.</p>'}
  </section>

  <section class="card">
    <div class="ch"><h2>Insignias</h2><span class="mut">${got.length} / ${BADGES.length}</span></div>
    <div class="badges">${BADGES.map(b => { const on = got.includes(b); return `<div class="bd${on ? ' on' : ''}" title="${esc(b[2])}"><span>${b[0]}</span><b>${esc(b[1])}</b><small>${esc(b[2])}</small></div>` }).join('')}</div>
    <p class="note" style="margin-top:10px">Mejor racha: ${s.best} ${s.best === 1 ? 'día' : 'días'} · ${s.days} días registrados</p>
  </section>`;
  ring($('#scRing'), (wScore ?? 0) / 100, 64, 8);
}

// ---------- Ajuste automático (como el "ajuste dinámico" de Fitia, pero con tus datos reales) ----------
// Gasto real = media de kcal comidas − (cambio de peso de la tendencia × 7700 / días). Pide 14+ días con 10+ registrados y 2+ pesadas.
function adaptive() {
  const p = profile; if (!p) return null;
  const today = ymd(new Date()), from = shift(today, -28), T = trendOf(wList()).filter(([d]) => d >= from);
  if (T.length < 2) return null;
  const span = Math.round((parse(T.at(-1)[0]) - parse(T[0][0])) / 864e5);
  const ds = Object.keys(log).filter(d => d >= T[0][0] && d <= T.at(-1)[0] && log[d].length);
  if (span < 14 || ds.length < 10) return null;
  const avgK = ds.reduce((a, d) => a + sum(log[d]).kcal, 0) / ds.length;
  const real = adaptTDEE(avgK, T.at(-1)[1] - T[0][1], span), G = goals();
  const delta = p.goal === 'mantener' ? 0 : (p.rate || .5) * 7700 / 7 * (p.goal === 'perder' ? -1 : 1);
  const sug = Math.round(Math.max(G.bmr, real + delta) / 10) * 10;
  return Math.abs(sug - G.kcal) >= 100 ? {real:Math.round(real), sug, span} : null;
}

// ---------- Formularios ----------
function openWeight(d = ymd(new Date())) {
  const last = wList().at(-1)?.[1] ?? profile?.w ?? '';
  openForm('Registrar peso', `<div class="grid2"><div><label for="fw">Peso (kg)</label><input id="fw" name="kg" type="number" inputmode="decimal" step="0.1" min="25" max="350" value="${weights[d] ?? last}" required></div>
    <div><label for="fd">Fecha</label><input id="fd" name="d" type="date" value="${d}" max="${ymd(new Date())}" required></div></div>
    <p class="note" style="margin-top:10px">Pésate a la misma hora, mejor por la mañana y antes de comer. El peso sube y baja cada día: CalCount usa la media de 7 días.</p>
    <button class="btn full">Guardar</button>`, f => {
    const kg = parseFloat(f.get('kg')), dd = f.get('d');
    if (!(kg > 25 && kg < 350) || !dd) { toast('Revisa el peso'); return false }
    weights[dd] = Math.round(kg * 10) / 10; save('weights', weights);
    // El peso más reciente pasa a ser el del perfil: los objetivos se recalculan con él.
    if (profile && wList().at(-1)[0] === dd) { profile = {...profile, w:weights[dd]}; save('profile', profile) }
    buzz(); toast('Peso guardado'); renderProgress(); checkBadges();
  });
}
const MEAS = [['waist', 'Cintura'], ['neck', 'Cuello'], ['hip', 'Cadera'], ['chest', 'Pecho'], ['arm', 'Brazo'], ['thigh', 'Muslo']];
function openMeas() {
  const last = Object.entries(meas).sort((a, b) => a[0] < b[0] ? -1 : 1).at(-1)?.[1] || {};
  openForm('Medidas (cm)', `<div class="grid2">${MEAS.map(([k, n]) => `<div><label for="m-${k}">${n}${k === 'hip' && profile?.sex === 'f' ? ' *' : k === 'waist' || k === 'neck' ? ' *' : ''}</label>
    <input id="m-${k}" name="${k}" type="number" inputmode="decimal" step="0.1" min="10" max="250" placeholder="${last[k] ?? ''}"></div>`).join('')}</div>
    <p class="note" style="margin-top:10px">* Para el % de grasa. Cintura a la altura del ombligo, cuello bajo la nuez${profile?.sex === 'f' ? ', cadera en la parte más ancha' : ''}. Cinta recta y sin apretar.</p>
    <button class="btn full">Guardar</button>`, f => {
    const m = {}; for (const [k] of MEAS) { const v = parseFloat(f.get(k)); if (v > 0) m[k] = v }
    if (!Object.keys(m).length) { toast('Escribe al menos una medida'); return false }
    const d = ymd(new Date()); meas[d] = {...meas[d], ...m}; save('meas', meas); toast('Medidas guardadas'); renderProgress();
  });
}
$('#progBody').onclick = e => {
  const t = e.target;
  if (t.closest('#wAdd')) openWeight();
  else if (t.closest('#mAdd')) openMeas();
  else if (t.closest('[data-r]')) { wRange = +t.closest('[data-r]').dataset.r; renderProgress() }
  else if (t.closest('[data-k]')) { kRange = +t.closest('[data-k]').dataset.k; renderProgress() }
  else if (t.closest('[data-wdel]')) {
    const d = t.closest('[data-wdel]').dataset.wdel, v = weights[d]; delete weights[d]; save('weights', weights); renderProgress();
    toast('Peso borrado', () => { weights[d] = v; save('weights', weights); renderProgress() });
  } else if (t.closest('#adjOk')) {
    const a = adaptive(); if (!a) return;
    profile = {...profile, ov:{...profile.ov, kcal:a.sug}}; save('profile', profile); toast(`Objetivo: ${a.sug} kcal`); renderProgress();
  }
};
