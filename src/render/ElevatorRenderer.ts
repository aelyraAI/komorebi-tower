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
      // Sleek metallic shaft enclosure & warm vertical LED rails (matching 03_gameplay_sideview.jpg)
      shaftG
        .rect(x + 12, topY + 2, SLOT_WIDTH - 24, totalH - 4)
        .fill({ color: shaft.isExpress ? 0x1e1b4b : 0x334155, alpha: 0.42 })
        .stroke({ width: 2.5, color: shaft.isExpress ? 0xa855f7 : 0x475569 });

      shaftG.rect(x + 16, topY + 4, 3, totalH - 8).fill({ color: 0xfef08a, alpha: 0.55 });
      shaftG.rect(x + SLOT_WIDTH - 19, topY + 4, 3, totalH - 8).fill({ color: 0xfef08a, alpha: 0.55 });

      // Brushed-steel landing doors on each floor
      for (let f = 1; f <= maxFloor; f++) {
        if (shaft.isExpress && f !== 1 && f < 4) continue;
        const fy = floorToTopY(f) + 14;
        const dw = 42;
        const dx = x + (SLOT_WIDTH - dw) * 0.5;
        shaftG.rect(dx, fy, dw, FLOOR_HEIGHT - 22).fill(0x94a3b8).stroke({ width: 1.5, color: 0x475569 });
        shaftG.moveTo(dx + dw * 0.5, fy).lineTo(dx + dw * 0.5, fy + FLOOR_HEIGHT - 22).stroke({ width: 1.5, color: 0x334155 });
        // Call button panel beside door
        shaftG.rect(dx + dw + 5, fy + 22, 6, 12).fill(0xe2e8f0).stroke({ width: 1, color: 0x475569 });
      }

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
      g.moveTo(x + 16, botY).lineTo(x + SLOT_WIDTH - 16, topY).stroke({ width: 14, color: 0x64748b });
      g.moveTo(x + 16, botY - 12).lineTo(x + SLOT_WIDTH - 16, topY - 12).stroke({ width: 3.5, color: 0x0f172a });

      for (let i = 0; i < 6; i++) {
        const t = ((i * 12 + this.escalatorPhase) % 72) / 72;
        const sx = x + 22 + t * (SLOT_WIDTH - 44);
        const sy = botY - t * (botY - topY);
        g.rect(sx - 3, sy - 1.5, 6, 3).fill(0xe2e8f0);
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

      const x = slotToWorldX(shaft.startSlot, snapshot.plotWidth) + 22;
      const cabW = SLOT_WIDTH - 44;
      const cabH = FLOOR_HEIGHT - 16;
      const y = floorToBottomY(1) - shaft.currentFloorFloat * FLOOR_HEIGHT + 8;

      entry.root.position.set(x, y);
      entry.cab.clear();
      // Glass elevator cab frame with warm ceiling light (matching 03_gameplay_sideview.jpg)
      entry.cab
        .roundRect(0, 0, cabW, cabH, 6)
        .fill({ color: shaft.doorTimerSec > 0 ? 0xfef9c3 : 0xe0f2fe, alpha: 0.82 })
        .stroke({ width: 2.5, color: shaft.isExpress ? 0x7c3aed : 0x38bdf8 });
      entry.cab.rect(10, 3, cabW - 20, 4).fill(0xfef08a);

      // Mini chibi silhouettes visible inside glass cab when riding!
      const count = Math.min(4, shaft.passengers.length);
      for (let i = 0; i < count; i++) {
        const px = 16 + i * 16;
        const py = cabH - 6;
        entry.cab.roundRect(px - 5, py - 14, 10, 11, 3).fill(i % 2 === 0 ? 0x64748b : 0xf472b6);
        entry.cab.circle(px, py - 21, 7).fill(0xffe4cc).stroke({ width: 1, color: 0x1e293b });
        entry.cab.ellipse(px, py - 24, 7, 3.5).fill(i % 2 === 0 ? 0x475569 : 0x1e293b);
      }

      const openFrac = shaft.doorTimerSec > 0 ? 0.9 : 0;
      const panelW = (cabW * 0.44) * (1 - openFrac);
      entry.doors.clear();
      if (panelW > 2) {
        entry.doors.rect(4, 7, panelW, cabH - 12).fill({ color: 0xbae6fd, alpha: 0.35 });
        entry.doors.rect(cabW - 4 - panelW, 7, panelW, cabH - 12).fill({ color: 0xbae6fd, alpha: 0.35 });
      }

      entry.passengerText.position.set(cabW * 0.5, 13);
      entry.passengerText.text = `${shaft.passengers.length}/${shaft.capacity}`;

      for (const [floorStr, queue] of Object.entries(shaft.queueByFloor)) {
        if (!queue || queue.length === 0) continue;
        const floor = Number(floorStr);
        const maxWait = queue.reduce((m, q) => Math.max(m, q.waitedSec), 0);
        const status: QueueStatus = maxWait > 12 ? 'red' : maxWait >= 5 ? 'yellow' : 'green';
        const ledX = x + cabW + 10 - entry.root.x;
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
