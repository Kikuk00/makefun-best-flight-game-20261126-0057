// input.js — keyboard and mouse, both steering the same plane.
// Keyboard: arrows/WASD pitch and roll, W/S also trim the throttle.
// Mouse: move to steer (position from centre = deflection), wheel = throttle,
// click the on-screen throttle bar or buttons to set it directly.

import { clamp } from './random.js';

export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0, // -1..1 from screen centre
    mouseY: 0,
    mouseActive: false,
    mouseSteer: false,
    wheelDelta: 0,
    throttleSet: null,
    clicked: null, // {x, y} in canvas pixels, consumed by the game
    lastActivity: 'keyboard',
  };
}

export function attachInput(input, canvas, onKey) {
  const keyHandler = (down) => (e) => {
    const gameKeys = [
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyP', 'KeyC', 'KeyG',
      'KeyM', 'KeyF', 'Enter', 'Digit1', 'Digit2', 'Digit3', 'Escape',
    ];
    if (gameKeys.includes(e.code)) e.preventDefault();
    if (down) {
      if (!e.repeat && onKey) onKey(e.code);
      input.keys.add(e.code);
      input.lastActivity = 'keyboard';
    } else {
      input.keys.delete(e.code);
    }
  };
  window.addEventListener('keydown', keyHandler(true));
  window.addEventListener('keyup', keyHandler(false));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    input.mouseY = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    input.mouseActive = true;
    input.mouseSteer = true;
    input.lastActivity = 'mouse';
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
    input.lastActivity = 'mouse';
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelDelta += -Math.sign(e.deltaY) * 0.12;
    input.lastActivity = 'mouse';
  }, { passive: false });
  canvas.addEventListener('mouseleave', () => {
    input.mouseSteer = false;
  });
}

export function readFlightInput(input) {
  const k = input.keys;
  let pitch = 0;
  let roll = 0;
  if (k.has('ArrowUp') || k.has('KeyW')) pitch += 1;
  if (k.has('ArrowDown') || k.has('KeyS')) pitch -= 1;
  if (k.has('ArrowLeft') || k.has('KeyA')) roll -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) roll += 1;

  // Mouse steering blends in when the mouse has moved recently; it never
  // fights the keyboard — the stronger deflection wins per axis.
  if (input.mouseSteer) {
    const mPitch = clamp(-input.mouseY * 1.15, -1, 1);
    const mRoll = clamp(input.mouseX * 1.15, -1, 1);
    if (Math.abs(mPitch) > Math.abs(pitch)) pitch = mPitch;
    if (Math.abs(mRoll) > Math.abs(roll)) roll = mRoll;
  }

  let throttleDelta = 0;
  if (k.has('ShiftLeft') || k.has('ShiftRight')) throttleDelta += 0.9;
  if (k.has('ControlLeft') || k.has('ControlRight')) throttleDelta -= 0.9;
  if (input.wheelDelta !== 0) {
    throttleDelta += input.wheelDelta * 4;
    input.wheelDelta = 0;
  }
  const throttleSet = input.throttleSet;
  input.throttleSet = null;
  return { pitch, roll, throttleDelta, throttleSet };
}

export function takeClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}
