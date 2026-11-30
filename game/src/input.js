// VOIDLIGHT input: keyboard (WASD + arrows) and mouse (aim + fire) in one
// place. The world reads this object every step; nothing else touches keys.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    firing: false,
    pressed: new Set(),
  };

  function updateMove() {
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    input.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    input.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    if (input.moveX !== 0 && input.moveY !== 0) {
      input.moveX *= Math.SQRT1_2;
      input.moveY *= Math.SQRT1_2;
    }
  }

  function aimFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    input.aimX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.aimY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
    if (event.code === 'Space') input.firing = true;
    updateMove();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') input.firing = false;
    updateMove();
  });
  canvas.addEventListener('mousemove', aimFromEvent);
  canvas.addEventListener('mousedown', (event) => {
    aimFromEvent(event);
    input.firing = true;
  });
  window.addEventListener('mouseup', () => {
    input.firing = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  // Start aiming at the centre so the ship has a direction before the mouse moves.
  input.aimX = canvas.width / 2;
  input.aimY = canvas.height / 2 - 120;
  return input;
}
