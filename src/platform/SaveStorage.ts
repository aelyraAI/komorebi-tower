import {
  DAY_START_MINUTE,
  INITIAL_MILESTONES,
  INITIAL_PLOT_WIDTH,
} from '@core/catalog';
import type {
  ActionResult,
  AlmanacEntry,
  ElevatorShaft,
  FacadeSkinId,
  FloorData,
  MilestoneState,
  RoomInstance,
  SavePayloadV1,
  WeatherType,
} from '@core/types';

export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export interface StorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

interface CapacitorPreferencesLike {
  get(opts: { key: string }): Promise<{ value: string | null }>;
  set(opts: { key: string; value: string }): Promise<void>;
  remove(opts: { key: string }): Promise<void>;
}

const VALID_WEATHERS: readonly WeatherType[] = ['sunny', 'rainy', 'sakura'];
const VALID_SKINS: readonly FacadeSkinId[] = [
  'cozy_brick',
  'sakura_modern',
  'shibuya_neon',
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sanitizeWeather(raw: unknown): WeatherType {
  if (typeof raw === 'string' && (VALID_WEATHERS as readonly string[]).includes(raw)) {
    return raw as WeatherType;
  }
  return 'sunny';
}

function sanitizeSkin(raw: unknown): FacadeSkinId {
  if (typeof raw === 'string' && (VALID_SKINS as readonly string[]).includes(raw)) {
    return raw as FacadeSkinId;
  }
  return 'cozy_brick';
}

function sanitizeUnlockedSkins(raw: unknown, activeSkin: FacadeSkinId): FacadeSkinId[] {
  const result = new Set<FacadeSkinId>(['cozy_brick']);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && (VALID_SKINS as readonly string[]).includes(item)) {
        result.add(item as FacadeSkinId);
      }
    }
  }
  result.add(activeSkin);
  return Array.from(result);
}

function sanitizeFloors(raw: unknown): FloorData[] | null {
  if (!Array.isArray(raw)) return null;
  const floors: FloorData[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (typeof item.floorIndex !== 'number' || !Number.isInteger(item.floorIndex)) {
      return null;
    }
    floors.push({
      floorIndex: item.floorIndex,
      built: typeof item.built === 'boolean' ? item.built : true,
    });
  }
  return floors;
}

function sanitizeRooms(raw: unknown): RoomInstance[] | null {
  if (!Array.isArray(raw)) return null;
  const rooms: RoomInstance[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) return null;
    if (
      typeof item.id !== 'string' ||
      typeof item.type !== 'string' ||
      typeof item.floor !== 'number' ||
      typeof item.startSlot !== 'number' ||
      typeof item.widthSlots !== 'number'
    ) {
      return null;
    }
    const levelNum =
      item.level === 2 || item.level === 3 || item.level === 4 || item.level === 5
        ? item.level
        : 1;
    rooms.push({
      id: item.id,
      type: item.type as RoomInstance['type'],
      floor: item.floor,
      startSlot: item.startSlot,
      widthSlots: item.widthSlots,
      level: levelNum,
      tenantId: typeof item.tenantId === 'string' ? item.tenantId : null,
      incidentActive: typeof item.incidentActive === 'boolean' ? item.incidentActive : false,
      ...(typeof item.scaffoldTimerSec === 'number' && Number.isFinite(item.scaffoldTimerSec)
        ? { scaffoldTimerSec: item.scaffoldTimerSec }
        : {}),
    });
  }
  return rooms;
}

function sanitizeElevators(raw: unknown): ElevatorShaft[] {
  if (!Array.isArray(raw)) return [];
  const shafts: ElevatorShaft[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || typeof item.id !== 'string' || typeof item.startSlot !== 'number') {
      continue;
    }
    const level =
      item.level === 2 || item.level === 3 || item.level === 4 || item.level === 5
        ? item.level
        : 1;
    const dir = item.direction === -1 || item.direction === 1 ? item.direction : 0;
    shafts.push({
      id: item.id,
      startSlot: item.startSlot,
      isExpress: typeof item.isExpress === 'boolean' ? item.isExpress : false,
      level,
      currentFloorFloat:
        typeof item.currentFloorFloat === 'number' && Number.isFinite(item.currentFloorFloat)
          ? item.currentFloorFloat
          : 1,
      targetFloor:
        typeof item.targetFloor === 'number' && Number.isFinite(item.targetFloor)
          ? item.targetFloor
          : 1,
      direction: dir,
      doorTimerSec:
        typeof item.doorTimerSec === 'number' && Number.isFinite(item.doorTimerSec)
          ? item.doorTimerSec
          : 0,
      capacity:
        typeof item.capacity === 'number' && Number.isFinite(item.capacity)
          ? item.capacity
          : 4,
      passengers: Array.isArray(item.passengers)
        ? item.passengers.filter((p): p is string => typeof p === 'string')
        : [],
      queueByFloor: isPlainObject(item.queueByFloor)
        ? cloneJson(item.queueByFloor as ElevatorShaft['queueByFloor'])
        : {},
    });
  }
  return shafts;
}

function sanitizeAlmanac(raw: unknown): AlmanacEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is AlmanacEntry => isPlainObject(item) && typeof item.profileId === 'string')
    .map((item) => cloneJson(item));
}

function sanitizeMilestones(raw: unknown): MilestoneState[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return INITIAL_MILESTONES.map((m) => cloneJson(m));
  }
  return raw
    .filter((item): item is MilestoneState => isPlainObject(item) && typeof item.id === 'string')
    .map((item) => cloneJson(item));
}

export function parseAndMigrateSave(
  rawJson: string,
): { ok: true; payload: SavePayloadV1 } | { ok: false; error: string } {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'EMPTY_SAVE_INPUT' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'INVALID_SAVE_STRUCTURE' };
  }

  const versionRaw = parsed.schemaVersion;
  if (typeof versionRaw !== 'number' || !Number.isInteger(versionRaw) || versionRaw < 1) {
    return { ok: false, error: 'INVALID_SCHEMA_VERSION' };
  }
  if (versionRaw > CURRENT_SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `NEWER_SCHEMA_VERSION:${versionRaw}`,
    };
  }

  if (typeof parsed.day !== 'number' || !Number.isFinite(parsed.day) || parsed.day < 1) {
    return { ok: false, error: 'INVALID_DAY' };
  }
  if (typeof parsed.money !== 'number' || !Number.isFinite(parsed.money)) {
    return { ok: false, error: 'INVALID_MONEY' };
  }

  const floors = sanitizeFloors(parsed.floors);
  if (!floors) {
    return { ok: false, error: 'INVALID_FLOORS' };
  }

  const rooms = sanitizeRooms(parsed.rooms);
  if (!rooms) {
    return { ok: false, error: 'INVALID_ROOMS' };
  }

  const activeFacadeSkin = sanitizeSkin(parsed.activeFacadeSkin);
  const unlockedSkins = sanitizeUnlockedSkins(parsed.unlockedSkins, activeFacadeSkin);
  const plotWidth =
    parsed.plotWidth === 6 || parsed.plotWidth === 8 || parsed.plotWidth === 10
      ? parsed.plotWidth
      : INITIAL_PLOT_WIDTH;

  const payload: SavePayloadV1 = {
    schemaVersion: 1,
    districtId:
      typeof parsed.districtId === 'string' && parsed.districtId.trim().length > 0
        ? parsed.districtId
        : 'komorebi_central',
    day: Math.floor(parsed.day),
    minuteOfDay:
      typeof parsed.minuteOfDay === 'number' && Number.isFinite(parsed.minuteOfDay)
        ? parsed.minuteOfDay
        : DAY_START_MINUTE,
    money: parsed.money,
    starRating:
      typeof parsed.starRating === 'number' && Number.isFinite(parsed.starRating)
        ? Math.max(1, Math.min(5, parsed.starRating))
        : 1,
    weather: sanitizeWeather(parsed.weather),
    activeFacadeSkin,
    unlockedSkins,
    autoRentEnabled: typeof parsed.autoRentEnabled === 'boolean' ? parsed.autoRentEnabled : false,
    cityGrantLastDay:
      typeof parsed.cityGrantLastDay === 'number' && Number.isFinite(parsed.cityGrantLastDay)
        ? parsed.cityGrantLastDay
        : -99,
    plotWidth,
    floors,
    rooms,
    elevators: sanitizeElevators(parsed.elevators),
    almanac: sanitizeAlmanac(parsed.almanac),
    milestones: sanitizeMilestones(parsed.milestones),
    ...(Array.isArray(parsed.claimedMissions)
      ? {
          claimedMissions: parsed.claimedMissions.filter(
            (m): m is string => typeof m === 'string',
          ),
        }
      : {}),
  };

  return { ok: true, payload };
}

class BrowserAndCapacitorBackend implements StorageBackend {
  private readonly memoryFallback = new Map<string, string>();

  private getCapacitorPreferences(): CapacitorPreferencesLike | null {
    const cap = (globalThis as { Capacitor?: { Plugins?: { Preferences?: CapacitorPreferencesLike } } })
      .Capacitor;
    const prefs = cap?.Plugins?.Preferences;
    if (prefs && typeof prefs.get === 'function' && typeof prefs.set === 'function') {
      return prefs;
    }
    return null;
  }

  async getItem(key: string): Promise<string | null> {
    const prefs = this.getCapacitorPreferences();
    if (prefs) {
      try {
        const res = await prefs.get({ key });
        if (res && typeof res.value === 'string') {
          return res.value;
        }
      } catch {
        // Fallback to localStorage / memory
      }
    }

    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        const val = globalThis.localStorage.getItem(key);
        if (val !== null) return val;
      }
    } catch {
      // Restricted storage access
    }

    return this.memoryFallback.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.memoryFallback.set(key, value);

    const prefs = this.getCapacitorPreferences();
    if (prefs) {
      try {
        await prefs.set({ key, value });
      } catch {
        // Fallback continues to localStorage
      }
    }

    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.setItem(key, value);
      }
    } catch {
      // Restricted storage access
    }
  }

  async removeItem(key: string): Promise<void> {
    this.memoryFallback.delete(key);

    const prefs = this.getCapacitorPreferences();
    if (prefs) {
      try {
        await prefs.remove({ key });
      } catch {
        // Ignore
      }
    }

    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.removeItem(key);
      }
    } catch {
      // Ignore
    }
  }
}

export class SaveStorage {
  public static readonly PRIMARY_KEY = 'komorebi_tower_save_v1';
  public static readonly BACKUP_KEY = 'komorebi_tower_save_v1.bak';

  private readonly backend: StorageBackend;

  constructor(backend?: StorageBackend) {
    this.backend = backend ?? new BrowserAndCapacitorBackend();
  }

  async saveLocal(payload: SavePayloadV1): Promise<void> {
    try {
      const serialized = JSON.stringify({
        ...payload,
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      });

      // Preserve the previous good save in .bak before overwriting the primary key.
      const existingRaw = await this.backend.getItem(SaveStorage.PRIMARY_KEY);
      if (existingRaw) {
        const existingValid = parseAndMigrateSave(existingRaw);
        if (existingValid.ok) {
          await this.backend.setItem(SaveStorage.BACKUP_KEY, existingRaw);
        }
      }

      await this.backend.setItem(SaveStorage.PRIMARY_KEY, serialized);
    } catch {
      // Never crash gameplay on restricted storage quota/permissions
    }
  }

  async loadLocal(): Promise<SavePayloadV1 | null> {
    for (const key of [SaveStorage.PRIMARY_KEY, SaveStorage.BACKUP_KEY]) {
      try {
        const raw = await this.backend.getItem(key);
        if (!raw) continue;
        const parsed = parseAndMigrateSave(raw);
        if (parsed.ok) {
          return parsed.payload;
        }
      } catch {
        // Try next backup key
      }
    }
    return null;
  }

  async hasSave(): Promise<boolean> {
    const loaded = await this.loadLocal();
    return loaded !== null;
  }

  async clearLocal(): Promise<void> {
    try {
      await this.backend.removeItem(SaveStorage.PRIMARY_KEY);
      await this.backend.removeItem(SaveStorage.BACKUP_KEY);
    } catch {
      // Ignore
    }
  }

  exportJsonString(payload: SavePayloadV1): string {
    return JSON.stringify(
      {
        ...payload,
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      },
      null,
      2,
    );
  }

  async importJsonString(raw: string): Promise<ActionResult<SavePayloadV1>> {
    const parsed = parseAndMigrateSave(raw);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.error };
    }
    await this.saveLocal(parsed.payload);
    return { ok: true, data: parsed.payload };
  }
}
