// After your first GitHub build, paste the APK release link here (see README).
const APK_URL = '';

const canvas = document.getElementById('stage'), ctx = canvas.getContext('2d');
function fit() {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
addEventListener('resize', fit);
fit();

let muted = false, level = -1, charging = false;
try { muted = localStorage.getItem('pet-muted') === '1'; } catch {}
navigator.getBattery?.().then(b => {
  const read = () => { level = Math.round(b.level * 100); charging = b.charging; };
  b.addEventListener('levelchange', read);
  b.addEventListener('chargingchange', read);
  read();
});
const mute = document.getElementById('mute');
const label = () => { mute.textContent = muted ? 'Sound: off' : 'Sound: on'; };
mute.onclick = () => { muted = !muted; try { localStorage.setItem('pet-muted', muted ? '1' : '0'); } catch {} label(); };
label();

const pet = createPet(() => ({ w: innerWidth, h: innerHeight - 76 }), {
  muted: () => muted, play: src => new Audio(src).play().catch(() => {}),
  battery: () => level, charging: () => charging,
});
let finger = null, last;
canvas.addEventListener('pointerdown', e => {
  if (finger === null && pet.down(e.clientX, e.clientY, e.timeStamp)) {
    finger = e.pointerId;
    canvas.setPointerCapture(finger);
  }
});
canvas.addEventListener('pointermove', e => { if (e.pointerId === finger) pet.move(e.clientX, e.clientY, e.timeStamp); });
const release = e => { if (e.pointerId === finger) { pet.up(e.timeStamp); finger = null; } };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
requestAnimationFrame(function frame(now) {
  pet.update(last ? Math.min((now - last) / 1000, 0.05) : 0);
  last = now;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  pet.draw(ctx);
  requestAnimationFrame(frame);
});

const install = document.getElementById('install');
let deferred;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; install.hidden = false; });
install.onclick = () => { deferred.prompt(); install.hidden = true; };
if (APK_URL) {
  const apk = document.getElementById('apk');
  apk.href = APK_URL;
  apk.hidden = false;
}
navigator.serviceWorker?.register('sw.js');
