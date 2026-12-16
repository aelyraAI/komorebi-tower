import type {
  FacadeSkinDef,
  LocalizedText,
  MilestoneState,
  RoomDef,
  RoomLevelDef,
  RoomType,
  StarMilestone,
  TenantTemplate,
} from './types';

export const INITIAL_MONEY = 25000;
export const INITIAL_PLOT_WIDTH = 6;
export const INITIAL_POWER_CAPACITY = 10;
export const DAY_START_MINUTE = 6 * 60; // 06:00
export const DAY_END_MINUTE = 24 * 60; // 24:00
export const DAY_REAL_SECONDS_1X = 75;
export const CITY_GRANT_AMOUNT = 5000;
export const CITY_GRANT_COOLDOWN_DAYS = 5;

export const FLOOR_BUILD_COST = 800;
export const B1_BUILD_COST = 1200;
export const EXPAND_8_COST = 8000;
export const EXPAND_10_COST = 15000;

export interface MissionDef {
  id: string;
  title: LocalizedText;
  target: number;
  rewardMoney: number;
}

export const MISSIONS_CATALOG: MissionDef[] = [
  { id: 'q_lobby', title: { id: 'Bangun Lobby 1F', en: 'Build 1F Lobby' }, target: 1, rewardMoney: 800 },
  { id: 'q_elevator', title: { id: 'Bangun Poros Lift', en: 'Build Elevator Shaft' }, target: 1, rewardMoney: 1000 },
  { id: 'q_cafe', title: { id: 'Bangun Kafe Anime', en: 'Build Anime Cafe' }, target: 1, rewardMoney: 1200 },
  { id: 'q_crew_room', title: { id: 'Bangun Ruang Kru', en: 'Build Crew Room' }, target: 1, rewardMoney: 1400 },
  { id: 'q_rent_1', title: { id: 'Sewakan 1 Hunian/Kantor', en: 'Rent 1 Room' }, target: 1, rewardMoney: 1500 },
  { id: 'q_floor_3', title: { id: 'Capai Lantai 3F', en: 'Reach Floor 3F' }, target: 3, rewardMoney: 2200 },
  { id: 'q_utility_b1', title: { id: 'Gali & Bangun Utilitas B1', en: 'Build B1 Utility' }, target: 1, rewardMoney: 2600 },
  { id: 'q_upgrade_2', title: { id: 'Upgrade Ruangan ke Lv.2+', en: 'Upgrade Room to Lv.2+' }, target: 1, rewardMoney: 2800 },
  { id: 'q_rooftop', title: { id: 'Bangun Fasilitas Atap', en: 'Build Rooftop Feature' }, target: 1, rewardMoney: 3500 },
  { id: 'q_upgrade_4', title: { id: 'Upgrade Ruangan ke Lv.4+', en: 'Upgrade Room to Lv.4+' }, target: 1, rewardMoney: 5500 },
  { id: 'q_star_5', title: { id: 'Capai Rating Menara ★5', en: 'Reach ★5 Tower Rating' }, target: 5, rewardMoney: 12000 },
];

export function getFloorLocationBonus(
  type: RoomType,
  floor: number,
): { multiplier: number; tag: 'busy_street' | 'sky_view' | null } {
  if ((type === 'cafe' || type === 'minimarket' || type === 'restaurant' || type === 'arcade') && (floor === 1 || floor === 2)) {
    return { multiplier: 1.15, tag: 'busy_street' };
  }
  if ((type === 'apartment' || type === 'penthouse') && floor >= 4) {
    return {
      multiplier: Math.round((1 + Math.min(0.5, (floor - 3) * 0.1)) * 100) / 100,
      tag: 'sky_view',
    };
  }
  return { multiplier: 1, tag: null };
}

type RawLevel3 = {
  level: 1 | 2 | 3;
  upgradeCost: number;
  powerDelta: number;
  incomeMultiplier: number;
  capacity: number;
  label: LocalizedText;
};

type RawRoomDef = Omit<RoomDef, 'levels'> & { levels: [RawLevel3, RawLevel3, RawLevel3] };

function toFiveLevels(def: RawRoomDef): RoomDef {
  const [l1, l2, l3] = def.levels;
  const lv4: RoomLevelDef = {
    level: 4,
    upgradeCost: Math.round((l3.upgradeCost * 1.65) / 100) * 100,
    powerDelta: l3.powerDelta,
    incomeMultiplier: Math.round((l3.incomeMultiplier + 0.65) * 100) / 100,
    capacity: Math.max(l3.capacity + 1, Math.round(l3.capacity * 1.25)),
    label: { id: `${l3.label.id} ★4`, en: `${l3.label.en} ★4` },
  };
  const lv5: RoomLevelDef = {
    level: 5,
    upgradeCost: Math.round((l3.upgradeCost * 2.55) / 100) * 100,
    powerDelta: l3.powerDelta,
    incomeMultiplier: Math.round((l3.incomeMultiplier + 1.4) * 100) / 100,
    capacity: Math.max(l3.capacity + 2, Math.round(l3.capacity * 1.55)),
    label: { id: `${l3.label.id} Grand ★5`, en: `${l3.label.en} Grand ★5` },
  };
  return {
    ...def,
    levels: [l1, l2, l3, lv4, lv5],
  };
}

const RAW_ROOM_CATALOG: Record<RoomType, RawRoomDef> = {
  lobby: {
    type: 'lobby',
    name: { id: 'Lobby Utama', en: 'Main Lobby' },
    category: 'infrastructure',
    widthSlots: 2,
    unlockStar: 1,
    buildCost: 1500,
    powerCost: 1,
    powerProvided: 0,
    dailyUpkeep: 50,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'ground',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 12, label: { id: 'Resepsionis Dasar', en: 'Cozy Reception' } },
      { level: 2, upgradeCost: 1800, powerDelta: 1, incomeMultiplier: 1.3, capacity: 20, label: { id: 'Lobby Marmer', en: 'Marble Atrium' } },
      { level: 3, upgradeCost: 3400, powerDelta: 1, incomeMultiplier: 1.6, capacity: 32, label: { id: 'Grand Komorebi Hall', en: 'Grand Komorebi Hall' } },
    ],
  },
  elevator: {
    type: 'elevator',
    name: { id: 'Poros Lift Utama', en: 'Standard Elevator' },
    category: 'infrastructure',
    widthSlots: 1,
    unlockStar: 1,
    buildCost: 2000,
    powerCost: 2,
    powerProvided: 0,
    dailyUpkeep: 100,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 4, label: { id: 'Kabin Standar (4)', en: 'Standard Cab (4)' } },
      { level: 2, upgradeCost: 2200, powerDelta: 1, incomeMultiplier: 1.4, capacity: 6, label: { id: 'Kabin Cepat (6)', en: 'Fast Cab (6)' } },
      { level: 3, upgradeCost: 4200, powerDelta: 1, incomeMultiplier: 1.8, capacity: 8, label: { id: 'Kabin Panorama (8)', en: 'Panoramic Cab (8)' } },
    ],
  },
  cafe: {
    type: 'cafe',
    name: { id: 'Kafe & Bakery Anime', en: 'Anime Cafe & Bakery' },
    category: 'commercial',
    widthSlots: 2,
    unlockStar: 1,
    buildCost: 2200,
    powerCost: 2,
    powerProvided: 0,
    dailyUpkeep: 110,
    revenueModel: 'instant',
    baseInstantIncome: 120,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 4, label: { id: 'Kedai Matcha', en: 'Matcha Corner' } },
      { level: 2, upgradeCost: 2400, powerDelta: 1, incomeMultiplier: 1.45, capacity: 6, label: { id: 'Bakery Hangat', en: 'Artisan Bakery' } },
      { level: 3, upgradeCost: 4800, powerDelta: 1, incomeMultiplier: 2.0, capacity: 8, label: { id: 'Kafe Patisserie', en: 'Grand Patisserie' } },
    ],
  },
  apartment: {
    type: 'apartment',
    name: { id: 'Apartemen Studio', en: 'Studio Apartment' },
    category: 'residential',
    widthSlots: 2,
    unlockStar: 1,
    buildCost: 2400,
    powerCost: 2,
    powerProvided: 0,
    dailyUpkeep: 80,
    revenueModel: 'daily_rent',
    baseInstantIncome: 0,
    requiresTenant: true,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 2, label: { id: 'Studio Cozy', en: 'Cozy Studio' } },
      { level: 2, upgradeCost: 2500, powerDelta: 1, incomeMultiplier: 1.4, capacity: 2, label: { id: 'Apartemen Balkon', en: 'Balcony Suite' } },
      { level: 3, upgradeCost: 4800, powerDelta: 1, incomeMultiplier: 1.9, capacity: 3, label: { id: 'Loft Modern', en: 'Modern Loft' } },
    ],
  },
  office: {
    type: 'office',
    name: { id: 'Kantor Studio Indie', en: 'Indie Studio Office' },
    category: 'office',
    widthSlots: 3,
    unlockStar: 2,
    buildCost: 3600,
    powerCost: 3,
    powerProvided: 0,
    dailyUpkeep: 140,
    revenueModel: 'daily_rent',
    baseInstantIncome: 0,
    requiresTenant: true,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 3, label: { id: 'Ruang Kerja Indie', en: 'Indie Workspace' } },
      { level: 2, upgradeCost: 3500, powerDelta: 1, incomeMultiplier: 1.45, capacity: 4, label: { id: 'Studio Kreatif', en: 'Creative Studio' } },
      { level: 3, upgradeCost: 6200, powerDelta: 1, incomeMultiplier: 2.0, capacity: 6, label: { id: 'Kantor Desain Elite', en: 'Elite Design HQ' } },
    ],
  },
  minimarket: {
    type: 'minimarket',
    name: { id: 'Minimarket 24 Jam', en: 'Konbini Minimarket' },
    category: 'commercial',
    widthSlots: 2,
    unlockStar: 2,
    buildCost: 2600,
    powerCost: 2,
    powerProvided: 0,
    dailyUpkeep: 120,
    revenueModel: 'instant',
    baseInstantIncome: 100,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 5, label: { id: 'Konbini Mini', en: 'Mini Konbini' } },
      { level: 2, upgradeCost: 2600, powerDelta: 1, incomeMultiplier: 1.4, capacity: 7, label: { id: 'Konbini Bento', en: 'Bento Konbini' } },
      { level: 3, upgradeCost: 5000, powerDelta: 1, incomeMultiplier: 1.9, capacity: 10, label: { id: 'Super Konbini', en: 'Super Konbini' } },
    ],
  },
  escalator: {
    type: 'escalator',
    name: { id: 'Eskalator (1F–3F)', en: 'Escalator (1F–3F)' },
    category: 'infrastructure',
    widthSlots: 1,
    unlockStar: 2,
    buildCost: 1400,
    powerCost: 1,
    powerProvided: 0,
    dailyUpkeep: 50,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'escalator_1_3',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 8, label: { id: 'Eskalator Standar', en: 'Standard Escalator' } },
      { level: 2, upgradeCost: 1500, powerDelta: 0, incomeMultiplier: 1.25, capacity: 12, label: { id: 'Eskalator LED', en: 'LED Escalator' } },
      { level: 3, upgradeCost: 2800, powerDelta: 1, incomeMultiplier: 1.5, capacity: 16, label: { id: 'Eskalator Ekspres', en: 'High-Speed Escalator' } },
    ],
  },
  arcade: {
    type: 'arcade',
    name: { id: 'Arcade & Karaoke', en: 'Arcade & Karaoke' },
    category: 'commercial',
    widthSlots: 2,
    unlockStar: 3,
    buildCost: 4200,
    powerCost: 3,
    powerProvided: 0,
    dailyUpkeep: 180,
    revenueModel: 'instant',
    baseInstantIncome: 200,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 5, label: { id: 'Pojok Game Retro', en: 'Retro Game Corner' } },
      { level: 2, upgradeCost: 3800, powerDelta: 1, incomeMultiplier: 1.45, capacity: 8, label: { id: 'Arcade Neon', en: 'Neon Arcade' } },
      { level: 3, upgradeCost: 6800, powerDelta: 1, incomeMultiplier: 2.0, capacity: 10, label: { id: 'Komorebi Game Center', en: 'Komorebi Game Center' } },
    ],
  },
  utility_b1: {
    type: 'utility_b1',
    name: { id: 'Ruang Utilitas (B1)', en: 'Basement Utility Room' },
    category: 'utility',
    widthSlots: 2,
    unlockStar: 2,
    buildCost: 3000,
    powerCost: 0,
    powerProvided: 12,
    dailyUpkeep: 120,
    revenueModel: 'power',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'b1',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 12, label: { id: 'Generator B1 (+12)', en: 'B1 Generator (+12)' } },
      { level: 2, upgradeCost: 3200, powerDelta: -6, incomeMultiplier: 1.5, capacity: 18, label: { id: 'Panel Baterai (+18)', en: 'Battery Array (+18)' } },
      { level: 3, upgradeCost: 5800, powerDelta: -6, incomeMultiplier: 2.0, capacity: 24, label: { id: 'Reaktor Eco (+24)', en: 'Eco Reactor (+24)' } },
    ],
  },
  express_elevator: {
    type: 'express_elevator',
    name: { id: 'Lift Ekspres', en: 'Express Elevator' },
    category: 'infrastructure',
    widthSlots: 1,
    unlockStar: 3,
    buildCost: 4500,
    powerCost: 3,
    powerProvided: 0,
    dailyUpkeep: 180,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 6, label: { id: 'Ekspres 1F↔4F+ (6)', en: 'Express 1F↔4F+ (6)' } },
      { level: 2, upgradeCost: 4000, powerDelta: 1, incomeMultiplier: 1.4, capacity: 8, label: { id: 'Turbo Ekspres (8)', en: 'Turbo Express (8)' } },
      { level: 3, upgradeCost: 7000, powerDelta: 1, incomeMultiplier: 1.8, capacity: 10, label: { id: 'Skyline Bullet (10)', en: 'Skyline Bullet (10)' } },
    ],
  },
  restaurant: {
    type: 'restaurant',
    name: { id: 'Restoran Panorama', en: 'Panorama Restaurant' },
    category: 'commercial',
    widthSlots: 3,
    unlockStar: 4,
    buildCost: 6000,
    powerCost: 4,
    powerProvided: 0,
    dailyUpkeep: 260,
    revenueModel: 'instant',
    baseInstantIncome: 320,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 6, label: { id: 'Bistro Senja', en: 'Sunset Bistro' } },
      { level: 2, upgradeCost: 5200, powerDelta: 1, incomeMultiplier: 1.5, capacity: 9, label: { id: 'Restoran Langit', en: 'Sky Dining' } },
      { level: 3, upgradeCost: 8800, powerDelta: 1, incomeMultiplier: 2.1, capacity: 12, label: { id: 'Bintang Michelin', en: 'Starlight Gourmet' } },
    ],
  },
  penthouse: {
    type: 'penthouse',
    name: { id: 'Penthouse & Sky Lounge', en: 'Penthouse & Sky Lounge' },
    category: 'residential',
    widthSlots: 4,
    unlockStar: 5,
    buildCost: 9500,
    powerCost: 4,
    powerProvided: 0,
    dailyUpkeep: 300,
    revenueModel: 'daily_rent',
    baseInstantIncome: 0,
    requiresTenant: true,
    floorConstraint: 'upper',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 2, label: { id: 'Sky Suite', en: 'Sky Suite' } },
      { level: 2, upgradeCost: 7500, powerDelta: 1, incomeMultiplier: 1.5, capacity: 3, label: { id: 'Duplex Komorebi', en: 'Komorebi Duplex' } },
      { level: 3, upgradeCost: 12000, powerDelta: 1, incomeMultiplier: 2.1, capacity: 4, label: { id: 'Royal Sky Villa', en: 'Royal Sky Villa' } },
    ],
  },
  rooftop_solar: {
    type: 'rooftop_solar',
    name: { id: 'Solar Panel Atap', en: 'Rooftop Solar Panel' },
    category: 'rooftop',
    widthSlots: 2,
    unlockStar: 2,
    buildCost: 3500,
    powerCost: 0,
    powerProvided: 8,
    dailyUpkeep: 40,
    revenueModel: 'power',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'rooftop',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 8, label: { id: 'Panel Surya (+8)', en: 'Solar Array (+8)' } },
      { level: 2, upgradeCost: 3000, powerDelta: -4, incomeMultiplier: 1.5, capacity: 12, label: { id: 'Panel Efisien (+12)', en: 'High-Eff Solar (+12)' } },
      { level: 3, upgradeCost: 5200, powerDelta: -4, incomeMultiplier: 2.0, capacity: 16, label: { id: 'Kubah Surya (+16)', en: 'Solar Canopy (+16)' } },
    ],
  },
  rooftop_garden: {
    type: 'rooftop_garden',
    name: { id: 'Taman Atap Sakura', en: 'Sakura Rooftop Garden' },
    category: 'rooftop',
    widthSlots: 2,
    unlockStar: 3,
    buildCost: 3200,
    powerCost: 1,
    powerProvided: 0,
    dailyUpkeep: 70,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'rooftop',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 6, label: { id: 'Taman Hijau', en: 'Green Terrace' } },
      { level: 2, upgradeCost: 2800, powerDelta: 0, incomeMultiplier: 1.4, capacity: 9, label: { id: 'Pohon Sakura', en: 'Sakura Grove' } },
      { level: 3, upgradeCost: 4800, powerDelta: 1, incomeMultiplier: 1.8, capacity: 12, label: { id: 'Observatorium Bunga', en: 'Blossom Observatory' } },
    ],
  },
  rooftop_sign: {
    type: 'rooftop_sign',
    name: { id: 'Papan Neon Komorebi', en: 'Komorebi Neon Sign' },
    category: 'rooftop',
    widthSlots: 2,
    unlockStar: 2,
    buildCost: 2800,
    powerCost: 1,
    powerProvided: 0,
    dailyUpkeep: 90,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'rooftop',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 4, label: { id: 'Neon Klasik', en: 'Classic Neon' } },
      { level: 2, upgradeCost: 2500, powerDelta: 1, incomeMultiplier: 1.4, capacity: 6, label: { id: 'Neon Dinamis', en: 'Dynamic Neon' } },
      { level: 3, upgradeCost: 4500, powerDelta: 1, incomeMultiplier: 1.8, capacity: 8, label: { id: 'Mercusuar Kota', en: 'City Beacon' } },
    ],
  },
  crew_room: {
    type: 'crew_room',
    name: { id: 'Ruang Kru Konstruksi', en: 'Construction Crew Room' },
    category: 'infrastructure',
    widthSlots: 2,
    unlockStar: 1,
    buildCost: 1600,
    powerCost: 1,
    powerProvided: 0,
    dailyUpkeep: 70,
    revenueModel: 'none',
    baseInstantIncome: 0,
    requiresTenant: false,
    floorConstraint: 'any_tower',
    levels: [
      { level: 1, upgradeCost: 0, powerDelta: 0, incomeMultiplier: 1, capacity: 4, label: { id: 'Pos Tukang Dasar', en: 'Site Base Crew' } },
      { level: 2, upgradeCost: 1800, powerDelta: 1, incomeMultiplier: 1.25, capacity: 6, label: { id: 'Workshop Konstruksi', en: 'Fast Build Workshop' } },
      { level: 3, upgradeCost: 3400, powerDelta: 1, incomeMultiplier: 1.5, capacity: 8, label: { id: 'Markas Insinyur', en: 'Engineering HQ' } },
    ],
  },
};

export const ROOM_CATALOG: Record<RoomType, RoomDef> = Object.fromEntries(
  (Object.keys(RAW_ROOM_CATALOG) as RoomType[]).map((k) => [k, toFiveLevels(RAW_ROOM_CATALOG[k])]),
) as Record<RoomType, RoomDef>;

export const MAIN_CHARACTERS: TenantTemplate[] = [
  {
    id: 'vis_hana',
    name: 'Hana Sakura',
    role: 'Arsitek Utama Menara',
    category: 'main',
    roomTypes: ['lobby', 'cafe', 'rooftop_garden'],
    dailyRent: 0,
    bio: {
      id: 'Arsitek muda penuh semangat yang merancang pondasi hingga atap Komorebi Tower.',
      en: 'Spirited young lead architect guiding Komorebi Tower from foundation to roof.',
    },
    traits: ['aesthetic', 'coffee_lover'],
    hairColor: '#92400e',
    outfitColor: '#f97316',
    hairStyle: 'ponytail',
    skinTone: '#F5DEC4',
    outfitName: {
      id: 'Komorebi Safety Vest Set (Helm Kuning & Rompi Oranye)',
      en: 'Komorebi Safety Vest Set (Hard Hat & Orange Vest)',
    },
    faceStyle: 'warm_sparkle',
    expression: {
      id: 'Antusias Optimis (Senyum "w" + pipi merona)',
      en: 'Upbeat Optimist (Bright eyes & rosy cheeks)',
    },
    signatureTrait: {
      id: 'Helm proyek berlogo daun Komorebi & gulungan blueprint biru',
      en: 'Yellow safety helmet with clover emblem & rolled blueprints',
    },
    likes: {
      id: 'Matcha latte pagi, pembangunan lantai tepat waktu, taman atap',
      en: 'Morning matcha latte, smooth floor construction, rooftop gardens',
    },
    wealthTier: {
      id: 'Menengah Mapan (Konsultan Utama · Aset ¥185.000)',
      en: 'Upper Middle (Lead Consultant · ¥185,000)',
    },
    wealthAmountYen: 185000,
    modelPrefab: 'Chibi_hana',
  },
  {
    id: 'main_hiro',
    name: 'Hiroto "Hiro" Tanaka',
    role: 'Pemilik & Manajer Menara (Protagonis)',
    category: 'main',
    roomTypes: ['lobby', 'office', 'penthouse'],
    dailyRent: 0,
    bio: {
      id: 'Manajer muda pewaris lahan Komorebi yang membangun menara impian dari nol.',
      en: 'Young tower director transforming an empty urban plot into a ★5 landmark.',
    },
    traits: ['punctual', 'aesthetic'],
    hairColor: '#1e293b',
    outfitColor: '#1d4ed8',
    hairStyle: 'parted',
    skinTone: '#E8C3A0',
    outfitName: {
      id: 'Skyline Navy Blazer (Blazer Biru Dongker & Dasi Emas)',
      en: 'Skyline Navy Blazer (Navy Jacket & Gold Bowtie)',
    },
    faceStyle: 'bright_sky',
    expression: {
      id: 'Ramah Visioner & Percaya Diri',
      en: 'Warm Visionary & Confident',
    },
    signatureTrait: {
      id: 'Tablet manajemen menara & pin lencana bintang emas di kerah',
      en: 'Tower tablet controller & golden star lapel pin',
    },
    likes: {
      id: 'Arsitektur hangat, lift bebas antrean, kopi tubruk, senja atap',
      en: 'Warm architecture, zero elevator queues, black coffee, roof sunsets',
    },
    wealthTier: {
      id: 'Pewaris Lahan / Tycoon Pemula (Modal Awal ¥25.000 + Sertifikat Lahan)',
      en: 'Young Landowner / Starter Tycoon (¥25,000 + Tower Deed)',
    },
    wealthAmountYen: 25000,
    modelPrefab: 'Chibi_hiro',
  },
];

export const TENANT_CANDIDATES: TenantTemplate[] = [
  {
    id: 'ten_mei',
    name: 'Mei Takahashi',
    role: 'Ilustrator Lepas',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 850,
    bio: {
      id: 'Suka menggambar di kafe pagi hari sambil minum matcha latte.',
      en: 'Loves sketching in the morning cafe with a warm matcha latte.',
    },
    traits: ['coffee_lover', 'quiet'],
    hairColor: '#3b2b4a',
    outfitColor: '#f59e0b',
    hairStyle: 'bob',
    skinTone: '#FBE6D4',
    outfitName: {
      id: 'Mustard Cozy Cardigan & Rok Lipit Cokelat',
      en: 'Mustard Cozy Cardigan & Brown Pleated Skirt',
    },
    faceStyle: 'soft_dreamy',
    expression: {
      id: 'Melamun Kreatif / Senyum Lembut',
      en: 'Dreamy Creative / Gentle Smile',
    },
    signatureTrait: {
      id: 'Jepit rambut kuas mini, tahi lalat di bawah mata, & buku sketsa',
      en: 'Mini brush hairclip, beauty mark, & sketchpad',
    },
    likes: {
      id: 'Matcha latte hangat, pagi tenang, rintik hujan di jendela kafe',
      en: 'Warm matcha latte, quiet mornings, rainy cafe windows',
    },
    wealthTier: {
      id: 'Menengah (Tabungan ¥45.000)',
      en: 'Middle Class (¥45,000 savings)',
    },
    wealthAmountYen: 45000,
    modelPrefab: 'Chibi_mei',
  },
  {
    id: 'ten_kenji',
    name: 'Kenji Sato',
    role: 'Programmer Indie & Game Dev',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 920,
    bio: {
      id: 'Begadang bikin game retro, sangat menghargai lift cepat dan konbini.',
      en: 'Night-owl indie coder who adores fast elevators and late-night konbini.',
    },
    traits: ['night_owl', 'gamer'],
    hairColor: '#1e293b',
    outfitColor: '#38bdf8',
    hairStyle: 'spiky',
    skinTone: '#F1D2B6',
    outfitName: {
      id: 'Cyber Sky Hoodie Oversize & Celana Kargo Abu',
      en: 'Cyber Sky Oversized Hoodie & Cargo Pants',
    },
    faceStyle: 'sleepy_sharp',
    expression: {
      id: 'Fokus Koding / Sayu Santai (Berbinar di Arcade)',
      en: 'Focused Coder / Sleepy Chill (Lit up in Arcade)',
    },
    signatureTrait: {
      id: 'Rambut jabrik & headphone gaming biru menggantung di leher',
      en: 'Spiky hair & blue gaming headphones around neck',
    },
    likes: {
      id: 'Lift cepat, onigiri & kopi kaleng Konbini tengah malam, Arcade',
      en: 'Fast elevators, midnight konbini snacks, retro arcade machines',
    },
    wealthTier: {
      id: 'Menengah Atas (Tabungan ¥120.000)',
      en: 'Upper Middle (¥120,000 savings)',
    },
    wealthAmountYen: 120000,
    modelPrefab: 'Chibi_kenji',
  },
  {
    id: 'ten_sora',
    name: 'Sora Mizuki',
    role: 'Mahasiswi Musik & Penyanyi',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 800,
    bio: {
      id: 'Membawa gitar akustik kecil dan selalu menyapa tetangga dengan ramah.',
      en: 'Carries an acoustic guitar and greets neighbors with bright smiles.',
    },
    traits: ['cheerful', 'quiet'],
    hairColor: '#ec4899',
    outfitColor: '#a855f7',
    hairStyle: 'twintails',
    skinTone: '#FCE4D6',
    outfitName: {
      id: 'Pastel Melody Sweater Lilac & Rok Putih',
      en: 'Pastel Melody Lilac Sweater & Cream Skirt',
    },
    faceStyle: 'idol_sparkle',
    expression: {
      id: 'Riang Bercahaya (Mata berbinar & bersenandung)',
      en: 'Cheerful Sparkle (Starry eyes & humming)',
    },
    signatureTrait: {
      id: 'Twin-tails pink sakura berpitakan musik & gitar akustik mini',
      en: 'Sakura pink twin-tails & mini acoustic guitar',
    },
    likes: {
      id: 'Taman Atap saat sakura berguguran, sapaan lobby, kue stroberi',
      en: 'Rooftop sakura breeze, friendly lobby greetings, strawberry cake',
    },
    wealthTier: {
      id: 'Menengah Bawah / Pelajar (Uang Saku ¥28.000)',
      en: 'Budget Student (¥28,000 allowance)',
    },
    wealthAmountYen: 28000,
    modelPrefab: 'Chibi_sora',
  },
  {
    id: 'ten_ren',
    name: 'Ren Kobayashi',
    role: 'Desainer UI/UX Senior',
    category: 'tenant',
    roomTypes: ['apartment', 'penthouse'],
    dailyRent: 1050,
    bio: {
      id: 'Perfeksionis tata ruang yang jatuh cinta pada cahaya matahari pagi.',
      en: 'Detail-oriented designer who fell in love with the morning sunlight.',
    },
    traits: ['aesthetic', 'coffee_lover'],
    hairColor: '#475569',
    outfitColor: '#10b981',
    hairStyle: 'parted',
    skinTone: '#ECCBB0',
    outfitName: {
      id: 'Emerald Minimalist Turtleneck & Mantel Abu Muda',
      en: 'Emerald Minimalist Turtleneck & Light Coat',
    },
    faceStyle: 'calm_refined',
    expression: {
      id: 'Elegan Perfeksionis (Tenang & Presisi)',
      en: 'Refined Perfectionist (Calm & Collected)',
    },
    signatureTrait: {
      id: 'Kacamata tipis bingkai perak & rambut belah tengah rapi',
      en: 'Thin silver-rim glasses & neat parted silver-slate hair',
    },
    likes: {
      id: 'Cahaya pagi ruangan tinggi, espresso, tata letak simetris',
      en: 'Morning sunlight, double espresso, balanced symmetry',
    },
    wealthTier: {
      id: 'Mapan (Aset ¥340.000)',
      en: 'Affluent (¥340,000 assets)',
    },
    wealthAmountYen: 340000,
    modelPrefab: 'Chibi_ren',
  },
  {
    id: 'ten_studio_pixel',
    name: 'Tsubasa Akiyama (Komorebi Works)',
    role: 'Direktur Studio Game Indie',
    category: 'tenant',
    roomTypes: ['office'],
    dailyRent: 2100,
    bio: {
      id: 'Memimpin 3 kreator game anime chibi yang wajib ngopi setiap pagi.',
      en: 'Leads a 3-person anime chibi game studio fueled by morning coffee.',
    },
    traits: ['punctual', 'coffee_lover'],
    hairColor: '#0f172a',
    outfitColor: '#6366f1',
    hairStyle: 'ponytail',
    skinTone: '#E5BA96',
    outfitName: {
      id: 'Indigo Dev Bomber Jacket & ID Lanyard Studio',
      en: 'Indigo Dev Bomber Jacket & Studio ID Lanyard',
    },
    faceStyle: 'bright_cheer',
    expression: {
      id: 'Energik Rapat Tim (Senyum penuh ide)',
      en: 'Energetic Team Lead (Idea spark smile)',
    },
    signatureTrait: {
      id: 'Rambut ekor kuda hitam, pin maskot, & lanyard kartu akses',
      en: 'Dark ponytail, mascot pins, & office badge lanyard',
    },
    likes: {
      id: 'Croissant Cafe pagi untuk tim, ruang kerja terang bebas bising',
      en: 'Morning cafe croissants for the team, bright quiet office floors',
    },
    wealthTier: {
      id: 'Pengusaha Sukses (Kas Studio ¥420.000)',
      en: 'Indie Founder (¥420,000 studio fund)',
    },
    wealthAmountYen: 420000,
    modelPrefab: 'Chibi_tsubasa',
  },
  {
    id: 'ten_agency_aoi',
    name: 'Aoi Shimizu (Aoi Creative Lab)',
    role: 'Art Director Agensi Ilustrasi',
    category: 'tenant',
    roomTypes: ['office'],
    dailyRent: 2350,
    bio: {
      id: 'Mencari kantor tenang dengan akses minimarket dan taman atap.',
      en: 'Creative agency thriving near konbini snacks and rooftop gardens.',
    },
    traits: ['aesthetic', 'workaholic'],
    hairColor: '#2563eb',
    outfitColor: '#f43f5e',
    hairStyle: 'long',
    skinTone: '#F8DFCA',
    outfitName: {
      id: 'Crimson Atelier Apron & Blus Biru Royal',
      en: 'Crimson Atelier Coat & Royal Blue Blouse',
    },
    faceStyle: 'sharp_artist',
    expression: {
      id: 'Fokus Artistik / Kagum Estetika Gedung',
      en: 'Artistic Focus / Aesthetic Admiration',
    },
    signatureTrait: {
      id: 'Rambut biru kobalt panjang, kacamata di kepala, & pena stylus',
      en: 'Cobalt blue long hair, headband glasses, & digital stylus',
    },
    likes: {
      id: 'Camilan matcha Konbini, Taman Atap, fasad Sakura Modern',
      en: 'Konbini matcha snacks, Rooftop Garden, Sakura Modern facade',
    },
    wealthTier: {
      id: 'Mapan (Kas Agensi ¥680.000)',
      en: 'Prosperous (¥680,000 agency reserve)',
    },
    wealthAmountYen: 680000,
    modelPrefab: 'Chibi_aoi',
  },
  {
    id: 'ten_dev_haruto',
    name: 'Haruto Noda (Tech Guild)',
    role: 'Konsultan Audio & Web Senior',
    category: 'tenant',
    roomTypes: ['office'],
    dailyRent: 2250,
    bio: {
      id: 'Komuter pagi disiplin yang sangat sensitif jika antrean lift merah.',
      en: 'Disciplined morning commuter who values smooth elevator rides above all.',
    },
    traits: ['impatient', 'punctual'],
    hairColor: '#7c2d12',
    outfitColor: '#0d9488',
    hairStyle: 'short',
    skinTone: '#DFB18D',
    outfitName: {
      id: 'Teal Commuter Shirt & Rompi Jas Abu Rapi',
      en: 'Teal Commuter Suit & Charcoal Waistcoat',
    },
    faceStyle: 'strict_punctual',
    expression: {
      id: 'Serius Tepat Waktu (Cemberut jika lift lama)',
      en: 'Punctual Serious (Frowns at slow elevators)',
    },
    signatureTrait: {
      id: 'Rambut cokelat kastanye pendek, earpiece nirkabel, & tas kerja kulit',
      en: 'Short chestnut hair, wireless earpiece, & leather briefcase',
    },
    likes: {
      id: 'Lift berkecepatan tinggi, ketenangan tanpa mesin Arcade sebelahnya',
      en: 'High-speed lifts, quiet corridors far from noisy arcades',
    },
    wealthTier: {
      id: 'Mapan Tinggi (Aset ¥850.000)',
      en: 'High Earner (¥850,000 assets)',
    },
    wealthAmountYen: 850000,
    modelPrefab: 'Chibi_haruto',
  },
  {
    id: 'ten_vip_yuna',
    name: 'Yuna Hoshino',
    role: 'Food Vlogger VIP Nasional',
    category: 'tenant',
    roomTypes: ['penthouse', 'apartment'],
    dailyRent: 4500,
    bio: {
      id: 'Kreator kuliner terkenal yang mengangkat rating gedung saat puas.',
      en: 'Celebrated food vlogger whose glowing reviews boost tower fame.',
    },
    traits: ['vip', 'foodie'],
    hairColor: '#f472b6',
    outfitColor: '#fbbf24',
    hairStyle: 'long',
    skinTone: '#FBE8DA',
    outfitName: {
      id: 'Starlight Honey Trench Coat & Baret Pink Berry',
      en: 'Starlight Honey Trench & Berry Beret',
    },
    faceStyle: 'star_eyes',
    expression: {
      id: 'Ekspresif Antusias Kamera (Kedipan mata "wink" & senyum manis)',
      en: 'Camera Wink Smile (Star-studded bubbly charm)',
    },
    signatureTrait: {
      id: 'Topi baret pink, rambut bergelombang pastel, & kamera vlog gimbal emas',
      en: 'Pink beret, pastel waves, & golden vlog gimbal camera',
    },
    likes: {
      id: 'Restoran bintang ★4+, pastry patisserie Cafe, ulasan bebas antrean',
      en: 'Fine dining Restaurants, artisan Cafe pastries, VIP clean lifts',
    },
    wealthTier: {
      id: 'Sangat Kaya VIP (Aset ¥2.400.000)',
      en: 'Celebrity Rich ★ VIP (¥2,400,000)',
    },
    wealthAmountYen: 2400000,
    modelPrefab: 'Chibi_yuna',
    isVip: true,
  },
  {
    id: 'ten_vip_ryota',
    name: 'Ryota Kurosawa',
    role: 'Arsitek Legendaris Bintang ★5',
    category: 'tenant',
    roomTypes: ['penthouse'],
    dailyRent: 5200,
    bio: {
      id: 'Kolektor penthouse mewah yang mengagumi desain menara ramah chibi.',
      en: 'Renowned architect seeking luxury sky-high living with zero wait.',
    },
    traits: ['vip', 'aesthetic'],
    hairColor: '#cbd5e1',
    outfitColor: '#334155',
    hairStyle: 'parted',
    skinTone: '#D9AD8B',
    outfitName: {
      id: 'Obsidian Master Kimono-Suit & Syal Sutra Biru Dongker',
      en: 'Obsidian Architect Suit & Silk Navy Scarf',
    },
    faceStyle: 'wise_gentleman',
    expression: {
      id: 'Tenang Berwibawa (Senyum elegan penuh karisma)',
      en: 'Distinguished Calm (Wise charismatic poise)',
    },
    signatureTrait: {
      id: 'Rambut perak elegan, janggut rapi, & tongkat ukur arsitek kuningan',
      en: 'Silver swept hair, neat goatee, & brass architect cane',
    },
    likes: {
      id: 'Penthouse puncak menara, Lift Ekspres kilat, Taman Atap & Neon Sign',
      en: 'Sky-high Penthouse, Express Elevators, Rooftop Gardens & Signs',
    },
    wealthTier: {
      id: 'Miliarder Ultra-Rich ★5 (Aset ¥9.800.000)',
      en: 'Ultra-Rich Tycoon ★ VIP (¥9,800,000)',
    },
    wealthAmountYen: 9800000,
    modelPrefab: 'Chibi_ryota',
    isVip: true,
  },
  {
    id: 'ten_mochi',
    name: 'Mochi Kirishima',
    role: 'Streamer & VTuber Indie',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 980,
    bio: {
      id: 'Live streaming game santai dari kamar bertelinga kucing neon.',
      en: 'Streams cozy late-night games from her pastel cat-themed studio.',
    },
    traits: ['night_owl', 'gamer', 'cheerful'],
    hairColor: '#f8fafc',
    outfitColor: '#f472b6',
    hairStyle: 'cat_hood',
    skinTone: '#FFE9DE',
    outfitName: {
      id: 'Nekomimi Pastel Hoodie Bertelinga Kucing & Kaus Kaki Belang',
      en: 'Nekomimi Pastel Cat-Ear Hoodie & Striped Socks',
    },
    faceStyle: 'cat_smug_nyan',
    expression: {
      id: 'Usil Imut Mulut Kucing ":3" (Mata emas ceria)',
      en: 'Playful Cat Smirk ":3" (Golden anime glow)',
    },
    signatureTrait: {
      id: 'Tudung bertelinga kucing putih-pink, jepit pita, & mic podcast pink',
      en: 'Cat-ear hoodie, pastel hairclip, & pink condenser mic',
    },
    likes: {
      id: 'Arcade malam, minuman stroberi Konbini, internet cepat',
      en: 'Midnight arcades, Konbini berry soda, cozy high-rise internet',
    },
    wealthTier: {
      id: 'Menengah Atas (Streamer Populer · ¥165.000)',
      en: 'Upper Middle (Rising Streamer · ¥165,000)',
    },
    wealthAmountYen: 165000,
    modelPrefab: 'Chibi_mochi',
  },
  {
    id: 'ten_daiki',
    name: 'Daiki Takeda',
    role: 'Atlet Basket & Pelatih Fisik',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 900,
    bio: {
      id: 'Selalu lari pagi di taman atap dan membawa energi positif ke gedung.',
      en: 'Jogs on the rooftop garden at dawn and cheers up everyone in the lift.',
    },
    traits: ['punctual', 'cheerful'],
    hairColor: '#7c2d12',
    outfitColor: '#ef4444',
    hairStyle: 'spiky',
    skinTone: '#C68B59',
    outfitName: {
      id: 'Crimson #7 Hoops Jersey & Headband Olahraga Putih',
      en: 'Crimson #7 Basketball Jersey & White Headband',
    },
    faceStyle: 'sporty_bandaid',
    expression: {
      id: 'Bersemangat Tawa Lebar + Plester Pipi Keren',
      en: 'Fearless Grin with Cheek Band-Aid',
    },
    signatureTrait: {
      id: 'Kulit sawo matang atletis, plester pipi, headband merah, & bola basket',
      en: 'Warm tan skin, cheek band-aid, headband, & basketball',
    },
    likes: {
      id: 'Taman Atap pagi hari, makanan berprotein Restoran, tangga/eskalator',
      en: 'Morning rooftop runs, hearty Restaurant meals, escalators',
    },
    wealthTier: {
      id: 'Menengah (Kontrak Klub · ¥92.000)',
      en: 'Middle Class (Club Athlete · ¥92,000)',
    },
    wealthAmountYen: 92000,
    modelPrefab: 'Chibi_daiki',
  },
  {
    id: 'ten_fumiko',
    name: 'Fumiko Hayakawa',
    role: 'Novelis Misteri Klasik',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 940,
    bio: {
      id: 'Menulis novel detektif berlatar menara tinggi sambil menyeruput teh melati.',
      en: 'Writes cozy tower mystery novels with a steaming pot of jasmine tea.',
    },
    traits: ['quiet', 'aesthetic'],
    hairColor: '#1e1b4b',
    outfitColor: '#9f1239',
    hairStyle: 'braid',
    skinTone: '#F7DFC9',
    outfitName: {
      id: 'Burgundy Knit Shawl, Blus Klasik, & Rok Panjang Wol',
      en: 'Burgundy Knitted Shawl & Long Wool Skirt',
    },
    faceStyle: 'shy_glasses_blush',
    expression: {
      id: 'Misterius Pemalu + Pipi Bersemu Halus',
      en: 'Quietly Thoughtful & Shy Blush',
    },
    signatureTrait: {
      id: 'Rambut kepang samping indigo, kacamata bulat besar, & buku novel kulit',
      en: 'Side-braided hair, big round glasses, & leather-bound novel',
    },
    likes: {
      id: 'Hari hujan damai di Cafe, lantai tenang jauh dari kebisingan Arcade',
      en: 'Rainy Cafe afternoons, peaceful quiet floors away from arcades',
    },
    wealthTier: {
      id: 'Menengah Atas (Royalti Buku · ¥210.000)',
      en: 'Upper Middle (Published Author · ¥210,000)',
    },
    wealthAmountYen: 210000,
    modelPrefab: 'Chibi_fumiko',
  },
  {
    id: 'ten_rio',
    name: 'Rio Nishimura',
    role: 'DJ & Produser Musik Elektronik',
    category: 'tenant',
    roomTypes: ['apartment'],
    dailyRent: 1020,
    bio: {
      id: 'Menyalakan dentuman synth malam hari di distrik Shibuya Neon.',
      en: 'Spins synth beats after sunset and adores neon night towers.',
    },
    traits: ['night_owl', 'gamer'],
    hairColor: '#facc15',
    outfitColor: '#18181b',
    hairStyle: 'undercut',
    skinTone: '#E0AC82',
    outfitName: {
      id: 'Neon Street Bomber Hitam-Ungu & Rantai Perak',
      en: 'Neon Street Bomber Jacket & Silver Chain',
    },
    faceStyle: 'cool_visor_smirk',
    expression: {
      id: 'Keren Percaya Diri (Senyum miring di balik visor cyan)',
      en: 'Cool Neon Smirk Behind Cyan Shades',
    },
    signatureTrait: {
      id: 'Rambut pirang undercut, kacamata visor neon cyan, & headphone DJ',
      en: 'Blonde undercut, glowing cyan visor glasses, & DJ headphones',
    },
    likes: {
      id: 'Arcade malam hari, skin Shibuya Neon, Rooftop Sign bercahaya',
      en: 'Night Arcades, Shibuya Neon facade, glowing Rooftop Signs',
    },
    wealthTier: {
      id: 'Mapan (DJ Klub · ¥280.000)',
      en: 'Affluent (Club Producer · ¥280,000)',
    },
    wealthAmountYen: 280000,
    modelPrefab: 'Chibi_rio',
  },
  {
    id: 'ten_chef_gin',
    name: 'Gin Watanabe',
    role: 'Koki Eksekutif & Konsultan Kuliner',
    category: 'tenant',
    roomTypes: ['office'],
    dailyRent: 2450,
    bio: {
      id: 'Merancang menu restoran bintang ★5 untuk menara pencakar langit.',
      en: 'Consults and crafts ★5 signature restaurant menus from his tower office.',
    },
    traits: ['foodie', 'punctual'],
    hairColor: '#3f2e21',
    outfitColor: '#ffffff',
    hairStyle: 'short',
    skinTone: '#D49B72',
    outfitName: {
      id: 'Master Chef Double-Breasted Toque Putih & Syal Merah',
      en: 'Master Chef Double-Breasted Coat & Tall Toque',
    },
    faceStyle: 'proud_chef_stache',
    expression: {
      id: 'Bersemangat Bangga (Kumis tebal & tawa "O!" puas)',
      en: 'Jolly Proud Maestro (Thick mustache & hearty "O!" grin)',
    },
    signatureTrait: {
      id: 'Topi koki tinggi putih, kumis melengkung tebal, & sendok sup perak',
      en: 'Tall white chef toque, curled thick mustache, & silver ladle',
    },
    likes: {
      id: 'Restoran ramai, Cafe bakery pagi, suplai bahan konbini',
      en: 'Bustling Restaurants, artisan Cafe bakeries, prompt deliveries',
    },
    wealthTier: {
      id: 'Mapan Tinggi (Koki Selebritas · ¥1.150.000)',
      en: 'Wealthy Culinary Master (¥1,150,000)',
    },
    wealthAmountYen: 1150000,
    modelPrefab: 'Chibi_gin',
  },
  {
    id: 'ten_doc_akari',
    name: 'Dr. Akari Hori',
    role: 'Dokter Klinik & Konsultan Kesehatan',
    category: 'tenant',
    roomTypes: ['office'],
    dailyRent: 2600,
    bio: {
      id: 'Membuka klinik ramah keluarga untuk menjaga kesehatan semua penghuni.',
      en: 'Runs a warm wellness clinic keeping every tower resident healthy.',
    },
    traits: ['quiet', 'cheerful'],
    hairColor: '#9f1239',
    outfitColor: '#f8fafc',
    hairStyle: 'bun',
    skinTone: '#FDE7D9',
    outfitName: {
      id: 'Clinic White Coat Jas Dokter & Stetoskop Mint',
      en: 'Clinic White Coat & Mint Stethoscope',
    },
    faceStyle: 'gentle_nurse_smile',
    expression: {
      id: 'Lembut Menenangkan (Mata hangat penuh empati)',
      en: 'Gentle Reassuring Care (Warm kind eyes)',
    },
    signatureTrait: {
      id: 'Sanggul rambut merah marun, klip medik, & stetoskop di bahu',
      en: 'Maroon hair bun, medical clip, & shoulder stethoscope',
    },
    likes: {
      id: 'Taman atap sehat, panel surya ramah lingkungan, lift halus tanpa guncangan',
      en: 'Green Rooftop Gardens, Solar eco-power, smooth clean lifts',
    },
    wealthTier: {
      id: 'Mapan Tinggi (Kepala Klinik · ¥1.400.000)',
      en: 'High Earner (Clinic Director · ¥1,400,000)',
    },
    wealthAmountYen: 1400000,
    modelPrefab: 'Chibi_akari',
  },
  {
    id: 'ten_vip_rei',
    name: 'Rei Kanzaki ★',
    role: 'Idol Pop & Aktris Penthouse',
    category: 'tenant',
    roomTypes: ['penthouse'],
    dailyRent: 4950,
    bio: {
      id: 'Bintang panggung nasional yang tinggal di penthouse dengan privasi tinggi.',
      en: 'Chart-topping pop star enjoying serene sky-high penthouse luxury.',
    },
    traits: ['vip', 'aesthetic'],
    hairColor: '#e2e8f0',
    outfitColor: '#c084fc',
    hairStyle: 'long',
    skinTone: '#FFF0E6',
    outfitName: {
      id: 'Starlight Idol Dress Lavender-Mutiara & Pita Sutera',
      en: 'Starlight Idol Gown & Pearl Ribbon',
    },
    faceStyle: 'idol_sparkle',
    expression: {
      id: 'Mempesona Bintang Panggung (Mata berkilau ganda & senyum panggung)',
      en: 'Dazzling Stage Wink (Twin crystal starlight eyes)',
    },
    signatureTrait: {
      id: 'Rambut perak-lavender panjang, mahkota mutiara, & mic kristal',
      en: 'Silver-lavender wave hair, pearl crown, & crystal microphone',
    },
    likes: {
      id: 'Lift Ekspres privat ke atap, Taman Atap sakura, Penthouse Lv.3',
      en: 'Private Express Elevators, Sakura Rooftop Gardens, Lv.3 Penthouse',
    },
    wealthTier: {
      id: 'Superstar VIP (Aset ¥6.200.000)',
      en: 'Superstar VIP (¥6,200,000)',
    },
    wealthAmountYen: 6200000,
    modelPrefab: 'Chibi_rei',
    isVip: true,
  },
  {
    id: 'ten_vip_genji',
    name: 'Genji Saionji ★',
    role: 'Sultan Kolektor Seni & Upacara Teh',
    category: 'tenant',
    roomTypes: ['penthouse'],
    dailyRent: 5600,
    bio: {
      id: 'Miliarder pencinta seni tradisional yang membayar sewa tertinggi di menara.',
      en: 'Patron of traditional arts paying Komorebi Tower’s highest penthouse rent.',
    },
    traits: ['vip', 'quiet', 'aesthetic'],
    hairColor: '#1e293b',
    outfitColor: '#78350f',
    hairStyle: 'parted',
    skinTone: '#D6A680',
    outfitName: {
      id: 'Grand Shogun Haori Cokelat-Emas & Hakama Sutera',
      en: 'Grand Gold-Trimmed Haori & Silk Hakama',
    },
    faceStyle: 'serene_closed_fox',
    expression: {
      id: 'Bijaksana Tenang (Mata terpejam tersenyum penuh wibawa)',
      en: 'Serene Fox Smile (Closed curved eyes & classic mustache)',
    },
    signatureTrait: {
      id: 'Kumis klasik melengkung, haori brokat emas, & kipas lipat lukisan sakura',
      en: 'Curled elder mustache, gold brocade haori, & folding fan',
    },
    likes: {
      id: 'Suasana hening lantai tinggi, teh matcha Cafe pagi, Taman Atap Zen',
      en: 'Serene sky floors, artisan matcha lattes, Zen Rooftop Gardens',
    },
    wealthTier: {
      id: 'Konglomerat Tertinggi ★5 (Aset ¥18.000.000)',
      en: 'Ultra-Billionaire ★ VIP (¥18,000,000)',
    },
    wealthAmountYen: 18000000,
    modelPrefab: 'Chibi_genji',
    isVip: true,
  },
];

export const STREET_VISITOR_PROFILES: TenantTemplate[] = [
  MAIN_CHARACTERS[0], // Architect Hana Sakura (vis_hana)
  {
    id: 'vis_mika',
    name: 'Mika Amano',
    role: 'Mahasiswi Seni',
    category: 'visitor',
    roomTypes: ['cafe', 'minimarket'],
    dailyRent: 0,
    bio: {
      id: 'Sering mampir beli matcha hangat dan bento saat hujan turun.',
      en: 'Regularly stops by for warm matcha and konbini snacks on rainy days.',
    },
    traits: ['coffee_lover', 'cheerful'],
    hairColor: '#be185d',
    outfitColor: '#fb7185',
    hairStyle: 'bob',
    skinTone: '#F7DEC8',
    outfitName: {
      id: 'Berry Knit Sweater & Rok Suspensi Denim',
      en: 'Berry Knit Sweater & Denim Suspender Skirt',
    },
    faceStyle: 'sparkle_cheer',
    expression: {
      id: 'Antusias Ceria Penuh Warna',
      en: 'Colorful Cheerful Glow',
    },
    signatureTrait: {
      id: 'Rambut bob merah anggur, baret cokelat, & tabung gambar gulung',
      en: 'Wine-red bob, brown beret, & art poster tube',
    },
    likes: {
      id: 'Matcha latte hangat saat hujan, bento konbini',
      en: 'Warm matcha on rainy days, konbini bento boxes',
    },
    wealthTier: {
      id: 'Menengah Bawah / Pelajar (Uang Jajan ¥18.000)',
      en: 'Student Budget (¥18,000)',
    },
    wealthAmountYen: 18000,
    modelPrefab: 'Chibi_mika',
  },
  {
    id: 'vis_kaito',
    name: 'Kaito Mori',
    role: 'Pegawai Kantoran Komuter',
    category: 'visitor',
    roomTypes: ['minimarket', 'restaurant', 'arcade'],
    dailyRent: 0,
    bio: {
      id: 'Mencari makan malam cepat dan hiburan arcade sepulang kerja.',
      en: 'Looks for quick konbini meals and evening arcade fun after work.',
    },
    traits: ['gamer', 'foodie'],
    hairColor: '#1e293b',
    outfitColor: '#0ea5e9',
    hairStyle: 'short',
    skinTone: '#E6B995',
    outfitName: {
      id: 'Salaryman Sky-Blue Shirt & Dasi Garis Santai',
      en: 'Salaryman Sky-Blue Shirt & Loosened Tie',
    },
    faceStyle: 'easygoing',
    expression: {
      id: 'Santai Lega Sepulang Kerja',
      en: 'Relaxed After-Hours Relief',
    },
    signatureTrait: {
      id: 'Dasi agak kendur sore hari & tas ransel laptop ramping',
      en: 'Loosened evening necktie & slim laptop backpack',
    },
    likes: {
      id: 'Makan malam Restoran hangat, Arcade malam hari, onigiri Konbini',
      en: 'Hot Restaurant dinners, evening Arcade cabinets, Konbini snacks',
    },
    wealthTier: {
      id: 'Menengah (Karyawan Tetap · Saldo ¥55.000)',
      en: 'Middle Class Salaryman (¥55,000)',
    },
    wealthAmountYen: 55000,
    modelPrefab: 'Chibi_kaito',
  },
  {
    id: 'vis_sora_vip',
    name: 'Celeste "Sora VIP" Tachibana',
    role: 'Reviewer Kuliner & Wisata VIP',
    category: 'visitor',
    roomTypes: ['cafe', 'restaurant'],
    dailyRent: 0,
    bio: {
      id: 'Pengulas kafe dan restoran populer yang suka suasana sakura.',
      en: 'Popular food critic who loves sakura views and smooth elevators.',
    },
    traits: ['vip', 'foodie'],
    hairColor: '#a855f7',
    outfitColor: '#facc15',
    hairStyle: 'long',
    skinTone: '#FAEBDD',
    outfitName: {
      id: 'Imperial Gold Capelet & Gaun Gading Sutra',
      en: 'Imperial Gold Capelet & Silk Ivory Dress',
    },
    faceStyle: 'refined_critic',
    expression: {
      id: 'Elegan Kritis Namun Adil (Senyum penuh penilaian)',
      en: 'Poised Food Critic (Discerning Elegance)',
    },
    signatureTrait: {
      id: 'Rambut violet berkilau panjang & buku catatan ulasan bersampul emas',
      en: 'Long violet locks & gold-bound critic journal',
    },
    likes: {
      id: 'Pemandangan bunga sakura, Cafe & Restoran Lv.2+, pelayanan cepat',
      en: 'Sakura petals, upgraded Cafes/Restaurants, prompt elevator rides',
    },
    wealthTier: {
      id: 'Konglomerat Muda VIP (Dana ¥4.500.000)',
      en: 'High Society VIP (¥4,500,000)',
    },
    wealthAmountYen: 4500000,
    modelPrefab: 'Chibi_celeste',
    isVip: true,
  },
  {
    id: 'vis_kenta',
    name: 'Kenta Fujimoto',
    role: 'Kepala Barista & Penyambut Lobby',
    category: 'staff',
    roomTypes: ['lobby', 'cafe'],
    dailyRent: 0,
    bio: {
      id: 'Menyeduh matcha & kopi pagi dengan senyum hangat di kaki menara.',
      en: 'Brews warm morning matcha and greets guests across the ground floor.',
    },
    traits: ['coffee_lover', 'cheerful'],
    hairColor: '#78350f',
    outfitColor: '#16a34a',
    hairStyle: 'short',
    skinTone: '#D69F78',
    outfitName: {
      id: 'Komorebi Matcha Barista Apron & Topi Visor Krem',
      en: 'Matcha Barista Apron & Cream Visor Cap',
    },
    faceStyle: 'warm_smile',
    expression: {
      id: 'Ramah Melayani (Lesung pipi & senyum hangat)',
      en: 'Warm Hospitality (Dimpled welcoming smile)',
    },
    signatureTrait: {
      id: 'Celemek hijau kopi & nampan cangkir latte art hangat',
      en: 'Matcha green coffee apron & steaming latte tray',
    },
    likes: {
      id: 'Jam sibuk pagi (07:00–10:00), aroma roti panggang & matcha',
      en: 'Morning cafe rush, fresh baked bread, latte art',
    },
    wealthTier: {
      id: 'Menengah (Barista Senior · Tabungan ¥64.000)',
      en: 'Skilled Craftsperson (¥64,000 savings)',
    },
    wealthAmountYen: 64000,
    modelPrefab: 'Chibi_kenta',
  },
  {
    id: 'vis_nana',
    name: 'Nana Tachibana',
    role: 'Kasir Konbini 24 Jam & Teknisi B1',
    category: 'staff',
    roomTypes: ['minimarket', 'utility_b1'],
    dailyRent: 0,
    bio: {
      id: 'Sigap menjaga kasir malam hari dan memantau panel listrik B1.',
      en: 'Energetic 24-hour konbini clerk who keeps the tower power grid humming.',
    },
    traits: ['night_owl', 'punctual'],
    hairColor: '#1d4ed8',
    outfitColor: '#06b6d4',
    hairStyle: 'bob',
    skinTone: '#F0CBB0',
    outfitName: {
      id: 'Konbini Striped Vest Toska-Kuning & Headset B1',
      en: '24H Konbini Striped Vest & Utility Headset',
    },
    faceStyle: 'alert_cheer',
    expression: {
      id: 'Sigap & Semangat 24 Jam (Mata amber lincah)',
      en: 'Bright Night-Shift Alertness (Amber pep)',
    },
    signatureTrait: {
      id: 'Bando jepit kasir, headset teknik, & scanner barcode mini',
      en: 'Clip headband, technician headset, & mini barcode scanner',
    },
    likes: {
      id: 'Shift malam neon Shibuya, ramen cup panas, pasokan daya 100%',
      en: 'Neon night shifts, instant cup noodles, full B1/solar power grids',
    },
    wealthTier: {
      id: 'Menengah Bawah (Staf Shift · Tabungan ¥38.000)',
      en: 'Shift Specialist (¥38,000 savings)',
    },
    wealthAmountYen: 38000,
    modelPrefab: 'Chibi_nana',
  },
  {
    id: 'vis_takeo',
    name: 'Takeo Honda',
    role: 'Kurir Pos & Paket Ekspres',
    category: 'visitor',
    roomTypes: ['lobby', 'office', 'minimarket'],
    dailyRent: 0,
    bio: {
      id: 'Mengantar paket untuk seluruh penyewa kantor dan apartemen setiap pagi.',
      en: 'Delivers parcels swiftly to every apartment and office floor.',
    },
    traits: ['punctual', 'cheerful'],
    hairColor: '#64748b',
    outfitColor: '#2563eb',
    hairStyle: 'short',
    skinTone: '#D9A57C',
    outfitName: {
      id: 'Komorebi Express Courier Biru & Topi Kurir',
      en: 'Express Courier Blue Uniform & Visor Cap',
    },
    faceStyle: 'happy_ojisan_arc',
    expression: {
      id: 'Ramah Ceria (Mata melengkung "^ ^" & kumis hangat)',
      en: 'Cheerful Ojisan Smile (Curved "^ ^" eyes & friendly stache)',
    },
    signatureTrait: {
      id: 'Topi kurir biru putih, kumis abu ramah, & kotak paket kardus di tangan',
      en: 'Blue courier cap, warm silver stache, & cardboard parcel box',
    },
    likes: {
      id: 'Lift tidak macet, Lobby terang, eskalator cepat 1F–3F',
      en: 'Unclogged lifts, welcoming Lobby, fast 1F–3F escalators',
    },
    wealthTier: {
      id: 'Menengah (Kurir Veteran · ¥74.000)',
      en: 'Middle Class (Veteran Courier · ¥74,000)',
    },
    wealthAmountYen: 74000,
    modelPrefab: 'Chibi_takeo',
  },
  {
    id: 'vis_koharu',
    name: 'Koharu Mizuno',
    role: 'Penjaga Taman & Penjual Bunga',
    category: 'staff',
    roomTypes: ['rooftop_garden', 'cafe'],
    dailyRent: 0,
    bio: {
      id: 'Merawat bunga sakura & tanaman hijau agar seluruh penghuni tetap tenang.',
      en: 'Tends the rooftop blossoms and terrace greenery with boundless warmth.',
    },
    traits: ['cheerful', 'aesthetic'],
    hairColor: '#b45309',
    outfitColor: '#65a30d',
    hairStyle: 'braid',
    skinTone: '#F6DCC4',
    outfitName: {
      id: 'Botanical Straw Hat Topi Jerami & Gaun Kebun Hijau Zaitun',
      en: 'Botanical Straw Hat & Olive Garden Dress',
    },
    faceStyle: 'sunny_freckles',
    expression: {
      id: 'Ceria Lembut + Bintik Freckles Alami',
      en: 'Sunny Freckled Smile',
    },
    signatureTrait: {
      id: 'Topi jerami pita hijau, rambut kepang kembar, & gembor penyiram bunga',
      en: 'Ribboned straw hat, twin braids, & watering can',
    },
    likes: {
      id: 'Cuaca cerah & sakura, Taman Atap luas, kehijauan gedung',
      en: 'Sunny & sakura weather, lush Rooftop Gardens, eco facades',
    },
    wealthTier: {
      id: 'Menengah (Florist Taman · ¥52.000)',
      en: 'Artisan Florist (¥52,000)',
    },
    wealthAmountYen: 52000,
    modelPrefab: 'Chibi_koharu',
  },
  {
    id: 'vis_leo',
    name: 'Leo Fernandez',
    role: 'Turis Fotografer Arsitektur',
    category: 'visitor',
    roomTypes: ['rooftop_garden', 'restaurant', 'cafe'],
    dailyRent: 0,
    bio: {
      id: 'Turis mancanegara yang berburu foto menara unik dari pagi hingga malam.',
      en: 'Traveling photographer capturing golden-hour skyline shots of Komorebi.',
    },
    traits: ['aesthetic', 'foodie'],
    hairColor: '#292524',
    outfitColor: '#ea580c',
    hairStyle: 'curly_puff',
    skinTone: '#9A6340',
    outfitName: {
      id: 'Aloha Sunset Shirt Kemeja Tropis & Topi Bucket Krem',
      en: 'Aloha Sunset Shirt & Beige Bucket Hat',
    },
    faceStyle: 'sunny_grin_brows',
    expression: {
      id: 'Ramah Antusias (Alis tebal & senyum lebar cerah)',
      en: 'Bright Tourist Grin (Warm expressive brows & wide smile)',
    },
    signatureTrait: {
      id: 'Kulit tan cokelat hangat, rambut ikal mengembang, topi bucket, & kamera DSLR',
      en: 'Deep warm tan skin, curly puff hair, bucket hat, & DSLR camera',
    },
    likes: {
      id: 'Pemandangan senja atap, Mode Tower Postcard, Restoran khas Jepang',
      en: 'Sunset rooftop vistas, Tower Postcards, authentic Restaurants',
    },
    wealthTier: {
      id: 'Menengah Atas (Turis Global · ¥310.000)',
      en: 'World Traveler (¥310,000)',
    },
    wealthAmountYen: 310000,
    modelPrefab: 'Chibi_leo',
  },
  {
    id: 'vis_pipi',
    name: 'Yuki "Pipi" Aoyama',
    role: 'Siswi Penggemar Arcade & Es Krim',
    category: 'visitor',
    roomTypes: ['arcade', 'minimarket', 'cafe'],
    dailyRent: 0,
    bio: {
      id: 'Mampir sepulang sekolah bersama tas randoseru merah demi high score Arcade.',
      en: 'Stops by after school with her red backpack to chase Arcade high scores.',
    },
    traits: ['gamer', 'cheerful'],
    hairColor: '#d97706',
    outfitColor: '#2563eb',
    hairStyle: 'odango_buns',
    skinTone: '#FFE8D9',
    outfitName: {
      id: 'Sailor School Seifuku Navy & Ransel Randoseru Merah',
      en: 'Navy Sailor Seifuku Uniform & Red Randoseru Bag',
    },
    faceStyle: 'starry_excited_open',
    expression: {
      id: 'Polos Bersemangat (Mata besar berbinar & mulut terbuka bahagia)',
      en: 'Excited Wide-Eyed Wonder (Open happy mouth & blush)',
    },
    signatureTrait: {
      id: 'Cepol ganda odango oranye madu, kerah pelaut, & es krim cone stroberi',
      en: 'Honey-orange double odango buns, sailor collar, & ice cream cone',
    },
    likes: {
      id: 'Mesin Arcade lantai 2+, es krim & permen Konbini, kue manis Cafe',
      en: 'Arcade cabinets, Konbini sweets, strawberry Cafe parfaits',
    },
    wealthTier: {
      id: 'Pelajar SD (Uang Saku ¥4.500)',
      en: 'Schoolkid Allowance (¥4,500)',
    },
    wealthAmountYen: 4500,
    modelPrefab: 'Chibi_pipi',
  },
];

export const ALL_CHARACTER_PROFILES: TenantTemplate[] = [
  ...MAIN_CHARACTERS,
  ...TENANT_CANDIDATES,
  ...STREET_VISITOR_PROFILES.filter((v) => !MAIN_CHARACTERS.some((m) => m.id === v.id)),
];

export function getCharacterProfileById(profileId: string): TenantTemplate | undefined {
  return ALL_CHARACTER_PROFILES.find((p) => p.id === profileId);
}

export const STAR_THRESHOLDS: StarMilestone[] = [
  { star: 1, minRooms: 0, minPopulation: 0, label: { id: 'Bintang 1 · Perintis', en: '★1 · Pioneer' } },
  { star: 2, minRooms: 4, minPopulation: 3, label: { id: 'Bintang 2 · Tumbuh (B1 & Kantor)', en: '★2 · Rising (B1 & Office)' } },
  { star: 3, minRooms: 8, minPopulation: 8, label: { id: 'Bintang 3 · Ramai (Plot 8 & Ekspres)', en: '★3 · Bustling (8 Slots & Express)' } },
  { star: 4, minRooms: 13, minPopulation: 15, label: { id: 'Bintang 4 · Populer (Plot 10 & Restoran)', en: '★4 · Famous (10 Slots & Dining)' } },
  { star: 5, minRooms: 18, minPopulation: 24, label: { id: 'Bintang 5 · Ikon Komorebi (Penthouse & Prestige)', en: '★5 · Komorebi Icon (Penthouse & Prestige)' } },
];

export const FACADE_SKINS: FacadeSkinDef[] = [
  {
    id: 'cozy_brick',
    name: { id: 'Bata Hangat (Cozy Brick)', en: 'Cozy Brick' },
    primaryHex: 0xd97757,
    accentHex: 0xfef3c7,
    windowGlowHex: 0xfde68a,
    unlockMilestoneId: null,
  },
  {
    id: 'sakura_modern',
    name: { id: 'Sakura Modern', en: 'Sakura Modern' },
    primaryHex: 0xfbcfe8,
    accentHex: 0xf472b6,
    windowGlowHex: 0xfff1f2,
    unlockMilestoneId: 'ms_5_floors_day_7',
  },
  {
    id: 'shibuya_neon',
    name: { id: 'Shibuya Neon', en: 'Shibuya Neon' },
    primaryHex: 0x1e293b,
    accentHex: 0x38bdf8,
    windowGlowHex: 0xa855f7,
    unlockMilestoneId: 'ms_zero_red_queue',
  },
];

export const INITIAL_MILESTONES: MilestoneState[] = [
  {
    id: 'ms_first_tenant',
    title: { id: 'Penyewa Pertama', en: 'First Resident' },
    unlocked: false,
    unlockedAtDay: null,
    rewardSkinId: null,
  },
  {
    id: 'ms_5_floors_day_7',
    title: { id: '5 Lantai Sebelum Day 7', en: '5 Floors Before Day 7' },
    unlocked: false,
    unlockedAtDay: null,
    rewardSkinId: 'sakura_modern',
  },
  {
    id: 'ms_zero_red_queue',
    title: { id: 'Zero Antrean Merah Seharian', en: 'Zero Red Queues All Day' },
    unlocked: false,
    unlockedAtDay: null,
    rewardSkinId: 'shibuya_neon',
  },
  {
    id: 'ms_star_5',
    title: { id: 'Menara Bintang ★5', en: '★5 Komorebi Tower' },
    unlocked: false,
    unlockedAtDay: null,
    rewardSkinId: null,
  },
];

export function getStarUnlockRank(star: number): number {
  if (star >= 5) return 5;
  if (star >= 4) return 4;
  if (star >= 3) return 3;
  if (star >= 2) return 2;
  return 1;
}
