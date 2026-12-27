// Almacenamiento: IndexedDB (base "calcount", almacenes "kv" y "photos").
// La primera vez copia los datos antiguos de localStorage (claves mn_*), sin borrarlos.
// shortcut: cada guardado se copia también en localStorage para poder volver a la versión anterior sin perder nada; quitarlo cuando los datos pasen de ~4 MB o lleguen las fotos.
const Store = (() => {
  const OLD = ['profile', 'log', 'custom', 'recent', 'water', 'favs', 'weights', 'meas', 'exer', 'plan'];
  const lsGet = k => { try { return JSON.parse(localStorage.getItem('mn_' + k)) } catch { return null } };
  const lsSet = (k, v) => { try { localStorage.setItem('mn_' + k, JSON.stringify(v)) } catch {} };
  let db = null;

  const req = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) });
  const tx = (mode, fn) => new Promise((ok, ko) => {
    const t = db.transaction('kv', mode), out = fn(t.objectStore('kv'));
    t.oncomplete = () => ok(out && out.result); t.onerror = t.onabort = () => ko(t.error);
  });

  async function open() {
    const r = indexedDB.open('calcount', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos') };
    return req(r);
  }

  // Devuelve {profile, log, custom, recent, ...} ya cargado en memoria.
  async function init() {
    navigator.storage?.persist?.().catch(() => {}); // pide a Chrome que no borre los datos por falta de espacio
    try { db = await open() } catch { db = null }
    if (!db) { // sin IndexedDB: sigue como antes, solo con localStorage
      return Object.fromEntries(OLD.map(k => [k, lsGet(k)]));
    }
    const data = {};
    try {
      await tx('readonly', s => {
        const c = s.openCursor();
        c.onsuccess = () => { const x = c.result; if (x) { data[x.key] = x.value; x.continue() } };
      });
    } catch { db = null; return Object.fromEntries(OLD.map(k => [k, lsGet(k)])) } // IndexedDB roto: arranca con la copia de localStorage
    if (!data._migrated) {
      for (const k of OLD) { const v = lsGet(k); if (v != null) data[k] = v }
      data._migrated = new Date().toISOString();
      await tx('readwrite', s => { for (const k in data) s.put(data[k], k) });
    }
    return data;
  }

  let busy = Promise.resolve();
  function set(k, v) {
    if (OLD.includes(k)) lsSet(k, v);
    if (!db) return busy;
    return busy = busy.then(() => tx('readwrite', s => s.put(v, k))).catch(() => toast('No se pudo guardar en el móvil'));
  }
  // Espera a que acaben los guardados pendientes (antes de recargar por una actualización).
  const flush = () => busy;

  return {init, set, flush};
})();
