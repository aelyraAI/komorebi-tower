import { describe, it, expect, beforeEach } from 'vitest';
import type { SavePayloadV1 } from '@core/types';
import {
  SaveStorage,
  parseAndMigrateSave,
  type StorageBackend,
} from '../../src/platform/SaveStorage';

function createMemoryStorage(): StorageBackend & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    async getItem(key: string): Promise<string | null> {
      return map.get(key) ?? null;
    },
    async setItem(key: string, value: string): Promise<void> {
      map.set(key, value);
    },
    async removeItem(key: string): Promise<void> {
      map.delete(key);
    },
  };
}

function makeSampleSave(overrides: Partial<SavePayloadV1> = {}): SavePayloadV1 {
  return {
    schemaVersion: 1,
    districtId: 'komorebi_central',
    day: 4,
    minuteOfDay: 780,
    money: 31450,
    starRating: 2.5,
    weather: 'sakura',
    activeFacadeSkin: 'sakura_modern',
    unlockedSkins: ['cozy_brick', 'sakura_modern'],
    autoRentEnabled: false,
    cityGrantLastDay: -99,
    plotWidth: 6,
    floors: [
      { floorIndex: 1, built: true },
      { floorIndex: 2, built: true },
    ],
    rooms: [
      {
        id: 'room_1',
        type: 'lobby',
        floor: 1,
        startSlot: 0,
        widthSlots: 2,
        level: 1,
        tenantId: null,
        incidentActive: false,
      },
      {
        id: 'room_2',
        type: 'elevator',
        floor: 1,
        startSlot: 2,
        widthSlots: 1,
        level: 1,
        tenantId: null,
        incidentActive: false,
      },
      {
        id: 'room_3',
        type: 'apartment',
        floor: 2,
        startSlot: 0,
        widthSlots: 2,
        level: 2,
        tenantId: 'ten_student_mei',
        incidentActive: false,
      },
    ],
    elevators: [
      {
        id: 'elev_1',
        startSlot: 2,
        isExpress: false,
        level: 1,
        currentFloorFloat: 1,
        targetFloor: 1,
        direction: 0,
        doorTimerSec: 0,
        capacity: 4,
        passengers: [],
        queueByFloor: {},
      },
    ],
    almanac: [
      {
        profileId: 'ten_student_mei',
        name: 'Mei',
        role: 'Mahasiswi Seni',
        isVip: false,
        visits: 5,
        familiarity: 'regular',
        unlockedAtDay: 2,
        bio: { id: 'Bio ID', en: 'Bio EN' },
        hairColor: '#1e1b4b',
        outfitColor: '#f59e0b',
      },
    ],
    milestones: [
      {
        id: 'ms_first_tenant',
        title: { id: 'Penyewa Pertama', en: 'First Resident' },
        unlocked: true,
        unlockedAtDay: 2,
        rewardSkinId: null,
      },
    ],
    ...overrides,
  };
}

describe('SaveStorage & parseAndMigrateSave (Task 7)', () => {
  let backend: StorageBackend & { map: Map<string, string> };
  let storage: SaveStorage;

  beforeEach(() => {
    backend = createMemoryStorage();
    storage = new SaveStorage(backend);
  });

  it('round-trips export and import preserving day, rooms, almanac, and money', async () => {
    const sample = makeSampleSave();
    const exported = storage.exportJsonString(sample);

    const imported = await storage.importJsonString(exported);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    expect(imported.data?.day).toBe(4);
    expect(imported.data?.money).toBe(31450);
    expect(imported.data?.rooms).toHaveLength(3);
    expect(imported.data?.almanac).toHaveLength(1);
    expect(imported.data?.almanac[0].profileId).toBe('ten_student_mei');

    const loaded = await storage.loadLocal();
    expect(loaded).not.toBeNull();
    expect(loaded?.day).toBe(4);
    expect(loaded?.money).toBe(31450);
    expect(loaded?.rooms[2].tenantId).toBe('ten_student_mei');
  });

  it('rejects malformed JSON without overwriting existing active save', async () => {
    const validSave = makeSampleSave({ day: 7, money: 52000 });
    await storage.saveLocal(validSave);

    const badResult = await storage.importJsonString('{"schemaVersion": 1, "day": BROKEN');
    expect(badResult.ok).toBe(false);

    const active = await storage.loadLocal();
    expect(active).not.toBeNull();
    expect(active?.day).toBe(7);
    expect(active?.money).toBe(52000);
  });

  it('refuses saves from newer schema versions cleanly', () => {
    const newer = JSON.stringify({
      ...makeSampleSave(),
      schemaVersion: 99,
    });
    const parsed = parseAndMigrateSave(newer);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error).toMatch(/NEWER_SCHEMA_VERSION/i);
    }
  });

  it('migrates schemaVersion 1 save missing optional weather, chatter, facade skin, or almanac fields', () => {
    const minimalLegacyV1 = JSON.stringify({
      schemaVersion: 1,
      day: 2,
      money: 18500,
      floors: [{ floorIndex: 1, built: true }],
      rooms: [],
      chatterFeed: [{ id: 'old_field_ignored' }],
    });

    const parsed = parseAndMigrateSave(minimalLegacyV1);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.payload.schemaVersion).toBe(1);
    expect(parsed.payload.day).toBe(2);
    expect(parsed.payload.money).toBe(18500);
    expect(parsed.payload.weather).toBe('sunny');
    expect(parsed.payload.activeFacadeSkin).toBe('cozy_brick');
    expect(parsed.payload.unlockedSkins).toContain('cozy_brick');
    expect(parsed.payload.plotWidth).toBe(6);
    expect(parsed.payload.almanac).toEqual([]);
    expect(parsed.payload.elevators).toEqual([]);
    expect(parsed.payload.milestones.length).toBeGreaterThan(0);
    expect((parsed.payload as unknown as Record<string, unknown>)['chatterFeed']).toBeUndefined();
  });

  it('keeps previous good save in .bak and falls back to .bak when primary key is corrupted', async () => {
    const first = makeSampleSave({ day: 2, money: 20000 });
    const second = makeSampleSave({ day: 5, money: 44000 });

    await storage.saveLocal(first);
    await storage.saveLocal(second);

    // Corrupt primary save directly in storage
    await backend.setItem(SaveStorage.PRIMARY_KEY, '{corrupt_json');

    const loaded = await storage.loadLocal();
    expect(loaded).not.toBeNull();
    expect(loaded?.day).toBe(2);
    expect(loaded?.money).toBe(20000);
  });

  it('handles storage exceptions gracefully (Capacitor/restricted WebView safe)', async () => {
    const throwingBackend: StorageBackend = {
      async getItem() {
        throw new Error('QuotaExceeded or restricted');
      },
      async setItem() {
        throw new Error('QuotaExceeded');
      },
      async removeItem() {
        throw new Error('Restricted');
      },
    };
    const safeStorage = new SaveStorage(throwingBackend);
    await expect(safeStorage.saveLocal(makeSampleSave())).resolves.toBeUndefined();
    await expect(safeStorage.loadLocal()).resolves.toBeNull();
  });
});
