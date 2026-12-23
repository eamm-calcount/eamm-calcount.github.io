// Utilidades de interfaz y fechas (scripts clásicos: las constantes de nivel superior se comparten entre archivos).
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Aviso abajo; con undo muestra el botón "Deshacer" (5 s para pulsarlo).
let toastT;
function toast(t, undo) {
  const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>` + (undo ? '<button type="button">Deshacer</button>' : ''); e.hidden = false;
  if (undo) e.querySelector('button').onclick = () => { e.hidden = true; undo() };
  clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, undo ? 5000 : 2600);
}

// Anillo SVG: se crea una vez y luego solo cambia el trazo, para que la transición CSS lo anime.
function ring(box, pct, size, w, inner = '') {
  let fg = box.querySelector('.fg');
  if (!fg) {
    const r = (size - w) / 2;
    box.innerHTML = `<svg class="rg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle class="bgc" cx="${size/2}" cy="${size/2}" r="${r}" stroke-width="${w}"/>
      <circle class="fg" cx="${size/2}" cy="${size/2}" r="${r}" stroke-width="${w}" pathLength="100" stroke-dashoffset="100"/></svg>${inner}`;
    fg = box.querySelector('.fg'); fg.getBoundingClientRect(); // fuerza el estado inicial antes de animar
  }
  fg.style.strokeDashoffset = 100 - Math.max(0, Math.min(1, pct)) * 100;
}
const buzz = () => navigator.vibrate?.(12);

// ---------- Fechas (siempre hora local) ----------
const ymd = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d) };
const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d) };
function dayLabel(s) {
  const t = ymd(new Date());
  if (s === t) return 'Hoy';
  if (s === shift(t, -1)) return 'Ayer';
  if (s === shift(t, 1)) return 'Mañana';
  return cap(parse(s).toLocaleDateString('es', {weekday:'long'}));
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const longDate = s => parse(s).toLocaleDateString('es', {day:'numeric', month:'long', year:'numeric'});
// Lunes de la semana de s.
const monday = s => shift(s, -((parse(s).getDay() + 6) % 7));
