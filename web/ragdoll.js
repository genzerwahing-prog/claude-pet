// Ragdoll shared by the web app and the Android overlay. Units: CSS px (dp on Android).
function createDoll(image, walls) {
  const S = 0.17;            // sheet px to screen px: about 170 px tall
  const H = 1 / 120;         // fixed physics step
  const GRAVITY = 1400;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const restAngle = (a, b) => Math.atan2(b.ry - a.ry, b.rx - a.rx);
  const restLength = (a, b) => Math.hypot(b.rx - a.rx, b.ry - a.ry);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const P = {};
  for (const [name, [sx, sy]] of Object.entries(RIG.joints)) {
    P[name] = {
      rx: (sx - 797) * S, ry: (sy - 470) * S, x: 0, y: 0, px: 0, py: 0,
      wall: name === 'neck' ? 18 : 6,                       // distance kept from screen edges
      pad: name === 'neck' || name === 'head' ? 26 : 14,    // artwork around the joint
      stiff: /head|neck|waist|pelvis|sh|hip/.test(name) ? 0.02 : 0.006,
      flap: /wr|hd/.test(name) ? 7 : 0,
    };
  }
  const points = Object.values(P);
  const pairs = list => list.split(',').map(s => s.split(' ').map(n => P[n]));
  // Bones, parents first
  const tree = pairs('pelvis waist,waist neck,neck head,neck shL,shL elL,elL wrL,wrL hdL,neck shR,shR elR,elR wrR,wrR hdR,' +
    'pelvis hipL,hipL knL,knL anL,anL toL,pelvis hipR,hipR knR,knR anR,anR toR');
  // [joint, joint, shortest, longest]. Bones and braces are fixed; the rest are joint limits
  // as a share of the standing distance, which keeps the doll stable
  const links = [...tree, ...pairs('shL shR,shL waist,shR waist,waist hipL,waist hipR,hipL hipR')]
    .map(([a, b]) => [a, b, restLength(a, b), restLength(a, b)]);
  for (const [names, min, max = 9] of [['head pelvis', .85], ['neck pelvis', .92], ['head shL', .85], ['head shR', .85],
    ['shL wrL', .45], ['shR wrR', .45], ['elL hdL', .8], ['elR hdR', .8], ['neck knL', .85], ['neck knR', .85],
    ['knL hipR', .8], ['knR hipL', .8], ['knL knR', .6, 2.2], ['anL anR', .5, 3], ['hipL anL', .6], ['hipR anR', .6],
    ['knL toL', .85], ['knR toR', .85]]) {
    const [a, b] = names.split(' ').map(n => P[n]);
    links.push([a, b, restLength(a, b) * min, restLength(a, b) * max]);
  }

  let mode = 'float', before = mode, held = null, grabX = 0, grabY = 0, start, samples = [], dragged = false;
  let time = 0, spare = 0, timer = 0, nextMove = 2, wave = 0, from = [], root;
  let ax = walls().w / 2, ay = walls().h / 2, tx = ax, ty = ay, avx = 0, avy = 0;
  for (const p of points) { p.x = p.px = ax + p.rx; p.y = p.py = ay + p.ry; }

  // A spot where the standing pose fits on screen
  const inside = (x, y, w, h) => [clamp(x, 40, w - 40), clamp(y, 112, h - 94)];

  function recover() {
    const { w, h } = walls();
    root = { x: P.pelvis.x, y: P.pelvis.y };
    [ax, ay] = inside(root.x, root.y, w, h);
    tx = ax; ty = ay; avx = avy = 0;
    from = tree.map(([a, b]) => angle(a, b));
    mode = 'recover'; timer = 0;
  }

  function step() {
    const { w, h } = walls();
    time += H;
    if (mode === 'recover') {   // stand up by turning every bone back to its rest angle
      timer = Math.min(1, timer + H / 0.6);
      const e = timer * timer * (3 - 2 * timer);
      P.pelvis.x = root.x + (ax - root.x) * e;
      P.pelvis.y = root.y + (ay - root.y) * e;
      tree.forEach(([a, b], i) => {
        const r = from[i] + wrap(restAngle(a, b) - from[i]) * e;
        b.x = a.x + Math.cos(r) * restLength(a, b);
        b.y = a.y + Math.sin(r) * restLength(a, b);
      });
      for (const p of points) { p.px = p.x; p.py = p.y; }
      if (timer === 1) { mode = 'float'; nextMove = time + 1; }
      return;
    }
    const floating = mode === 'float';
    for (const p of points) {
      if (p === held) continue;
      const drag = floating ? 0.94 : 0.995;
      const vx = (p.x - p.px) * drag, vy = (p.y - p.py) * drag;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + (floating ? 0 : GRAVITY * H * H);
      if (p.x < p.wall || p.x > w - p.wall) { p.x = clamp(p.x, p.wall, w - p.wall); p.px = p.x + vx * 0.6; }
      if (p.y < p.wall || p.y > h - p.wall) { p.y = clamp(p.y, p.wall, h - p.wall); p.py = p.y + vy * 0.5; p.px = p.x - vx * 0.9; }
    }
    if (floating) {
      if (time > nextMove) {
        [tx, ty] = inside(Math.random() * w, Math.random() * h, w, h);
        nextMove = time + 3 + Math.random() * 3;
      }
      avx += ((tx - ax) * 1.5 - avx * 2) * H; ax += avx * H;
      avy += ((ty - ay) * 1.5 - avy * 2) * H; ay += avy * H;
      const lean = clamp(avx * 0.002, -0.3, 0.3), c = Math.cos(lean), s = Math.sin(lean);
      const bob = Math.sin(time * 3) * 4, waving = time < wave;
      for (const p of points) {
        const flap = Math.sin(time * (waving ? 14 : 4)) * p.flap * (waving ? 4 : 1);
        p.x += (ax + p.rx * c - p.ry * s - p.x) * p.stiff;
        p.y += (ay + p.rx * s + p.ry * c + bob + flap - p.y) * p.stiff;
      }
    } else if (mode === 'thrown' && (timer -= H) <= 0) {
      recover();
      return;
    }
    for (let n = 0; n < 8; n++) {
      for (const [a, b, min, max] of links) {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - clamp(d, min, max)) / d;
        if (!k) continue;
        const wa = a === held ? 0 : b === held ? 1 : 0.5;
        const wb = b === held ? 0 : a === held ? 1 : 0.5;
        a.x += dx * k * wa; a.y += dy * k * wa;
        b.x -= dx * k * wb; b.y -= dy * k * wb;
      }
      for (const p of points) if (p !== held) {
        p.x = clamp(p.x, p.wall, w - p.wall);
        p.y = clamp(p.y, p.wall, h - p.wall);
      }
    }
  }

  return {
    update(dt) {
      spare = Math.min(spare + dt, 0.05);
      for (; spare >= H; spare -= H) step();
    },
    // Grab whichever joint is closest to the finger
    down(x, y, t) {
      let best = null, near = 32;
      for (const p of points) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < near) { near = d; best = p; }
      }
      if (!best) return false;
      held = best; grabX = best.x - x; grabY = best.y - y;
      start = { x, y }; samples = [{ x, y, t }]; dragged = false;
      before = mode; mode = 'held';
      return true;
    },
    move(x, y, t) {
      if (!held) return;
      held.px = held.x; held.py = held.y;
      held.x = x + grabX; held.y = y + grabY;
      if (Math.hypot(x - start.x, y - start.y) > 8) dragged = true;
      samples.push({ x, y, t });
      if (samples.length > 16) samples.shift();
    },
    up(t) {
      if (!held) return;
      if (!dragged) {   // a tap: hop and wave
        held = null;
        if (before === 'float') mode = 'float'; else recover();
        avy = -220; wave = time + 1.4;
        navigator.vibrate?.(20);
        return;
      }
      const last = samples[samples.length - 1];
      const first = samples.find(s => t - s.t <= 100) || last;
      const span = Math.max(t - first.t, 16) / 1000;
      const vx = clamp((last.x - first.x) / span, -3000, 3000) * H;
      const vy = clamp((last.y - first.y) / span, -3000, 3000) * H;
      for (const p of points) {
        p.px = p.x - (vx * 0.85 + (p.x - p.px) * 0.15);
        p.py = p.y - (vy * 0.85 + (p.y - p.py) * 0.15);
      }
      held = null; mode = 'thrown'; timer = 2.6;
    },
    bounds() {
      const x0 = Math.min(...points.map(p => p.x - p.pad)), x1 = Math.max(...points.map(p => p.x + p.pad));
      const y0 = Math.min(...points.map(p => p.y - p.pad)), y1 = Math.max(...points.map(p => p.y + p.pad));
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    },
    draw(ctx, ox = 0, oy = 0) {
      for (const [f, t, sx, sy, sw, sh, ax0, ay0, bx0, by0] of RIG.parts) {
        const a = P[f], b = P[t];
        if (f === 'neck' && t === 'waist') {   // skin behind the collar, so a bent neck shows no gap
          ctx.strokeStyle = RIG.skin; ctx.lineWidth = 34 * S; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x - ox, a.y - oy);
          ctx.lineTo(a.x + (b.x - a.x) * 0.2 - ox, a.y + (b.y - a.y) * 0.2 - oy);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(a.x - ox, a.y - oy);
        ctx.rotate(angle(a, b));
        ctx.scale(Math.hypot(b.x - a.x, b.y - a.y) / Math.hypot(bx0 - ax0, by0 - ay0), S * RIG.k);
        ctx.rotate(-Math.atan2(by0 - ay0, bx0 - ax0));
        ctx.drawImage(image, sx, sy, sw, sh, -ax0, -ay0, sw, sh);
        ctx.restore();
      }
    },
  };
}
