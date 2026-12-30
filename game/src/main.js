// Granite & Ice — a complete curling match against an AI skip.
// Six stones a side, four ends, hammer to the team that did not score.
// Drag back and release to throw, Q/E to set the curl, hold Space to sweep.
import { SHEET, makeStone, stepStones, scoreEnd, shotVelocity, speedOf } from './physics.js';
import { planAiShot } from './ai.js';
import { drawSheet, drawStone, drawBrushTrail, drawSweeper, drawAimGuide, drawScoreboard, drawEndBanner } from './render.js';
import { clack, startRumble, stopRumble, cheer, setSound, soundOn } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const STONES_PER_END = 6;
const ENDS_TOTAL = 4;

const state = {
  stones: [], end: 1, score: { you: 0, ai: 0 }, hammer: 'you',
  thrown: { you: 0, ai: 0 }, turn: 'you', phase: 'aim',
  curl: 0.8, message: 'Your stone — drag back and release',
  banner: null, counting: [], sweeping: false,
  paused: false, showHelp: false,
};
let drag = null;          // { x, y } while the player pulls back
let aiTimer = 0;
let lastClack = 0;

function stonesLeft() {
  return { you: STONES_PER_END - state.thrown.you, ai: STONES_PER_END - state.thrown.ai };
}

function newMatch() {
  state.end = 1; state.score = { you: 0, ai: 0 }; state.hammer = 'you';
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = { you: 0, ai: 0 };
  state.counting = [];
  state.banner = null;
  // The team without the hammer throws first.
  state.turn = state.hammer === 'you' ? 'ai' : 'you';
  state.phase = 'aim';
  state.message = `End ${state.end} — ${state.turn === 'you' ? 'you throw first' : 'AI throws first'}, ` +
    `${state.hammer === 'you' ? 'you hold' : 'AI holds'} the hammer`;
  aiTimer = 1.1;
}

function throwStone(team, angle, power, curl) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  const v = shotVelocity(angle, power);
  stone.vx = v.vx; stone.vy = v.vy; stone.curl = curl;
  stone.spin = curl * 1.6;
  state.stones.push(stone);
  state.thrown[team]++;
  state.phase = 'sliding';
  state.active = stone;
  startRumble();
}

function afterStoneStops() {
  stopRumble();
  // A stone that never crossed the hog line comes off, as in the real game.
  for (const s of state.stones) {
    if (s.live && s.x < SHEET.hogX && !s.touched) s.live = false;
  }
  const left = stonesLeft();
  if (left.you === 0 && left.ai === 0) return finishEnd();
  state.turn = state.turn === 'you' ? 'ai' : 'you';
  if (left[state.turn] === 0) state.turn = state.turn === 'you' ? 'ai' : 'you';
  state.phase = 'aim';
  const standing = scoreEnd(state.stones);
  state.counting = standing.counting;
  state.message = standing.team
    ? `${standing.team === 'you' ? 'You are' : 'AI is'} counting ${standing.points} — ` +
      `${state.turn === 'you' ? 'your stone' : 'AI to throw'}`
    : `House is empty — ${state.turn === 'you' ? 'your stone' : 'AI to throw'}`;
  aiTimer = 1.0;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  state.phase = 'banner';
  if (result.team) {
    state.score[result.team] += result.points;
    state.hammer = result.team === 'you' ? 'ai' : 'you';
  }
  const last = state.end >= ENDS_TOTAL;
  const headline = result.team
    ? `${result.team === 'you' ? 'You score' : 'AI scores'} ${result.points} in end ${state.end}`
    : `End ${state.end} is blank`;
  if (last) {
    const winner = state.score.you === state.score.ai ? 'A drawn match'
      : state.score.you > state.score.ai ? 'You win the match!' : 'The AI skip wins';
    if (state.score.you > state.score.ai) cheer();
    state.banner = { title: winner, lines: [headline,
      `Final score — You ${state.score.you} · AI ${state.score.ai}`, 'Good curling!'], next: 'match' };
  } else {
    state.banner = { title: headline, lines: [
      `Score — You ${state.score.you} · AI ${state.score.ai}`,
      `${state.hammer === 'you' ? 'You hold' : 'AI holds'} the hammer in end ${state.end + 1}`,
    ], next: 'end' };
  }
  state.message = '';
}

function update(dt) {
  if (state.phase === 'aim' && state.turn === 'ai') {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const plan = planAiShot(state.stones, stonesLeft().ai);
      state.message = plan.call;
      throwStone('ai', plan.angle, plan.power, plan.curl);
    }
  }
  if (state.phase === 'sliding') {
    const before = state.stones.map(s => speedOf(s));
    const moving = stepStones(state.stones, dt, state.sweeping);
    state.stones.forEach((s, i) => {
      if (s.clacked && s.clacked !== lastClack) { lastClack = s.clacked; clack(1 + before[i] / 200); }
      if (before[i] > 5) s.touched = s.touched || state.stones.some(o => o !== s && o.live &&
        Math.hypot(o.x - s.x, o.y - s.y) < SHEET.stoneR * 2 + 2);
    });
    if (!moving) afterStoneStops();
  }
}

function aimFromDrag() {
  if (!drag) return null;
  const dx = SHEET.hackX - drag.x, dy = SHEET.centreY - drag.y;
  const pull = Math.hypot(dx, dy);
  if (pull < 14) return null;
  return { angle: Math.atan2(dy, dx), power: Math.min(1, pull / 300) };
}

// Weight zones a skip actually calls: guards and draws live low on the
// meter, takeouts need the top end. The marker follows the drag power.
const WEIGHT_ZONES = [
  { upTo: 0.30, label: 'guard', colour: '#7fb3d5' },
  { upTo: 0.52, label: 'draw', colour: '#58b368' },
  { upTo: 0.75, label: 'hit & roll', colour: '#e6b93d' },
  { upTo: 1.00, label: 'takeout', colour: '#d64541' },
];

function drawPowerMeter(power) {
  const x = 440, y = 588, w = 400, h = 18;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 26, 38, .78)';
  ctx.beginPath(); ctx.roundRect(x - 12, y - 30, w + 24, h + 44, 10); ctx.fill();
  ctx.fillStyle = '#eaf4fa'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const zone = WEIGHT_ZONES.find(z => power <= z.upTo) || WEIGHT_ZONES.at(-1);
  ctx.fillText(`Weight ${Math.round(power * 100)}% — ${zone.label}`, x, y - 14);
  let left = x;
  for (const z of WEIGHT_ZONES) {
    const segW = w * (z.upTo - (WEIGHT_ZONES[WEIGHT_ZONES.indexOf(z) - 1]?.upTo || 0));
    ctx.fillStyle = z.colour; ctx.globalAlpha = 0.45;
    ctx.fillRect(left, y, segW, h);
    left += segW;
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * power - 2, y - 4, 4, h + 8);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawOverlay() {
  if (!state.paused && !state.showHelp) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 20, 30, .72)';
  ctx.fillRect(0, 0, 1280, 720);
  const w = 560, h = state.showHelp ? 392 : 196;
  const x = (1280 - w) / 2, y = (720 - h) / 2;
  ctx.fillStyle = '#102c3f';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(160, 210, 240, .55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(state.showHelp ? 'How to play' : 'Paused', 640, y + 48);
  ctx.font = '19px system-ui, sans-serif'; ctx.fillStyle = '#d7e9f4';
  const lines = state.showHelp ? [
    'Drag back from the stone and release to throw.',
    'The weight meter calls the shot: guard, draw,',
    'hit & roll, or a full takeout.',
    'Q / E set how much the stone curls as it slows.',
    'Hold Space (or press the ice) to sweep it farther',
    'and straighter. Only the team closest to the',
    'button scores — six stones a side, four ends.',
    '',
    'Press H or click to close · P pauses',
  ] : [
    'The ice is waiting. Nothing moves while paused.',
    '',
    'Press P or click to resume · H for help',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, y + 102 + i * 30));
  ctx.restore();
}

function draw() {
  drawSheet(ctx);
  for (const s of state.stones) if (s.live) drawBrushTrail(ctx, s);
  const sorted = [...state.stones].filter(s => s.live).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, state.counting.includes(s));
  if (state.active && state.phase === 'sliding') drawSweeper(ctx, state.active, state.sweeping);

  if (state.phase === 'aim' && state.turn === 'you') {
    // The stone waiting in the hack, plus the aiming guide while dragging.
    drawStone(ctx, { team: 'you', x: SHEET.hackX, y: SHEET.centreY, angle: 0.4, trail: [] }, false);
    const aim = aimFromDrag() || { angle: 0, power: 0.37 };
    drawAimGuide(ctx, { x: SHEET.hackX, y: SHEET.centreY }, aim.angle, aim.power, state.curl);
    if (drag) {
      ctx.strokeStyle = 'rgba(214,59,47,.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(SHEET.hackX, SHEET.centreY); ctx.lineTo(drag.x, drag.y); ctx.stroke();
    }
  }
  drawScoreboard(ctx, {
    end: state.end, endsTotal: ENDS_TOTAL, score: state.score, hammer: state.hammer,
    stonesLeft: stonesLeft(), turn: state.phase === 'banner' ? '' : state.turn,
    message: state.message, curl: state.curl,
  });
  if (state.banner) drawEndBanner(ctx, state.banner.title, state.banner.lines);
  // After the scoreboard, so the message pill never covers the meter.
  if (drag && state.phase === 'aim' && state.turn === 'you') {
    const pulled = aimFromDrag();
    if (pulled) drawPowerMeter(pulled.power);
  }
  drawOverlay();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  // Paused (or reading help) the sheet is frozen: no physics, no AI timer.
  if (!state.paused && !state.showHelp) {
    // Two physics substeps keep collisions honest at takeout speed.
    update(dt / 2); update(dt / 2);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * 1280 / rect.width,
           y: (event.clientY - rect.top) * 720 / rect.height };
}

canvas.addEventListener('pointerdown', event => {
  if (state.showHelp) { state.showHelp = false; return; }
  if (state.paused) { state.paused = false; return; }
  if (state.banner) {
    const next = state.banner.next;
    if (next === 'match') newMatch();
    else { state.end++; startEnd(); }
    return;
  }
  if (state.phase === 'sliding') { state.sweeping = true; return; }
  if (state.phase === 'aim' && state.turn === 'you') drag = canvasPos(event);
});
canvas.addEventListener('pointermove', event => { if (drag) drag = canvasPos(event); });
canvas.addEventListener('pointerup', () => {
  state.sweeping = false;
  if (!drag) return;
  const aim = aimFromDrag();
  drag = null;
  if (aim && state.phase === 'aim' && state.turn === 'you') {
    state.message = 'Sweep! Hold Space or press the ice';
    throwStone('you', aim.angle, aim.power, state.curl);
  }
});
window.addEventListener('keydown', event => {
  if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
    if (state.showHelp) state.showHelp = false;
    else { state.paused = !state.paused; state.sweeping = false; drag = null; }
    return;
  }
  if (event.key === 'h' || event.key === 'H' || event.key === '?') {
    state.showHelp = !state.showHelp; state.sweeping = false; drag = null;
    return;
  }
  if (state.paused || state.showHelp) return;
  if (event.code === 'Space') { state.sweeping = true; event.preventDefault(); }
  if (event.key === 'q' || event.key === 'Q') state.curl = Math.max(-1.6, state.curl - 0.4);
  if (event.key === 'e' || event.key === 'E') state.curl = Math.min(1.6, state.curl + 0.4);
});
window.addEventListener('keyup', event => {
  if (event.code === 'Space') state.sweeping = false;
});
document.getElementById('newMatch').addEventListener('click', newMatch);
const soundButton = document.getElementById('soundToggle');
soundButton.addEventListener('click', () => {
  setSound(!soundOn());
  soundButton.textContent = `Sound: ${soundOn() ? 'on' : 'off'}`;
});

newMatch();
