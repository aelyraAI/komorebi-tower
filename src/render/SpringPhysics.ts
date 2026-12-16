import type { WeatherType } from '@core/types';

export interface SpringState {
  value: number;
  velocity: number;
}

export interface WindSample {
  gustX: number;
  swayPrimary: number;
  swaySecondary: number;
  slantRad: number;
}

export interface BallisticBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  restitution: number;
  gravity: number;
}

const MAX_SPRING_DT_SEC = 0.05;
const MAX_BALLISTIC_DT_SEC = 0.05;
const TWO_PI = Math.PI * 2;
const MIN_RESTING_IMPACT_SPEED = 0.28;

/** Creates a deterministic spring state initialized at rest. */
export function createSpring(initial = 0): SpringState {
  return {
    value: Number.isFinite(initial) ? initial : 0,
    velocity: 0,
  };
}

/**
 * Advances a damped harmonic spring (`x'' + damping*x' + stiffness*(x - target) = 0`)
 * using exact analytical integration and clamped `dtSec <= 0.05` so large frame hitches
 * never explode or produce NaN/Infinity.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dtSec: number,
): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  if (!Number.isFinite(state.value)) {
    state.value = safeTarget;
  }
  if (!Number.isFinite(state.velocity)) {
    state.velocity = 0;
  }
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return state.value;
  }

  const dt = Math.min(dtSec, MAX_SPRING_DT_SEC);
  const k = Number.isFinite(stiffness) && stiffness > 0 ? stiffness : 0;
  const c = Number.isFinite(damping) && damping > 0 ? damping : 0;

  const y0 = state.value - safeTarget;
  const v0 = state.velocity;

  let y: number;
  let v: number;

  if (k === 0) {
    if (c === 0) {
      y = y0 + v0 * dt;
      v = v0;
    } else {
      const e = Math.exp(-c * dt);
      y = y0 + (v0 / c) * (1 - e);
      v = v0 * e;
    }
  } else {
    const disc = c * c - 4 * k;
    const critEps = 1e-8 * Math.max(1, k);

    if (Math.abs(disc) <= critEps) {
      const r = -0.5 * c;
      const e = Math.exp(r * dt);
      const c2 = v0 - r * y0;
      const poly = y0 + c2 * dt;
      y = poly * e;
      v = (c2 + r * poly) * e;
    } else if (disc < 0) {
      const alpha = -0.5 * c;
      const omegaD = 0.5 * Math.sqrt(-disc);
      const e = Math.exp(alpha * dt);
      const cos = Math.cos(omegaD * dt);
      const sin = Math.sin(omegaD * dt);
      const c1 = y0;
      const c2 = (v0 - alpha * y0) / omegaD;
      y = e * (c1 * cos + c2 * sin);
      v = e * ((alpha * c1 + omegaD * c2) * cos + (alpha * c2 - omegaD * c1) * sin);
    } else {
      const sqrtDisc = Math.sqrt(disc);
      const r2 = -0.5 * (c + sqrtDisc);
      const r1 = (-2 * k) / (c + sqrtDisc);
      const c2 = (r1 * y0 - v0) / sqrtDisc;
      const c1 = y0 - c2;
      const e1 = Math.exp(r1 * dt);
      const e2 = Math.exp(r2 * dt);
      y = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }
  }

  state.value = Number.isFinite(safeTarget + y) ? safeTarget + y : safeTarget;
  state.velocity = Number.isFinite(v) ? v : 0;
  return state.value;
}

/** Framerate-independent exponential damping toward `target`. */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSec: number,
): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const safeCurrent = Number.isFinite(current) ? current : safeTarget;
  if (!Number.isFinite(target)) return safeCurrent;
  if (!Number.isFinite(dtSec) || dtSec <= 0) return safeCurrent;
  if (!Number.isFinite(lambda) || lambda <= 0) return safeCurrent;

  const alpha = 1 - Math.exp(-lambda * dtSec);
  return safeCurrent + (safeTarget - safeCurrent) * alpha;
}

/** Framerate-independent shortest-arc angular damping in radians. */
export function dampAngle(
  current: number,
  target: number,
  lambda: number,
  dtSec: number,
): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const safeCurrent = Number.isFinite(current) ? current : safeTarget;
  if (!Number.isFinite(target)) return safeCurrent;
  if (!Number.isFinite(dtSec) || dtSec <= 0) return safeCurrent;
  if (!Number.isFinite(lambda) || lambda <= 0) return safeCurrent;

  let delta = (safeTarget - safeCurrent + Math.PI) % TWO_PI;
  if (delta < 0) delta += TWO_PI;
  delta -= Math.PI;

  const alpha = 1 - Math.exp(-lambda * dtSec);
  return safeCurrent + delta * alpha;
}

/**
 * Deterministic multi-frequency wind sampler for trees, bushes, crane hooks,
 * umbrellas, and fluttering sakura petals.
 */
export function sampleWindField(
  timeSec: number,
  weather: WeatherType,
  phaseOffset = 0,
): WindSample {
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const phase = Number.isFinite(phaseOffset) ? phaseOffset : 0;
  const u = t + phase;

  let amp = 0.45;
  let gustBase = 0.25;
  let slantBase = 0.03;

  if (weather === 'sakura') {
    amp = 0.75;
    gustBase = 0.55;
    slantBase = 0.07;
  } else if (weather === 'rainy') {
    amp = 1.45;
    gustBase = 1.25;
    slantBase = 0.16;
  }

  const swayPrimary =
    amp * (0.65 * Math.sin(u * 1.35 + phase * 0.7) + 0.35 * Math.sin(u * 2.17 + 1.1));
  const swaySecondary =
    amp * (0.6 * Math.cos(u * 2.63 + phase * 1.3) + 0.4 * Math.sin(u * 4.11 + 0.5));
  const gustEnvelope = 0.5 + 0.5 * Math.sin(u * 0.47 + phase * 0.35);
  const gustX = gustBase * (0.45 + 0.55 * gustEnvelope) + 0.3 * swayPrimary;
  const slantRad = slantBase + swayPrimary * 0.045 + swaySecondary * 0.018;

  return {
    gustX,
    swayPrimary,
    swaySecondary,
    slantRad,
  };
}

/**
 * Steps a 2D ballistic body with gravity and bounces it against `floorY`.
 * Returns `true` on frames where a measurable bounce occurred.
 */
export function stepBallisticWithFloor(
  body: BallisticBody,
  floorY: number,
  dtSec: number,
): boolean {
  const safeFloorY = Number.isFinite(floorY) ? floorY : 0;
  if (!Number.isFinite(body.x)) body.x = 0;
  if (!Number.isFinite(body.y)) body.y = safeFloorY;
  if (!Number.isFinite(body.vx)) body.vx = 0;
  if (!Number.isFinite(body.vy)) body.vy = 0;

  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return false;
  }

  const dt = Math.min(dtSec, MAX_BALLISTIC_DT_SEC);
  const gravity = Number.isFinite(body.gravity) ? body.gravity : -13.5;
  const restitution = Number.isFinite(body.restitution)
    ? Math.max(0, Math.min(1, body.restitution))
    : 0.45;

  // Already resting on the floor without upward velocity: stay settled without micro-jitter
  if (body.y <= safeFloorY && body.vy <= 0) {
    body.y = safeFloorY;
    body.vy = 0;
    body.vx *= Math.exp(-6 * dt);
    return false;
  }

  body.vy += gravity * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;

  if (body.y <= safeFloorY) {
    body.y = safeFloorY;
    if (body.vy < 0) {
      const impactSpeed = -body.vy;
      const restingThreshold = Math.max(MIN_RESTING_IMPACT_SPEED, Math.abs(gravity) * dt * 1.5);
      if (impactSpeed < restingThreshold || restitution <= 0.001) {
        body.vy = 0;
        body.vx *= Math.exp(-6 * dt);
        return false;
      }
      body.vy = impactSpeed * restitution;
      body.vx *= 0.85;
      return true;
    }
  }

  return false;
}
