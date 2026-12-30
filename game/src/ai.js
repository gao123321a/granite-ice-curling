// The opposing skip: reads the house, then calls a draw, a guard or a takeout.
import { SHEET, scoreEnd } from './physics.js';

function jitter(amount) { return (Math.random() * 2 - 1) * amount; }

// Returns { angle, power, curl, call } for the AI's next stone.
export function planAiShot(stones, stonesLeft) {
  const { houseX, centreY, hackX } = SHEET;
  const live = stones.filter(s => s.live);
  const mine = live.filter(s => s.team === 'ai');
  const theirs = live.filter(s => s.team === 'you');
  const standing = scoreEnd(stones);
  const lastStone = stonesLeft === 1;

  const aimAt = (x, y, power, curl, call) => ({
    angle: Math.atan2(y - curl * 38 - centreY, x - hackX) + jitter(0.0045),
    power: Math.min(1, Math.max(0.05, power + jitter(0.022))),
    curl, call,
  });

  // Sitting shot against us: take it out, or freeze onto it late in the end.
  if (standing.team === 'you' && standing.counting.length) {
    const target = standing.counting[0];
    if (lastStone && mine.length === 0) {
      return aimAt(target.x - 34, target.y, 0.30, target.y > centreY ? -0.7 : 0.7,
        'AI freezes to the shot stone');
    }
    return aimAt(target.x, target.y, 0.82, 0.25, 'AI calls the takeout');
  }

  // We are counting: protect the house with a guard, or draw a second counter.
  if (standing.team === 'ai' && standing.points >= 1 && !lastStone) {
    if (Math.random() < 0.55) {
      const guardY = centreY + (Math.random() < 0.5 ? -46 : 46);
      return aimAt(houseX - 235, guardY, 0.20, guardY > centreY ? 0.8 : -0.8,
        'AI lays a guard');
    }
    return aimAt(houseX + jitter(30), centreY + jitter(38), 0.31, jitter(0.9),
      'AI draws for another counter');
  }

  // Empty house or first stones: a centre draw with a little curl.
  if (theirs.length && Math.random() < 0.3) {
    const guardY = centreY + jitter(30);
    return aimAt(houseX - 250, guardY, 0.19, jitter(1), 'AI guards the centre line');
  }
  return aimAt(houseX + jitter(24), centreY + jitter(34), 0.315, jitter(1.1),
    'AI draws to the house');
}
