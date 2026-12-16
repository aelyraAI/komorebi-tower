import { describe, it, expect } from 'vitest';
import {
  ALL_CHARACTER_PROFILES,
  MAIN_CHARACTERS,
  ROOM_CATALOG,
  STREET_VISITOR_PROFILES,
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
  'crew_room',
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

  it('defines every RoomType with valid dimensions, cost, and 5 upgrade levels', () => {
    expect(Object.keys(ROOM_CATALOG).sort()).toEqual([...ALL_ROOM_TYPES].sort());

    for (const roomType of ALL_ROOM_TYPES) {
      const def = ROOM_CATALOG[roomType];
      expect(def.type).toBe(roomType);
      expect(def.widthSlots).toBeGreaterThanOrEqual(1);
      expect(def.widthSlots).toBeLessThanOrEqual(6);
      expect(def.buildCost).toBeGreaterThan(0);
      expect(def.levels).toHaveLength(5);
      expect(def.levels.map((l) => l.level)).toEqual([1, 2, 3, 4, 5]);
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

  it('defines complete 28-character cast (2 main + 26 NPC) with full attributes', () => {
    expect(MAIN_CHARACTERS).toHaveLength(2);
    expect(TENANT_CANDIDATES).toHaveLength(17);
    expect(STREET_VISITOR_PROFILES).toHaveLength(10);
    expect(ALL_CHARACTER_PROFILES).toHaveLength(28);

    const prefabs = new Set<string>();
    const ids = new Set<string>();
    for (const c of ALL_CHARACTER_PROFILES) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(prefabs.has(c.modelPrefab)).toBe(false);
      prefabs.add(c.modelPrefab);
      expect(c.modelPrefab.startsWith('Chibi_')).toBe(true);
      expect(c.skinTone).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(c.outfitName.id.length).toBeGreaterThan(2);
      expect(c.faceStyle.length).toBeGreaterThan(2);
      expect(c.expression.id.length).toBeGreaterThan(2);
      expect(c.signatureTrait.id.length).toBeGreaterThan(2);
      expect(c.likes.id.length).toBeGreaterThan(2);
      expect(c.wealthTier.id.length).toBeGreaterThan(2);
      expect(c.wealthAmountYen).toBeGreaterThan(0);
    }
  });
});
