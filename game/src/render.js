// Drawing Granite & Ice: pebbled sheet, the house, granite stones with team
// handles, brush trails, scoreboard and the aiming guide.
import { SHEET } from './physics.js';

const TEAM = {
  you: { name: 'YOU', colour: '#d63b2f', dark: '#8f1f16', light: '#ff8a7a' },
  ai: { name: 'AI SKIP', colour: '#f2b705', dark: '#9a7300', light: '#ffe27a' },
};

// Deterministic pebble speckle so the ice looks frozen, not animated.
const pebbles = [];
for (let i = 0; i < 900; i++) {
  const seed = Math.sin(i * 127.1) * 43758.5453;
  const seed2 = Math.sin(i * 311.7) * 12543.123;
  pebbles.push({
    x: SHEET.left + (seed - Math.floor(seed)) * (SHEET.right - SHEET.left),
    y: SHEET.top + (seed2 - Math.floor(seed2)) * (SHEET.bottom - SHEET.top),
    r: 0.8 + (i % 3) * 0.5,
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSheet(ctx) {
  const { left, right, top, bottom, centreY, houseX, houseR, hogX, backX, hackX } = SHEET;
  // Arena boards and crowd glow around the sheet.
  const arena = ctx.createLinearGradient(0, 0, 0, 720);
  arena.addColorStop(0, '#10283f'); arena.addColorStop(1, '#071627');
  ctx.fillStyle = arena; ctx.fillRect(0, 0, 1280, 720);

  // The ice itself.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#eef7fc'); ice.addColorStop(0.5, '#d9ecf7'); ice.addColorStop(1, '#cfe6f4');
  roundRect(ctx, left - 18, top - 18, right - left + 36, bottom - top + 36, 26);
  ctx.fillStyle = ice; ctx.fill();
  ctx.strokeStyle = 'rgba(90,140,180,.55)'; ctx.lineWidth = 2; ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (const p of pebbles) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }

  // Centre line, hog line, back line, tee line.
  ctx.strokeStyle = 'rgba(70,120,170,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left, centreY); ctx.lineTo(right, centreY); ctx.stroke();
  ctx.strokeStyle = 'rgba(214,59,47,.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(hogX, top); ctx.lineTo(hogX, bottom); ctx.stroke();
  ctx.strokeStyle = 'rgba(70,120,170,.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(backX, top); ctx.lineTo(backX, bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(houseX, top); ctx.lineTo(houseX, bottom); ctx.stroke();

  // The house: blue, white and red rings around the button.
  const rings = [[houseR, '#2b6cb0'], [houseR * 0.68, '#f4f9fd'], [houseR * 0.4, '#d63b2f'], [houseR * 0.16, '#f4f9fd']];
  for (const [r, colour] of rings) {
    ctx.beginPath(); ctx.arc(houseX, centreY, r, 0, 7);
    ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = 'rgba(40,80,120,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(houseX, centreY, 5, 0, 7); ctx.fillStyle = '#173a5e'; ctx.fill();

  // The hack the thrower pushes from.
  ctx.fillStyle = '#37506b';
  roundRect(ctx, hackX - 26, centreY - 8, 34, 16, 5); ctx.fill();
  ctx.fillStyle = 'rgba(23,58,94,.8)';
  ctx.font = '600 13px Trebuchet MS, sans-serif';
  ctx.fillText('HOG LINE', hogX - 34, top + 22);
  ctx.fillText('HOUSE', houseX - 26, top + 22);
  ctx.fillText('HACK', hackX - 20, bottom - 14);
}

export function drawBrushTrail(ctx, stone) {
  if (!stone.trail || stone.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
  for (const p of stone.trail) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,195,230,.5)'; ctx.lineWidth = 5; ctx.stroke();
}

export function drawStone(ctx, stone, highlighted) {
  const { stoneR } = SHEET;
  const team = TEAM[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Shadow, granite body, running band.
  ctx.beginPath(); ctx.ellipse(3, 5, stoneR, stoneR * 0.92, 0, 0, 7);
  ctx.fillStyle = 'rgba(30,60,90,.28)'; ctx.fill();
  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, stoneR);
  granite.addColorStop(0, '#f2f4f6'); granite.addColorStop(0.65, '#b9c2ca'); granite.addColorStop(1, '#7e8b96');
  ctx.beginPath(); ctx.arc(0, 0, stoneR, 0, 7); ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = 'rgba(60,75,90,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, stoneR * 0.72, 0, 7);
  ctx.strokeStyle = 'rgba(90,105,120,.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Team handle, turning with the stone's rotation.
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 7); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(-1.5, -1.5, 1.6, 0, 7); ctx.fill();
  ctx.restore();
  if (highlighted) {
    ctx.beginPath(); ctx.arc(stone.x, stone.y, stoneR + 6, 0, 7);
    ctx.strokeStyle = 'rgba(255,205,40,.95)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

export function drawSweeper(ctx, stone, sweeping) {
  if (!sweeping || !stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const bx = stone.x + ux * 34, by = stone.y + uy * 34;
  const wobble = Math.sin(performance.now() / 45) * 9;
  ctx.save();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx - uy * wobble, by + ux * wobble - 26);
  ctx.lineTo(bx - uy * wobble, by + ux * wobble); ctx.stroke();
  ctx.fillStyle = TEAM[stone.team].colour;
  roundRect(ctx, bx - uy * wobble - 15, by + ux * wobble - 5, 30, 10, 4); ctx.fill();
  ctx.restore();
}

export function drawAimGuide(ctx, from, angle, power, curl) {
  // Dotted preview of the stone's path, curl included, fading with distance.
  let x = from.x, y = from.y;
  let vx = Math.cos(angle) * (210 + power * 430);
  let vy = Math.sin(angle) * (210 + power * 430);
  const dt = 1 / 30;
  for (let i = 0; i < 130; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < 30) break;
    const ux = vx / speed, uy = vy / speed;
    const curlAccel = curl * (2 + 600 / (speed + 80));
    vx += -uy * curlAccel * dt; vy += ux * curlAccel * dt;
    const next = Math.max(0, speed - (58 + speed * 0.028) * dt);
    vx *= next / speed; vy *= next / speed;
    x += vx * dt; y += vy * dt;
    if (i % 3 === 0) {
      ctx.beginPath(); ctx.arc(x, y, 4.2 - i / 45, 0, 7);
      ctx.fillStyle = `rgba(23,58,94,${0.75 - i / 190})`; ctx.fill();
    }
  }
  // Power meter beside the hack.
  const mx = from.x - 58, my = from.y - 90;
  ctx.fillStyle = 'rgba(10,30,52,.72)';
  roundRect(ctx, mx - 8, my - 26, 34, 196, 10); ctx.fill();
  const grad = ctx.createLinearGradient(0, my + 160, 0, my);
  grad.addColorStop(0, '#37b24d'); grad.addColorStop(0.6, '#f2b705'); grad.addColorStop(1, '#d63b2f');
  ctx.fillStyle = grad;
  roundRect(ctx, mx, my + 160 - power * 160, 18, power * 160, 6); ctx.fill();
  ctx.fillStyle = '#eaf4ff'; ctx.font = '700 12px Trebuchet MS, sans-serif';
  ctx.fillText('PWR', mx - 2, my - 10);
  ctx.fillText(`${Math.round(power * 100)}%`, mx - 1, my + 182);
}

export function drawScoreboard(ctx, state) {
  const { end, endsTotal, score, hammer, stonesLeft, turn, message, curl } = state;
  ctx.fillStyle = 'rgba(8,24,42,.92)';
  roundRect(ctx, 40, 22, 1200, 96, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,235,.4)'; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 34px Trebuchet MS, sans-serif';
  ctx.fillText('GRANITE & ICE', 64, 64);
  ctx.fillStyle = '#b9d4ee'; ctx.font = '600 15px Trebuchet MS, sans-serif';
  ctx.fillText('CURLING · drag, release, sweep', 66, 90);

  const panel = (x, teamKey) => {
    const team = TEAM[teamKey];
    ctx.fillStyle = team.colour;
    ctx.beginPath(); ctx.arc(x + 14, 58, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#eaf4ff'; ctx.font = '800 21px Trebuchet MS, sans-serif';
    ctx.fillText(team.name, x + 34, 66);
    ctx.font = '800 40px Trebuchet MS, sans-serif';
    ctx.fillText(String(score[teamKey]), x + 150, 72);
    if (hammer === teamKey) {
      ctx.fillStyle = '#ffd94d'; ctx.font = '700 14px Trebuchet MS, sans-serif';
      ctx.fillText('🔨 HAMMER', x + 34, 94);
    }
    // Stones still to throw this end, as little handles.
    for (let i = 0; i < stonesLeft[teamKey]; i++) {
      ctx.fillStyle = team.colour;
      ctx.beginPath(); ctx.arc(x + 134 + i * 15, 90, 6, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(x + 134 + i * 15, 90, 2.2, 0, 7); ctx.fill();
    }
  };
  panel(430, 'you');
  panel(720, 'ai');

  ctx.fillStyle = '#eaf4ff'; ctx.font = '800 24px Trebuchet MS, sans-serif';
  ctx.fillText(`END ${end} / ${endsTotal}`, 1010, 60);
  ctx.fillStyle = '#b9d4ee'; ctx.font = '600 15px Trebuchet MS, sans-serif';
  ctx.fillText(turn === 'you' ? 'Your stone' : turn === 'ai' ? 'AI stone' : '', 1012, 86);
  if (turn === 'you') {
    ctx.fillStyle = '#ffd94d'; ctx.font = '700 15px Trebuchet MS, sans-serif';
    const arrow = curl === 0 ? 'straight' : curl > 0 ? `curl ${'›'.repeat(Math.ceil(curl * 2))}` : `curl ${'‹'.repeat(Math.ceil(-curl * 2))}`;
    ctx.fillText(arrow, 1012, 108);
  }

  if (message) {
    ctx.fillStyle = 'rgba(8,24,42,.88)';
    const w = ctx.measureText(message).width + 90;
    roundRect(ctx, 640 - w / 2, 652, w, 44, 22); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = '700 21px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(message, 640, 681); ctx.textAlign = 'left';
  }
}

export function drawEndBanner(ctx, title, lines) {
  ctx.fillStyle = 'rgba(5,16,30,.62)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(10,32,56,.96)';
  roundRect(ctx, 340, 210, 600, 300, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d'; ctx.font = '800 42px Trebuchet MS, sans-serif';
  ctx.fillText(title, 640, 292);
  ctx.fillStyle = '#eaf4ff'; ctx.font = '600 23px Trebuchet MS, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 640, 348 + i * 38));
  ctx.fillStyle = '#b9d4ee'; ctx.font = '600 17px Trebuchet MS, sans-serif';
  ctx.fillText('Click anywhere to continue', 640, 478);
  ctx.textAlign = 'left';
}
