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
      this.drawEmptyPlotDay1(snapshot.plotWidth, leftX, plotPx);
      return;
    }

    for (const f of builtFloors) {
      this.drawFloorFrame(f, snapshot.plotWidth, leftX, plotPx, skin.primaryHex, skin.accentHex, isNight);
      this.drawEmptySlotTargets(f.floorIndex, snapshot, leftX);
    }

    // Dynamic Rooftop + Blueprint Scaffolding & Twin Crane Hooks matching 03_gameplay_sideview.jpg
    const maxTowerFloor = builtFloors.reduce((acc, f) => (f.floorIndex > acc ? f.floorIndex : acc), 0);
    const nextFloor = maxTowerFloor + 1;
    const roofY = floorToTopY(maxTowerFloor);

    const roofG = new Graphics();
    roofG
      .rect(leftX - 10, roofY - 10, plotPx + 20, 10)
      .fill(0x475569)
      .stroke({ width: 2, color: 0x1e293b });
    // Rooftop guardrail & fairy-light poles
    roofG.rect(leftX - 4, roofY - 22, 4, 12).fill(0x64748b);
    roofG.rect(leftX + plotPx, roofY - 22, 4, 12).fill(0x64748b);
    roofG.moveTo(leftX - 2, roofY - 18).lineTo(leftX + plotPx + 2, roofY - 18).stroke({ width: 1.5, color: 0x94a3b8 });
    this.structureLayer.addChild(roofG);

    // Subtle crane hooks & blueprint prompt for next floor
    const nextPrompt = new Container();
    nextPrompt.position.set(0, roofY - 38);
    const crane = new Graphics();
    // Left & right crane cables + yellow hooks
    crane.moveTo(-140, -56).lineTo(-140, -16).stroke({ width: 2, color: 0x475569 });
    crane.roundRect(-146, -18, 12, 10, 3).fill(0xf59e0b).stroke({ width: 1.5, color: 0x78350f });
    crane.moveTo(140, -56).lineTo(140, -16).stroke({ width: 2, color: 0x475569 });
    crane.roundRect(134, -18, 12, 10, 3).fill(0xf59e0b).stroke({ width: 1.5, color: 0x78350f });
    // Blueprint slot outline
    crane
      .roundRect(-132, -14, 264, 30, 8)
      .fill({ color: 0x38bdf8, alpha: 0.2 })
      .stroke({ width: 2, color: 0x0284c7, alpha: 0.9 });
    const promptTxt = new Text({
      text: `+ BANGUN ${nextFloor}F`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 12,
        fontWeight: '900',
        fill: 0x0369a1,
      },
    });
    promptTxt.anchor.set(0.5);
    nextPrompt.addChild(crane, promptTxt);
    nextPrompt.eventMode = 'static';
    nextPrompt.cursor = 'pointer';
    nextPrompt.on('pointertap', () => this.callbacks.onBuildFloorClick?.(nextFloor));
    this.overlayLayer.addChild(nextPrompt);

    for (const room of snapshot.rooms) {
      this.drawRoom(room, snapshot.plotWidth, skin.windowGlowHex, isNight);
    }
  }

  private drawEmptyPlotDay1(plotWidth: number, leftX: number, plotPx: number): void {
    const plotG = new Graphics();
    // Fenced lush green plot lawn
    plotG
      .roundRect(leftX - 16, -24, plotPx + 32, 24, 6)
      .fill(0x86efac)
      .stroke({ width: 2, color: 0x16a34a });

    // White perimeter construction fence posts
    for (let x = leftX - 14; x <= leftX + plotPx + 14; x += 48) {
      plotG.rect(x - 2, -46, 4, 24).fill(0xf8fafc).stroke({ width: 1, color: 0x94a3b8 });
    }
    plotG.rect(leftX - 14, -40, plotPx + 28, 3).fill(0xf8fafc);

    // 6 numbered plot grid slots
    for (let s = 0; s < plotWidth; s++) {
      const sx = leftX + s * SLOT_WIDTH;
      plotG
        .roundRect(sx + 5, -56, SLOT_WIDTH - 10, 50, 8)
        .fill({ color: 0x38bdf8, alpha: 0.14 })
        .stroke({ width: 2, color: 0x0284c7, alpha: 0.72 });

      const numTxt = new Text({
        text: String(s + 1),
        style: {
          fontFamily: 'Nunito, sans-serif',
          fontSize: 13,
          fontWeight: '900',
          fill: 0x166534,
        },
      });
      numTxt.anchor.set(0.5);
      numTxt.position.set(sx + SLOT_WIDTH * 0.5, -14);
      numTxt.eventMode = 'static';
      numTxt.cursor = 'pointer';
      numTxt.on('pointertap', () => this.callbacks.onPlotClick?.(1, s));
      this.overlayLayer.addChild(numTxt);
    }

    // Orange cones & yellow-black caution barricades like 02_day1_empty_plot.jpg
    for (const cx of [leftX + 36, leftX + plotPx - 36]) {
      plotG.poly([cx - 7, 0, cx + 7, 0, cx + 2, -16, cx - 2, -16]).fill(0xf97316).stroke({ width: 1.2, color: 0x9a3412 });
      plotG.rect(cx - 3, -9, 6, 3).fill(0xffffff);
    }
    const barX = leftX + plotPx - 115;
    plotG.rect(barX, -18, 52, 7).fill(0xfacc15).stroke({ width: 1.2, color: 0x1e293b });
    plotG.rect(barX + 6, -18, 8, 7).fill(0x1e293b);
    plotG.rect(barX + 24, -18, 8, 7).fill(0x1e293b);
    plotG.rect(barX + 42, -18, 8, 7).fill(0x1e293b);
    plotG.rect(barX + 4, -11, 4, 11).fill(0x475569);
    plotG.rect(barX + 44, -11, 4, 11).fill(0x475569);

    this.structureLayer.addChild(plotG);

    // Center glowing 3D-style blueprint box "+ BANGUN LANTAI 1 (LOBBY & LIFT)"
    const bp = new Container();
    bp.position.set(0, -56);
    const bpFrame = new Graphics()
      .roundRect(-142, -38, 284, 72, 12)
      .fill({ color: 0x38bdf8, alpha: 0.28 })
      .stroke({ width: 2.5, color: 0x0284c7 });
    const pill = new Graphics()
      .roundRect(-124, -22, 248, 42, 11)
      .fill(0x0284c7)
      .stroke({ width: 2, color: 0xe0f2fe });
    const label = new Text({
      text: '+ BANGUN LANTAI 1\n(LOBBY & LIFT)',
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 12,
        fontWeight: '900',
        fill: 0xffffff,
        align: 'center',
      },
    });
    label.anchor.set(0.5);
    label.position.set(0, -1);
    bp.addChild(bpFrame, pill, label);
    bp.eventMode = 'static';
    bp.cursor = 'pointer';
    bp.on('pointertap', () => this.callbacks.onBuildFloorClick?.(1));
    this.overlayLayer.addChild(bp);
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
    // Dark structural cross-section outer walls matching 03_gameplay_sideview.jpg
    frame.rect(leftX - 8, topY, plotPx + 16, FLOOR_HEIGHT).fill(isB1 ? 0x1e293b : 0x3f4a5a);
    frame
      .rect(leftX, topY + 4, plotPx, FLOOR_HEIGHT - 9)
      .fill(isB1 ? 0x334155 : isNight ? 0x2f2826 : 0xfdf8ef);
    // Crisp floor slab + baseboard
    frame.rect(leftX - 8, topY + FLOOR_HEIGHT - 6, plotPx + 16, 6).fill(isB1 ? 0x0f172a : 0x475569);
    frame.rect(leftX, topY + FLOOR_HEIGHT - 9, plotPx, 3).fill(isB1 ? 0x475569 : primaryHex);
    // Exterior facade trim pillars
    frame.rect(leftX - 8, topY, 8, FLOOR_HEIGHT).fill(accentHex).stroke({ width: 1.5, color: 0x1e293b });
    frame.rect(leftX + plotPx, topY, 8, FLOOR_HEIGHT).fill(accentHex).stroke({ width: 1.5, color: 0x1e293b });

    this.structureLayer.addChild(frame);

    const fLabel = new Text({
      text: isB1 ? 'B1' : `${floor.floorIndex}F`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 13,
        fontWeight: '900',
        fill: isB1 ? 0x38bdf8 : 0xffffff,
        stroke: { color: 0x1e293b, width: 3.5 },
      },
    });
    fLabel.anchor.set(1, 0.5);
    fLabel.position.set(leftX - 16, topY + FLOOR_HEIGHT * 0.5);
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
        .rect(sx + 3, topY + 6, SLOT_WIDTH - 6, FLOOR_HEIGHT - 15)
        .fill({ color: this.activeTool ? 0x38bdf8 : 0x94a3b8, alpha: this.activeTool ? 0.18 : 0.05 })
        .stroke({ width: 1.5, color: this.activeTool ? 0x0284c7 : 0xcbd5e1, alpha: this.activeTool ? 0.9 : 0.38 });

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
    const h = FLOOR_HEIGHT - 9;
    const y = topY + 4;

    const container = new Container();
    container.position.set(x, y);

    const g = new Graphics();
    const bgMap: Record<RoomType, number> = {
      lobby: 0xeef6ff,
      elevator: 0xcbd5e1,
      express_elevator: 0xc7d2fe,
      cafe: 0xfef3dc,
      apartment: 0xfff1f5,
      office: 0xf1f5f9,
      minimarket: 0xecfdf5,
      escalator: 0xf1f5f9,
      arcade: 0x2e1065,
      utility_b1: 0x334155,
      restaurant: 0xfff7ed,
      penthouse: 0xffe4e6,
      rooftop_solar: 0xe0f2fe,
      rooftop_garden: 0xecfdf5,
      rooftop_sign: 0x1e293b,
    };

    const baseBg = bgMap[room.type] ?? 0xfffbf2;
    g.rect(1, 1, w - 2, h - 2).fill(baseBg);

    // Ceiling LED strip lighting (characteristic of 03_gameplay_sideview.jpg)
    if (room.type !== 'elevator' && room.type !== 'express_elevator') {
      const numLights = Math.max(1, room.widthSlots);
      for (let i = 0; i < numLights; i++) {
        const lx = (w / numLights) * (i + 0.5);
        g.rect(lx - 14, 2, 28, 3.5).fill(0xfef08a);
      }
    }

    if (isNight && room.type !== 'elevator' && room.type !== 'express_elevator') {
      g.rect(3, 3, w - 6, h - 6).fill({ color: windowGlowHex, alpha: 0.24 });
    }

    this.drawRoomInterior(g, room, w, h);

    if (this.selectedRoomId === room.id) {
      g.rect(1, 1, w - 2, h - 2).stroke({ width: 3, color: 0xf59e0b });
    } else {
      g.rect(1, 1, w - 2, h - 2).stroke({ width: 1.5, color: 0x475569 });
    }

    container.addChild(g);

    const def = ROOM_CATALOG[room.type];
    const isDark = room.type === 'arcade' || room.type === 'utility_b1' || room.type === 'rooftop_sign';
    const tag = new Text({
      text: `${def.name.id.split(' ')[0]} Lv.${room.level}`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 10,
        fontWeight: '800',
        fill: isDark ? 0xf8fafc : 0x334155,
      },
    });
    tag.position.set(8, 7);
    container.addChild(tag);

    if (room.type === 'rooftop_sign') {
      const neon = new Text({
        text: 'KOMOREBI',
        style: {
          fontFamily: 'Nunito, sans-serif',
          fontSize: 18,
          fontWeight: '900',
          fill: 0x7dd3fc,
          stroke: { color: 0x0284c7, width: 3 },
        },
      });
      neon.anchor.set(0.5);
      neon.position.set(w * 0.5, h * 0.54);
      container.addChild(neon);
    }

    if (def.requiresTenant && !room.tenantId) {
      const rentTag = new Graphics().roundRect(w - 72, 6, 64, 17, 5).fill(0xf59e0b);
      const rentTxt = new Text({
        text: 'FOR RENT',
        style: { fontFamily: 'Nunito, sans-serif', fontSize: 9, fontWeight: '900', fill: 0xffffff },
      });
      rentTxt.anchor.set(0.5);
      rentTxt.position.set(w - 40, 14.5);
      container.addChild(rentTag, rentTxt);
    }

    if (room.incidentActive) {
      const alertBg = new Graphics().circle(w - 16, h - 16, 11).fill(0xef4444);
      const alertTxt = new Text({ text: '🔧', style: { fontSize: 11 } });
      alertTxt.anchor.set(0.5);
      alertTxt.position.set(w - 16, h - 16);
      container.addChild(alertBg, alertTxt);
    }

    if (room.scaffoldTimerSec && room.scaffoldTimerSec > 0) {
      const scaf = new Graphics()
        .rect(2, 2, w - 4, h - 4)
        .fill({ color: 0x0284c7, alpha: 0.34 })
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
    // Wooden floor accent on cozy rooms
    if (['cafe', 'apartment', 'penthouse', 'restaurant', 'office'].includes(room.type)) {
      g.rect(2, h - 8, w - 4, 6).fill(0xd6b08c);
    }

    if (room.type === 'lobby') {
      // Wide glass entrance double doors (03_gameplay_sideview.jpg)
      const doorX = w * 0.22;
      const doorW = w * 0.38;
      g.rect(doorX, h - 54, doorW, 50).fill(0xbae6fd).stroke({ width: 2.5, color: 0x475569 });
      g.moveTo(doorX + doorW * 0.5, h - 54).lineTo(doorX + doorW * 0.5, h - 4).stroke({ width: 2, color: 0x475569 });
      g.moveTo(doorX + 8, h - 46).lineTo(doorX + 20, h - 14).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
      // Reception desk + monitor + bench
      g.rect(w * 0.66, h - 24, w * 0.26, 20).fill(0xd6b08c).stroke({ width: 1.4, color: 0x92400e });
      g.rect(w * 0.75, h - 35, 16, 11).fill(0x334155);
      g.rect(10, h - 16, 28, 7).fill(0x60a5fa); // bench
      g.rect(14, h - 9, 4, 7).fill(0x334155);
      g.rect(30, h - 9, 4, 7).fill(0x334155);
      if (lvl >= 2) this.drawPlant(g, doorX - 14, h - 4);
      if (lvl >= 3) this.drawPlant(g, doorX + doorW + 12, h - 4);
    } else if (room.type === 'cafe' || room.type === 'restaurant') {
      // Pastry display case + barista counter + warm pendant lamps + bistro tables
      g.rect(10, h - 30, 44, 24).fill(0xe0f2fe).stroke({ width: 1.5, color: 0x92400e });
      g.rect(14, h - 24, 12, 5).fill(0xf472b6);
      g.rect(32, h - 24, 12, 5).fill(0xfbbf24);
      g.rect(58, h - 26, 56, 20).fill(0xa16207);
      g.rect(66, h - 39, 18, 13).fill(0x64748b); // espresso machine
      // Menu chalkboard
      g.rect(62, 16, 46, 18).fill(0x1e293b).stroke({ width: 1.5, color: 0xb45309 });
      // Bistro tables & hanging pendant lights
      for (let i = 0; i < Math.min(3, lvl + 1); i++) {
        const tx = 138 + i * 44;
        if (tx + 24 < w) {
          g.moveTo(tx + 12, 4).lineTo(tx + 12, 16).stroke({ width: 1.2, color: 0x78350f });
          g.circle(tx + 12, 18, 5).fill(0xfde047);
          g.rect(tx, h - 20, 26, 4).fill(0xb45309);
          g.rect(tx + 11, h - 16, 4, 10).fill(0x78350f);
        }
      }
      if (lvl >= 3) {
        // Cozy Lv.3 vine & warm wood slats matching 05_ui_modals_and_chibi_sheet.jpg
        g.rect(10, 12, w - 20, 4).fill(0x16a34a);
        this.drawPlant(g, w - 16, h - 6);
      }
    } else if (room.type === 'apartment' || room.type === 'penthouse') {
      // Window with curtains + framed pictures + pastel bed + desk/PC
      g.rect(w - 58, 18, 42, 28).fill(0xbae6fd).stroke({ width: 1.5, color: 0x64748b });
      g.rect(w - 58, 18, 8, 28).fill(0xfbcfe8);
      g.rect(16, 18, 18, 14).fill(0xfef3c7).stroke({ width: 1, color: 0xb45309 });
      g.rect(14, h - 18, 52, 12).fill(room.type === 'penthouse' ? 0xfb7185 : 0xf472b6);
      g.rect(14, h - 23, 14, 7).fill(0xffffff);
      g.rect(74, h - 22, 34, 16).fill(0xb45309);
      g.rect(82, h - 35, 18, 12).fill(0x1e293b);
      g.rect(84, h - 33, 14, 8).fill(0x38bdf8);
      if (lvl >= 2) g.rect(w - 52, 9, 28, 7).fill(0xf8fafc).stroke({ width: 1, color: 0x94a3b8 }); // Wall AC
      if (lvl >= 3) this.drawPlant(g, w - 20, h - 6);
    } else if (room.type === 'office') {
      // Whiteboard + dual-monitor desks + water cooler + beanbag
      g.rect(w * 0.38, 16, 62, 26).fill(0xffffff).stroke({ width: 1.8, color: 0x94a3b8 });
      g.rect(w * 0.41, 20, 14, 8).fill(0xfde047);
      g.rect(w * 0.48, 22, 18, 6).fill(0x38bdf8);
      for (let i = 0; i < lvl + 1; i++) {
        const dx = 18 + i * 78;
        if (dx + 48 < w) {
          g.rect(dx, h - 22, 48, 16).fill(0xcbd5e1);
          g.rect(dx + 8, h - 36, 26, 14).fill(0x1e293b);
          g.rect(dx + 10, h - 34, 22, 10).fill(0x38bdf8);
        }
      }
      g.ellipse(w - 22, h - 13, 11, 8).fill(0xa855f7); // beanbag
      this.drawPlant(g, 12, h - 6);
    } else if (room.type === 'minimarket') {
      // Drink chiller fridge + snack racks + counter
      g.rect(12, h - 46, 46, 40).fill(0xbae6fd).stroke({ width: 2, color: 0x0284c7 });
      g.rect(16, h - 38, 38, 5).fill(0x38bdf8);
      g.rect(16, h - 26, 38, 5).fill(0xfbbf24);
      g.rect(70, h - 36, w - 130, 30).fill(0xfde68a).stroke({ width: 1.2, color: 0xd97706 });
      g.rect(w - 48, h - 24, 36, 18).fill(0x10b981);
    } else if (room.type === 'arcade') {
      for (let i = 0; i < 3; i++) {
        const cx = 18 + i * 54;
        if (cx + 28 < w) {
          g.rect(cx, h - 44, 28, 38).fill(0xec4899);
          g.rect(cx + 4, h - 38, 20, 14).fill(0x38bdf8);
        }
      }
    } else if (room.type === 'utility_b1') {
      g.roundRect(14, h - 46, 62, 40, 6).fill(0x0ea5e9).stroke({ width: 2, color: 0x7dd3fc });
      g.circle(32, h - 26, 9).fill(0xbae6fd);
      g.rect(88, h - 44, 36, 38).fill(0x1e293b);
      g.circle(100, h - 32, 3).fill(0x22c55e);
      g.circle(110, h - 32, 3).fill(0xf59e0b);
    } else if (room.type === 'rooftop_solar') {
      g.poly([14, h - 8, 42, 22, w - 14, 22, w - 38, h - 8]).fill(0x0369a1).stroke({ width: 2, color: 0xe0f2fe });
    } else if (room.type === 'rooftop_garden') {
      g.circle(w * 0.25, h - 24, 16).fill(0x22c55e);
      g.circle(w * 0.58, h - 28, 18).fill(0xf472b6);
      g.rect(w * 0.34, h - 14, 44, 9).fill(0xb45309);
      for (let bx = 18; bx < w - 18; bx += 28) {
        g.circle(bx, 16, 3.5).fill(0xfef08a);
      }
    } else if (room.type === 'rooftop_sign') {
      g.roundRect(14, 14, w - 28, h - 28, 10).fill(0x0f172a).stroke({ width: 3, color: 0x38bdf8 });
    }
  }

  private drawPlant(g: Graphics, x: number, groundY: number): void {
    g.rect(x - 6, groundY - 11, 12, 11).fill(0xb45309);
    g.circle(x, groundY - 17, 8).fill(0x22c55e);
    g.circle(x - 5, groundY - 14, 5).fill(0x4ade80);
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
