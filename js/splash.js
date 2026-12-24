// Pantalla de apertura. Se carga sin defer justo después de #splash.
// Monta las piezas repetidas (marcas del anillo, letras, palabras del lema, partículas, chispas),
// la quita al terminar y, con ?splash, muestra el botón "Repetir animación".
(function () {
  const sp = document.getElementById('splash');
  if (!sp) return;
  const test = /[?&]splash\b/.test(location.search);
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cs = getComputedStyle(sp);
  const sec = n => parseFloat(cs.getPropertyValue(n)) * 1000 || 0;
  const total = reduce ? 300 : sec('--t-out') + sec('--t-out-d');
  window.SPLASH_MS = total;
  const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);

  // 72 marcas alrededor del anillo (aparecen en círculo con --i); centro y radio en coordenadas del logo
  sp.querySelector('.sp-ticks').innerHTML = Array.from({length: 72}, (_, i) => {
    const a = i / 72 * 2 * Math.PI - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), big = i % 6 === 0, r1 = big ? 191 : 194, r2 = 200;
    return `<line${big ? ' class="big"' : ''} style="--i:${i}" x1="${(256 + c * r1).toFixed(1)}" y1="${(256 + s * r1).toFixed(1)}" x2="${(256 + c * r2).toFixed(1)}" y2="${(256 + s * r2).toFixed(1)}"/>`;
  }).join('');
  // largo real del contorno, para que el trazo de luz lo dibuje entero
  const mk = document.getElementById('spMk');
  if (mk.getTotalLength) sp.querySelector('.sp-line').style.setProperty('--len', Math.ceil(mk.getTotalLength()));

  // "CalCount": una letra por span, todas del mismo color
  const word = sp.querySelector('.sp-word');
  word.innerHTML = [...word.textContent].map((ch, i) => `<span class="sp-l" style="--i:${i}">${ch}</span>`).join('');

  // "MAKE IT BRAH": una palabra por bloque
  const bot = sp.querySelector('.sp-bot');
  bot.innerHTML = bot.textContent.trim().split(/\s+/).map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join('');

  if (!reduce) {
    // Partículas del impacto: salen del centro del logo hacia fuera del anillo
    sp.querySelector('.sp-burst').innerHTML = Array.from({length: 26}, (_, i) => {
      const a = (i / 26 + Math.random() * .03) * 2 * Math.PI, d = r(42, 72) / 100;
      return `<i style="--s:${r(3, 8)}px;--tx:calc(var(--sp-logo-w) * ${(Math.cos(a) * d).toFixed(3)});--ty:calc(var(--sp-logo-w) * ${(Math.sin(a) * d).toFixed(3)})"></i>`;
    }).join('');
    // Chispas que suben por el fondo
    sp.querySelector('.sp-sparks').innerHTML = Array.from({length: 18}, () =>
      `<i style="--x:${r(4, 96)}%;--s:${r(2, 5)}px;--d:${r(2.4, 4.2)}s;--w:${r(0, 2.2)}s;--dx:${r(-30, 30)}px"></i>`).join('');
  }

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
