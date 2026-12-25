'use strict';
// Cámara propia a pantalla completa (como Fitia): varios pasos, confirmar o repetir cada foto, sin salir de la app.
// camShoot({kicker, total, steps:[{label, title, sub, confirm, max, q, optional}]}) -> Promise<[dataUrl|null…] | null si se cancela>
// El diálogo queda abierto al terminar: el que llama usa camReading() mientras procesa y camClose() al acabar.
const cam = {stream:null, track:null, torch:false, steps:[], i:0, shots:[], shot:null, done:null, total:0};

function camEl() {
  if ($('#cam')) return $('#cam');
  document.body.insertAdjacentHTML('beforeend', `<dialog id="cam" class="camd" aria-label="Cámara"><div class="cmw">
    <header class="cmh"><button type="button" class="cmi" id="camBack" aria-label="Atrás"><svg class="ic"><use href="#i-left"/></svg></button>
      <div class="cmt"><small id="camKick"></small><b id="camStep"></b></div><span class="cmn" id="camN"></span></header>
    <div class="cmbar" id="camBar"></div>
    <div class="cmv" id="camView"><video id="camVid" playsinline muted></video><img id="camImg" alt="" hidden>
      <div class="cmfr" aria-hidden="true"><i></i><i></i><i></i><i></i></div><i class="cmscan" aria-hidden="true"></i>
      <p class="cmerr" id="camErr" hidden></p></div>
    <div class="cmtx" aria-live="polite"><b id="camT"></b><small id="camS"></small></div>
    <div class="cmctl" id="camCtl"><button type="button" class="cmi" id="camTorch" aria-label="Linterna" aria-pressed="false"><svg class="ic"><use href="#i-bolt"/></svg></button>
      <button type="button" class="cmshut" id="camShut" aria-label="Hacer foto"><i></i></button>
      <button type="button" class="cmi" id="camGal" aria-label="Elegir de la galería"><svg class="ic"><use href="#i-image"/></svg></button></div>
    <div class="cmok" id="camOk" hidden><button type="button" class="btn full" id="camUse"><svg class="ic s"><use href="#i-check"/></svg> Usar foto</button>
      <button type="button" class="cmredo" id="camRedo"><svg class="ic s"><use href="#i-swap"/></svg> Volver a tomar foto</button></div>
    <button type="button" class="cmskip" id="camSkip" hidden>Omitir este paso</button>
    <input type="file" id="camFile" accept="image/*" hidden></div></dialog>`);
  const d = $('#cam');
  d.addEventListener('cancel', e => { e.preventDefault(); camBack() });
  $('#camBack').onclick = camBack;
  $('#camShut').onclick = camSnap;
  $('#camGal').onclick = () => { const f = $('#camFile'); f.removeAttribute('capture'); f.click() };
  $('#camFile').onchange = camFromFile;
  $('#camUse').onclick = camUse;
  $('#camRedo').onclick = () => { cam.shot = null; camPaint() };
  $('#camSkip').onclick = () => { cam.shot = null; camNext(null) };
  $('#camTorch').onclick = async () => {
    try { cam.torch = !cam.torch; await cam.track.applyConstraints({advanced:[{torch:cam.torch}]}) }
    catch { cam.torch = false; toast('Linterna no disponible') }
    $('#camTorch').setAttribute('aria-pressed', cam.torch); $('#camTorch').classList.toggle('on', cam.torch);
  };
  return d;
}

function camShoot(o) {
  const d = camEl();
  Object.assign(cam, {steps:o.steps, i:0, shots:[], shot:null, total:o.total || o.steps.length});
  $('#camKick').textContent = o.kicker || '';
  d.classList.remove('busy');
  if (!d.open) d.showModal();
  camPaint(); camStart();
  return new Promise(ok => { cam.done = ok });
}

async function camStart() {
  if (cam.stream) return;
  $('#camErr').hidden = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw {name:'NoCam'};
    // Alta resolución: las letras pequeñas de la tabla necesitan píxeles
    cam.stream = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:'environment'}, width:{ideal:2560}, height:{ideal:1440}}});
    if (!$('#cam').open) return camStop();
    cam.track = cam.stream.getVideoTracks()[0];
    const cap = cam.track.getCapabilities?.() || {};
    if (cap.focusMode?.includes('continuous')) cam.track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(() => {});
    $('#camTorch').hidden = !cap.torch;
    const v = $('#camVid'); v.srcObject = cam.stream; await v.play().catch(() => {});
  } catch (e) {
    camStop();
    // Sin cámara en vivo: el botón grande abre la cámara del sistema
    $('#camErr').textContent = e?.name === 'NotAllowedError' ? 'Sin permiso de cámara. Pulsa el botón para hacer la foto con la cámara del móvil, o actívalo en los ajustes del navegador.'
      : 'No se pudo abrir la cámara aquí. Pulsa el botón para hacer la foto con la cámara del móvil.';
    $('#camErr').hidden = false; $('#camTorch').hidden = true;
  }
}
function camStop() {
  cam.stream?.getTracks().forEach(t => t.stop());
  cam.stream = null; cam.track = null; cam.torch = false;
  const v = $('#camVid'); if (v) v.srcObject = null;
  $('#camTorch')?.classList.remove('on');
}

function camPaint() {
  const s = cam.steps[cam.i], conf = !!cam.shot;
  $('#camStep').textContent = s.label;
  $('#camN').textContent = `${cam.i + 1}/${cam.total}`;
  $('#camBar').innerHTML = Array.from({length:cam.total}, (_, k) => `<i class="${k <= cam.i ? 'on' : ''}"></i>`).join('');
  $('#camT').textContent = conf ? s.confirm : s.title;
  $('#camS').textContent = conf ? 'Comprueba que se lee bien antes de seguir' : s.sub;
  $('#camImg').hidden = !conf; if (conf) $('#camImg').src = cam.shot;
  $('#camVid').hidden = conf;
  $('#camView').classList.toggle('conf', conf);
  $('#camCtl').hidden = conf; $('#camOk').hidden = !conf;
  $('#camSkip').hidden = conf || !s.optional;
}

// Foto del vídeo recortada a lo que se ve en pantalla (object-fit: cover).
function camSnap() {
  const v = $('#camVid');
  if (!cam.stream || !v.videoWidth) { const f = $('#camFile'); f.setAttribute('capture', 'environment'); return f.click() }
  const s = cam.steps[cam.i], vw = v.videoWidth, vh = v.videoHeight, ew = v.clientWidth, eh = v.clientHeight;
  const k = Math.max(ew / vw, eh / vh), sw = ew / k, sh = eh / k;
  const sc = Math.min(1, (s.max || 1600) / Math.max(sw, sh)), c = document.createElement('canvas');
  c.width = Math.round(sw * sc); c.height = Math.round(sh * sc);
  c.getContext('2d').drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  cam.shot = c.toDataURL('image/jpeg', s.q || .88);
  navigator.vibrate?.(30);
  $('#camView').classList.remove('flash'); void $('#camView').offsetWidth; $('#camView').classList.add('flash');
  camPaint();
}
async function camFromFile(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const s = cam.steps[cam.i];
  try { cam.shot = await shrink(f, s.max || 1600, s.q || .88) } catch { return toast('No se pudo abrir la foto') }
  camPaint();
}
function camUse() { const x = cam.shot; cam.shot = null; camNext(x) }
function camNext(x) {
  cam.shots[cam.i] = x;
  if (cam.i < cam.steps.length - 1) { cam.i++; return camPaint() }
  camStop();
  const ok = cam.done; cam.done = null; ok?.(cam.shots.slice());
}
function camBack() {
  if ($('#cam').classList.contains('busy')) return;
  if (cam.shot) { cam.shot = null; return camPaint() }
  if (cam.i > 0) { cam.i--; return camPaint() }
  camClose(); const ok = cam.done; cam.done = null; ok?.(null);
}
// Paso final "leyendo": muestra la última foto con la línea de escaneo.
function camReading(label, title, sub, img) {
  const d = $('#cam'); if (!d?.open) return;
  d.classList.add('busy');
  $('#camStep').textContent = label; $('#camN').textContent = `${cam.total}/${cam.total}`;
  $('#camBar').innerHTML = Array.from({length:cam.total}, () => '<i class="on"></i>').join('');
  $('#camT').textContent = title; $('#camS').textContent = sub;
  $('#camImg').src = img; $('#camImg').hidden = false; $('#camVid').hidden = true;
  $('#camView').classList.add('conf'); $('#camCtl').hidden = true; $('#camOk').hidden = true; $('#camSkip').hidden = true;
}
function camClose() { camStop(); const d = $('#cam'); d?.classList.remove('busy'); if (d?.open) d.close() }
