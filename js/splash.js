// Pantalla de apertura. Se carga sin defer justo después de #splash.
// Parte "CalCount" en letras, crea las chispas, la quita al terminar y, con ?splash, muestra el botón "Repetir animación".
(function () {
  const sp = document.getElementById('splash');
  if (!sp) return;
  const test = /[?&]splash\b/.test(location.search);
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cs = getComputedStyle(sp);
  const sec = n => parseFloat(cs.getPropertyValue(n)) * 1000 || 0;
  const total = reduce ? 300 : sec('--t-out') + sec('--t-out-d');
  window.SPLASH_MS = total;

  // Una letra por span: todas entran escalonadas (--i), del mismo color
  const word = sp.querySelector('.sp-word');
  word.innerHTML = [...word.textContent].map((ch, i) => `<span class="sp-l" style="--i:${i}">${ch}</span>`).join('');

  // Chispas que suben: posición, tamaño, duración y retraso al azar
  if (!reduce) sp.querySelector('.sp-sparks').innerHTML = Array.from({length: 16}, () => {
    const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
    return `<i style="--x:${r(5, 95)}%;--s:${r(2, 5)}px;--d:${r(2.4, 4.2)}s;--w:${r(0, 2.2)}s;--dx:${r(-30, 30)}px"></i>`;
  }).join('');

  if (!test) { setTimeout(() => sp.remove(), total); return; }

  const b = document.createElement('button');
  b.id = 'spReplay'; b.type = 'button'; b.textContent = 'Repetir animación';
  b.onclick = () => { sp.getAnimations({subtree: true}).forEach(a => { a.cancel(); a.play(); }); };
  document.body.appendChild(b);
  // ?splash=1.3 congela la animación en ese segundo, para ajustar posiciones
  const at = parseFloat(new URLSearchParams(location.search).get('splash'));
  if (at >= 0) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    sp.getAnimations({subtree: true}).forEach(a => { a.pause(); a.currentTime = at * 1000; }); });
})();
