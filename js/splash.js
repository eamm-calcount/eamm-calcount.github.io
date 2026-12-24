// Pantalla de apertura. Se carga sin defer justo después de #splash.
// Calcula hacia dónde va la C del icono (la primera letra de "CalCount"),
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

  // Lleva la C del icono al sitio y tamaño de la "C" de texto (posiciones de layout, sin transformaciones).
  const CAP = 0.72;      // altura de la C de Outfit respecto al tamaño de letra
  const C_GLYPH = 0.929; // la C sin su anillo rojo ocupa el 92,9 % de img/splash-c.png
  function fit() {
    const c = sp.querySelector('.sp-c'), fig = c.parentElement;
    const word = sp.querySelector('.sp-word'), g = sp.querySelector('.sp-c0');
    const fromX = fig.offsetLeft - fig.offsetWidth / 2 + c.offsetLeft + c.offsetWidth / 2;
    const fromY = fig.offsetTop - fig.offsetHeight / 2 + c.offsetTop + c.offsetHeight / 2;
    const fs = parseFloat(getComputedStyle(word).fontSize);
    const toX = word.offsetLeft - word.offsetWidth / 2 + g.offsetLeft + g.offsetWidth / 2;
    // centro de la mayúscula = línea base − media altura de mayúscula; un inline-block de alto 0 marca la línea base
    const m = document.createElement('i');
    m.style.cssText = 'display:inline-block;width:0;height:0';
    word.appendChild(m);
    const base = word.offsetTop - word.offsetHeight / 2 + m.offsetTop;
    m.remove();
    const toY = base - fs * CAP / 2;
    sp.style.setProperty('--sp-cx', (toX - fromX).toFixed(1) + 'px');
    sp.style.setProperty('--sp-cy', (toY - fromY).toFixed(1) + 'px');
    const rest = sp.querySelector('.sp-rest'), restL = word.offsetLeft - word.offsetWidth / 2 + rest.offsetLeft;
    const cRight = fromX + c.offsetWidth * C_GLYPH / 2; // borde derecho de la C al empezar
    sp.style.setProperty('--sp-rf', Math.min(100, Math.max(0, (cRight - restL) / rest.offsetWidth * 100)).toFixed(1) + '%');
    sp.style.setProperty('--sp-cs', (fs * CAP / (c.offsetHeight * C_GLYPH)).toFixed(3));
  }
  fit();
  if (document.fonts) document.fonts.load('800 40px Outfit').then(fit, () => {});

  if (!test) { setTimeout(() => sp.remove(), total); return; }

  const b = document.createElement('button');
  b.id = 'spReplay'; b.type = 'button'; b.textContent = 'Repetir animación';
  b.onclick = () => { fit(); sp.getAnimations({subtree: true}).forEach(a => { a.cancel(); a.play(); }); };
  document.body.appendChild(b);
  // ?splash=1.3 congela la animación en ese segundo, para ajustar posiciones
  const at = parseFloat(new URLSearchParams(location.search).get('splash'));
  if (at >= 0) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fit();
    sp.getAnimations({subtree: true}).forEach(a => { a.pause(); a.currentTime = at * 1000; }); });
})();
