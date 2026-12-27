// The robot and its animations, shared by the web app and the Android overlay.
const ROBOT_CSS = `
.bot{width:100%;height:100%;transition:transform .15s}
.bot svg{width:100%;height:100%;overflow:visible;pointer-events:none}
.all{transform-origin:50px 58px;animation:bob 1.6s ease-in-out infinite}
.flame{transform-origin:50px 94px;animation:flick .12s infinite alternate}
.antenna{transform-origin:50px 16px;animation:sway 1.2s ease-in-out infinite alternate}
.arm{transform-origin:75px 70px;animation:sway .7s ease-in-out infinite alternate}
.eyes{transform-origin:50px 40px;animation:blink 4s infinite}
.face{display:none}
.fly .f-fly,.held .f-held,.thrown .f-thrown,.happy .f-happy{display:inline}
.held .all{animation:sway .18s linear infinite alternate}
.thrown .all{animation:spin .6s linear infinite}
.happy .all{animation:hop .3s ease-out infinite alternate}
.held .flame,.thrown .flame{display:none}
@keyframes bob{50%{transform:translateY(-5px)}}
@keyframes flick{to{transform:scaleY(.6)}}
@keyframes sway{from{transform:rotate(-10deg)}to{transform:rotate(10deg)}}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes hop{to{transform:translateY(-9px)}}`;

const ROBOT_SVG = `<svg viewBox="-10 -12 120 130"><g class="all">
<path class="flame" d="M40 93Q50 118 60 93Z" fill="#ffb03a"/>
<rect x="30" y="64" width="40" height="30" rx="14" fill="#d97757"/>
<circle cx="50" cy="80" r="6" fill="#fff1dc"/>
<rect x="19" y="68" width="11" height="20" rx="5.5" fill="#b9573a"/>
<rect class="arm" x="70" y="68" width="11" height="20" rx="5.5" fill="#b9573a"/>
<g class="antenna"><path d="M50 16V7" stroke="#b9573a" stroke-width="3"/><circle cx="50" cy="5" r="5" fill="#ffd27a"/></g>
<rect x="12" y="15" width="76" height="52" rx="24" fill="#e98d6b"/>
<rect x="21" y="24" width="58" height="35" rx="15" fill="#2a2440"/>
<g fill="#fff1dc" stroke="#fff1dc" stroke-width="3" stroke-linecap="round">
<g class="face f-fly"><g class="eyes" stroke="none"><ellipse cx="38" cy="40" rx="5" ry="7"/><ellipse cx="62" cy="40" rx="5" ry="7"/></g><path d="M46 51q4 4 8 0" fill="none"/></g>
<g class="face f-happy" fill="none"><path d="M32 43q6-9 12 0M56 43q6-9 12 0M44 49q6 7 12 0"/></g>
<g class="face f-held" stroke="none"><circle cx="38" cy="39" r="7"/><circle cx="62" cy="39" r="7"/><circle cx="50" cy="52" r="3.5"/></g>
<g class="face f-thrown" fill="none"><path d="M33 35l10 10M43 35l-10 10M57 35l10 10M67 35l-10 10M43 53l4-3 6 3 4-3"/></g>
</g>
<ellipse cx="28" cy="51" rx="4" ry="2.5" fill="#ff8fa3"/><ellipse cx="72" cy="51" rx="4" ry="2.5" fill="#ff8fa3"/>
</g></svg>`;

// Draws the robot inside host and returns pose(state, leanDegrees).
function makeRobot(host) {
  document.head.insertAdjacentHTML('beforeend', `<style>${ROBOT_CSS}</style>`);
  host.innerHTML = `<div class="bot fly">${ROBOT_SVG}</div>`;
  const bot = host.firstChild;
  return (state, lean = 0) => {
    bot.className = 'bot ' + state;
    bot.style.transform = `rotate(${lean}deg)`;
  };
}
