// Ice physics for Granite & Ice: friction, curl, sweeping and stone collisions.
// Coordinates are canvas pixels. The sheet runs left (hack) to right (house).

export const SHEET = {
  left: 70, right: 1210, top: 150, bottom: 640,
  centreY: 395, hackX: 150, houseX: 1035, houseR: 118,
  hogX: 430, backX: 1175, stoneR: 17,
};

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, curl: 0, angle: Math.random() * Math.PI * 2,
           spin: 0, live: true, moving: false, trail: [] };
}

export function speedOf(stone) { return Math.hypot(stone.vx, stone.vy); }

// Advance every stone one fixed step. `sweeping` polishes the ice in front of
// the moving stone: less friction and a straighter line, as on real ice.
export function stepStones(stones, dt, sweeping) {
  let anyMoving = false;
  for (const s of stones) {
    if (!s.live) continue;
    const speed = speedOf(s);
    if (speed < 2.2) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.moving = true; anyMoving = true;
    const ux = s.vx / speed, uy = s.vy / speed;
    // Curl grows as the stone slows, the way a real stone bites late.
    const curlAccel = s.curl * (2 + 600 / (speed + 80)) * (sweeping ? 0.45 : 1);
    s.vx += -uy * curlAccel * dt;
    s.vy += ux * curlAccel * dt;
    const friction = (sweeping ? 34 : 58) + speed * 0.028;
    const next = Math.max(0, speed - friction * dt);
    const scale = speed > 0 ? next / speed : 0;
    s.vx *= scale; s.vy *= scale;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt + s.curl * dt * 0.7;
    if (sweeping && s.trail.length < 240) s.trail.push({ x: s.x, y: s.y });
    // Side boards and the back line end a stone's life.
    if (s.y < SHEET.top + SHEET.stoneR || s.y > SHEET.bottom - SHEET.stoneR ||
        s.x > SHEET.backX + SHEET.stoneR || s.x < SHEET.left - 30) {
      if (speed > 40) s.live = false;
      s.vx *= 0.2; s.vy *= 0.2;
    }
  }
  collide(stones);
  return anyMoving;
}

// Equal-mass elastic collisions with a whisper of energy loss, so takeouts
// feel heavy and draws nestle instead of bouncing away.
function collide(stones) {
  const min = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const push = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (push <= 0) continue;
      const impulse = push * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.spin += (Math.random() - 0.5) * 2;
      b.spin += (Math.random() - 0.5) * 2;
      a.clacked = b.clacked = performance.now();
    }
  }
}

// Score an end: the team owning the stone closest to the button counts every
// stone nearer than the other team's best. Stones outside the house don't count.
export function scoreEnd(stones) {
  const inHouse = stones.filter(s => s.live &&
    Math.hypot(s.x - SHEET.houseX, s.y - SHEET.centreY) <= SHEET.houseR + SHEET.stoneR);
  if (!inHouse.length) return { team: null, points: 0, counting: [] };
  const ranked = inHouse
    .map(s => ({ s, d: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.centreY) }))
    .sort((p, q) => p.d - q.d);
  const winner = ranked[0].s.team;
  const bestOther = ranked.find(r => r.s.team !== winner);
  const counting = ranked.filter(r => r.s.team === winner && (!bestOther || r.d < bestOther.d));
  return { team: winner, points: counting.length, counting: counting.map(r => r.s) };
}

export function shotVelocity(angle, power) {
  // power 0..1 maps to a draw that just reaches the house up to a firm takeout.
  const speed = 210 + power * 430;
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}
