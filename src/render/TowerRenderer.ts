import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { FACADE_SKINS, ROOM_CATALOG } from '@core/catalog';
import type { EngineSnapshot, FacadeSkinId, FloorData, RoomInstance, RoomType } from '@core/types';
import { getEmptyPlotArtTexture, getRoomArtTexture } from './AnimeArtAtlas';
import { getArtTexture, type ArtAssetKey } from './SpriteAssets';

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

function resolveRoomArtKey(room: RoomInstance): ArtAssetKey | null {
  switch (room.type) {
    case 'lobby':
      return 'room_lobby';
    case 'cafe':
    case 'restaurant':
      return room.level >= 2 ? 'room_cafe_lv3' : 'room_cafe_lv1';
    case 'apartment':
    case 'penthouse':
      return room.startSlot >= 3 ? 'room_apartment_2' : 'room_apartment';
    case 'office':
      return room.startSlot >= 3 ? 'room_office_2' : 'room_office';
    case 'minimarket':
      return 'room_minimarket';
    case 'utility_b1':
      return room.startSlot >= 3 ? 'room_storage_b1' : 'room_power_room';
    case 'rooftop_garden':
      return 'room_rooftop_garden';
    case 'rooftop_solar':
      return 'room_solar_roof';
    case 'rooftop_sign':
      return 'room_komorebi_sign';
    case 'escalator':
      return 'room_escalator_floor';
    default:
      return null;
  }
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
      .map(
        (r) =>
          `${r.id}:${r.level}:${r.tenantId ?? ''}:${r.incidentActive ? 1 : 0}:${(r.scaffoldTimerSec ?? 0) > 0 ? 1 : 0}`,
      )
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
      .rect(leftX - 8, roofY - 8, plotPx + 16, 8)
      .fill(0x3f4a5a)
      .stroke({ width: 1.5, color: 0x1e293b });
    this.structureLayer.addChild(roofG);

    const scafTex = getArtTexture('room_scaffolding');
    const craneTex = getArtTexture('room_crane_hook');
    if (scafTex) {
      const bayW = plotPx * 0.44;
      const scafL = new Sprite(scafTex);
      scafL.position.set(leftX, roofY - FLOOR_HEIGHT + 4);
      scafL.width = bayW;
      scafL.height = FLOOR_HEIGHT - 12;
      scafL.alpha = 0.92;

      const scafR = new Sprite(scafTex);
      scafR.position.set(leftX + plotPx, roofY - FLOOR_HEIGHT + 4);
      scafR.scale.x = -1;
      scafR.width = bayW;
      scafR.height = FLOOR_HEIGHT - 12;
      scafR.alpha = 0.92;

      this.structureLayer.addChild(scafL, scafR);
    }

    if (craneTex) {
      for (const cx of [-plotPx * 0.24, plotPx * 0.24]) {
        const craneSp = new Sprite(craneTex);
        craneSp.anchor.set(0.5, 1);
        craneSp.position.set(cx, roofY - FLOOR_HEIGHT + 18);
        const s = 72 / Math.max(1, craneTex.height);
        craneSp.scale.set(s);
        this.overlayLayer.addChild(craneSp);
      }
    }

    const nextPrompt = new Container();
    nextPrompt.position.set(0, roofY - 38);
    const pillG = new Graphics()
      .roundRect(-108, -15, 216, 30, 12)
      .fill({ color: 0x0284c7, alpha: 0.9 })
      .stroke({ width: 2, color: 0xe0f2fe });
    const promptTxt = new Text({
      text: `+ BANGUN ${nextFloor}F`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 12,
        fontWeight: '900',
        fill: 0xffffff,
      },
    });
    promptTxt.anchor.set(0.5);
    nextPrompt.addChild(pillG, promptTxt);
    nextPrompt.eventMode = 'static';
    nextPrompt.cursor = 'pointer';
    nextPrompt.on('pointertap', () => this.callbacks.onBuildFloorClick?.(nextFloor));
    this.overlayLayer.addChild(nextPrompt);

    for (const room of snapshot.rooms) {
      this.drawRoom(room, snapshot.plotWidth, skin.windowGlowHex, isNight);
    }
  }

  private drawEmptyPlotDay1(plotWidth: number, leftX: number, plotPx: number): void {
    const emptyArt = getArtTexture('scene_day1_empty');
    if (emptyArt) {
      const bgSprite = new Sprite(emptyArt);
      bgSprite.anchor.set(0.5, 0.855);
      bgSprite.position.set(0, 8);
      const targetW = plotPx + 420;
      const scale = targetW / Math.max(1, emptyArt.width);
      bgSprite.scale.set(scale);
      this.structureLayer.addChild(bgSprite);
    } else {
      const plotTex = getEmptyPlotArtTexture(plotWidth);
      const plotSp = new Sprite(plotTex);
      plotSp.anchor.set(0.5, 1);
      plotSp.position.set(0, 8);
      plotSp.width = plotPx + 84;
      this.structureLayer.addChild(plotSp);
    }

    // Transparent clickable hit areas over slots 1..plotWidth
    for (let s = 0; s < plotWidth; s++) {
      const sx = leftX + s * SLOT_WIDTH;
      const hit = new Graphics()
        .rect(sx + 4, -56, SLOT_WIDTH - 8, 56)
        .fill({ color: 0x38bdf8, alpha: 0.01 });
      hit.eventMode = 'static';
      hit.cursor = 'pointer';
      hit.on('pointertap', () => this.callbacks.onPlotClick?.(1, s));
      this.overlayLayer.addChild(hit);
    }

    // Clickable "+ BANGUN LANTAI 1 (LOBBY & LIFT)" pill centered squarely inside the holographic cube
    const bp = new Container();
    bp.position.set(0, -156);
    const pill = new Graphics()
      .roundRect(-122, -22, 244, 44, 12)
      .fill({ color: 0x0284c7, alpha: 0.94 })
      .stroke({ width: 2.5, color: 0xe0f2fe });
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
    bp.addChild(pill, label);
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
    frame.rect(leftX - 8, topY, plotPx + 16, FLOOR_HEIGHT).fill(isB1 ? 0x1e293b : 0x3f4a5a);
    frame
      .rect(leftX, topY + 4, plotPx, FLOOR_HEIGHT - 9)
      .fill(isB1 ? 0x263143 : isNight ? 0x2a2422 : 0xfbf7ef);
    frame.rect(leftX - 8, topY + FLOOR_HEIGHT - 6, plotPx + 16, 6).fill(isB1 ? 0x0f172a : 0x475569);
    frame.rect(leftX, topY + FLOOR_HEIGHT - 9, plotPx, 3).fill(isB1 ? 0x475569 : primaryHex);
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

    // Elevators render inside ElevatorRenderer; draw crisp room artwork for all others
    if (room.type !== 'elevator' && room.type !== 'express_elevator') {
      const artKey = resolveRoomArtKey(room);
      const artTex =
        (artKey ? getArtTexture(artKey) : null) ??
        getRoomArtTexture(room.type, room.level, w, h, isNight);
      const roomSp = new Sprite(artTex);
      roomSp.position.set(1, 1);
      roomSp.width = w - 2;
      roomSp.height = h - 2;
      container.addChild(roomSp);
    }

    const borderG = new Graphics();
    if (isNight && room.type !== 'elevator' && room.type !== 'express_elevator' && room.type !== 'utility_b1') {
      borderG.rect(1, 1, w - 2, h - 2).fill({ color: windowGlowHex, alpha: 0.18 });
    }
    if (this.selectedRoomId === room.id) {
      borderG.rect(1, 1, w - 2, h - 2).stroke({ width: 3, color: 0xf59e0b });
    } else {
      borderG.rect(1, 1, w - 2, h - 2).stroke({ width: 1.5, color: 0x3f4a5a });
    }
    container.addChild(borderG);

    const def = ROOM_CATALOG[room.type];
    const tagBg = new Graphics().roundRect(6, 5, 76, 15, 5).fill({ color: 0xffffff, alpha: 0.84 });
    const tag = new Text({
      text: `${def.name.id.split(' ')[0]} Lv.${room.level}`,
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 9,
        fontWeight: '900',
        fill: 0x1e293b,
      },
    });
    tag.position.set(10, 7);
    container.addChild(tagBg, tag);

    if (def.requiresTenant && !room.tenantId) {
      const rentTag = new Graphics().roundRect(w - 70, 5, 64, 17, 5).fill(0xf59e0b);
      const rentTxt = new Text({
        text: 'FOR RENT',
        style: { fontFamily: 'Nunito, sans-serif', fontSize: 9, fontWeight: '900', fill: 0xffffff },
      });
      rentTxt.anchor.set(0.5);
      rentTxt.position.set(w - 38, 13.5);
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

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
