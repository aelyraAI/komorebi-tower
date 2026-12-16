import {
  CITY_GRANT_COOLDOWN_DAYS,
  DAY_END_MINUTE,
  DAY_REAL_SECONDS_1X,
  DAY_START_MINUTE,
  ROOM_CATALOG,
  STAR_THRESHOLDS,
  getFloorLocationBonus,
} from './catalog';
import { getChibiProfileById } from './ChibiAgentSystem';
import type { TowerGrid } from './TowerGrid';
import type { DailySummary, GamePhase, WeatherType } from './types';

const MINUTES_PER_DAY = DAY_END_MINUTE - DAY_START_MINUTE; // 1080
const GAME_MINUTES_PER_REAL_SEC_1X = MINUTES_PER_DAY / DAY_REAL_SECONDS_1X; // 14.4

export class DayCycleEconomy {
  getPhaseForMinute(minuteOfDay: number): GamePhase {
    if (minuteOfDay < 10 * 60) return 'morning';
    if (minuteOfDay < 16 * 60) return 'afternoon';
    if (minuteOfDay < 20 * 60) return 'evening';
    return 'night';
  }

  advanceClock(
    dtSec: number,
    speed: 0 | 1 | 2,
    currentMinute = DAY_START_MINUTE,
  ): { minuteOfDay: number; phase: GamePhase; dayEnded: boolean } {
    if (speed === 0 || dtSec <= 0) {
      return {
        minuteOfDay: currentMinute,
        phase: this.getPhaseForMinute(currentMinute),
        dayEnded: currentMinute >= DAY_END_MINUTE,
      };
    }

    const next = Math.min(
      DAY_END_MINUTE,
      currentMinute + dtSec * GAME_MINUTES_PER_REAL_SEC_1X * speed,
    );
    return {
      minuteOfDay: next,
      phase: this.getPhaseForMinute(next),
      dayEnded: next >= DAY_END_MINUTE,
    };
  }

  rollWeather(day: number, rng: () => number = Math.random): WeatherType {
    if (day <= 1) return 'sunny';
    const r = rng();
    if (r < 0.55) return 'sunny';
    if (r < 0.8) return 'rainy';
    return 'sakura';
  }

  calculateDailyUpkeep(grid: TowerGrid): number {
    const rooms = grid.getRooms();
    let total = 0;
    let solarCount = 0;
    for (const r of rooms) {
      if (r.type === 'rooftop_solar') {
        solarCount++;
      }
      total += ROOM_CATALOG[r.type].dailyUpkeep;
    }
    const solarDiscount = Math.min(0.6, solarCount * 0.25);
    return Math.round(total * (1 - solarDiscount));
  }

  calculateRentIncome(grid: TowerGrid): number {
    let total = 0;
    for (const room of grid.getRooms()) {
      const def = ROOM_CATALOG[room.type];
      if (def.revenueModel !== 'daily_rent' || !room.tenantId) continue;
      const profile = getChibiProfileById(room.tenantId);
      if (!profile) continue;
      const levelMult = def.levels[room.level - 1].incomeMultiplier;
      const floorBonusMult = getFloorLocationBonus(room.type, room.floor).multiplier;
      const incidentMult = room.incidentActive ? 0.5 : 1;
      total += Math.round(profile.dailyRent * levelMult * floorBonusMult * incidentMult);
    }
    return total;
  }

  computeStarRating(
    grid: TowerGrid,
    population: number,
    avgMood: number,
    synergyStarBonus: number,
    floorRating = 1,
  ): number {
    const roomCount = grid.getRooms().length;
    let achieved = 1;
    for (const t of STAR_THRESHOLDS) {
      if (roomCount >= t.minRooms && population >= t.minPopulation) {
        achieved = t.star;
      }
    }
    const moodDelta = avgMood >= 75 ? 0.2 : avgMood < 45 ? -0.2 : 0;
    const raw = Math.max(floorRating, achieved + synergyStarBonus + moodDelta);
    return Math.min(5, Math.max(1, Math.round(raw * 10) / 10));
  }

  closeDay(params: {
    day: number;
    currentMoney: number;
    grid: TowerGrid;
    instantSalesIncome: number;
    avgMood: number;
    redQueueCount: number;
    cityGrantLastDay: number;
    population: number;
    currentStarRating: number;
  }): DailySummary {
    const {
      day,
      currentMoney,
      grid,
      instantSalesIncome,
      avgMood,
      redQueueCount,
      cityGrantLastDay,
      population,
      currentStarRating,
    } = params;

    const synergy = grid.computeSynergyBonus();
    const rentIncome = this.calculateRentIncome(grid);
    const synergyBonus = Math.round(rentIncome * synergy.rentBonus);
    const upkeepCost = this.calculateDailyUpkeep(grid);
    const netProfit = rentIncome + instantSalesIncome + synergyBonus - upkeepCost;
    const newMoney = currentMoney + netProfit;

    const starRating = this.computeStarRating(
      grid,
      population,
      avgMood,
      synergy.starBonus,
      currentStarRating,
    );

    const canClaimCooldown =
      cityGrantLastDay <= 0 || day - cityGrantLastDay >= CITY_GRANT_COOLDOWN_DAYS;
    const cityGrantAvailable = newMoney < 0 && canClaimCooldown;

    return {
      day,
      rentIncome,
      instantSalesIncome,
      synergyBonus,
      upkeepCost,
      netProfit,
      newMoney,
      starRating,
      avgMood: Math.round(avgMood),
      redQueueCount,
      cityGrantAvailable,
      rewardedApplied: false,
    };
  }
}
