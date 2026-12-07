// Sunset Strikers — keyboard and mouse, read once per frame.
// `pressed` flags are edges: true for exactly the frame the key went down,
// so a tap shoots once and a held key charges. main.js clears them after
// each step.

export function createInput(canvas) {
  const input = {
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
  const keys = new Set();

  function keyOf(e) {
    return e.code;
  }

  function sync() {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.shootHeld = keys.has('Space');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(keyOf(e));
    if (e.code === 'Space') input.shootPressed = true;
    if (e.code === 'KeyX') input.passPressed = true;
    if (e.code === 'KeyP' || e.code === 'Escape') input.pausePressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
    if (e.code === 'Enter') input.confirmPressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
    sync();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyOf(e));
    sync();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    sync();
  });

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseClicked = true;
    input.passPressed = true;
  });

  input.endFrame = function endFrame() {
    input.shootPressed = false;
    input.passPressed = false;
    input.pausePressed = false;
    input.restartPressed = false;
    input.confirmPressed = false;
    input.mutePressed = false;
    input.mouseClicked = false;
  };
  return input;
}
