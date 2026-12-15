import { Application, Container, Graphics, Text } from 'pixi.js';
import type { EngineSnapshot, RoomType } from '@core/types';
import { ChibiRenderer } from './ChibiRenderer';
import { ElevatorRenderer } from './ElevatorRenderer';
import { FxPool } from './FxPool';
import { SkyBackdrop } from './SkyBackdrop';
import { preloadAnimeTextures } from './SpriteAssets';
import {
  FLOOR_HEIGHT,
  SLOT_WIDTH,
  TowerRenderer,
  floorToCenterY,
  floorToTopY,
  slotToWorldX,
  type TowerRendererCallbacks,
} from './TowerRenderer';

export class StageManager {
  private app: Application | null = null;
  private world = new Container();

  private sky = new SkyBackdrop();
  private tower: TowerRenderer;
  private elevator = new ElevatorRenderer();
  private chibis = new ChibiRenderer();
  private fx = new FxPool();

  private cameraX = 640;
  private cameraY = 520;
  private cameraZoom = 1.0;

  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  private lastSnapshot: EngineSnapshot | null = null;
  private onTickCallback: ((dtSec: number) => EngineSnapshot) | null = null;

  constructor(callbacks: TowerRendererCallbacks = {}) {
    this.tower = new TowerRenderer(callbacks);
  }

  public async init(container: HTMLElement, onTick: (dtSec: number) => EngineSnapshot): Promise<void> {
    this.onTickCallback = onTick;

    const app = new Application();
    await app.init({
      resizeTo: container,
      antialias: true,
      background: '#73c2f6',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      preserveDrawingBuffer: true,
    });

    this.app = app;
    container.appendChild(app.canvas);
    Object.assign(window, { __komorebiApp: app });

    await preloadAnimeTextures();
    this.sky.refreshArt();

    this.world.label = 'WorldCamera';
    this.world.addChild(
      this.sky.groundContainer,
      this.tower.container,
      this.elevator.container,
      this.chibis.container,
      this.fx.container,
    );

    app.stage.addChild(this.sky.skyContainer, this.world, this.sky.weatherContainer);

    this.resetCamera();
    this.bindInput(app);
    this.sky.resize(app.screen.width, app.screen.height);

    app.renderer.on('resize', () => {
      if (!this.app) return;
      this.sky.resize(this.app.screen.width, this.app.screen.height);
      this.resetCamera();
    });

    app.ticker.add((ticker) => {
      const dtSec = Math.min(0.1, ticker.deltaMS / 1000);
      if (!this.onTickCallback) return;
      const snap = this.onTickCallback(dtSec);
      this.renderSnapshot(snap, dtSec);
    });
  }

  public setInteractionState(activeTool: RoomType | null, selectedRoomId: string | null): void {
    this.tower.setInteractionState(activeTool, selectedRoomId);
  }

  public renderSnapshot(snap: EngineSnapshot, dtSec = 0): void {
    this.lastSnapshot = snap;
    this.sky.setState(snap.phase, snap.weather, snap.minuteOfDay, snap.plotWidth);
    this.sky.update(dtSec, this.cameraX, this.cameraY, this.cameraZoom);

    this.tower.update(snap);
    this.elevator.update(snap, dtSec);
    this.chibis.update(snap, dtSec);
    this.fx.processEvents(
      snap.fxEvents,
      (slotX) => slotToWorldX(slotX, snap.plotWidth),
      (floor) => floorToCenterY(floor),
    );
    this.fx.update(dtSec);

    this.world.position.set(this.cameraX, this.cameraY);
    this.world.scale.set(this.cameraZoom);
  }

  public resetCamera(): void {
    if (!this.app) return;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const plotPx = (this.lastSnapshot?.plotWidth ?? 6) * SLOT_WIDTH;
    const maxFloor = this.lastSnapshot
      ? this.lastSnapshot.floors.reduce((m, f) => (f.built && f.floorIndex > m ? f.floorIndex : m), 1)
      : 1;
    const isShortLandscape = h < 500;
    const topReserve = isShortLandscape ? 64 : 84;
    const bottomReserve = isShortLandscape ? 116 : 152;
    const towerH = Math.max(220, maxFloor * FLOOR_HEIGHT + 80);
    const availH = Math.max(150, h - topReserve - bottomReserve);
    const fitW = (w * 0.74) / plotPx;
    const fitH = availH / towerH;
    this.cameraZoom = Math.max(0.42, Math.min(1.05, fitW, fitH));
    this.cameraX = w * 0.5;
    this.cameraY = h - bottomReserve;
  }

  public focusFloor(floorIndex: number): void {
    if (!this.app) return;
    const h = this.app.screen.height;
    const floorCenterWorldY = floorToCenterY(floorIndex);
    this.cameraX = this.app.screen.width * 0.5;
    this.cameraY = h * 0.54 - floorCenterWorldY * this.cameraZoom;
  }

  public async capturePostcardPng(): Promise<string> {
    if (!this.app) return '';
    const app = this.app;
    const prevX = this.cameraX;
    const prevY = this.cameraY;
    const prevZoom = this.cameraZoom;

    const snap = this.lastSnapshot;
    const maxFloor = snap ? snap.floors.reduce((m, f) => (f.built && f.floorIndex > m ? f.floorIndex : m), 1) : 1;
    const hasB1 = snap ? snap.floors.some((f) => f.floorIndex === -1 && f.built) : false;
    const topWorldY = floorToTopY(maxFloor) - 48;
    const botWorldY = hasB1 ? FLOOR_HEIGHT + 40 : 42;
    const towerH = Math.max(240, botWorldY - topWorldY);
    const towerW = ((snap?.plotWidth ?? 6) + 1.4) * SLOT_WIDTH;

    const fitZoom = Math.min((app.screen.width * 0.9) / towerW, (app.screen.height * 0.84) / towerH, 1.15);
    this.cameraZoom = Math.max(0.25, fitZoom);
    this.cameraX = app.screen.width * 0.5;
    this.cameraY = app.screen.height * 0.5 - ((topWorldY + botWorldY) * 0.5) * this.cameraZoom;

    if (snap) {
      this.renderSnapshot(snap, 0);
    }

    // Temporary Komorebi Tower postcard watermark badge
    const badge = new Container();
    const bg = new Graphics().roundRect(0, 0, 210, 32, 10).fill({ color: 0x0f172a, alpha: 0.78 });
    const txt = new Text({
      text: `KOMOREBI TOWER · DAY ${snap?.day ?? 1}`,
      style: { fontFamily: 'Nunito, sans-serif', fontSize: 12, fontWeight: '900', fill: 0xfef3c7 },
    });
    txt.position.set(14, 8);
    badge.addChild(bg, txt);
    badge.position.set(app.screen.width - 226, app.screen.height - 48);
    app.stage.addChild(badge);

    app.renderer.render(app.stage);
    const dataUrl = app.canvas.toDataURL('image/png');

    app.stage.removeChild(badge);
    badge.destroy({ children: true });

    this.cameraX = prevX;
    this.cameraY = prevY;
    this.cameraZoom = prevZoom;
    if (snap) {
      this.renderSnapshot(snap, 0);
    }
    return dataUrl;
  }

  private bindInput(app: Application): void {
    const canvas = app.canvas;
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    });

    window.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.lastPinchDist > 0) {
          const factor = dist / this.lastPinchDist;
          this.zoomBy(factor, (pts[0].x + pts[1].x) * 0.5, (pts[0].y + pts[1].y) * 0.5);
        }
        this.lastPinchDist = dist;
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
        this.cameraX += dx;
        this.cameraY += dy;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    });

    const endPointer = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) this.lastPinchDist = 0;
      if (this.activePointers.size === 0) this.isDragging = false;
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    canvas.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.09 : 0.91;
        this.zoomBy(factor, e.clientX, e.clientY);
      },
      { passive: false },
    );
  }

  private zoomBy(factor: number, originX: number, originY: number): void {
    const nextZoom = Math.max(0.35, Math.min(1.85, this.cameraZoom * factor));
    const scaleRatio = nextZoom / this.cameraZoom;
    this.cameraX = originX - (originX - this.cameraX) * scaleRatio;
    this.cameraY = originY - (originY - this.cameraY) * scaleRatio;
    this.cameraZoom = nextZoom;
  }

  public wasDragGesture(): boolean {
    return this.dragMoved;
  }

  public destroy(): void {
    this.sky.destroy();
    this.tower.destroy();
    this.elevator.destroy();
    this.chibis.destroy();
    this.fx.destroy();
    if (this.app) {
      this.app.destroy({ removeView: true, releaseGlobalResources: true });
      this.app = null;
    }
  }
}
