export type LanguageCode = 'id' | 'en';

export type RoomType =
  | 'lobby'
  | 'elevator'
  | 'cafe'
  | 'apartment'
  | 'office'
  | 'minimarket'
  | 'escalator'
  | 'arcade'
  | 'utility_b1'
  | 'crew_room'
  | 'express_elevator'
  | 'restaurant'
  | 'penthouse'
  | 'rooftop_solar'
  | 'rooftop_garden'
  | 'rooftop_sign';

export type WeatherType = 'sunny' | 'rainy' | 'sakura';

export type GamePhase = 'morning' | 'afternoon' | 'evening' | 'night';

export type FacadeSkinId = 'cozy_brick' | 'sakura_modern' | 'shibuya_neon';

export type QueueStatus = 'green' | 'yellow' | 'red';

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; reason: string };

export interface LocalizedText {
  id: string;
  en: string;
}

export type CharacterCategory = 'main' | 'tenant' | 'visitor' | 'staff';

export interface TenantTemplate {
  id: string;
  name: string;
  role: string;
  category?: CharacterCategory;
  roomTypes: RoomType[];
  dailyRent: number;
  bio: LocalizedText;
  traits: string[];
  hairColor: string;
  outfitColor: string;
  hairStyle: string;
  skinTone: string;
  outfitName: LocalizedText;
  faceStyle: string;
  expression: LocalizedText;
  signatureTrait: LocalizedText;
  likes: LocalizedText;
  wealthTier: LocalizedText;
  wealthAmountYen: number;
  modelPrefab: string;
  isVip?: boolean;
}

export type ChibiProfile = TenantTemplate;

export interface RoomLevelDef {
  level: 1 | 2 | 3 | 4 | 5;
  upgradeCost: number;
  powerDelta: number;
  incomeMultiplier: number;
  capacity: number;
  label: LocalizedText;
}

export type RoomCategory =
  | 'infrastructure'
  | 'residential'
  | 'commercial'
  | 'office'
  | 'utility'
  | 'rooftop';

export type FloorConstraint =
  | 'ground'
  | 'upper'
  | 'b1'
  | 'rooftop'
  | 'any_tower'
  | 'escalator_1_3';

export interface RoomDef {
  type: RoomType;
  name: LocalizedText;
  category: RoomCategory;
  widthSlots: number;
  unlockStar: number;
  buildCost: number;
  powerCost: number;
  powerProvided: number;
  dailyUpkeep: number;
  revenueModel: 'none' | 'instant' | 'daily_rent' | 'power';
  baseInstantIncome: number;
  requiresTenant: boolean;
  floorConstraint: FloorConstraint;
  levels: [RoomLevelDef, RoomLevelDef, RoomLevelDef, RoomLevelDef, RoomLevelDef];
}

export interface RoomInstance {
  id: string;
  type: RoomType;
  floor: number;
  startSlot: number;
  widthSlots: number;
  level: 1 | 2 | 3 | 4 | 5;
  tenantId: string | null;
  incidentActive: boolean;
  scaffoldTimerSec?: number;
}

export interface FloorData {
  floorIndex: number;
  built: boolean;
}

export interface ElevatorQueueEntry {
  chibiId: string;
  toFloor: number;
  waitedSec: number;
}

export interface ElevatorShaft {
  id: string;
  startSlot: number;
  isExpress: boolean;
  level: 1 | 2 | 3 | 4 | 5;
  currentFloorFloat: number;
  targetFloor: number;
  direction: -1 | 0 | 1;
  doorTimerSec: number;
  capacity: number;
  passengers: string[];
  queueByFloor: Record<number, ElevatorQueueEntry[]>;
}

export interface EscalatorLink {
  id: string;
  fromFloor: number;
  toFloor: number;
  startSlot: number;
}

export type ChibiState =
  | 'walking'
  | 'waiting_elevator'
  | 'riding_elevator'
  | 'using_escalator'
  | 'in_room'
  | 'working_construction'
  | 'leaving';

export interface ChibiAgent {
  id: string;
  profileId: string;
  name: string;
  role: string;
  isResident: boolean;
  isWorker?: boolean;
  workTool?: 'hammer' | 'wrench';
  homeRoomId: string | null;
  state: ChibiState;
  floor: number;
  slotX: number;
  targetFloor: number;
  targetSlotX: number;
  targetRoomId: string | null;
  mood: number;
  bubbleText: string | null;
  elevatorShaftId: string | null;
  escalatorPath: number[];
  hairColor: string;
  outfitColor: string;
  hairStyle: string;
  skinTone?: string;
  modelPrefab?: string;
  stayTimerSec: number;
}

export interface ChatterEntry {
  id: string;
  day: number;
  minuteOfDay: number;
  chibiName: string;
  role: string;
  rating: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  text: LocalizedText;
}

export interface DailySummary {
  day: number;
  rentIncome: number;
  instantSalesIncome: number;
  synergyBonus: number;
  upkeepCost: number;
  netProfit: number;
  newMoney: number;
  starRating: number;
  avgMood: number;
  redQueueCount: number;
  cityGrantAvailable: boolean;
  rewardedApplied: boolean;
}

export interface MiniEvent {
  id: string;
  type: 'vip_vlogger' | 'coffee_jam' | 'elevator_service' | 'pipe_leak' | 'power_surge';
  title: LocalizedText;
  description: LocalizedText;
  targetRoomId: string | null;
  rewardMoney: number;
  rewardStar: number;
  expiresMinuteOfDay: number;
  resolved: boolean;
}

export interface AlmanacEntry {
  profileId: string;
  name: string;
  role: string;
  isVip: boolean;
  visits: number;
  familiarity: 'new' | 'regular' | 'bestie';
  unlockedAtDay: number;
  bio: LocalizedText;
  hairColor: string;
  outfitColor: string;
}

export interface MilestoneState {
  id: string;
  title: LocalizedText;
  unlocked: boolean;
  unlockedAtDay: number | null;
  rewardSkinId: FacadeSkinId | null;
}

export interface StarMilestone {
  star: 1 | 2 | 3 | 4 | 5;
  minRooms: number;
  minPopulation: number;
  label: LocalizedText;
}

export interface FacadeSkinDef {
  id: FacadeSkinId;
  name: LocalizedText;
  primaryHex: number;
  accentHex: number;
  windowGlowHex: number;
  unlockMilestoneId: string | null;
}

export interface SynergyStats {
  rentBonus: number;
  cafeMorningMultiplier: number;
  noisePenaltyCount: number;
  starBonus: number;
}

export interface FxEvent {
  id: string;
  type: 'coin' | 'star' | 'scaffolding' | 'alert' | 'confetti';
  floor: number;
  slotX: number;
  value?: number;
  text?: string;
}

export interface MissionItem {
  id: string;
  title: LocalizedText;
  progress: number;
  target: number;
  rewardMoney: number;
  completed: boolean;
  claimed: boolean;
}

export interface SavePayloadV1 {
  schemaVersion: 1;
  districtId: string;
  day: number;
  minuteOfDay: number;
  money: number;
  starRating: number;
  weather: WeatherType;
  activeFacadeSkin: FacadeSkinId;
  unlockedSkins: FacadeSkinId[];
  autoRentEnabled: boolean;
  cityGrantLastDay: number;
  plotWidth: number;
  floors: FloorData[];
  rooms: RoomInstance[];
  elevators: ElevatorShaft[];
  almanac: AlmanacEntry[];
  milestones: MilestoneState[];
  claimedMissions?: string[];
}

export interface EngineSnapshot {
  day: number;
  minuteOfDay: number;
  phase: GamePhase;
  weather: WeatherType;
  speed: 0 | 1 | 2;
  money: number;
  starRating: number;
  population: number;
  crewCapacity: number;
  powerUsed: number;
  powerCapacity: number;
  plotWidth: number;
  floors: FloorData[];
  rooms: RoomInstance[];
  elevators: ElevatorShaft[];
  chibis: ChibiAgent[];
  chatterFeed: ChatterEntry[];
  activeMiniEvent: MiniEvent | null;
  pendingDailySummary: DailySummary | null;
  unlockedSkins: FacadeSkinId[];
  activeFacadeSkin: FacadeSkinId;
  almanac: AlmanacEntry[];
  milestones: MilestoneState[];
  missions: MissionItem[];
  cityGrantAvailable: boolean;
  synergy: SynergyStats;
  fxEvents: FxEvent[];
}
