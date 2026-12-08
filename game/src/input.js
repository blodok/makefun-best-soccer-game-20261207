// Keyboard and mouse, folded into one control shape per frame:
//   { moveX, moveY, shoot, passX, passY, passPressed, sprint, start }
// The AI autopilot produces the same shape, so the match never knows who plays.
const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let startPressed = false;
  let shootPressed = false;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' || event.code === 'Space') startPressed = true;
    if (event.code === 'Space') {
      shootPressed = true;
      event.preventDefault();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.add('sprint');
    if (MOVE_KEYS[event.code]) {
      keys.add(event.code);
      event.preventDefault();
    }
    if (event.code === 'KeyR') keys.add('restart');
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.delete('sprint');
    if (event.code === 'KeyR') keys.delete('restart');
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvas(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toCanvas(event);
    mouse.clicked = true;
    mouse.clickX = point.x;
    mouse.clickY = point.y;
  });

  return {
    /** Read this frame's controls and clear the one-shot presses. */
    poll() {
      let moveX = 0;
      let moveY = 0;
      for (const code of keys) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          moveX += dir[0];
          moveY += dir[1];
        }
      }
      const len = Math.hypot(moveX, moveY);
      if (len > 0) {
        moveX /= len;
        moveY /= len;
      }
      const control = {
        moveX,
        moveY,
        shoot: shootPressed,
        passX: mouse.clickX,
        passY: mouse.clickY,
        passPressed: mouse.clicked,
        sprint: keys.has('sprint'),
        start: startPressed,
        restart: keys.has('restart'),
        mouseX: mouse.x,
        mouseY: mouse.y,
      };
      mouse.clicked = false;
      startPressed = false;
      shootPressed = false;
      return control;
    },
  };
}
