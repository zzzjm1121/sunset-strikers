// Sunset Strikers — boot and the frame loop. Owns the screens (title, play,
// full time), the pause, the rematch, and the bridge between the world's
// events and the speakers. In screenshot mode it stages the shot, paints one
// frozen frame and raises window.__shotReady for the screenshot tool.

import { VIEW } from './config.js';
import { createWorld, startMatch, step } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { shotParams, stageShot } from './shots.js';
import {
  isMuted,
  playBlip,
  playCheer,
  playGoalJingle,
  playKick,
  playPost,
  playWhistle,
  setMuted,
  unlockAudio,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = shotParams();
const world = createWorld(params.seed);
const input = createInput(canvas);

let paused = false;
let frozen = false; // screenshot mode: the world stops, the paint continues
let last = performance.now();

function drainEvents() {
  for (const event of world.events) {
    if (event.type === 'kick') playKick(event.power ?? 0.5);
    if (event.type === 'whistle') playWhistle(event.kind);
    if (event.type === 'cheer') playCheer(event.big);
    if (event.type === 'goal') playGoalJingle();
    if (event.type === 'post') playPost();
    if (event.type === 'tackle') playKick(0.25);
  }
  world.events.length = 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (input.mutePressed) setMuted(!isMuted());
  unlockAudio();

  if (!frozen) {
    if (input.pausePressed && world.phase === 'play') {
      paused = !paused;
      playBlip();
    }
    if (input.restartPressed && (world.phase === 'fulltime' || world.phase === 'title')) {
      restart();
    }
    if (world.phase === 'title' && (input.confirmPressed || input.mouseClicked)) {
      startMatch(world);
      playBlip();
    }
    if (!paused && world.phase !== 'title') {
      step(world, input, dt, false);
    }
    if (world.phase === 'title') world.time += dt;
    drainEvents();
  }
  input.endFrame();
  render(ctx, world);
}

function restart() {
  const fresh = createWorld((Math.random() * 1e9) | 0);
  world.players = fresh.players;
  world.ball = fresh.ball;
  world.score = fresh.score;
  world.elapsed = 0;
  world.phase = 'title';
  world.excitement = 0.35;
  world.events = [];
  world.particles = [];
  world.message = '';
  world.messageTimer = 0;
  world.charge = 0;
  world.charging = false;
  world.goalBanner = 0;
  world.controlled = 3;
  startMatch(world);
  playBlip();
}

// Screenshot mode: stage the shot synchronously, paint it, and tell the
// screenshot tool the frame is ready. The world stays frozen afterwards.
if (params.shot) {
  stageShot(world, params.shot, params.seed);
  frozen = true;
  render(ctx, world);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
