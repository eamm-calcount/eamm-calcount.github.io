// Red primero (para recibir actualizaciones) y caché si no hay conexión.
const V = 'calcount-v26';
const FILES = ['./', 'index.html', 'foods.js', 'foods-ciq.js', 'manifest.webmanifest', 'favicon.png', 'apple-touch-icon.png', 'logo-192.png', 'logo-512.png', 'css/app.css', 'css/splash.css', 'js/splash.js', 'js/ui.js', 'js/nutrition.js', 'js/store.js', 'js/app.js', 'js/progress.js', 'js/cam.js', 'js/photo.js', 'js/plan.js', 'js/recipe.js','js/onboarding.js', 'js/meal.js','fonts/outfit-latin.woff2','fonts/outfit-latin-ext.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return; // Open Food Facts va directo a la red
  // no-cache: pregunta siempre al servidor; sin esto el navegador mezcla archivos nuevos y viejos (GitHub da max-age=600).
  e.respondWith(fetch(u.href, {cache: 'no-cache'}).then(r => {
    if (!r.ok) return r;
    const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
