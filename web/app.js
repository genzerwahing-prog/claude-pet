// After your first GitHub build, paste the APK release link here (see README).
const APK_URL = '';

const el = document.getElementById('pet');
const pose = makeRobot(el);
const W = 120, H = 130;
let x = 100, y = 150, vx = 0, vy = 0, tx = x, ty = y;
let state = 'fly', until = 0, nextMove = 0, grab = null, trail = [], last = performance.now();

const set = (next, ms = 0) => { state = next; until = performance.now() + ms; };
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

el.addEventListener('pointerdown', e => {
  el.setPointerCapture(e.pointerId);
  grab = { dx: e.clientX - x, dy: e.clientY - y, sx: e.clientX, sy: e.clientY, moved: false };
  trail = [e];
  set('held');
});
el.addEventListener('pointermove', e => {
  if (!grab) return;
  x = e.clientX - grab.dx;
  y = e.clientY - grab.dy;
  if (Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 8) grab.moved = true;
  trail.push(e);
  if (trail.length > 5) trail.shift();
});
function release(e) {
  if (!grab) return;
  if (grab.moved) {
    const from = trail[0], dt = Math.max(e.timeStamp - from.timeStamp, 16) / 1000;
    vx = (e.clientX - from.clientX) / dt;
    vy = (e.clientY - from.clientY) / dt;
    set('thrown', 2500);
  } else {
    vx = 0; vy = -120;
    set('happy', 1200);
    navigator.vibrate?.(20);
  }
  grab = null;
}
el.addEventListener('pointerup', release);
el.addEventListener('pointercancel', release);

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const maxX = innerWidth - W, maxY = innerHeight - H;
  if (state !== 'held') {
    if (state === 'thrown') {
      vy += 1400 * dt;
    } else {
      if (now > nextMove) {
        tx = Math.random() * maxX;
        ty = Math.random() * maxY * 0.8;
        nextMove = now + 2500 + Math.random() * 3500;
      }
      vx += ((tx - x) * 2 - vx * 2) * dt;
      vy += ((ty - y) * 2 - vy * 2) * dt;
    }
    x += vx * dt;
    y += vy * dt;
    if ((x < 0 && vx < 0) || (x > maxX && vx > 0)) vx *= -0.75;
    if ((y < 0 && vy < 0) || (y > maxY && vy > 0)) { vy *= -0.75; vx *= 0.9; }
    if (state !== 'fly' && now > until) set('fly');
  }
  x = clamp(x, 0, maxX);
  y = clamp(y, 0, maxY);
  el.style.transform = `translate(${x}px, ${y}px)`;
  pose(state, state === 'fly' ? clamp(vx / 12, -16, 16) : 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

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
