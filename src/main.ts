import './style.css';
import { ROOM_CATALOG } from '@core/catalog';
import { GameEngine } from '@core/GameEngine';
import type { EngineSnapshot, RoomType, SavePayloadV1 } from '@core/types';
import { AudioManager } from './platform/AudioManager';
import { PlatformBridge } from './platform/PlatformBridge';
import { SaveStorage } from './platform/SaveStorage';
import { StageManager } from './render/StageManager';
import { AlmanacModal } from './ui/AlmanacModal';
import { BuildDock } from './ui/BuildDock';
import { ChatterFeed } from './ui/ChatterFeed';
import { ChibiInspectorModal } from './ui/ChibiInspectorModal';
import { DailySummaryModal } from './ui/DailySummaryModal';
import { HudBar } from './ui/HudBar';
import { ModalStack } from './ui/ModalStack';
import { MyRoomsModal } from './ui/MyRoomsModal';
import { PostcardModal } from './ui/PostcardModal';
import { PrestigeModal } from './ui/PrestigeModal';
import { SettingsSaveModal } from './ui/SettingsSaveModal';
import { TenantModal } from './ui/TenantModal';
import { TitleScreen } from './ui/TitleScreen';
import { TutorialOverlay } from './ui/TutorialOverlay';

async function bootstrap(): Promise<void> {
  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  const stageRoot = document.createElement('div');
  stageRoot.className = 'absolute inset-0';
  appRoot.appendChild(stageRoot);

  const engine = new GameEngine();
  const audio = new AudioManager();
  const platform = new PlatformBridge();
  const saveStorage = new SaveStorage();
  const modalStack = new ModalStack();

  let inGame = false;
  let autoRentEnabled = false;
  let lastSummaryShownDay = -1;
  let existingSave: SavePayloadV1 | null = await saveStorage.loadLocal();

  const unlockAudioOnce = () => {
    void audio.unlock();
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { once: true });

  const toastEl = document.createElement('div');
  toastEl.className =
    'pointer-events-none fixed left-1/2 -translate-x-1/2 top-24 z-50 hidden px-3.5 py-2 rounded-2xl bg-slate-900/85 text-amber-100 text-xs font-extrabold shadow-lg';
  let toastTimer: number | null = null;
  function showToast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2200);
  }

  let stageManager!: StageManager;

  const refreshSaveSummary = async () => {
    const save = engine.exportSave();
    existingSave = save;
    await saveStorage.saveLocal(save);
    titleScreen.setSaveSummary(save);
  };

  const titleScreen = new TitleScreen({
    onNewGame: () => {
      unlockAudioOnce();
      audio.playSfx('ui_tap');
      engine.startNewGame();
      autoRentEnabled = false;
      lastSummaryShownDay = -1;
      inGame = true;
      titleScreen.hide();
      hudBar.show();
      buildDock.show();
      tutorial.start();
      stageManager.setTitleBackdropMode(false);
      stageManager.resetCamera();
      const snap = engine.getSnapshot();
      hudBar.update(snap);
      buildDock.update(snap);
      void refreshSaveSummary();
    },
    onContinue: () => {
      if (!existingSave) return;
      unlockAudioOnce();
      audio.playSfx('ui_tap');
      engine.loadSnapshot(existingSave);
      autoRentEnabled = existingSave.autoRentEnabled;
      lastSummaryShownDay = -1;
      inGame = true;
      titleScreen.hide();
      hudBar.show();
      buildDock.show();
      tutorial.hide();
      stageManager.setTitleBackdropMode(false);
      stageManager.resetCamera();
      const snap = engine.getSnapshot();
      hudBar.update(snap);
      buildDock.update(snap);
    },
    onOpenSettings: () => {
      audio.playSfx('ui_tap');
      settingsModal.open(false);
    },
    onToggleMute: () => {
      const next = !audio.isMuted();
      audio.setMuted(next);
      return next;
    },
  });

  const hudBar = new HudBar({
    onSetSpeed: (speed) => {
      audio.playSfx('ui_tap');
      engine.setSpeed(speed);
      hudBar.update(engine.getSnapshot());
    },
    onCameraFloor: (target) => {
      audio.playSfx('ui_tap');
      const snap = engine.getSnapshot();
      if (target === '1f') {
        stageManager.focusFloor(1);
      } else {
        const top = snap.floors.reduce((m, f) => (f.built && f.floorIndex > m ? f.floorIndex : m), 1);
        stageManager.focusFloor(top);
      }
    },
    onToggleChatter: () => {
      audio.playSfx('ui_tap');
      chatterFeed.toggle();
    },
    onOpenMyRooms: () => {
      audio.playSfx('ui_tap');
      myRoomsModal.open(engine.getSnapshot());
    },
    onClaimMission: (missionId) => {
      const res = engine.claimMission(missionId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        void refreshSaveSummary();
      }
    },
    onOpenAlmanac: () => {
      audio.playSfx('ui_tap');
      almanacModal.open(engine.getSnapshot());
    },
    onOpenPostcard: () => {
      audio.playSfx('ui_tap');
      void postcardModal.open();
    },
    onOpenSettings: () => {
      audio.playSfx('ui_tap');
      settingsModal.open(false);
    },
    onOpenPrestige: () => {
      audio.playSfx('ui_tap');
      prestigeModal.open(engine.getSnapshot());
    },
    onResolveMiniEvent: (eventId) => {
      const res = engine.resolveMiniEvent(eventId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        void refreshSaveSummary();
      }
    },
  });
  hudBar.hide();

  const buildDock = new BuildDock({
    onSelectRoomTool: (tool: RoomType | null) => {
      audio.playSfx('ui_tap');
      stageManager.setInteractionState(tool, null);
    },
    onBuildFloor: (floorIndex) => {
      const res = engine.buildFloor(floorIndex);
      if (res.ok) {
        audio.playSfx('build_thud');
        stageManager.focusFloor(Math.max(1, floorIndex));
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onExpandPlot: (newWidth) => {
      const res = engine.expandPlot(newWidth);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onOpenRoomModal: (roomId) => {
      audio.playSfx('ui_tap');
      tenantModal.open(roomId, engine.getSnapshot(), autoRentEnabled);
    },
    onUpgradeRoom: (roomId) => {
      const res = engine.upgradeRoom(roomId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onRepairRoom: (roomId) => {
      const res = engine.repairRoom(roomId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onDemolishRoom: (roomId) => {
      const res = engine.demolishRoom(roomId);
      if (res.ok) {
        audio.playSfx('build_thud');
        buildDock.setSelectedRoom(null);
        stageManager.setInteractionState(buildDock.getActiveTool(), null);
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onClearRoomSelection: () => {
      stageManager.setInteractionState(buildDock.getActiveTool(), null);
    },
  });
  buildDock.hide();

  const tutorial = new TutorialOverlay({
    onSkip: () => audio.playSfx('ui_tap'),
    onComplete: () => audio.playSfx('upgrade_chime'),
  });

  const chatterFeed = new ChatterFeed();

  const chibiInspectorModal = new ChibiInspectorModal(modalStack, {
    onFocusFloor: (floor) => {
      audio.playSfx('ui_tap');
      stageManager.focusFloor(floor);
    },
  });

  const myRoomsModal = new MyRoomsModal(modalStack, {
    onFocusRoom: (roomId, floor) => {
      audio.playSfx('ui_tap');
      stageManager.focusFloor(floor);
      buildDock.setSelectedRoom(roomId);
      stageManager.setInteractionState(buildDock.getActiveTool(), roomId);
    },
    onRepairRoom: (roomId) => {
      const res = engine.repairRoom(roomId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        myRoomsModal.update(engine.getSnapshot());
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onUpgradeRoom: (roomId) => {
      const res = engine.upgradeRoom(roomId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        myRoomsModal.update(engine.getSnapshot());
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
  });

  const tenantModal = new TenantModal(modalStack, {
    onRentCandidate: (roomId, candidateId) => {
      const res = engine.rentRoomToCandidate(roomId, candidateId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        tenantModal.update(engine.getSnapshot(), autoRentEnabled);
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onUpgradeRoom: (roomId) => {
      const res = engine.upgradeRoom(roomId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        tenantModal.update(engine.getSnapshot(), autoRentEnabled);
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onRepairRoom: (roomId) => {
      const res = engine.repairRoom(roomId);
      if (res.ok) {
        audio.playSfx('upgrade_chime');
        tenantModal.update(engine.getSnapshot(), autoRentEnabled);
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onDemolishRoom: (roomId) => {
      const res = engine.demolishRoom(roomId);
      if (res.ok) {
        audio.playSfx('build_thud');
        buildDock.setSelectedRoom(null);
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onToggleAutoRent: (enabled) => {
      autoRentEnabled = enabled;
      engine.setAutoRent(enabled);
      tenantModal.update(engine.getSnapshot(), autoRentEnabled);
    },
  });

  const dailySummaryModal = new DailySummaryModal(
    modalStack,
    {
      onContinueNextDay: () => {
        audio.playSfx('ui_tap');
        engine.continueNextDay();
        void refreshSaveSummary();
      },
      onClaimRewardedBonus: () => {
        void (async () => {
          const ok = await platform.showOptionalRewardedAd();
          if (ok) {
            engine.applyRewardedBonusOnSummary();
            audio.playSfx('coin');
            const snap = engine.getSnapshot();
            if (snap.pendingDailySummary) {
              dailySummaryModal.update(snap.pendingDailySummary);
            }
            void refreshSaveSummary();
          }
        })();
      },
      onClaimCityGrant: () => {
        if (engine.claimCityGrant().ok) {
          audio.playSfx('coin');
          const snap = engine.getSnapshot();
          if (snap.pendingDailySummary) {
            dailySummaryModal.update(snap.pendingDailySummary);
          }
          void refreshSaveSummary();
        }
      },
    },
    platform.isRewardedAdAvailable(),
  );

  const almanacModal = new AlmanacModal(modalStack, {
    onSelectSkin: (skinId) => {
      if (engine.setFacadeSkin(skinId).ok) {
        audio.playSfx('upgrade_chime');
        void refreshSaveSummary();
      }
    },
  });

  const postcardModal = new PostcardModal(modalStack, {
    onCapturePostcard: async () => {
      hudBar.hide();
      buildDock.hide();
      chatterFeed.close();
      const png = await stageManager.capturePostcardPng();
      if (inGame) {
        hudBar.show();
        buildDock.show();
      }
      return png;
    },
  });

  const prestigeModal = new PrestigeModal(modalStack, {
    onStartPrestige: (districtId) => {
      if (engine.startPrestigeDistrict(districtId).ok) {
        audio.playSfx('upgrade_chime');
        lastSummaryShownDay = -1;
        stageManager.resetCamera();
        void refreshSaveSummary();
      }
    },
  });

  const settingsModal = new SettingsSaveModal(modalStack, {
    getVolumes: () => ({ bgm: audio.getBgmVolume(), sfx: audio.getSfxVolume() }),
    onVolumeChange: (bgm, sfx) => {
      audio.setBgmVolume(bgm);
      audio.setSfxVolume(sfx);
    },
    onExportJson: () => saveStorage.exportJsonString(engine.exportSave()),
    onImportJson: async (raw) => {
      const res = await saveStorage.importJsonString(raw);
      if (res.ok && res.data) {
        engine.loadSnapshot(res.data);
        autoRentEnabled = res.data.autoRentEnabled;
        existingSave = res.data;
        titleScreen.setSaveSummary(res.data);
        return { ok: true };
      }
      return { ok: false };
    },
    onReturnToTitle: () => {
      inGame = false;
      hudBar.hide();
      buildDock.hide();
      chatterFeed.close();
      tutorial.hide();
      stageManager.setTitleBackdropMode(true);
      titleScreen.setSaveSummary(engine.exportSave());
      titleScreen.show();
    },
    onConfirmExitAndroid: () => {
      void platform.exitApp();
    },
  });

  const attemptPlaceToolAt = (floorIndex: number, slotIndex: number) => {
    const tool = buildDock.getActiveTool();
    if (!tool) {
      if (!engine.getSnapshot().floors.some((f) => f.built && f.floorIndex === 1)) {
        const res = engine.buildFloor(1);
        if (res.ok) {
          audio.playSfx('build_thud');
          void refreshSaveSummary();
        }
      }
      return;
    }

    const def = ROOM_CATALOG[tool];
    const snap = engine.getSnapshot();
    const clampedSlot = Math.max(0, Math.min(snap.plotWidth - def.widthSlots, slotIndex));
    const res = engine.placeRoom(floorIndex, clampedSlot, tool);
    if (res.ok && res.data) {
      audio.playSfx('build_thud');
      void refreshSaveSummary();
      if (def.requiresTenant && !res.data.room.tenantId) {
        tenantModal.open(res.data.room.id, engine.getSnapshot(), autoRentEnabled);
      }
    } else if (!res.ok) {
      showToast(res.reason);
    }
  };

  stageManager = new StageManager({
    onBuildFloorClick: (nextFloor) => {
      if (stageManager.wasDragGesture() || !inGame) return;
      const res = engine.buildFloor(nextFloor);
      if (res.ok) {
        audio.playSfx('build_thud');
        void refreshSaveSummary();
      } else {
        showToast(res.reason);
      }
    },
    onPlotClick: (floor, slot) => {
      if (stageManager.wasDragGesture() || !inGame) return;
      attemptPlaceToolAt(floor, slot);
    },
    onEmptySlotClick: (floor, slot) => {
      if (stageManager.wasDragGesture() || !inGame) return;
      attemptPlaceToolAt(floor, slot);
    },
    onChibiClick: (agentId) => {
      if (stageManager.wasDragGesture() || !inGame || buildDock.getActiveTool()) return;
      audio.playSfx('ui_tap');
      chibiInspectorModal.open(agentId, engine.getSnapshot());
    },
    onRoomClick: (roomId) => {
      if (stageManager.wasDragGesture() || !inGame) return;
      if (buildDock.getActiveTool()) {
        const room = engine.getSnapshot().rooms.find((r) => r.id === roomId);
        if (room) {
          attemptPlaceToolAt(room.floor, room.startSlot);
        }
        return;
      }
      audio.playSfx('ui_tap');
      buildDock.setSelectedRoom(roomId);
      stageManager.setInteractionState(null, roomId);
      const room = engine.getSnapshot().rooms.find((r) => r.id === roomId);
      if (room && (room.incidentActive || (ROOM_CATALOG[room.type].requiresTenant && !room.tenantId))) {
        tenantModal.open(roomId, engine.getSnapshot(), autoRentEnabled);
      }
    },
  });

  appRoot.append(
    hudBar.element,
    chatterFeed.element,
    tutorial.element,
    buildDock.element,
    titleScreen.element,
    tenantModal.element,
    myRoomsModal.element,
    chibiInspectorModal.element,
    dailySummaryModal.element,
    almanacModal.element,
    postcardModal.element,
    prestigeModal.element,
    settingsModal.element,
    toastEl,
  );

  titleScreen.setSaveSummary(existingSave);
  titleScreen.show();

  await stageManager.init(stageRoot, (dtSec): EngineSnapshot => {
    const snap = inGame ? engine.tick(dtSec) : engine.getSnapshot();
    if (inGame) {
      audio.setPhase(snap.phase);
      hudBar.update(snap);
      buildDock.update(snap);
      chatterFeed.update(snap.chatterFeed);
      myRoomsModal.update(snap);
      chibiInspectorModal.update(snap);
      tutorial.syncSnapshot(snap);

      for (const fx of snap.fxEvents) {
        if (fx.type === 'coin') {
          audio.playSfx('coin');
        } else if (fx.type === 'star' || fx.type === 'confetti') {
          audio.playSfx('upgrade_chime');
        }
      }

      if (snap.pendingDailySummary && lastSummaryShownDay !== snap.pendingDailySummary.day) {
        lastSummaryShownDay = snap.pendingDailySummary.day;
        void refreshSaveSummary();
        dailySummaryModal.open(snap.pendingDailySummary);
      }
    }
    return snap;
  });

  Object.assign(window, { __komorebiEngine: engine });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!inGame || modalStack.hasOpenModal()) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Space') {
      e.preventDefault();
      const cur = engine.getSnapshot().speed;
      engine.setSpeed(cur === 0 ? 1 : 0);
      hudBar.update(engine.getSnapshot());
    } else if (e.key === '1') {
      engine.setSpeed(1);
      hudBar.update(engine.getSnapshot());
    } else if (e.key === '2') {
      engine.setSpeed(2);
      hudBar.update(engine.getSnapshot());
    } else if (e.key === 'b' || e.key === 'B') {
      buildDock.element.querySelector<HTMLButtonElement>('button')?.focus();
    } else if (e.key === 'F11') {
      e.preventDefault();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    }
  });

  platform.onBackPressed(() => {
    if (modalStack.hasOpenModal()) {
      modalStack.pop();
    } else if (inGame) {
      settingsModal.open(true);
    } else {
      settingsModal.open(true);
    }
  });
}

void bootstrap();
