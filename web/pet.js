// The robot's brain: moods, memory, reactions, what to do next, and its voice.
function createPet(walls, host) {
  const pick = list => list[Math.random() * list.length | 0];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const A = (face, voice, lines = [], secs = 3, fx = '') => ({ face, voice, lines, secs, fx });
  const ACTS = {
    idle: A('normal', '', [], 4),
    wave: A('happy', 'happy', ['hiii!', 'hello hooman']),
    dance: A('party', 'party', ['party time!', 'vibing…'], 5, '♪'),
    flip: A('happy', 'curious', ['watch this!'], 1.6),
    zoom: A('party', 'party', ['zoomies!!'], 4, '✦'),
    peek: A('sus', 'curious', ['whatcha doin?', 'I see you'], 4),
    sus: A('sus', 'curious', ['hmm… sus', 'side eye.'], 3),
    cool: A('cool', 'happy', ['deal with it', 'too cool'], 3),
    love: A('love', 'love', ['pet me?', 'ily'], 3, '♥'),
    wink: A('wink', 'happy', ['heh ;)'], 2),
    curious: A('curious', 'curious', ['huh?', 'what’s that?'], 3, '?'),
    sneeze: A('dizzy', 'curious', ['ah… CHOO!'], 1.4),
    sleep: A('sleepy', 'sleepy', ['nap time…'], 10, 'z'),
    bored: A('sad', 'sad', ['hellooo?', 'so bored…'], 4),
    hungry: A('sad', 'sad', ['battery low… feed me'], 4, '💧'),
    charging: A('love', 'love', ['yum, electricity'], 3, '⚡'),
    sulk: A('angry', 'angry', ['hmph!', 'not talking to you'], 4, '💢'),
    pat: A('love', 'happy', ['boop!', 'hehe'], 2, '♥'),
    annoyed: A('angry', 'angry', ['stop poking!', 'bruh.'], 3, '💢'),
    grabbed: A('scared', 'curious', ['huh?!', 'put me down!'], 2, '!'),
    thrown: A('scared', 'scared', ['YEEET', 'aaaaa!'], 2),
    crash: A('dizzy', 'dizzy', ['ouch…', 'who put a wall there'], 2.5, '★'),
    cry: A('sad', 'sad', ['why…', 'that hurt'], 3, '💧'),
    missed: A('love', 'love', ['you’re back! missed you'], 4, '♥'),
  };

  // Original cat and dog style sounds, made on the spot
  let ac, rest;
  function tone(pitch, filter, secs, { type = 'sawtooth', at = 0, vol = 0.5, am = 0 } = {}) {
    const t = ac.currentTime + at, osc = ac.createOscillator(), band = ac.createBiquadFilter(), gain = ac.createGain();
    const glide = (param, list) => {
      param.setValueAtTime(list[0], t);
      list.slice(1).forEach((v, i) => param.exponentialRampToValueAtTime(v, t + secs * (i + 1) / (list.length - 1)));
    };
    osc.type = type; band.type = 'bandpass'; band.Q.value = 2;
    glide(osc.frequency, pitch);
    glide(band.frequency, filter);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, secs / 3));
    gain.gain.exponentialRampToValueAtTime(0.001, t + secs);
    osc.connect(band).connect(gain).connect(ac.destination);
    if (am) {   // flutter, for purrs and growls
      const lfo = ac.createOscillator(), depth = ac.createGain();
      lfo.frequency.value = am; depth.gain.value = vol * 0.8;
      lfo.connect(depth).connect(gain.gain);
      lfo.start(t); lfo.stop(t + secs);
    }
    osc.start(t); osc.stop(t + secs);
  }
  const VOICES = {
    happy: () => tone([500, 850, 600], [900, 2000, 900], 0.38),                                  // meow
    love: () => tone([95, 80, 100], [280, 320], 1.3, { am: 26, vol: 0.9 }),                      // purr
    angry: () => { tone([190, 110], [500, 350], 0.6, { am: 38 }); tone([420, 220], [900, 600], 0.16, { type: 'square', at: 0.66 }); },
    scared: () => tone([500, 1300, 900, 350], [1000, 2600, 800], 0.9),                           // long yowl
    dizzy: () => [0, 1, 2].forEach(i => tone([720 - i * 150, 480 - i * 110], [1500, 700], 0.2, { at: i * 0.2 })),
    sleepy: () => tone([280, 520, 180], [500, 900, 400], 1.1, { type: 'triangle' }),             // yawn
    curious: () => tone([330, 380, 900], [800, 2200], 0.32),                                     // mrrp?
    party: () => [0, 0.16, 0.32, 0.56, 0.72].forEach((at, i) =>                                  // barks
      tone(i % 2 ? [620, 400] : [430, 300], [1200, 700], 0.12, { type: 'square', at })),
    sad: () => tone([900, 1050, 480], [1100, 1300, 700], 0.8, { type: 'triangle' }),             // whine
  };
  function speak(mood, idle) {
    if (!mood || host.muted(idle)) return;
    if (CLIPS[mood]?.length) return host.play('sounds/' + pick(CLIPS[mood]));
    ac ||= new AudioContext();
    ac.resume();
    VOICES[mood]();
    clearTimeout(rest);
    rest = setTimeout(() => ac.suspend(), 2000);
  }

  let memory = {};
  try { memory = JSON.parse(localStorage.getItem('pet-memory')) || {}; } catch {}
  const remember = () => {
    memory.seen = Date.now();
    try { localStorage.setItem('pet-memory', JSON.stringify(memory)); } catch {}
  };

  let time = 0, name = 'idle', act = ACTS.idle, line = '', start = 0, end = 0;
  let anger = 0, energy = 1, pokes = [], hits = 0, hitAt = -9, touchedAt = 0, finger = null;
  let fx = [], fxAt = 0, moveAt = 0, saveAt = 30;
  const doll = createDoll(walls, react, pose);
  const J = doll.P;

  function perform(next, idle = false) {
    name = next; act = ACTS[next]; start = time; end = time + act.secs;
    line = act.lines.length ? pick(act.lines) : '';
    const { w, h } = walls();
    if (next === 'sleep') doll.goto(J.pelvis.x, h, act.secs);
    if (next === 'peek') doll.goto(Math.random() < 0.5 ? 0 : w, Math.random() * h, act.secs);
    speak(act.voice, idle);
  }

  function react(event, speed) {
    if (event === 'drag') perform('grabbed');
    else if (event === 'tap') {
      pokes = [...pokes.filter(t => time - t < 6), time];
      if (pokes.length > 4) { anger = 1; perform('annoyed'); } else perform('pat');
    } else if (event === 'throw') {
      if (speed > 1800) anger = Math.min(1, anger + 0.35);
      perform('thrown');
    } else if (event === 'hit' && time - hitAt > 1.5) {
      hitAt = time;
      perform(++hits % 4 ? 'crash' : 'cry');
    } else if (event === 'up') perform(anger > 0.6 ? 'sulk' : 'idle');
  }

  function choose() {
    const battery = host.battery(), hour = new Date().getHours();
    if (name !== 'idle') return 'idle';   // take a breath between tricks
    if (battery >= 0 && battery <= 15 && !host.charging() && Math.random() < 0.4) return 'hungry';
    if (host.charging() && Math.random() < 0.15) return 'charging';
    if (energy < 0.25 || ((hour >= 22 || hour < 6) && Math.random() < 0.3)) return 'sleep';
    if (anger > 0.5) return 'sulk';
    if (time - touchedAt > 90 && Math.random() < 0.25) return 'bored';
    return pick(['wave', 'dance', 'flip', 'zoom', 'peek', 'sus', 'cool', 'love', 'wink', 'curious', 'sneeze']);
  }

  // Body animation: how far each joint moves from the rest pose right now
  function pose() {
    const u = time - start, beat = Math.sin(u * 8), offset = {};
    let turn = 0, power = 2.5;
    const both = (joint, x, y) => { offset[joint + 'L'] = [-x, y]; offset[joint + 'R'] = [x, y]; };
    const arms = (ex, ey, x, y) => { both('el', ex, ey); both('wr', x, y); both('hd', x, y); };
    const right = (x, y) => { offset.elR = [x / 2, y / 2]; offset.wrR = offset.hdR = [x, y]; };
    switch (name) {
      case 'wave': right(8 + Math.sin(u * 14) * 10, -52); break;
      case 'dance':
        turn = beat * 0.22;
        offset.wrL = offset.hdL = [-4, -30 - beat * 20];
        offset.wrR = offset.hdR = [4, -30 + beat * 20];
        both('kn', 3 + beat * 5, -3);
        break;
      case 'flip': { const k = Math.min(u / 1.3, 1); turn = -Math.PI * 2 * k * k * (3 - 2 * k); power = 4; break; }
      case 'zoom': case 'cool': case 'thrown': arms(10, -16, 10, -44); break;
      case 'love': case 'pat': case 'charging': case 'missed': arms(-2, -6, -27, -24); break;
      case 'sulk': case 'annoyed': arms(8, -2, -20, -2); break;
      case 'sad': case 'cry': case 'bored': case 'hungry': offset.head = [0, 16]; both('hd', -16, 4); break;
      case 'sleep': turn = 0.35; offset.head = [10, 14]; both('kn', 8, -5); both('an', -3, -7); break;
      case 'sneeze': if (u > 0.7 && u < 1.05) { offset.head = [0, 24]; arms(0, -10, -26, -32); } break;
      case 'curious': offset.head = [14, 3]; right(-18, -38); break;
      case 'wink': right(2, -40); break;
      case 'sus': turn = 0.14; break;
      default: power = 1;
    }
    return { turn, offset, power };
  }

  function bubble() {
    if (!line || time - start > 2.6) return null;
    const w = line.length * 7.5 + 22;
    const x = clamp(J.head.x - w / 2, 4, walls().w - w - 4);
    const top = Math.min(J.head.y, J.toL.y, J.toR.y), bottom = Math.max(J.head.y, J.toL.y, J.toR.y);
    const y = top - 48 < 28 ? bottom + 30 : top - 48;   // above the robot, or below near the screen top
    return { x, y, w, h: 24 };
  }

  const pet = {
    perform,
    wake() {
      perform(memory.seen && Date.now() - memory.seen > 6 * 3600e3 ? 'missed' : 'wave', true);
      remember();
    },
    down(x, y, t) { finger = { x, y }; touchedAt = time; return doll.down(x, y, t); },
    move(x, y, t) { finger = { x, y }; touchedAt = time; doll.move(x, y, t); },
    up(t) { doll.up(t); },
    update(dt) {
      time += dt;
      anger = Math.max(0, anger - dt * 0.02);
      energy = clamp(energy + dt * (name === 'sleep' ? 0.06 : -0.004), 0, 1);
      if (doll.mode === 'float') {
        if (time > end) perform(choose(), true);
        if (name === 'zoom' && time > moveAt) {
          moveAt = time + 0.7;
          doll.goto(Math.random() * walls().w, Math.random() * walls().h, 1);
        }
      }
      if (act.fx && time < end && time > fxAt) {
        fxAt = time + 0.35;
        fx.push({ text: act.fx, x: J.head.x + (Math.random() - 0.5) * 60, y: J.head.y + 6, born: time });
      }
      fx = fx.filter(f => time - f.born < 1.2);
      if (time > saveAt) { saveAt = time + 30; remember(); }
      doll.update(dt);
    },
    // The area that needs to be on screen: robot, speech bubble and effects
    box() {
      const b = doll.bounds(), say = bubble();
      let x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2 - (fx.length ? 32 : 0), y1 = b.y + b.h / 2;
      if (say) {
        x0 = Math.min(x0, say.x); x1 = Math.max(x1, say.x + say.w);
        y0 = Math.min(y0, say.y); y1 = Math.max(y1, say.y + say.h);
      }
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    },
    draw(ctx, ox = 0, oy = 0) {
      const gaze = (to, from) => finger && time - touchedAt < 3 ? clamp((to - from) / 30, -3, 3) : Math.sin(time * 0.7) > 0.8 ? 2 : 0;
      drawRobot(ctx, J, {
        face: act.face, t: time, wiggle: Math.sin(time * 6) * 4,
        lx: gaze(finger?.x, J.head.x), ly: finger && time - touchedAt < 3 ? clamp((finger.y - J.head.y - 24) / 40, -2, 2) : 0,
        flying: doll.mode === 'float' && name !== 'sleep',
        light: anger > 0.5 ? '#ff5b5b' : energy < 0.3 ? '#8a86a8' : '#ffd27a',
      }, ox, oy);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 17px system-ui';
      for (const f of fx) {
        ctx.globalAlpha = 1 - (time - f.born) / 1.2;
        ctx.fillStyle = f.text === '♥' ? '#ff6b9a' : '#ffd27a';
        ctx.fillText(f.text, f.x - ox, f.y - (time - f.born) * 32 - oy);
      }
      ctx.globalAlpha = 1;
      const say = bubble();
      if (say) {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(say.x - ox, say.y - oy, say.w, say.h, 12); ctx.fill();
        ctx.fillStyle = '#2a2440'; ctx.font = '600 13px system-ui';
        ctx.fillText(line, say.x + say.w / 2 - ox, say.y + 12 - oy, say.w - 8);
      }
    },
  };
  pet.wake();
  return pet;
}
