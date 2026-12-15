import { Container, Graphics, Text } from 'pixi.js';
import type { EngineSnapshot, QueueStatus } from '@core/types';
import { FLOOR_HEIGHT, SLOT_WIDTH, floorToBottomY, floorToTopY, slotToWorldX } from './TowerRenderer';

const STATUS_COLOR: Record<QueueStatus, number> = {
  green: 0x22c55e,
  yellow: 0xeab308,
  red: 0xef4444,
};

export class ElevatorRenderer {
  public readonly container = new Container();

  private shaftLayer = new Container();
  private cabLayer = new Container();
  private cabMap = new Map<string, { root: Container; cab: Graphics; doors: Graphics; passengerText: Text }>();
  private lastStructureSig = '';
  private escalatorPhase = 0;
  private escalatorGraphics = new Graphics();

  constructor() {
    this.container.label = 'ElevatorRenderer';
    this.container.addChild(this.shaftLayer, this.escalatorGraphics, this.cabLayer);
  }

  public update(snapshot: EngineSnapshot, dtSec: number): void {
    this.escalatorPhase = (this.escalatorPhase + dtSec * 18) % 14;

    const maxFloor = snapshot.floors.reduce((acc, f) => (f.built && f.floorIndex > acc ? f.floorIndex : acc), 1);
    const sig = [
      snapshot.plotWidth,
      maxFloor,
      snapshot.elevators.map((e) => `${e.id}:${e.startSlot}:${e.isExpress ? 1 : 0}`).join(','),
      snapshot.rooms.filter((r) => r.type === 'escalator').map((r) => `${r.floor}:${r.startSlot}`).join(','),
    ].join('|');

    if (sig !== this.lastStructureSig) {
      this.lastStructureSig = sig;
      this.rebuildShafts(snapshot, maxFloor);
    }

    this.drawEscalators(snapshot);
    this.updateCabsAndLeds(snapshot);
  }

  private rebuildShafts(snapshot: EngineSnapshot, maxFloor: number): void {
    const old = this.shaftLayer.removeChildren();
    for (const c of old) c.destroy({ children: true });

    const topY = floorToTopY(maxFloor);
    const botY = floorToBottomY(1);
    const totalH = Math.max(FLOOR_HEIGHT, botY - topY);

    for (const shaft of snapshot.elevators) {
      const x = slotToWorldX(shaft.startSlot, snapshot.plotWidth);
      const shaftG = new Graphics();
      // Glass shaft channel
      shaftG
        .rect(x + 12, topY + 2, SLOT_WIDTH - 24, totalH - 4)
        .fill({ color: shaft.isExpress ? 0x312e81 : 0x0f172a, alpha: 0.25 })
        .stroke({ width: 2, color: shaft.isExpress ? 0xa855f7 : 0x38bdf8 });

      // Guide rails
      shaftG.moveTo(x + 24, topY + 4).lineTo(x + 24, botY - 4).stroke({ width: 1.5, color: 0x94a3b8 });
      shaftG
        .moveTo(x + SLOT_WIDTH - 24, topY + 4)
        .lineTo(x + SLOT_WIDTH - 24, botY - 4)
        .stroke({ width: 1.5, color: 0x94a3b8 });

      this.shaftLayer.addChild(shaftG);
    }
  }

  private drawEscalators(snapshot: EngineSnapshot): void {
    const g = this.escalatorGraphics;
    g.clear();
    const escalators = snapshot.rooms.filter((r) => r.type === 'escalator');
    for (const esc of escalators) {
      const x = slotToWorldX(esc.startSlot, snapshot.plotWidth);
      const botY = floorToBottomY(esc.floor) - 6;
      const topY = floorToTopY(esc.floor) + 6;
      // Diagonal escalator track
      g.moveTo(x + 18, botY)
        .lineTo(x + SLOT_WIDTH - 18, topY)
        .stroke({ width: 10, color: 0x475569 });
      g.moveTo(x + 18, botY - 12)
        .lineTo(x + SLOT_WIDTH - 18, topY - 12)
        .stroke({ width: 3, color: 0x0ea5e9 });

      // Animated steps
      for (let i = 0; i < 5; i++) {
        const t = ((i * 14 + this.escalatorPhase) % 70) / 70;
        const sx = x + 22 + t * (SLOT_WIDTH - 44);
        const sy = botY - t * (botY - topY);
        g.circle(sx, sy, 2.5).fill(0xfef08a);
      }
    }
  }

  private updateCabsAndLeds(snapshot: EngineSnapshot): void {
    const activeIds = new Set(snapshot.elevators.map((e) => e.id));
    for (const [id, entry] of this.cabMap.entries()) {
      if (!activeIds.has(id)) {
        entry.root.destroy({ children: true });
        this.cabMap.delete(id);
      }
    }

    for (const shaft of snapshot.elevators) {
      let entry = this.cabMap.get(shaft.id);
      if (!entry) {
        const root = new Container();
        const cab = new Graphics();
        const doors = new Graphics();
        const passengerText = new Text({
          text: '',
          style: { fontFamily: 'Nunito, sans-serif', fontSize: 10, fontWeight: '900', fill: 0x0f172a },
        });
        passengerText.anchor.set(0.5);
        root.addChild(cab, doors, passengerText);
        this.cabLayer.addChild(root);
        entry = { root, cab, doors, passengerText };
        this.cabMap.set(shaft.id, entry);
      }

      const x = slotToWorldX(shaft.startSlot, snapshot.plotWidth) + 20;
      const cabW = SLOT_WIDTH - 40;
      const cabH = FLOOR_HEIGHT - 16;
      const y = floorToBottomY(1) - shaft.currentFloorFloat * FLOOR_HEIGHT + 8;

      entry.root.position.set(x, y);
      entry.cab.clear();
      entry.cab
        .roundRect(0, 0, cabW, cabH, 6)
        .fill(shaft.doorTimerSec > 0 ? 0xfef08a : 0xbae6fd)
        .stroke({ width: 2, color: shaft.isExpress ? 0x7c3aed : 0x0284c7 });

      // Animated sliding door panels
      const openFrac = shaft.doorTimerSec > 0 ? 0.85 : 0;
      const panelW = (cabW * 0.45) * (1 - openFrac);
      entry.doors.clear();
      if (panelW > 2) {
        entry.doors.rect(4, 6, panelW, cabH - 12).fill({ color: 0xe0f2fe, alpha: 0.75 });
        entry.doors.rect(cabW - 4 - panelW, 6, panelW, cabH - 12).fill({ color: 0xe0f2fe, alpha: 0.75 });
      }

      entry.passengerText.position.set(cabW * 0.5, 11);
      entry.passengerText.text = `${shaft.passengers.length}/${shaft.capacity}`;

      // Draw queue LED badges on floors with waiting chibis
      for (const [floorStr, queue] of Object.entries(shaft.queueByFloor)) {
        if (!queue || queue.length === 0) continue;
        const floor = Number(floorStr);
        const maxWait = queue.reduce((m, q) => Math.max(m, q.waitedSec), 0);
        const status: QueueStatus = maxWait > 12 ? 'red' : maxWait >= 5 ? 'yellow' : 'green';
        const ledX = x + cabW + 8 - entry.root.x;
        const ledY = floorToTopY(floor) + 18 - entry.root.y;
        entry.cab.circle(ledX, ledY, 5).fill(STATUS_COLOR[status]).stroke({ width: 1.5, color: 0x0f172a });
      }
    }
  }

  public destroy(): void {
    this.cabMap.clear();
    this.container.destroy({ children: true });
  }
}
