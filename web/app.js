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

const image = new Image();
image.onload = () => {
  const doll = createDoll(image, () => ({ w: innerWidth, h: innerHeight - 76 }));
  let finger = null, last;
  canvas.addEventListener('pointerdown', e => {
    if (finger === null && doll.down(e.clientX, e.clientY, e.timeStamp)) {
      finger = e.pointerId;
      canvas.setPointerCapture(finger);
    }
  });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === finger) doll.move(e.clientX, e.clientY, e.timeStamp); });
  const release = e => { if (e.pointerId === finger) { doll.up(e.timeStamp); finger = null; } };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  requestAnimationFrame(function frame(now) {
    doll.update(last ? (now - last) / 1000 : 0);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    doll.draw(ctx);
    requestAnimationFrame(frame);
  });
};
image.src = 'chibi.png';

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
