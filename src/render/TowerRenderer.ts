import { Container, Graphics, Text } from 'pixi.js';
import { FACADE_SKINS, ROOM_CATALOG } from '@core/catalog';
import type { EngineSnapshot, FacadeSkinId, FloorData, RoomInstance, RoomType } from '@core/types';

export const SLOT_WIDTH = 128;
export const FLOOR_HEIGHT = 86;
export const B1_OFFSET_Y = 14;

export function slotToWorldX(slotX: number, plotWidth: number): number {
  return (slotX - plotWidth * 0.5) * SLOT_WIDTH;
}

export function floorToBottomY(floorIndex: number): number {
  if (floorIndex === -1) return B1_OFFSET_Y + FLOOR_HEIGHT;
  return -(floorIndex - 1) * FLOOR_HEIGHT;
}

export function floorToTopY(floorIndex: number): number {
  return floorToBottomY(floorIndex) - FLOOR_HEIGHT;
}

export function floorToCenterY(floorIndex: number): number {
  return floorToBottomY(floorIndex) - FLOOR_HEIGHT * 0.5;
}

export interface TowerRendererCallbacks {
  onPlotClick?: (floorIndex: number, slotIndex: number) => void;
  onRoomClick?: (roomId: string) => void;
  onEmptySlotClick?: (floorIndex: number, slotIndex: number) => void;
  onBuildFloorClick?: (nextFloor: number) => void;
}

function getSkin(skinId: FacadeSkinId) {
  return FACADE_SKINS.find((s) => s.id === skinId) ?? FACADE_SKINS[0];
}

export class TowerRenderer {
  public readonly container = new Container();

  private structureLayer = new Container();
  private roomLayer = new Container();
  private overlayLayer = new Container();
  private activeTool: RoomType | null = null;
  private selectedRoomId: string | null = null;
  private lastSignature = '';
  private callbacks: TowerRendererCallbacks;

  constructor(callbacks: TowerRendererCallbacks = {}) {
    this.callbacks = callbacks;
    this.container.label = 'TowerRenderer';
    this.container.addChild(this.structureLayer, this.roomLayer, this.overlayLayer);
  }

  public setInteractionState(activeTool: RoomType | null, selectedRoomId: string | null): void {
    if (this.activeTool !== activeTool || this.selectedRoomId !== selectedRoomId) {
      this.activeTool = activeTool;
      this.selectedRoomId = selectedRoomId;
      this.lastSignature = '';
    }
  }

  public update(snapshot: EngineSnapshot): void {
    const roomsSig = snapshot.rooms
      .map((r) => `${r.id}:${r.level}:${r.tenantId ?? ''}:${r.incidentActive ? 1 : 0}:${(r.scaffoldTimerSec ?? 0) > 0 ? 1 : 0}`)
      .join(',');
    const floorsSig = snapshot.floors.map((f) => `${f.floorIndex}:${f.built ? 1 : 0}`).join(',');
    const sig = [
      snapshot.plotWidth,
      snapshot.activeFacadeSkin,
      snapshot.phase,
      floorsSig,
      roomsSig,
      this.activeTool ?? '',
      this.selectedRoomId ?? '',
    ].join('|');

    if (sig === this.lastSignature) return;
    this.lastSignature = sig;
    this.rebuild(snapshot);
  }

  private clearLayer(layer: Container): void {
    const children = layer.removeChildren();
    for (const c of children) {
      c.destroy({ children: true });
    }
  }

  private rebuild(snapshot: EngineSnapshot): void {
    this.clearLayer(this.structureLayer);
    this.clearLayer(this.roomLayer);
    this.clearLayer(this.overlayLayer);

    const skin = getSkin(snapshot.activeFacadeSkin);
    const builtFloors = snapshot.floors.filter((f) => f.built);
    const plotPx = snapshot.plotWidth * SLOT_WIDTH;
    const leftX = slotToWorldX(0, snapshot.plotWidth);
    const isNight = snapshot.phase === 'night' || snapshot.phase === 'evening';

    if (builtFloors.length === 0) {
      this.drawEmptyPlotDay1(snapshot.plotWidth, leftX);
      return;
    }

    // Draw floors & empty interactive slots
    for (const f of builtFloors) {
      this.drawFloorFrame(f, snapshot.plotWidth, leftX, plotPx, skin.primaryHex, skin.accentHex, isNight);
      this.drawEmptySlotTargets(f.floorIndex, snapshot, leftX);
    }

    // Draw dynamic rooftop blueprint prompt above highest tower floor
    const maxTowerFloor = builtFloors.reduce((acc, f) => (f.floorIndex > acc ? f.floorIndex : acc), 0);
    const nextFloor = maxTowerFloor + 1;
    const roofY = floorToTopY(maxTowerFloor);
    const roofTrim = new Graphics()
      .rect(leftX - 8, roofY - 8, plotPx + 16, 8)
      .fill(skin.accentHex)
      .stroke({ width: 2, color: 0x334155 });
    this.structureLayer.addChild(roofTrim);

    const nextPrompt = new Container();
    nextPrompt.position.set(0, roofY - 30);
    const promptBg = new Graphics()
      .roundRect(-130, -14, 260, 26, 8)
      .fill({ color: 0x0ea5e9, alpha: 0.16 })
      .stroke({ width: 1.5, color: 0x38bdf8, alpha: 0.9 });
    const promptTxt = new Text({
      text: `+ ${nextFloor}F`,
      style: { fontFamily: 'Nunito, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x0369a1 },
    });
    promptTxt.anchor.set(0.5);
    nextPrompt.addChild(promptBg, promptTxt);
    nextPrompt.eventMode = 'static';
    nextPrompt.cursor = 'pointer';
    nextPrompt.on('pointertap', () => this.callbacks.onBuildFloorClick?.(nextFloor));
    this.overlayLayer.addChild(nextPrompt);

    // Draw rooms (except elevator cabins which ElevatorRenderer animates, though room frame draws here)
    for (const room of snapshot.rooms) {
      this.drawRoom(room, snapshot.plotWidth, skin.windowGlowHex, isNight);
    }
  }

  private drawEmptyPlotDay1(plotWidth: number, leftX: number): void {
    const plotG = new Graphics();
    for (let s = 0; s < plotWidth; s++) {
      const sx = leftX + s * SLOT_WIDTH;
      plotG
        .roundRect(sx + 4, -52, SLOT_WIDTH - 8, 48, 8)
        .fill({ color: 0x38bdf8, alpha: 0.14 })
        .stroke({ width: 2, color: 0x0284c7, alpha: 0.75 });
    }
    this.structureLayer.addChild(plotG);

    // Center Day 1 blueprint prompt
    const bp = new Container();
    bp.position.set(0, -34);
    const box = new Graphics()
      .roundRect(-145, -24, 290, 44, 12)
      .fill({ color: 0x0284c7, alpha: 0.9 })
      .stroke({ width: 2, color: 0xe0f2fe });
    const label = new Text({
      text: '+ BANGUN LANTAI 1 (1F)',
      style: { fontFamily: 'Nunito, sans-serif', fontSize: 14, fontWeight: '900', fill: 0xffffff },
    });
    label.anchor.set(0.5);
    bp.addChild(box, label);
    bp.eventMode = 'static';
    bp.cursor = 'pointer';
    bp.on('pointertap', () => this.callbacks.onBuildFloorClick?.(1));
    this.overlayLayer.addChild(bp);

    // Slot markers 1..plotWidth
    for (let s = 0; s < plotWidth; s++) {
      const t = new Text({
        text: String(s + 1),
        style: { fontFamily: 'Nunito, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x0369a1 },
      });
      t.anchor.set(0.5);
      t.position.set(leftX + (s + 0.5) * SLOT_WIDTH, -14);
      t.eventMode = 'static';
      t.cursor = 'pointer';
      t.on('pointertap', () => this.callbacks.onPlotClick?.(1, s));
      this.overlayLayer.addChild(t);
    }
  }

  private drawFloorFrame(
    floor: FloorData,
    _plotWidth: number,
    leftX: number,
    plotPx: number,
    primaryHex: number,
    accentHex: number,
    isNight: boolean,
  ): void {
    const topY = floorToTopY(floor.floorIndex);
    const isB1 = floor.floorIndex === -1;

    const frame = new Graphics();
    // Outer wall & interior base
    frame
      .rect(leftX - 6, topY, plotPx + 12, FLOOR_HEIGHT)
      .fill(isB1 ? 0x1e293b : primaryHex);
    frame
      .rect(leftX, topY + 4, plotPx, FLOOR_HEIGHT - 8)
      .fill(isB1 ? 0x334155 : isNight ? 0x292524 : 0xfffbf2);
    // Floor slab
    frame
      .rect(leftX - 6, topY + FLOOR_HEIGHT - 6, plotPx + 12, 6)
      .fill(isB1 ? 0x0f172a : 0x475569);
    // Side pillars
    frame.rect(leftX - 6, topY, 6, FLOOR_HEIGHT).fill(accentHex);
    frame.rect(leftX + plotPx, topY, 6, FLOOR_HEIGHT).fill(accentHex);
    frame.stroke({ width: 1.5, color: 0x334155 });

    this.structureLayer.addChild(frame);

    // Floor label badge on left
    const fLabel = new Text({
      text: isB1 ? 'B1' : `${floor.floorIndex}F`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 12,
        fontWeight: '900',
        fill: isB1 ? 0x38bdf8 : 0xfef3c7,
        stroke: { color: 0x1e293b, width: 3 },
      },
    });
    fLabel.anchor.set(1, 0.5);
    fLabel.position.set(leftX - 14, topY + FLOOR_HEIGHT * 0.5);
    this.structureLayer.addChild(fLabel);
  }

  private drawEmptySlotTargets(floorIndex: number, snapshot: EngineSnapshot, leftX: number): void {
    const topY = floorToTopY(floorIndex);
    const roomsOnFloor = snapshot.rooms.filter((r) => r.floor === floorIndex);

    for (let s = 0; s < snapshot.plotWidth; s++) {
      const occupied = roomsOnFloor.some((r) => s >= r.startSlot && s < r.startSlot + r.widthSlots);
      if (occupied) continue;

      const slotHit = new Graphics();
      const sx = leftX + s * SLOT_WIDTH;
      slotHit
        .rect(sx + 3, topY + 6, SLOT_WIDTH - 6, FLOOR_HEIGHT - 14)
        .fill({ color: this.activeTool ? 0x38bdf8 : 0x94a3b8, alpha: this.activeTool ? 0.16 : 0.05 })
        .stroke({ width: 1, color: this.activeTool ? 0x0284c7 : 0xcbd5e1, alpha: this.activeTool ? 0.85 : 0.35 });

      slotHit.eventMode = 'static';
      slotHit.cursor = 'pointer';
      slotHit.on('pointertap', () => this.callbacks.onEmptySlotClick?.(floorIndex, s));
      this.structureLayer.addChild(slotHit);
    }
  }

  private drawRoom(
    room: RoomInstance,
    plotWidth: number,
    windowGlowHex: number,
    isNight: boolean,
  ): void {
    const x = slotToWorldX(room.startSlot, plotWidth);
    const topY = floorToTopY(room.floor);
    const w = room.widthSlots * SLOT_WIDTH;
    const h = FLOOR_HEIGHT - 8;
    const y = topY + 4;

    const container = new Container();
    container.position.set(x, y);

    const g = new Graphics();
    const bgMap: Record<RoomType, number> = {
      lobby: 0xfef3c7,
      elevator: 0xdbeafe,
      express_elevator: 0xe0e7ff,
      cafe: 0xfde68a,
      apartment: 0xfce7f3,
      office: 0xdbeafe,
      minimarket: 0xdcfce7,
      escalator: 0xe2e8f0,
      arcade: 0x312e81,
      utility_b1: 0x334155,
      restaurant: 0xffedd5,
      penthouse: 0xffe4e6,
      rooftop_solar: 0xbae6fd,
      rooftop_garden: 0xdcfce7,
      rooftop_sign: 0x1e293b,
    };

    const baseBg = bgMap[room.type] ?? 0xfff7ed;
    g.rect(2, 2, w - 4, h - 4).fill(baseBg);

    if (isNight && room.type !== 'elevator' && room.type !== 'express_elevator') {
      g.rect(4, 4, w - 8, h - 8).fill({ color: windowGlowHex, alpha: 0.22 });
    }

    // Room-specific interior furniture & Lv.1->3 visual upgrades
    this.drawRoomInterior(g, room, w, h);

    // Selection border
    if (this.selectedRoomId === room.id) {
      g.rect(1, 1, w - 2, h - 2).stroke({ width: 3, color: 0xf59e0b });
    } else {
      g.rect(2, 2, w - 4, h - 4).stroke({ width: 1.5, color: 0x64748b });
    }

    container.addChild(g);

    // Room label tag
    const def = ROOM_CATALOG[room.type];
    const tag = new Text({
      text: `${def.name.id.split(' ')[0]} Lv.${room.level}`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 10,
        fontWeight: '800',
        fill: room.type === 'arcade' || room.type === 'utility_b1' || room.type === 'rooftop_sign' ? 0xf8fafc : 0x334155,
      },
    });
    tag.position.set(8, 5);
    container.addChild(tag);

    // For Rent floating tag
    if (def.requiresTenant && !room.tenantId) {
      const rentTag = new Graphics().roundRect(w - 72, 5, 64, 17, 5).fill(0xf59e0b);
      const rentTxt = new Text({
        text: 'FOR RENT',
        style: { fontFamily: 'Nunito, sans-serif', fontSize: 9, fontWeight: '900', fill: 0xffffff },
      });
      rentTxt.anchor.set(0.5);
      rentTxt.position.set(w - 40, 13.5);
      container.addChild(rentTag, rentTxt);
    }

    // Active incident badge
    if (room.incidentActive) {
      const alertBg = new Graphics().circle(w - 16, h - 16, 11).fill(0xef4444);
      const alertTxt = new Text({
        text: '🔧',
        style: { fontSize: 11 },
      });
      alertTxt.anchor.set(0.5);
      alertTxt.position.set(w - 16, h - 16);
      container.addChild(alertBg, alertTxt);
    }

    // Scaffolding overlay if under construction
    if (room.scaffoldTimerSec && room.scaffoldTimerSec > 0) {
      const scaf = new Graphics()
        .rect(2, 2, w - 4, h - 4)
        .fill({ color: 0x0284c7, alpha: 0.35 })
        .stroke({ width: 2, color: 0x38bdf8 });
      for (let px = 16; px < w - 8; px += 28) {
        scaf.moveTo(px, 2).lineTo(px, h - 2).stroke({ width: 2, color: 0xf59e0b });
      }
      container.addChild(scaf);
    }

    container.eventMode = 'static';
    container.cursor = 'pointer';
    container.on('pointertap', () => this.callbacks.onRoomClick?.(room.id));
    this.roomLayer.addChild(container);
  }

  private drawRoomInterior(g: Graphics, room: RoomInstance, w: number, h: number): void {
    const lvl = room.level;
    if (room.type === 'lobby') {
      g.rect(w * 0.15, h - 46, w * 0.28, 42).fill(0xbae6fd).stroke({ width: 2, color: 0x0284c7 });
      g.rect(w * 0.56, h - 22, w * 0.28, 18).fill(0xb45309); // reception desk
      if (lvl >= 2) g.circle(w * 0.48, h - 16, 8).fill(0x22c55e);
      if (lvl >= 3) g.rect(w * 0.52, 16, w * 0.36, 5).fill(0xfbbf24);
    } else if (room.type === 'cafe' || room.type === 'restaurant') {
      // Counter + warm pendant lights
      g.rect(12, h - 24, w * 0.36, 20).fill(0x92400e);
      g.rect(w * 0.55, h - 18, 28, 14).fill(0xd97706);
      g.circle(w * 0.35, 16, 4).fill(0xfbbf24);
      if (lvl >= 2) {
        g.circle(w * 0.65, 16, 4).fill(0xfbbf24);
        g.rect(w * 0.78, h - 20, 22, 16).fill(0xb45309);
      }
      if (lvl >= 3) {
        g.rect(12, 22, w - 24, 4).fill(0x22c55e); // hanging vine
      }
    } else if (room.type === 'apartment' || room.type === 'penthouse') {
      // Bed + window + desk
      g.rect(14, h - 16, 46, 12).fill(0xf472b6);
      g.rect(14, h - 22, 14, 10).fill(0xffffff);
      g.rect(w - 58, 20, 38, 26).fill(0xbae6fd).stroke({ width: 1.5, color: 0x64748b });
      if (lvl >= 2) g.rect(72, h - 22, 34, 18).fill(0xd97706);
      if (lvl >= 3) g.circle(w - 20, h - 14, 9).fill(0x10b981);
    } else if (room.type === 'office') {
      // Desks + monitors
      for (let i = 0; i < lvl + 1; i++) {
        const dx = 20 + i * 74;
        if (dx + 44 < w) {
          g.rect(dx, h - 20, 44, 16).fill(0x94a3b8);
          g.rect(dx + 10, h - 34, 24, 14).fill(0x1e293b);
          g.rect(dx + 12, h - 32, 20, 10).fill(0x38bdf8);
        }
      }
    } else if (room.type === 'minimarket') {
      g.rect(14, h - 36, 42, 32).fill(0x38bdf8);
      g.rect(68, h - 28, w - 84, 24).fill(0xfbbf24);
    } else if (room.type === 'arcade') {
      for (let i = 0; i < 3; i++) {
        const cx = 18 + i * 54;
        if (cx + 28 < w) {
          g.rect(cx, h - 42, 28, 38).fill(0xec4899);
          g.rect(cx + 4, h - 36, 20, 14).fill(0x38bdf8);
        }
      }
    } else if (room.type === 'utility_b1') {
      g.roundRect(14, h - 44, 58, 40, 6).fill(0x0ea5e9).stroke({ width: 2, color: 0x7dd3fc });
      g.rect(84, h - 42, 32, 38).fill(0x1e293b);
      g.circle(98, h - 24, 4).fill(0x22c55e);
    } else if (room.type === 'rooftop_solar') {
      g.poly([12, h - 8, 44, 20, w - 16, 20, w - 40, h - 8]).fill(0x0369a1).stroke({ width: 2, color: 0xe0f2fe });
    } else if (room.type === 'rooftop_garden') {
      g.circle(w * 0.25, h - 22, 16).fill(0x22c55e);
      g.circle(w * 0.6, h - 26, 18).fill(0xf472b6);
      g.rect(w * 0.35, h - 14, 44, 10).fill(0xb45309);
    } else if (room.type === 'rooftop_sign') {
      g.roundRect(16, 14, w - 32, h - 28, 8).fill(0x0f172a).stroke({ width: 2.5, color: 0x38bdf8 });
    }
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
