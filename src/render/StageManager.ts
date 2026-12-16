import * as THREE from 'three';
import type { EngineSnapshot, RoomType } from '@core/types';
import { ChibiRenderer } from './ChibiRenderer';
import { ElevatorRenderer } from './ElevatorRenderer';
import { FxPool } from './FxPool';
import { SkyBackdrop } from './SkyBackdrop';
import {
  FLOOR_3D,
  SLOT_3D,
  ThreeToonKit,
  floorTo3dCenterY,
  slotTo3dX,
} from './ThreeToonKit';
import {
  TowerRenderer,
  type TowerHitAction,
  type TowerRendererCallbacks,
} from './TowerRenderer';

const MIN_ZOOM = 0.52;
const MAX_ZOOM = 2.25;
const DRAG_THRESHOLD_PX = 8;

function buildTitleDemoSnapshot(tSec: number): EngineSnapshot {
  const f1 = 1 + ((Math.sin(tSec * 0.55) + 1) * 0.5) * 3;
  const walkA = 0.8 + ((Math.sin(tSec * 0.48) + 1) * 0.5) * 4.4;
  const walkB = 5.2 - ((Math.sin(tSec * 0.42 + 1.1) + 1) * 0.5) * 4.2;
  const walkC = 1.1 + ((Math.sin(tSec * 0.62 + 2.2) + 1) * 0.5) * 3.8;

  return {
    day: 7,
    minuteOfDay: 10 * 60 + 25,
    phase: 'morning',
    weather: 'sakura',
    speed: 1,
    money: 48200,
    starRating: 4,
    population: 18,
    powerUsed: 12,
    powerCapacity: 24,
    plotWidth: 6,
    floors: [
      { floorIndex: 1, built: true },
      { floorIndex: 2, built: true },
      { floorIndex: 3, built: true },
      { floorIndex: 4, built: true },
    ],
    rooms: [
      { id: 'd_lobby', type: 'lobby', floor: 1, startSlot: 0, widthSlots: 2, level: 2, tenantId: null, incidentActive: false },
      { id: 'd_elev', type: 'elevator', floor: 1, startSlot: 2, widthSlots: 1, level: 2, tenantId: null, incidentActive: false },
      { id: 'd_cafe', type: 'cafe', floor: 1, startSlot: 3, widthSlots: 2, level: 2, tenantId: null, incidentActive: false },
      { id: 'd_mini', type: 'minimarket', floor: 1, startSlot: 5, widthSlots: 1, level: 1, tenantId: null, incidentActive: false },
      { id: 'd_apt', type: 'apartment', floor: 2, startSlot: 0, widthSlots: 2, level: 2, tenantId: 't1', incidentActive: false },
      { id: 'd_off', type: 'office', floor: 2, startSlot: 3, widthSlots: 2, level: 2, tenantId: 't2', incidentActive: false },
      { id: 'd_arc', type: 'arcade', floor: 3, startSlot: 0, widthSlots: 2, level: 1, tenantId: null, incidentActive: false },
      { id: 'd_rest', type: 'restaurant', floor: 3, startSlot: 3, widthSlots: 2, level: 2, tenantId: null, incidentActive: false },
      { id: 'd_pent', type: 'penthouse', floor: 4, startSlot: 0, widthSlots: 2, level: 2, tenantId: 't3', incidentActive: false },
      { id: 'd_rgard', type: 'rooftop_garden', floor: 4, startSlot: 3, widthSlots: 2, level: 1, tenantId: null, incidentActive: false },
      { id: 'd_rsign', type: 'rooftop_sign', floor: 4, startSlot: 5, widthSlots: 1, level: 1, tenantId: null, incidentActive: false },
    ],
    elevators: [
      {
        id: 'd_elev',
        startSlot: 2,
        isExpress: false,
        level: 2,
        currentFloorFloat: f1,
        targetFloor: 4,
        direction: 1,
        doorTimerSec: 0,
        capacity: 6,
        passengers: ['c1', 'c2'],
        queueByFloor: { 2: [{ chibiId: 'q1', toFloor: 4, waitedSec: 2 }] },
      },
    ],
    chibis: [
      { id: 'dc1', profileId: 'vis_hana', name: 'Hana Sakura', role: 'Arsitek Utama Menara', isResident: false, homeRoomId: null, state: 'walking', floor: 1, slotX: walkA, targetFloor: 1, targetSlotX: 5, targetRoomId: null, mood: 95, bubbleText: null, elevatorShaftId: null, escalatorPath: [], hairColor: '#92400e', outfitColor: '#f97316', hairStyle: 'ponytail', modelPrefab: 'Chibi_hana', stayTimerSec: 5 },
      { id: 'dc2', profileId: 'main_hiro', name: 'Hiroto "Hiro" Tanaka', role: 'Pemilik & Manajer Menara', isResident: false, homeRoomId: null, state: 'walking', floor: 2, slotX: walkB, targetFloor: 2, targetSlotX: 1, targetRoomId: null, mood: 94, bubbleText: null, elevatorShaftId: null, escalatorPath: [], hairColor: '#1e293b', outfitColor: '#1d4ed8', hairStyle: 'parted', modelPrefab: 'Chibi_hiro', stayTimerSec: 5 },
      { id: 'dc3', profileId: 'ten_sora', name: 'Sora Mizuki', role: 'Mahasiswi Musik', isResident: true, homeRoomId: null, state: 'walking', floor: 3, slotX: walkC, targetFloor: 3, targetSlotX: 4, targetRoomId: null, mood: 96, bubbleText: null, elevatorShaftId: null, escalatorPath: [], hairColor: '#ec4899', outfitColor: '#a855f7', hairStyle: 'twintails', modelPrefab: 'Chibi_sora', stayTimerSec: 5 },
      { id: 'dc4', profileId: 'ten_vip_yuna', name: 'Yuna Hoshino', role: 'Food Vlogger VIP', isResident: false, homeRoomId: null, state: 'in_room', floor: 4, slotX: 1.0, targetFloor: 4, targetSlotX: 1.0, targetRoomId: null, mood: 99, bubbleText: null, elevatorShaftId: null, escalatorPath: [], hairColor: '#f472b6', outfitColor: '#fbbf24', hairStyle: 'long', modelPrefab: 'Chibi_yuna', stayTimerSec: 5 },
    ],
    chatterFeed: [],
    activeMiniEvent: null,
    pendingDailySummary: null,
    unlockedSkins: ['cozy_brick', 'sakura_modern'],
    activeFacadeSkin: 'cozy_brick',
    almanac: [],
    milestones: [],
    cityGrantAvailable: false,
    synergy: { rentBonus: 0, cafeMorningMultiplier: 1, noisePenaltyCount: 0, starBonus: 0 },
    fxEvents: [],
  };
}

export class StageManager {
  public readonly kit = new ThreeToonKit();
  public skyBackdrop!: SkyBackdrop;
  public towerRenderer!: TowerRenderer;
  public elevatorRenderer!: ElevatorRenderer;
  public chibiRenderer!: ChibiRenderer;
  public fxPool!: FxPool;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.OrthographicCamera;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();

  private container: HTMLElement | null = null;
  private callbacks: TowerRendererCallbacks;
  private onTick: ((dtSec: number) => EngineSnapshot) | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private destroyed = false;

  private titleBackdropMode = true;
  private lastSnapshot: EngineSnapshot | null = null;

  // Camera state in 3D world space (centered around X=0, ground Y=0)
  private camX = 0;
  private camY = 2.6;
  private camZoom = 1.0;

  // Pointer & pinch tracking
  private activePointers = new Map<number, { x: number; y: number }>();
  private primaryPointerId: number | null = null;
  private downClientX = 0;
  private downClientY = 0;
  private lastClientX = 0;
  private lastClientY = 0;
  private dragTriggered = false;
  private lastPinchDistance: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(callbacks: TowerRendererCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public setTitleBackdropMode(enabled: boolean): void {
    this.titleBackdropMode = enabled;
    this.towerRenderer?.setShowcaseOnly(enabled);
    if (enabled) {
      this.camX = 0;
      this.camY = 6.2;
      this.camZoom = 0.88;
    } else {
      this.resetCamera();
    }
  }

  public async init(
    container: HTMLElement,
    onTick: (dtSec: number) => EngineSnapshot,
  ): Promise<void> {
    this.container = container;
    this.onTick = onTick;

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.replaceChildren(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 140);

    await this.kit.load('./assets/models/komorebi_kit.glb');

    this.skyBackdrop = new SkyBackdrop(this.kit, this.scene);
    this.towerRenderer = new TowerRenderer(this.kit, this.callbacks);
    this.towerRenderer.setShowcaseOnly(this.titleBackdropMode);
    this.elevatorRenderer = new ElevatorRenderer(this.kit);
    this.chibiRenderer = new ChibiRenderer(this.kit);
    this.fxPool = new FxPool();

    this.scene.add(this.skyBackdrop.group);
    this.scene.add(this.towerRenderer.group);
    this.scene.add(this.elevatorRenderer.group);
    this.scene.add(this.chibiRenderer.group);
    this.scene.add(this.fxPool.group);

    this.bindInputEvents();
    this.bindResizeObserver();

    if (this.titleBackdropMode) {
      this.camX = 0;
      this.camY = 6.2;
      this.camZoom = 0.88;
    } else {
      this.resetCamera();
    }
    this.syncCameraMatrices();

    Object.assign(window, {
      __komorebiApp: {
        renderer: this.renderer,
        scene: this.scene,
        camera: this.camera,
      },
    });

    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  private startLoop(): void {
    const tickFrame = (now: number) => {
      if (this.destroyed) return;
      const dtSec = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      const liveSnap = this.onTick?.(dtSec);
      const snapToRender = this.titleBackdropMode
        ? buildTitleDemoSnapshot(now * 0.001)
        : liveSnap;

      if (snapToRender) {
        this.lastSnapshot = snapToRender;
        this.renderSnapshot(snapToRender, dtSec);
      }

      if (this.titleBackdropMode) {
        this.camX = Math.sin(now * 0.00028) * 1.1;
        this.camY = 6.1 + Math.cos(now * 0.00022) * 0.35;
      }

      this.syncCameraMatrices();
      this.renderer.render(this.scene, this.camera);
      this.rafId = window.requestAnimationFrame(tickFrame);
    };

    this.rafId = window.requestAnimationFrame(tickFrame);
  }

  public setInteractionState(activeTool: RoomType | null, selectedRoomId: string | null): void {
    this.towerRenderer?.setInteractionState(activeTool, selectedRoomId);
  }

  public renderSnapshot(snap: EngineSnapshot, dtSec = 0): void {
    this.lastSnapshot = snap;
    this.skyBackdrop.update(snap.phase, snap.weather, snap.plotWidth, dtSec, this.camX, this.camY);
    this.towerRenderer.update(snap, dtSec);
    this.elevatorRenderer.update(snap, dtSec);
    this.chibiRenderer.update(snap, dtSec);
    this.fxPool.processEvents(
      snap.fxEvents,
      (slotX) => slotTo3dX(slotX, snap.plotWidth),
      (fl) => floorTo3dCenterY(fl),
    );
    this.fxPool.update(dtSec);
  }

  private syncCameraMatrices(): void {
    const w = this.container?.clientWidth || window.innerWidth;
    const h = this.container?.clientHeight || window.innerHeight;
    const aspect = Math.max(0.3, w / Math.max(1, h));

    // Base visible world height tuned so landscape shows ~5.5 floors above BuildDock & portrait shows generous tower height
    const isShortLandscape = h < 500;
    const baseViewHeight = isShortLandscape ? 13.8 : aspect < 1 ? 22.0 : 15.8;
    const halfH = (baseViewHeight * 0.5) / this.camZoom;
    const halfW = halfH * aspect;

    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();

    // Gentle 2.5D isometric tilt so side cutaway shows tactile architectural depth
    const tiltOffsetX = this.titleBackdropMode ? 1.8 : 1.15;
    const tiltOffsetY = this.titleBackdropMode ? 1.7 : 1.45;
    this.camera.position.set(this.camX + tiltOffsetX, this.camY + tiltOffsetY, 36);
    this.camera.lookAt(this.camX, this.camY, 0);
  }

  public resetCamera(): void {
    const h = this.container?.clientHeight || window.innerHeight;
    const w = this.container?.clientWidth || window.innerWidth;
    const snap = this.lastSnapshot;
    const builtFloors = snap?.floors.filter((f) => f.built).map((f) => f.floorIndex) ?? [1];
    const maxF = Math.max(1, ...builtFloors);

    this.camX = 0;
    this.camZoom = w < 640 && h > 600 ? 0.92 : 1.0;

    // Shift camera target downward slightly so Floor 1 clears the bottom BuildDock cleanly
    if (h < 500) {
      this.camY = Math.min(maxF * FLOOR_3D * 0.36 - 0.65, 2.8);
    } else {
      this.camY = Math.min(maxF * FLOOR_3D * 0.4 - 0.25, 4.0);
    }
    if (this.camera) {
      this.syncCameraMatrices();
    }
  }

  public focusFloor(floorIndex: number): void {
    this.camY = floorTo3dCenterY(floorIndex);
    this.clampCameraPosition();
    this.syncCameraMatrices();
  }

  public async capturePostcardPng(): Promise<string> {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public wasDragGesture(): boolean {
    return this.dragTriggered;
  }

  private clampCameraPosition(): void {
    const plotW = (this.lastSnapshot?.plotWidth ?? 6) * SLOT_3D;
    const maxPanX = plotW * 0.75 + 4;
    this.camX = Math.max(-maxPanX, Math.min(maxPanX, this.camX));
    this.camY = Math.max(-4.5, Math.min(48, this.camY));
  }

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private handleTapAt(clientX: number, clientY: number): void {
    if (this.titleBackdropMode || !this.renderer || !this.towerRenderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.towerRenderer.hitTargets, false);
    if (hits.length === 0) return;

    // Prioritize specific UI/plot/build_floor/room/empty_slot hits
    for (const h of hits) {
      const action = h.object.userData?.hitAction as TowerHitAction | undefined;
      if (action) {
        this.towerRenderer.handleHit(action);
        return;
      }
    }
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.primaryPointerId = e.pointerId;
      this.downClientX = e.clientX;
      this.downClientY = e.clientY;
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;
      this.dragTriggered = false;
      this.lastPinchDistance = null;
    } else if (this.activePointers.size === 2) {
      this.dragTriggered = true;
      this.lastPinchDistance = this.getPinchDistance();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const dist = this.getPinchDistance();
      if (this.lastPinchDistance && this.lastPinchDistance > 10) {
        const factor = dist / this.lastPinchDistance;
        this.camZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.camZoom * factor));
        this.syncCameraMatrices();
      }
      this.lastPinchDistance = dist;
      this.dragTriggered = true;
      return;
    }

    if (e.pointerId !== this.primaryPointerId || this.titleBackdropMode) return;

    const totalMoved = Math.hypot(e.clientX - this.downClientX, e.clientY - this.downClientY);
    if (totalMoved > DRAG_THRESHOLD_PX) {
      this.dragTriggered = true;
    }

    if (this.dragTriggered) {
      const dxPx = e.clientX - this.lastClientX;
      const dyPx = e.clientY - this.lastClientY;
      const h = Math.max(1, this.container?.clientHeight || window.innerHeight);
      const worldPerPx = (this.camera.top - this.camera.bottom) / h;

      this.camX -= dxPx * worldPerPx;
      this.camY += dyPx * worldPerPx;
      this.clampCameraPosition();
      this.syncCameraMatrices();
    }

    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasPrimary = e.pointerId === this.primaryPointerId && this.activePointers.size <= 1;
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDistance = null;
    }
    if (wasPrimary) {
      if (!this.dragTriggered) {
        this.handleTapAt(e.clientX, e.clientY);
      }
      this.primaryPointerId = null;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.titleBackdropMode) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    this.camZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.camZoom * factor));
    this.syncCameraMatrices();
  };

  private bindInputEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private bindResizeObserver(): void {
    if (!this.container) return;
    const onResize = () => {
      if (!this.container || !this.renderer) return;
      const w = Math.max(320, this.container.clientWidth || window.innerWidth);
      const h = Math.max(240, this.container.clientHeight || window.innerHeight);
      this.renderer.setSize(w, h);
      this.syncCameraMatrices();
    };
    this.resizeObserver = new ResizeObserver(onResize);
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', onResize);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('wheel', this.onWheel);
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.skyBackdrop?.dispose();
    this.towerRenderer?.dispose();
    this.elevatorRenderer?.dispose();
    this.chibiRenderer?.dispose();
    this.fxPool?.dispose();
    this.kit.dispose();
    this.renderer?.dispose();
  }
}
