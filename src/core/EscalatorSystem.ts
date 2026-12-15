import type { TowerGrid } from './TowerGrid';
import type { EscalatorLink } from './types';

export class EscalatorSystem {
  /**
   * Finds a consecutive floor path between `fromFloor` and `toFloor` within 1F..3F
   * where every floor along the route has an escalator room installed.
   */
  static findEscalatorPath(
    grid: TowerGrid,
    fromFloor: number,
    toFloor: number,
  ): number[] | null {
    if (
      fromFloor === toFloor ||
      fromFloor < 1 ||
      fromFloor > 3 ||
      toFloor < 1 ||
      toFloor > 3
    ) {
      return null;
    }

    const step = toFloor > fromFloor ? 1 : -1;
    const path: number[] = [];

    for (let f = fromFloor; step > 0 ? f <= toFloor : f >= toFloor; f += step) {
      const hasEscalator = grid
        .getRoomsOnFloor(f)
        .some((r) => r.type === 'escalator');
      if (!hasEscalator) {
        return null;
      }
      path.push(f);
    }

    return path.length >= 2 ? path : null;
  }

  static getEscalatorLinks(grid: TowerGrid): EscalatorLink[] {
    const links: EscalatorLink[] = [];
    for (const f of [1, 2]) {
      const lower = grid.getRoomsOnFloor(f).find((r) => r.type === 'escalator');
      const upper = grid.getRoomsOnFloor(f + 1).find((r) => r.type === 'escalator');
      if (lower && upper) {
        links.push({
          id: `esc_${f}_${f + 1}`,
          fromFloor: f,
          toFloor: f + 1,
          startSlot: lower.startSlot,
        });
      }
    }
    return links;
  }
}
