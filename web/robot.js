// Draws the robot from the ragdoll's joints.
function drawRobot(ctx, J, look, ox, oy) {
  const at = p => [p.x - ox, p.y - oy];
  const limb = (color, width, ...joints) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    joints.forEach((j, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(j)));
    ctx.stroke();
  };
  const box = (x, y, w, h, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const dot = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

  for (const side of 'LR') {
    const [x, y] = at(J['to' + side]);
    if (look.flying) box(x - 3, y + 5, 6, 5 + Math.random() * 8, 3, '#ffb03a');   // jet flames
    limb('#b9573a', 9, J['hip' + side], J['kn' + side], J['an' + side]);
    limb('#e98d6b', 12, J['an' + side], J['to' + side]);
  }
  limb('#d97757', 30, J.neck, J.pelvis);
  dot(...at(J.waist), 5, look.light);
  for (const side of 'LR') {
    limb('#b9573a', 8, J['sh' + side], J['el' + side], J['wr' + side], J['hd' + side]);
    dot(...at(J['hd' + side]), 6.5, '#e98d6b');
  }
  const [nx, ny] = at(J.neck), [hx, hy] = at(J.head);
  ctx.save();
  ctx.translate((nx + hx) / 2, (ny + hy) / 2);
  ctx.rotate(Math.atan2(hy - ny, hx - nx) + Math.PI / 2);
  ctx.strokeStyle = '#b9573a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(0, -28, look.wiggle, -33); ctx.stroke();
  dot(look.wiggle, -34, 5, look.light);
  box(-36, -9, 10, 20, 5, '#b9573a');
  box(26, -9, 10, 20, 5, '#b9573a');
  box(-31, -24, 62, 48, 20, '#e98d6b');
  box(-24, -17, 48, 34, 13, '#2a2440');
  drawFace(ctx, look);
  ctx.restore();
}

function drawFace(ctx, { face, t, lx, ly }) {
  const ink = '#9ff5ff';
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineWidth = 3; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const path = (...p) => { ctx.beginPath(); p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); };
  const arc = (x, y, r, from = 0, to = 6.3) => { ctx.beginPath(); ctx.arc(x, y, r, from, to); ctx.stroke(); };
  const oval = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  const eyes = (h = t % 4 > 3.85 ? 0.7 : 6) => { oval(-11 + lx, -3 + ly, 4, h); oval(11 + lx, -3 + ly, 4, h); };
  const glyphs = (g, color) => { ctx.fillStyle = color; ctx.font = '19px system-ui'; ctx.fillText(g, -11, -2); ctx.fillText(g, 11, -2); ctx.fillStyle = ink; };
  const grin = r => { ctx.beginPath(); ctx.arc(0, 6, r, 0, Math.PI); ctx.fill(); };
  const smile = () => arc(0, 5, 5, 0.3, 2.8);
  const frown = () => arc(0, 13, 5, 3.5, 5.9);
  switch (face) {
    case 'happy': arc(-11, 0, 5, 3.3, 6.1); arc(11, 0, 5, 3.3, 6.1); grin(6); break;
    case 'wink': oval(-11, -3, 4, 6); arc(11, 0, 5, 3.3, 6.1); smile(); break;
    case 'love': glyphs('♥', '#ff6b9a'); smile(); break;
    case 'party': glyphs('★', '#ffd27a'); grin(7); break;
    case 'angry': path([-17, -12], [-6, -7]); path([17, -12], [6, -7]); eyes(3); frown(); break;
    case 'scared': arc(-11, -3, 7); arc(11, -3, 7); oval(0, 11, 3, 4); break;
    case 'dizzy':
      for (const x of [-11, 11]) { arc(x, -3, 6, t * 8, t * 8 + 4.5); arc(x, -3, 2, t * 8 + 3, t * 8 + 6); }
      path([-7, 11], [-3, 8], [3, 12], [7, 9]); break;
    case 'sleepy': path([-16, -2], [-6, -2]); path([6, -2], [16, -2]); arc(0, 9, 2.5); break;
    case 'sad':
      eyes(5); frown(); ctx.fillStyle = '#5ab8ff';
      oval(-15, 6 + (t * 14) % 8, 2.5, 3.5); oval(15, 6 + (t * 14 + 4) % 8, 2.5, 3.5); break;
    case 'curious': oval(-11, -2, 3, 4); oval(11, -4, 5, 7); arc(2, 10, 2.5); break;
    case 'sus': oval(-6, -1, 4, 3); oval(15, -1, 4, 3); path([-17, -5], [-4, -5]); path([5, -5], [19, -5]); path([-4, 10], [7, 9]); break;
    case 'cool':
      ctx.fillStyle = '#000'; ctx.lineWidth = 1.5;
      for (const x of [-20, 3]) { ctx.fillRect(x, -9, 17, 10); ctx.strokeRect(x, -9, 17, 10); }
      path([-3, -7], [3, -7]); ctx.lineWidth = 3; arc(1, 6, 6, 0.2, 1.8); break;
    default: eyes(); smile();
  }
}
