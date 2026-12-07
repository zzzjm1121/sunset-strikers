// Sunset Strikers — everything the eye sees: the striped pitch, the goals,
// the two kits, the ball (with its shadow when it rises), the scoreboard,
// the clock, the crowd, the confetti and the title / full-time screens.

import { BALL, GOAL, HUD, PALETTE, PITCH, PLAYER, TEAMS, TEXT, VIEW } from './config.js';
import { clockText } from './world.js';

let crowdDots = null;

export function render(ctx, world) {
  drawSky(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, world);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawMeters(ctx, world);
  drawMessage(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  // Confetti last, so it bursts over the goal banner instead of under it.
  drawParticles(ctx, world);
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1b2b4a');
  g.addColorStop(0.09, '#274b7a');
  g.addColorStop(0.1, PALETTE.grassA);
  g.addColorStop(1, PALETTE.grassB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow in the two top corners.
  for (const x of [70, VIEW.width - 70]) {
    const glow = ctx.createRadialGradient(x, 6, 4, x, 6, 150);
    glow.addColorStop(0, 'rgba(255,244,200,0.5)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 150, 0, 300, 150);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - 26, 2, 52, 7);
    ctx.fillStyle = '#cbd5e1';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 22 + i * 12, 4, 8, 3);
  }
}

function drawPitch(ctx) {
  const stripeW = PITCH.width / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.cy - 110, dir * 118, 220);
    ctx.strokeRect(x0, PITCH.cy - 62, dir * 52, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 78, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    // Net: a pale box behind the line with a mesh.
    ctx.fillStyle = 'rgba(248,250,252,0.16)';
    ctx.fillRect(x0, PITCH.cy - GOAL.halfHeight, dir * GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(248,250,252,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * (GOAL.depth * i) / 4, PITCH.cy - GOAL.halfHeight);
      ctx.lineTo(x0 + dir * (GOAL.depth * i) / 4, PITCH.cy + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, PITCH.cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i) / 6);
      ctx.lineTo(x0 + dir * GOAL.depth, PITCH.cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x0 - GOAL.post / 2, PITCH.cy - GOAL.halfHeight - GOAL.post / 2, GOAL.post, GOAL.halfHeight * 2 + GOAL.post);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x0 - GOAL.post / 2 - 2, PITCH.cy - GOAL.halfHeight - GOAL.post / 2, 2, GOAL.halfHeight * 2 + GOAL.post);
  }
}

function crowdSpots(world) {
  if (crowdDots) return crowdDots;
  const rng = world.rng;
  crowdDots = [];
  for (let i = 0; i < 240; i++) {
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) {
      x = PITCH.left + rng() * PITCH.width;
      y = PITCH.top - 14 - rng() * 26;
    } else if (side === 1) {
      x = PITCH.left + rng() * PITCH.width;
      y = PITCH.bottom + 6 + rng() * 4;
    } else if (side === 2) {
      x = PITCH.left - 12 - rng() * 14;
      y = PITCH.top + rng() * PITCH.height;
    } else {
      x = PITCH.right + 12 + rng() * 14;
      y = PITCH.top + rng() * PITCH.height;
    }
    crowdDots.push({
      x,
      y,
      colour: PALETTE.crowd[Math.floor(rng() * PALETTE.crowd.length)],
      phase: rng() * Math.PI * 2,
      size: 2.5 + rng() * 2.5,
    });
  }
  return crowdDots;
}

function drawCrowd(ctx, world) {
  const spots = crowdSpots(world);
  const jump = world.excitement;
  for (const dot of spots) {
    const bounce = Math.max(0, Math.sin(world.time * 6 + dot.phase)) * jump * 7;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // A stand roof line above the top crowd.
  ctx.fillStyle = 'rgba(16,35,63,0.55)';
  ctx.fillRect(PITCH.left - 10, PITCH.top - 46, PITCH.width + 20, 8);
}

function drawPlayers(ctx, world) {
  for (const p of world.players) {
    const team = TEAMS[p.team];
    const isControlled = world.players[world.controlled] === p;
    const hasBall = world.ball.carrier === p;
    // Ring under the player you steer.
    if (isControlled && world.phase === 'play') {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 14);
      ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 22);
      ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 22);
      ctx.closePath();
      ctx.fill();
    }
    // Shadow, then the kit: a circle, a darker belt, the number.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, PLAYER.radius, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facing tick: where this player is looking / running.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.fx * (PLAYER.radius - 2), p.y + p.fy * (PLAYER.radius - 2));
    ctx.stroke();
    ctx.fillStyle = '#10233f';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // A tired player shows it: a thin stamina arc overhead.
    if (p.stamina < 45) {
      ctx.strokeStyle = p.stamina < 20 ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
    if (hasBall) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const lift = ball.z;
  const scale = 1 + lift * 0.0035;
  // Trail: the last few places the ball was, fading out.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.12})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL.radius * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL.radius * scale, BALL.radius * 0.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift * 0.55;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x - 1.5, by - 1, 2.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, by + 2.5, 1.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 2, by - 3.5, 1.4 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.colour;
    ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const bar = { x: 200, y: 8, w: 560, h: 42 };
  ctx.fillStyle = PALETTE.board;
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.colour;
  ctx.textAlign = 'right';
  ctx.fillText('AMBER FOXES', bar.x + 205, bar.y + 21);
  ctx.fillStyle = TEAMS.away.colour;
  ctx.textAlign = 'left';
  ctx.fillText('TEAL HERONS', bar.x + 355, bar.y + 21);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home}  –  ${world.score.away}`, bar.x + bar.w / 2, bar.y + 20);
  // The clock, in its own chip on the right of the bar.
  ctx.fillStyle = '#0b1a33';
  roundRect(ctx, bar.x + bar.w - 62, bar.y + 7, 52, 28, 6);
  ctx.fill();
  ctx.fillStyle = world.phase === 'fulltime' ? '#f87171' : '#fde68a';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText(clockText(world), bar.x + bar.w - 36, bar.y + 22);
}

function drawMeters(ctx, world) {
  if (world.phase !== 'play') return;
  const p = world.players[world.controlled];
  // Stamina bar, bottom left.
  const bx = 34;
  const by = VIEW.height - 26;
  ctx.fillStyle = 'rgba(16,35,63,0.7)';
  roundRect(ctx, bx, by, 150, 12, 6);
  ctx.fill();
  const staminaColour = p.stamina < 20 ? '#ef4444' : p.stamina < 45 ? '#f59e0b' : '#4ade80';
  ctx.fillStyle = staminaColour;
  roundRect(ctx, bx + 2, by + 2, 146 * (p.stamina / 100), 8, 4);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', bx + 158, by + 6);
  // Shot power while charging.
  if (world.charging) {
    const px = VIEW.width / 2 - 90;
    const py = VIEW.height - 52;
    ctx.fillStyle = 'rgba(16,35,63,0.8)';
    roundRect(ctx, px, py, 180, 14, 7);
    ctx.fill();
    ctx.fillStyle = world.charge > 0.8 ? '#ef4444' : '#f5a623';
    roundRect(ctx, px + 2, py + 2, 176 * world.charge, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER — release Space!', VIEW.width / 2, py - 10);
  }
  // Controls reminder, bottom right — kept short so it fits the pitch.
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Shift sprint · X / Click pass · Space shoot · P pause', VIEW.width - 20, VIEW.height - 20);
}

function drawMessage(ctx, world) {
  if (world.messageTimer <= 0 || world.phase !== 'play') return;
  ctx.fillStyle = 'rgba(16,35,63,0.75)';
  const w = ctx.measureText(world.message).width + 28;
  roundRect(ctx, VIEW.width / 2 - w / 2, HUD.height + 14, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, VIEW.width / 2, HUD.height + 27);
}

function drawGoalBanner(ctx, world) {
  const team = TEAMS[world.lastGoalTeam];
  ctx.fillStyle = 'rgba(16,35,63,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team.colour;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(TEXT.goalWord, VIEW.width / 2, VIEW.height / 2 - 30);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${team.name}  —  ${world.score.home} : ${world.score.away}`, VIEW.width / 2, VIEW.height / 2 + 42);
  ctx.fillStyle = '#fde68a';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('The crowd is on its feet.', VIEW.width / 2, VIEW.height / 2 + 76);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(11,26,51,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5a623';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(TEXT.title, VIEW.width / 2, 190);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(TEXT.subtitle, VIEW.width / 2, 238);
  // The two shirts, facing off.
  drawShirt(ctx, VIEW.width / 2 - 120, 300, TEAMS.home.colour, 'FOX');
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('vs', VIEW.width / 2, 302);
  drawShirt(ctx, VIEW.width / 2 + 120, 300, TEAMS.away.colour, 'HER');
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 19px system-ui, sans-serif';
  const pulse = 0.75 + 0.25 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText(TEXT.kickoffHint, VIEW.width / 2, 372);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(TEXT.controls, VIEW.width / 2, 420);
  ctx.fillText('Five-a-side. Ninety seconds. One trophy: the sunset.', VIEW.width / 2, 448);
}

function drawShirt(ctx, x, y, colour, label) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#10233f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(11,26,51,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(TEXT.fullTime, VIEW.width / 2, 190);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.colour;
  ctx.textAlign = 'right';
  ctx.fillText('AMBER FOXES', VIEW.width / 2 - 60, 260);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home}  –  ${world.score.away}`, VIEW.width / 2, 260);
  ctx.fillStyle = TEAMS.away.colour;
  ctx.textAlign = 'left';
  ctx.fillText('TEAL HERONS', VIEW.width / 2 + 60, 260);
  const verdict =
    world.score.home > world.score.away
      ? 'The Foxes take the sunset derby!'
      : world.score.home < world.score.away
        ? 'The Herons steal it at the death.'
        : 'Honours even under the floodlights.';
  ctx.fillStyle = '#fde68a';
  ctx.font = '19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(verdict, VIEW.width / 2, 312);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Final whistle at ${clockText(world)} — ${world.score.home + world.score.away} goal${world.score.home + world.score.away === 1 ? '' : 's'} in ninety seconds.`, VIEW.width / 2, 348);
  const pulse = 0.75 + 0.25 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(TEXT.rematchHint, VIEW.width / 2, 402);
  ctx.globalAlpha = 1;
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
