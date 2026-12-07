// Sunset Strikers — screenshot staging. With ?shot=start|play|goal|end the
// game fast-forwards itself with a fixed seed and a fixed timestep, so the
// screenshots are real renders of the real rules: the title screen, open
// play, a goal banner with confetti, and the full-time screen. Nothing here
// paints a fake frame; it only plays the match forward and freezes it.

import { MATCH_SECONDS } from './config.js';
import { createWorld, startMatch, step } from './world.js';

const DT = 1 / 60;
const IDLE_INPUT = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false,
  shootHeld: false,
  shootPressed: false,
  passPressed: false,
  pausePressed: false,
  restartPressed: false,
  confirmPressed: false,
  mutePressed: false,
  mouseX: 0,
  mouseY: 0,
  mouseClicked: false,
};

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot'), seed: Number(q.get('seed') || 7) };
}

// Play the match forward until `until(world)` is true, at most `maxSteps`
// fixed steps. Every player is AI-driven (autopilot), so the human's shirt
// is steered by the same brain the opponents use.
function fastForward(world, until, maxSteps) {
  let steps = 0;
  while (!until(world) && steps < maxSteps) {
    step(world, IDLE_INPUT, DT, true);
    steps++;
  }
  return steps;
}

export function stageShot(world, shot, seed = 7) {
  if (!shot) return false;
  if (shot === 'start') {
    // Title screen over the formation, ball on the centre spot.
    return true;
  }
  startMatch(world);
  if (shot === 'play') {
    // Twenty-odd seconds in: open play, the ball alive, the clock running.
    // If a goal interrupts, play through the banner and keep going until
    // the clock says the moment has passed.
    fastForward(world, (w) => w.elapsed >= 24 && w.phase === 'play', 60 * 120);
    return true;
  }
  if (shot === 'goal') {
    // First goal of the match, frozen on the banner with the confetti. A
    // single seed may play out goalless, so try the next seeds in turn
    // until one produces a goal — still fully deterministic.
    for (let s = 0; s < 6; s++) {
      const fresh = createWorld(seed + s);
      Object.assign(world, fresh);
      startMatch(world);
      fastForward(world, (w) => w.phase === 'goal', 60 * 110);
      if (world.phase === 'goal') return true;
    }
    return true;
  }
  if (shot === 'end') {
    // The full ninety seconds, frozen on the full-time screen.
    fastForward(world, (w) => w.phase === 'fulltime', 60 * 240);
    return true;
  }
  return false;
}

export { MATCH_SECONDS };
