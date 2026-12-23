// Utilidades de interfaz y fechas (scripts clásicos: las constantes de nivel superior se comparten entre archivos).
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 2600) }

// ---------- Fechas (siempre hora local) ----------
const ymd = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d) };
const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d) };
function dayLabel(s) {
  const t = ymd(new Date());
  if (s === t) return 'Hoy';
  if (s === shift(t, -1)) return 'Ayer';
  if (s === shift(t, 1)) return 'Mañana';
  return parse(s).toLocaleDateString('es', {weekday:'short', day:'numeric', month:'short'});
}
