import { describe, it, expect } from 'vitest';
import { TowerGrid } from '@core/TowerGrid';
import { ElevatorSystem } from '@core/ElevatorSystem';
import { ChibiAgentSystem } from '@core/ChibiAgentSystem';
import {
  createSpring,
  stepSpring,
  dampValue,
  dampAngle,
  sampleWindField,
  stepBallisticWithFloor,
  type BallisticBody,
} from '../../src/render/SpringPhysics';

describe('SpringPhysics (deterministic living physics)', () => {
  it('converges damped springs cleanly to target across underdamped, critical, and overdamped regimes', () => {
    const cases = [
      { label: 'underdamped', stiffness: 180, damping: 14 },
      { label: 'critical', stiffness: 144, damping: 24 },
      { label: 'overdamped', stiffness: 100, damping: 32 },
    ];

    for (const c of cases) {
      const s = createSpring(0);
      for (let i = 0; i < 360; i++) {
        stepSpring(s, 5.0, c.stiffness, c.damping, 1 / 60);
      }
      expect(s.value, `${c.label} value`).toBeCloseTo(5.0, 3);
      expect(Math.abs(s.velocity), `${c.label} velocity`).toBeLessThan(1e-2);
    }
  });

  it('produces zero NaN/Infinity and never explodes on extreme or invalid dt/inputs', () => {
    const extremeDts = [0, -1, 0.5, 10, 1e6, Infinity, -Infinity, NaN];
    for (const dt of extremeDts) {
      const s = createSpring(1);
      const out = stepSpring(s, 10, 400, 12, dt);
      expect(Number.isFinite(out), `out finite for dt=${dt}`).toBe(true);
      expect(Number.isFinite(s.value), `value finite for dt=${dt}`).toBe(true);
      expect(Number.isFinite(s.velocity), `velocity finite for dt=${dt}`).toBe(true);
      expect(Math.abs(out)).toBeLessThan(50);
    }

    const corrupted = { value: NaN, velocity: Infinity };
    const recovered = stepSpring(corrupted, 3, -50, NaN, 0.016);
    expect(Number.isFinite(recovered)).toBe(true);
    expect(Number.isFinite(corrupted.velocity)).toBe(true);
  });

  it('bounds overshoot for underdamped spring steps', () => {
    const s = createSpring(0);
    let maxVal = 0;
    let minVal = 0;
    for (let i = 0; i < 300; i++) {
      const v = stepSpring(s, 1.0, 220, 10, 1 / 60);
      if (v > maxVal) maxVal = v;
      if (v < minVal) minVal = v;
    }
    // Underdamped spring overshoots 1.0 slightly, but stays strictly bounded (< 1.6) and never goes negative
    expect(maxVal).toBeGreaterThan(1.02);
    expect(maxVal).toBeLessThan(1.6);
    expect(minVal).toBeGreaterThanOrEqual(0);
    expect(s.value).toBeCloseTo(1.0, 2);
  });

  it('dampValue is framerate-independent and converges monotonically', () => {
    const singleStep = dampValue(2, 10, 6, 0.1);
    const half1 = dampValue(2, 10, 6, 0.05);
    const half2 = dampValue(half1, 10, 6, 0.05);
    expect(half2).toBeCloseTo(singleStep, 10);

    let v = 0;
    for (let i = 0; i < 120; i++) {
      const next = dampValue(v, 4, 8, 1 / 60);
      expect(next).toBeGreaterThanOrEqual(v);
      expect(next).toBeLessThanOrEqual(4);
      v = next;
    }
    expect(v).toBeCloseTo(4, 4);
    expect(Number.isFinite(dampValue(NaN, 5, 6, 0.016))).toBe(true);
  });

  it('dampAngle wraps via the shortest arc across -PI/+PI and 0/2*PI', () => {
    // Near +PI turning slightly past +PI to -3.0 (shortest arc is +0.283 rad, NOT -6.0 rad)
    const stepped = dampAngle(3.0, -3.0, 12, 0.016);
    expect(stepped).toBeGreaterThan(3.0);
    expect(stepped - 3.0).toBeLessThan(0.29);

    // Near 0 turning slightly negative toward 2*PI - 0.1 (shortest arc is -0.2 rad)
    const steppedBack = dampAngle(0.1, Math.PI * 2 - 0.1, 12, 0.016);
    expect(steppedBack).toBeLessThan(0.1);
    expect(0.1 - steppedBack).toBeLessThan(0.2);

    // Converges to angular equivalence with target
    let angle = 3.0;
    for (let i = 0; i < 180; i++) {
      angle = dampAngle(angle, -3.0, 10, 1 / 60);
    }
    expect(Math.sin(angle)).toBeCloseTo(Math.sin(-3.0), 4);
    expect(Math.cos(angle)).toBeCloseTo(Math.cos(-3.0), 4);
  });

  it('sampleWindField is deterministic and amplifies wind during rainy weather', () => {
    const a1 = sampleWindField(4.2, 'sakura', 1.5);
    const a2 = sampleWindField(4.2, 'sakura', 1.5);
    expect(a1).toEqual(a2);

    const sampleStats = (weather: 'sunny' | 'sakura' | 'rainy') => {
      let peakGust = 0;
      let peakSway = 0;
      let peakSlant = 0;
      for (let i = 0; i < 120; i++) {
        const w = sampleWindField(i * 0.1, weather, 0.3);
        expect(Number.isFinite(w.gustX)).toBe(true);
        expect(Number.isFinite(w.swayPrimary)).toBe(true);
        expect(Number.isFinite(w.swaySecondary)).toBe(true);
        expect(Number.isFinite(w.slantRad)).toBe(true);
        peakGust = Math.max(peakGust, Math.abs(w.gustX));
        peakSway = Math.max(peakSway, Math.abs(w.swayPrimary));
        peakSlant = Math.max(peakSlant, Math.abs(w.slantRad));
      }
      return { peakGust, peakSway, peakSlant };
    };

    const sunny = sampleStats('sunny');
    const sakura = sampleStats('sakura');
    const rainy = sampleStats('rainy');

    expect(sakura.peakGust).toBeGreaterThan(sunny.peakGust);
    expect(rainy.peakGust).toBeGreaterThan(sakura.peakGust * 1.4);
    expect(rainy.peakSway).toBeGreaterThan(sunny.peakSway * 2.0);
    expect(rainy.peakSlant).toBeGreaterThan(sunny.peakSlant * 2.0);
  });

  it('stepBallisticWithFloor simulates gravity, exact bounce restitution, and clean floor settling', () => {
    const body: BallisticBody = {
      x: 0,
      y: 2.0,
      vx: 1.5,
      vy: 0,
      restitution: 0.45,
      gravity: -13.5,
    };

    let bounceCount = 0;
    let firstBounceVy = 0;
    let prevVyBeforeImpact = 0;

    for (let i = 0; i < 300; i++) {
      const preVy = body.vy;
      const bounced = stepBallisticWithFloor(body, 0.5, 1 / 60);
      expect(body.y).toBeGreaterThanOrEqual(0.5);
      expect(Number.isFinite(body.x)).toBe(true);
      expect(Number.isFinite(body.y)).toBe(true);
      expect(Number.isFinite(body.vx)).toBe(true);
      expect(Number.isFinite(body.vy)).toBe(true);

      if (bounced) {
        bounceCount++;
        if (bounceCount === 1) {
          prevVyBeforeImpact = preVy + body.gravity * (1 / 60);
          firstBounceVy = body.vy;
        }
      }
    }

    expect(bounceCount).toBeGreaterThanOrEqual(2);
    expect(firstBounceVy).toBeCloseTo(-prevVyBeforeImpact * 0.45, 4);
    expect(body.y).toBe(0.5);
    expect(body.vy).toBe(0);

    // Once settled, 120 more frames should produce zero micro-bounces or vertical drift
    for (let i = 0; i < 120; i++) {
      const bouncedAfterSettle = stepBallisticWithFloor(body, 0.5, 1 / 60);
      expect(bouncedAfterSettle).toBe(false);
      expect(body.y).toBe(0.5);
      expect(body.vy).toBe(0);
    }

    // Extreme dt does not tunnel below floor or produce NaN
    const extremeBody: BallisticBody = {
      x: 0,
      y: 1.0,
      vx: 2,
      vy: -50,
      restitution: 0.5,
      gravity: -13.5,
    };
    stepBallisticWithFloor(extremeBody, 0.25, 1000);
    expect(extremeBody.y).toBeGreaterThanOrEqual(0.25);
    expect(Number.isFinite(extremeBody.vy)).toBe(true);
  });

  it('ChibiAgentSystem applies varied walk speed multipliers and cheerful ambient greet bubbles in Cafe/Lobby', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 2);
    grid.placeRoom(1, 0, 'lobby', 2);
    const cafeRes = grid.placeRoom(1, 2, 'cafe', 2);
    expect(cafeRes.ok).toBe(true);
    if (!cafeRes.ok) return;

    const elev = new ElevatorSystem(grid);
    // Deterministic alternating RNG so two visitors get distinct speeds and trigger ambient greeting
    let call = 0;
    const seq = [0.05, 0.05, 0.95, 0.95, 0.1, 0.2, 0.3];
    const chibis = new ChibiAgentSystem(() => seq[call++ % seq.length]);

    const a1 = chibis.spawnStreetVisitor(grid, 'morning', 'sunny', cafeRes.data!.room.id);
    const a2 = chibis.spawnStreetVisitor(grid, 'morning', 'sunny', cafeRes.data!.room.id);
    expect(a1).not.toBeNull();
    expect(a2).not.toBeNull();

    const sawDifferentPositions = { value: false };
    const sawAmbientGreet = { value: false };
    const greetBubbles = new Set(['♪', '✨', '☺', '👋']);

    for (let i = 0; i < 40; i++) {
      chibis.step(0.1, grid, elev, 'morning', 'sunny', 1, 500);
      const agents = chibis.getAgents();
      if (agents.length === 2 && Math.abs(agents[0].slotX - agents[1].slotX) > 0.02) {
        sawDifferentPositions.value = true;
      }
      if (agents.some((a) => a.bubbleText !== null && greetBubbles.has(a.bubbleText))) {
        sawAmbientGreet.value = true;
      }
    }

    expect(sawDifferentPositions.value).toBe(true);
    expect(sawAmbientGreet.value).toBe(true);
  });
});
