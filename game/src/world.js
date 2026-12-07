// Sunset Strikers — the match itself: state, ball physics, the two teams'
// steering, passing, shooting, goals and the clock. No drawing here;
// render.js reads this state and paints it.

import { AI, BALL, FORMATION, GOAL, KICK, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { chance, makeRng, range } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: 'title', // title | play | goal | fulltime
    elapsed: 0, // real seconds of play, 0..MATCH_SECONDS
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: PITCH.cx, y: PITCH.cy, z: 0, vx: 0, vy: 0, vz: 0, carrier: null, trail: [] },
    controlled: 3, // index into players: the Amber forward you steer
    charge: 0, // 0..1 while Space is held for a shot
    charging: false,
    goalBanner: 0, // seconds left showing GOAL!
    goalScorer: null,
    lastGoalTeam: null,
    kickoffTeam: 'home',
    excitement: 0.35, // crowd energy 0..1
    events: [], // drained by main.js each frame: {type, ...}
    particles: [],
    time: 0, // wall-clock seconds since boot, for crowd bobbing
    message: '',
    messageTimer: 0,
  };
  for (const teamKey of ['home', 'away']) {
    FORMATION.forEach((slot, i) => {
      world.players.push(makePlayer(world, teamKey, slot, i));
    });
  }
  resetKickoff(world, 'home');
  return world;
}

function makePlayer(world, teamKey, slot, slotIndex) {
  const team = TEAMS[teamKey];
  const anchor = anchorFor(teamKey, slot);
  return {
    team: teamKey,
    role: slot.role,
    number: slot.number,
    slotIndex,
    x: anchor.x,
    y: anchor.y,
    vx: 0,
    vy: 0,
    fx: team.attackRight ? 1 : -1, // facing: the way this team attacks
    fy: 0,
    stamina: PLAYER.staminaMax,
    anchor,
    tackleTimer: 0,
    shieldTimer: 0, // just got the ball: cannot be tackled yet
    passWait: 0, // goalkeeper holding the ball before clearing it
    targetX: anchor.x,
    targetY: anchor.y,
  };
}

// Formation anchors are written from the team's own goal outwards, so the
// same table serves both ends: the away team mirrors it.
export function anchorFor(teamKey, slot) {
  const attackRight = TEAMS[teamKey].attackRight;
  const fx = attackRight ? slot.x : 1 - slot.x;
  return {
    x: PITCH.left + fx * PITCH.width,
    y: PITCH.top + slot.y * PITCH.height,
  };
}

function resetKickoff(world, teamKey) {
  for (const p of world.players) {
    const a = p.anchor;
    p.x = a.x;
    p.y = a.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.tackleTimer = 0;
    p.shieldTimer = 0;
    p.passWait = 0;
  }
  const ball = world.ball;
  ball.x = PITCH.cx;
  ball.y = PITCH.cy;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.trail = [];
  // The kickoff team's forward nearest the centre takes the ball.
  const taker = world.players.find((p) => p.team === teamKey && p.role === 'FW' && p.slotIndex === 3);
  ball.carrier = taker;
  taker.x = PITCH.cx - (TEAMS[teamKey].attackRight ? 26 : -26);
  taker.y = PITCH.cy;
  taker.shieldTimer = 1.2;
  world.kickoffTeam = teamKey;
  world.charge = 0;
  world.charging = false;
}

export function startMatch(world) {
  world.phase = 'play';
  world.events.push({ type: 'whistle', kind: 'kickoff' });
  setMessage(world, 'Kick off! First to the final whistle wins.');
}

export function clockText(world) {
  const shown = Math.min(world.elapsed * 60, MATCH_SECONDS * 60);
  const mm = Math.floor(shown / 60);
  const ss = Math.floor(shown % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function setMessage(world, text) {
  world.message = text;
  world.messageTimer = 3.5;
}

// ---- the step ------------------------------------------------------------

export function step(world, input, dt, autopilot) {
  world.time += dt;
  world.excitement = Math.max(0.25, world.excitement - dt * 0.03);
  if (world.messageTimer > 0) world.messageTimer -= dt;
  updateParticles(world, dt);

  if (world.phase === 'goal') {
    world.goalBanner -= dt;
    stepBallFree(world, dt);
    if (world.goalBanner <= 0) {
      resetKickoff(world, world.kickoffTeam === 'home' ? 'away' : 'home');
      world.phase = 'play';
      world.events.push({ type: 'whistle', kind: 'restart' });
    }
    return;
  }
  if (world.phase !== 'play') return;

  world.elapsed += dt;
  if (world.elapsed >= MATCH_SECONDS) {
    world.elapsed = MATCH_SECONDS;
    world.phase = 'fulltime';
    world.events.push({ type: 'whistle', kind: 'fulltime' });
    world.events.push({ type: 'cheer', big: true });
    return;
  }

  const ball = world.ball;
  // The human steers one Amber player; everyone else thinks for themselves.
  for (const p of world.players) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p === world.players[world.controlled] && !autopilot) {
      stepControlled(world, p, input, dt);
    } else {
      stepAi(world, p, dt);
    }
    movePlayer(world, p, dt);
  }

  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + c.fx * PLAYER.dribbleOffset;
    ball.y = c.y + c.fy * PLAYER.dribbleOffset;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    trySteal(world, c);
    if (c.role === 'GK') {
      c.passWait += dt;
      if (c.passWait > 0.9) clearBall(world, c);
    }
  } else {
    stepBallFree(world, dt);
    tryPickup(world);
  }

  // Charging a shot, then letting it fly.
  if (world.charging) {
    world.charge = Math.min(1, world.charge + dt / KICK.chargeTime);
    if (!input.shootHeld || ball.carrier !== world.players[world.controlled]) {
      releaseShot(world);
    }
  } else if (input.shootPressed && ball.carrier === world.players[world.controlled]) {
    world.charging = true;
    world.charge = 0;
  }
  if (input.passPressed) tryPass(world, input);

  // The controlled shirt passes to whoever is closest to the ball, but never
  // to the goalkeeper and never mid-charge.
  if (!world.charging) autoSwitch(world);
}

function movePlayer(world, p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(PITCH.left + PLAYER.radius, Math.min(PITCH.right - PLAYER.radius, p.x));
  const top = PITCH.top + PLAYER.radius;
  const bottom = PITCH.bottom - PLAYER.radius;
  p.y = Math.max(top, Math.min(bottom, p.y));
  // Goalkeepers stay in their own box: beside the goal they defend.
  if (p.role === 'GK') {
    const box = TEAMS[p.team].attackRight ? PITCH.left + 110 : PITCH.right - 110;
    p.x = TEAMS[p.team].attackRight ? Math.min(box, p.x) : Math.max(box, p.x);
  }
}

// Steer a player toward a point at a given speed, easing off on arrival.
function seek(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, (d / dt) * 0.35);
  const txv = (dx / d) * want;
  const tyv = (dy / d) * want;
  p.vx += (txv - p.vx) * Math.min(1, PLAYER.accel * dt / Math.max(1, want));
  p.vy += (tyv - p.vy) * Math.min(1, PLAYER.accel * dt / Math.max(1, want));
  if (d > 12) {
    p.fx = dx / d;
    p.fy = dy / d;
  }
}

function stepControlled(world, p, input, dt) {
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
  }
  const sprinting = input.sprint && p.stamina > 1 && len > 0;
  if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const txv = mx * speed;
  const tyv = my * speed;
  p.vx += (txv - p.vx) * Math.min(1, 12 * dt);
  p.vy += (tyv - p.vy) * Math.min(1, 12 * dt);
  if (len > 0) {
    p.fx = mx;
    p.fy = my;
  }
}

// ---- the AI ---------------------------------------------------------------

function stepAi(world, p, dt) {
  const ball = world.ball;
  const carrier = ball.carrier;
  // Your own goal is the one behind you: a team that attacks right defends
  // the left goal, and vice versa.
  const myGoalX = TEAMS[p.team].attackRight ? PITCH.left : PITCH.right;
  const theirGoalX = TEAMS[p.team].attackRight ? PITCH.right : PITCH.left;

  // Goalkeeper save: a fast free ball heading at our goal gets an intercept
  // run at the line, before the nearest-player chase below.
  if (p.role === 'GK' && !carrier && ball.z < 40) {
    const toward = TEAMS[p.team].attackRight ? -ball.vx : ball.vx;
    if (toward > 250) {
      const t = Math.abs(ball.x - myGoalX) / toward;
      const py = ball.y + ball.vy * t;
      // Only a ball that arrives imminently gets the perfect intercept; a
      // keeper who read every shot would never concede.
      if (t < 0.55 && Math.abs(py - PITCH.cy) < GOAL.halfHeight + 12) {
        seek(p, myGoalX + (TEAMS[p.team].attackRight ? 26 : -26), py, PLAYER.sprintSpeed, dt);
        return;
      }
    }
  }

  // Loose ball: the nearest player on each side goes and gets it.
  if (!carrier) {
    const nearest = nearestTo(world, ball.x, ball.y, p.team);
    if (nearest === p) {
      seek(p, ball.x, ball.y, PLAYER.walkSpeed * 1.05, dt);
    } else {
      holdShape(world, p, dt);
    }
    return;
  }

  if (carrier.team === p.team) {
    if (carrier === p) {
      driveWithBall(world, p, dt, theirGoalX);
    } else {
      supportRun(world, p, dt, carrier);
    }
    return;
  }

  // Defending: the two nearest press, the rest drop between ball and goal.
  const pressers = nearestNTo(world, ball.x, ball.y, p.team, 2);
  if (pressers.includes(p)) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    const speed = d < 120 ? PLAYER.sprintSpeed : PLAYER.walkSpeed * 1.08;
    seek(p, ball.x, ball.y, speed, dt);
  } else {
    const t = Math.min(1, Math.abs(ball.x - myGoalX) / PITCH.width);
    const gx = myGoalX + (ball.x - myGoalX) * 0.35 * t;
    const gy = PITCH.cy + (ball.y - PITCH.cy) * 0.5;
    const ax = p.anchor.x * 0.6 + gx * 0.4;
    const ay = p.anchor.y * 0.55 + gy * 0.45;
    seek(p, ax, ay, PLAYER.walkSpeed, dt);
  }

  // Goalkeepers track the ball along their line and rush a close ball.
  if (p.role === 'GK') {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < 200) seek(p, ball.x, ball.y, PLAYER.walkSpeed * 1.15, dt);
    else seek(p, myGoalX + (TEAMS[p.team].attackRight ? 26 : -26), ball.y * 0.55 + PITCH.cy * 0.45, PLAYER.walkSpeed, dt);
  }
}

function holdShape(world, p, dt) {
  const ball = world.ball;
  const shift = (ball.x - PITCH.cx) * 0.18;
  seek(p, p.anchor.x + shift, p.anchor.y + (ball.y - PITCH.cy) * 0.12, PLAYER.walkSpeed, dt);
}

function supportRun(world, p, dt, carrier) {
  const dir = TEAMS[p.team].attackRight ? 1 : -1;
  const ahead = carrier.x + dir * AI.supportSpread;
  const lane = p.role === 'FW' ? carrier.y + (p.slotIndex === 3 ? -90 : 90) : p.anchor.y;
  const tx = Math.max(PITCH.left + 30, Math.min(PITCH.right - 30, ahead));
  const ty = Math.max(PITCH.top + 30, Math.min(PITCH.bottom - 30, lane));
  seek(p, tx, ty, PLAYER.walkSpeed * 0.95, dt);
}

function driveWithBall(world, p, dt, theirGoalX) {
  const ball = world.ball;
  const goalY = PITCH.cy;
  const dx = theirGoalX - p.x;
  const dy = goalY - p.y;
  const dist = Math.hypot(dx, dy);
  const pressure = nearestOpponentDistance(world, p);
  // Shoot when close and roughly in front of the goal: the direction to the
  // goal must line up with the way this team attacks (a dot product, so the
  // angle wraps correctly on both ends of the pitch).
  const attackDir = TEAMS[p.team].attackRight ? 1 : -1;
  const facing = (dx * attackDir) / Math.max(1, dist);
  const inRange = dist < AI.shootRange && facing > 0.55;

  if (inRange && (pressure > 60 || dist < 150)) {
    shootAt(world, p, theirGoalX, goalY + range(world.rng, -45, 45), 0.7 + world.rng() * 0.3);
    return;
  }
  if (pressure < AI.passUnderPressure && world.rng() < 0.03) {
    aiPass(world, p);
    return;
  }
  // Dribble at the goal, bending away from the nearest defender.
  const foe = nearestOpponent(world, p);
  let steerY = dy / Math.max(1, dist);
  if (foe) {
    const away = p.y < foe.y ? -1 : 1;
    steerY += away * 0.45;
  }
  const len = Math.hypot(dx / Math.max(1, dist), steerY) || 1;
  const speed = pressure < 90 ? PLAYER.sprintSpeed * 0.92 : PLAYER.walkSpeed * 1.05;
  p.vx += ((dx / Math.max(1, dist)) * speed - p.vx) * Math.min(1, 10 * dt);
  p.vy += ((steerY / len) * speed - p.vy) * Math.min(1, 10 * dt);
  p.fx = dx / Math.max(1, dist);
  p.fy = steerY / len;
}

// ---- passing and shooting -------------------------------------------------

function tryPass(world, input) {
  const carrier = world.ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  if (carrier !== world.players[world.controlled]) return;
  let dirX = carrier.fx;
  let dirY = carrier.fy;
  if (input.mouseClicked) {
    const dx = input.mouseX - carrier.x;
    const dy = input.mouseY - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      dirX = dx / d;
      dirY = dy / d;
    }
  }
  passToBest(world, carrier, dirX, dirY);
}

function aiPass(world, carrier) {
  const dir = TEAMS[carrier.team].attackRight ? 1 : -1;
  passToBest(world, carrier, dir, range(world.rng, -0.4, 0.4));
}

function passToBest(world, carrier, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== carrier.team || mate === carrier) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 20) continue;
    const dot = (dx * dirX + dy * dirY) / d;
    // Prefer a mate roughly in the chosen direction, not too far, and with
    // space around them: a pass to a marked mate is a turnover.
    const space = nearestOpponentDistance(world, mate);
    const score = dot * 2 - d / 420 + Math.min(space, 200) / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return;
  const tx = best.x + best.vx * KICK.passLead;
  const ty = best.y + best.vy * KICK.passLead;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.carrier = null;
  world.ball.vx = (dx / d) * KICK.passSpeed;
  world.ball.vy = (dy / d) * KICK.passSpeed;
  world.ball.vz = 0;
  world.ball.passTarget = best;
  world.controlled = world.players.indexOf(best);
  world.events.push({ type: 'kick', power: 0.35 });
}

function clearBall(world, keeper) {
  // A goalkeeper who has held the ball clears it upfield to a forward.
  const dir = TEAMS[keeper.team].attackRight ? 1 : -1;
  passToBest(world, keeper, dir, 0);
}

function shootAt(world, shooter, gx, gy, power) {
  const ball = world.ball;
  const dx = gx - ball.x;
  const dy = gy - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const p = Math.max(KICK.minPower, Math.min(1, power));
  ball.carrier = null;
  ball.vx = (dx / d) * KICK.shootSpeed * (0.7 + 0.3 * p);
  ball.vy = (dy / d) * KICK.shootSpeed * (0.7 + 0.3 * p);
  ball.vz = KICK.shootLoft * p;
  world.events.push({ type: 'kick', power: p });
  world.events.push({ type: 'shot', team: shooter.team });
}

function releaseShot(world) {
  const carrier = world.ball.carrier;
  if (!carrier) {
    world.charging = false;
    world.charge = 0;
    return;
  }
  const team = TEAMS[carrier.team];
  const gx = team.attackRight ? PITCH.right + 30 : PITCH.left - 30;
  const aimY = PITCH.cy + (world.rng() - 0.5) * 70;
  const staminaFactor = 0.75 + 0.25 * (carrier.stamina / PLAYER.staminaMax);
  shootAt(world, carrier, gx, aimY, world.charge * staminaFactor);
  carrier.stamina = Math.max(0, carrier.stamina - 18);
  world.charging = false;
  world.charge = 0;
}

// ---- stealing, pickups, the free ball --------------------------------------

function trySteal(world, carrier) {
  if (carrier.shieldTimer > 0 || world.ball.z > BALL.catchHeight) return;
  for (const foe of world.players) {
    if (foe.team === carrier.team || foe.tackleTimer > 0) continue;
    const d = Math.hypot(foe.x - world.ball.x, foe.y - world.ball.y);
    if (d < PLAYER.tackleRange) {
      foe.tackleTimer = PLAYER.tackleCooldown;
      world.ball.carrier = foe;
      foe.shieldTimer = 0.9;
      foe.passWait = 0;
      if (foe.team === 'home') world.controlled = world.players.indexOf(foe);
      world.events.push({ type: 'tackle', team: foe.team });
      return;
    }
  }
}

function tryPickup(world) {
  const ball = world.ball;
  if (ball.z > BALL.catchHeight) return;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER.radius + BALL.radius + 4 && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best) {
    ball.carrier = best;
    best.shieldTimer = Math.max(best.shieldTimer, 0.8);
    best.passWait = 0;
    if (best.team === 'home') world.controlled = world.players.indexOf(best);
    world.events.push({ type: 'trap', team: best.team });
  }
}

function stepBallFree(world, dt) {
  const ball = world.ball;
  ball.vx *= Math.max(0, 1 - BALL.friction * dt);
  ball.vy *= Math.max(0, 1 - BALL.friction * dt);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      world.events.push({ type: 'bounce' });
    }
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();

  // Top and bottom walls always bounce.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }

  const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL.halfHeight;
  // Left end: home's goal. Right end: away's goal. A goal only counts while
  // the match is in play: during the goal banner the ball is already dead,
  // and scoring it again would count the same ball twice.
  const canScore = world.phase === 'play';
  if (ball.x < PITCH.left + BALL.radius) {
    if (inMouth && ball.z < 40 && canScore) {
      if (Math.abs(ball.y - PITCH.cy) > GOAL.halfHeight - 7) {
        // Off the post: it stays out.
        ball.x = PITCH.left + BALL.radius;
        ball.vx = Math.abs(ball.vx) * BALL.bounce;
        world.events.push({ type: 'post' });
      } else {
        scoreGoal(world, 'away');
      }
    } else {
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    }
  }
  if (ball.x > PITCH.right - BALL.radius) {
    if (inMouth && ball.z < 40 && canScore) {
      if (Math.abs(ball.y - PITCH.cy) > GOAL.halfHeight - 7) {
        ball.x = PITCH.right - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * BALL.bounce;
        world.events.push({ type: 'post' });
      } else {
        scoreGoal(world, 'home');
      }
    } else {
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
  }
}

function scoreGoal(world, teamKey) {
  world.score[teamKey] += 1;
  world.lastGoalTeam = teamKey;
  world.goalScorer = world.ball.carrier;
  world.phase = 'goal';
  world.goalBanner = 1.9;
  world.excitement = 1;
  world.events.push({ type: 'goal', team: teamKey });
  world.events.push({ type: 'cheer', big: true });
  const team = TEAMS[teamKey];
  setMessage(world, `${team.name} score! ${world.score.home} – ${world.score.away}`);
  burstConfetti(world, teamKey === 'home' ? PITCH.right - 30 : PITCH.left + 30, PITCH.cy);
}

function burstConfetti(world, x, y) {
  const colours = ['#f5a623', '#14b8a6', '#f8fafc', '#e2622b', '#f2c14e'];
  for (let i = 0; i < 90; i++) {
    world.particles.push({
      x,
      y,
      vx: range(world.rng, -260, 260),
      vy: range(world.rng, -320, 60),
      life: range(world.rng, 0.8, 1.6),
      maxLife: 1.6,
      colour: colours[Math.floor(world.rng() * colours.length)],
      size: range(world.rng, 3, 7),
      spin: range(world.rng, -9, 9),
      angle: range(world.rng, 0, Math.PI * 2),
    });
  }
}

function updateParticles(world, dt) {
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
    pt.angle += pt.spin * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
}

// ---- small helpers ---------------------------------------------------------

function nearestTo(world, x, y, teamKey) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== teamKey) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function nearestNTo(world, x, y, teamKey, n) {
  return world.players
    .filter((p) => p.team === teamKey)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    .slice(0, n);
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const foe of world.players) {
    if (foe.team === p.team) continue;
    const d = Math.hypot(foe.x - p.x, foe.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = foe;
    }
  }
  return best;
}

function nearestOpponentDistance(world, p) {
  const foe = nearestOpponent(world, p);
  return foe ? Math.hypot(foe.x - p.x, foe.y - p.y) : 999;
}

function autoSwitch(world) {
  const ball = world.ball;
  if (!ball.carrier || ball.carrier.team !== 'home') return;
  if (world.players[world.controlled] === ball.carrier) return;
  // Hand the shirt to the Amber player nearest the ball, so the human is
  // always in the play, never chasing from behind.
  const near = nearestTo(world, ball.x, ball.y, 'home');
  if (near && near.role !== 'GK') world.controlled = world.players.indexOf(near);
}
