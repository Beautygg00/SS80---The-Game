// Unified PS4 (DualShock 4), PS5 (DualSense) & Xbox Gamepad reader
// Handles both W3C "standard" mapping and raw non-standard DualShock 4 fallback!

const DEFAULT_EDGE = () => ({
  up: false,
  down: false,
  left: false,
  right: false,
  light: false,
  heavy: false,
  sp1: false,
  sp2: false,
  sup: false,
  confirm: false,
  back: false,
  pause: false,
  stage: false,
});

function isRawDualShock(pad) {
  if (!pad || pad.mapping === 'standard') return false;
  const id = (pad.id || '').toLowerCase();
  return (
    id.includes('054c') || // Sony vendor ID (PS4/PS5)
    id.includes('dualshock') ||
    id.includes('dualsense') ||
    id.includes('wireless controller') ||
    id.includes('sony')
  );
}

function readHatDpad(pad) {
  // Some non-standard DS4/DS5 drivers expose D-Pad on axis 9 as a hat value (-1..1)
  const hat = pad.axes?.[9]?.getValue ? pad.axes[9].getValue() : null;
  if (hat === null || hat === undefined || Math.abs(hat) > 1.05) {
    return { up: false, down: false, left: false, right: false };
  }
  // Standard HID hat mapping: -1=N, -0.71=NE, -0.43=E, -0.14=SE, 0.14=S, 0.43=SW, 0.71=W, 1=NW, >1.1=center
  return {
    up: hat < -0.65 || hat > 0.85,
    right: hat > -0.85 && hat < -0.05,
    down: hat > -0.25 && hat < 0.55,
    left: hat > 0.35 && hat <= 1.05,
  };
}

export class GamepadReader {
  constructor() {
    this.prev = [DEFAULT_EDGE(), DEFAULT_EDGE()];
  }

  reset() {
    this.prev = [DEFAULT_EDGE(), DEFAULT_EDGE()];
  }

  read(scene, padIndex = 0) {
    const pad = scene.input?.gamepad?.getPad(padIndex);
    const prev = this.prev[padIndex] || DEFAULT_EDGE();

    if (!pad) {
      this.prev[padIndex] = DEFAULT_EDGE();
      return {
        connected: false,
        left: false,
        right: false,
        up: false,
        down: false,
        upHeld: false,
        downHeld: false,
        leftJustPressed: false,
        rightJustPressed: false,
        upJustPressed: false,
        downJustPressed: false,
        block: false,
        lightJustPressed: false,
        heavyJustPressed: false,
        special1JustPressed: false,
        special2JustPressed: false,
        superJustPressed: false,
        confirmJustPressed: false,
        backJustPressed: false,
        pauseJustPressed: false,
        stageJustPressed: false,
      };
    }

    const rawSony = isRawDualShock(pad);
    const btnPressed = (i, analogThreshold = 0.35) => {
      const b = pad.buttons?.[i];
      if (!b) return false;
      return !!b.pressed || (typeof b.value === 'number' && b.value > analogThreshold);
    };

    const stickX = pad.leftStick?.x ?? 0;
    const stickY = pad.leftStick?.y ?? 0;
    const hat = rawSony ? readHatDpad(pad) : { up: false, down: false, left: false, right: false };

    const leftHeld = !!pad.left || btnPressed(14) || hat.left || stickX < -0.42;
    const rightHeld = !!pad.right || btnPressed(15) || hat.right || stickX > 0.42;
    const upHeld = !!pad.up || btnPressed(12) || hat.up || stickY < -0.50;
    const downHeld = !!pad.down || btnPressed(13) || hat.down || stickY > 0.45;

    // Button mapping:
    // Standard (PS4/PS5/Xbox): 0=Cross(×), 1=Circle(○), 2=Square(□), 3=Triangle(△), 4=L1, 5=R1, 6=L2, 7=R2, 9=Options
    // Raw non-standard DS4:    0=Square(□), 1=Cross(×), 2=Circle(○), 3=Triangle(△), 4=L1, 5=R1, 6=L2, 7=R2, 9=Options
    const cross = rawSony ? btnPressed(1) : btnPressed(0);
    const circle = rawSony ? btnPressed(2) : btnPressed(1);
    const square = rawSony ? btnPressed(0) : btnPressed(2);
    const triangle = btnPressed(3);
    const l1 = btnPressed(4);
    const r1 = btnPressed(5);
    const l2 = btnPressed(6, 0.25);
    const r2 = btnPressed(7, 0.25);
    const options = btnPressed(9);

    const lightNow = square;
    const heavyNow = circle;
    const sp1Now = cross;
    const sp2Now = l2 || r2;
    const supNow = triangle;
    const blockHeld = l1 || r1;
    const confirmNow = cross || options;
    const backNow = circle;
    const stageNow = l1 || r1;

    const out = {
      connected: true,
      left: leftHeld,
      right: rightHeld,
      up: upHeld && !prev.up,
      down: downHeld,
      upHeld,
      downHeld,
      leftJustPressed: leftHeld && !prev.left,
      rightJustPressed: rightHeld && !prev.right,
      upJustPressed: upHeld && !prev.up,
      downJustPressed: downHeld && !prev.down,
      block: blockHeld,
      lightJustPressed: lightNow && !prev.light,
      heavyJustPressed: heavyNow && !prev.heavy,
      special1JustPressed: sp1Now && !prev.sp1,
      special2JustPressed: sp2Now && !prev.sp2,
      superJustPressed: supNow && !prev.sup,
      confirmJustPressed: confirmNow && !prev.confirm,
      backJustPressed: backNow && !prev.back,
      pauseJustPressed: options && !prev.pause,
      stageJustPressed: stageNow && !prev.stage,
    };

    this.prev[padIndex] = {
      up: upHeld,
      down: downHeld,
      left: leftHeld,
      right: rightHeld,
      light: lightNow,
      heavy: heavyNow,
      sp1: sp1Now,
      sp2: sp2Now,
      sup: supNow,
      confirm: confirmNow,
      back: backNow,
      pause: options,
      stage: stageNow,
    };

    return out;
  }
}
