const turn = Math.PI * 2;

export function angleDelta(from: number, to: number) {
  const d = to - from;
  return Math.atan2(Math.sin(d), Math.cos(d));
}

/** Exact critically damped step. Retain velocity between pointer samples. */
export function advanceGaze(
  angle: number,
  velocity: number,
  target: number,
  dt: number,
) {
  const error = -angleDelta(angle, target);
  const step = damp(error, velocity, dt, 24);
  return {
    angle: step.settled ? target : (angle + step.offset - error) % turn,
    velocity: step.velocity,
    settled: step.settled,
  };
}

export function damp(
  error: number,
  velocity: number,
  dt: number,
  rate: number,
) {
  const decay = Math.exp(-rate * dt);
  const impulse = (velocity + rate * error) * dt;
  const next = (error + impulse) * decay;
  const speed = (velocity - rate * impulse) * decay;
  if (Math.abs(next) < 0.0007 && Math.abs(speed) < 0.018) {
    return { offset: 0, velocity: 0, settled: true };
  }
  return {
    offset: next,
    velocity: speed,
    settled: false,
  };
}

// Every eighth frame in the new 480-frame clockwise loop.
export const gazeAngles = Array.from({ length: 60 }, (_, i) => i * 6);

export function gazePair(angle: number) {
  const degrees = ((((angle * 180) / Math.PI) % 360) + 360) % 360;
  const end = gazeAngles.findIndex((value) => value > degrees);
  const first = (end < 0 ? gazeAngles.length : end) - 1;
  const start = gazeAngles[first]!;
  const span = (gazeAngles[first + 1] ?? 360) - start;
  return {
    first,
    second: (first + 1) % gazeAngles.length,
    fraction: (degrees - start) / span,
  };
}

// Original closures around frames 28, 81, 122, 145 and 165. Crossings only
// start a blink. Its duration is independent of pointer speed and direction.
const blinkAngles = [41, 150, 243, 277, 328].map(
  (deg) => (deg * Math.PI) / 180,
);
export function createBlink() {
  let started = -Infinity;
  let previous = 0;
  let travel = 0;
  return (angle: number, now: number) => {
    const delta = angleDelta(previous, angle);
    travel += Math.abs(delta);
    if (now - started >= 610 && Math.abs(delta) > 0.00001) {
      const crossed = blinkAngles.some((mark) => {
        const offset = angleDelta(previous, mark);
        return offset * delta > 0 && Math.abs(offset) <= Math.abs(delta);
      });
      if (crossed || (travel > Math.PI * 1.1 && now - started > 2300)) {
        started = now;
        travel = 0;
      }
    }
    previous = angle;
    const age = now - started;
    const t = Math.max(0, Math.min(1, age / 74, (224 - age) / 111));
    return { amount: t * t * (3 - 2 * t), active: age < 224 };
  };
}
