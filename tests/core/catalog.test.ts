import { describe, it, expect } from 'vitest';
import {
  ROOM_CATALOG,
  TENANT_CANDIDATES,
  STAR_THRESHOLDS,
  FACADE_SKINS,
  getStarUnlockRank,
  INITIAL_MONEY,
  INITIAL_PLOT_WIDTH,
  INITIAL_POWER_CAPACITY,
} from '@core/catalog';
import type { RoomType } from '@core/types';

const ALL_ROOM_TYPES: RoomType[] = [
  'lobby',
  'elevator',
  'cafe',
  'apartment',
  'office',
  'minimarket',
  'escalator',
  'arcade',
  'utility_b1',
  'express_elevator',
  'restaurant',
  'penthouse',
  'rooftop_solar',
  'rooftop_garden',
  'rooftop_sign',
];

describe('Core Catalog (Task 2)', () => {
  it('has valid baseline constants matching spec', () => {
    expect(INITIAL_MONEY).toBe(25000);
    expect(INITIAL_PLOT_WIDTH).toBe(6);
    expect(INITIAL_POWER_CAPACITY).toBe(10);
  });

  it('defines every RoomType with valid dimensions, cost, and 3 upgrade levels', () => {
    expect(Object.keys(ROOM_CATALOG).sort()).toEqual([...ALL_ROOM_TYPES].sort());

    for (const roomType of ALL_ROOM_TYPES) {
      const def = ROOM_CATALOG[roomType];
      expect(def.type).toBe(roomType);
      expect(def.widthSlots).toBeGreaterThanOrEqual(1);
      expect(def.widthSlots).toBeLessThanOrEqual(6);
      expect(def.buildCost).toBeGreaterThan(0);
      expect(def.levels).toHaveLength(3);
      expect(def.levels.map((l) => l.level)).toEqual([1, 2, 3]);
    }
  });

  it('provides tenant candidates for apartment, office, and penthouse', () => {
    expect(TENANT_CANDIDATES.length).toBeGreaterThanOrEqual(6);
    const aptCandidates = TENANT_CANDIDATES.filter((c) => c.roomTypes.includes('apartment'));
    const officeCandidates = TENANT_CANDIDATES.filter((c) => c.roomTypes.includes('office'));

    expect(aptCandidates.length).toBeGreaterThan(0);
    expect(officeCandidates.length).toBeGreaterThan(0);

    for (const candidate of TENANT_CANDIDATES) {
      expect(candidate.id.trim().length).toBeGreaterThan(0);
      expect(candidate.name.trim().length).toBeGreaterThan(0);
      expect(candidate.role.trim().length).toBeGreaterThan(0);
      expect(candidate.dailyRent).toBeGreaterThan(0);
    }
  });

  it('defines star thresholds, facade skins, and getStarUnlockRank helper', () => {
    expect(STAR_THRESHOLDS.length).toBeGreaterThanOrEqual(5);
    expect(FACADE_SKINS.map((s) => s.id)).toEqual([
      'cozy_brick',
      'sakura_modern',
      'shibuya_neon',
    ]);
    expect(getStarUnlockRank(0.5)).toBe(1);
    expect(getStarUnlockRank(1.0)).toBe(1);
    expect(getStarUnlockRank(2.0)).toBe(2);
    expect(getStarUnlockRank(3.4)).toBe(3);
    expect(getStarUnlockRank(4.0)).toBe(4);
    expect(getStarUnlockRank(5.0)).toBe(5);
  });
});
