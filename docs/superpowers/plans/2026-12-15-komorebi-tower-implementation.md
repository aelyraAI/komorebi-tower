# Komorebi Tower Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **Komorebi Tower**, a 2D anime chibi side-view tower building tycoon game for Google Play Store (Android `.aab`/`.apk`) and PC Desktop (`.exe`), complete with real elevator/escalator logistics, Day 1–N cycle, tenant renting, weather, Chibi Almanac, Tower Postcard, and offline-first ID/EN support.

**Architecture:** Pure deterministic TypeScript simulation (`src/core/`) decoupled from PixiJS v8 WebGL2 rendering (`src/render/`), adaptive Portrait/Landscape Tailwind HTML UI (`src/ui/`), and platform adapters (`src/platform/`). All simulation rules are TDD-verified with Vitest before UI/renderer integration and Playwright multi-viewport QA.

**Tech Stack:** PixiJS `^8.x`, TypeScript, Vite, Tailwind CSS, Vitest, Playwright, Capacitor 6 (Android `.apk`/`.aab`), Electron/Tauri (Windows `.exe`).

**Spec:** [2026-12-15-komorebi-tower-design.md](../../superpowers/specs/2026-12-15-komorebi-tower-design.md) & [DESIGN.md](../../DESIGN.md)

## Global Constraints
- `src/core/` MUST have zero imports from `pixi.js`, `window`, or DOM APIs so it remains 100% deterministic and Vitest-testable.
- PixiJS v8 MUST use empty `new Application()` followed by `await app.init({...})`, `eventMode = 'static'` for clickable sprites, and explicit `destroy()` on removed nodes.
- Initial plot width = `6` slots (`0..5`); expands to `8` slots at `★3` and `10` slots at `★4`. Basement `B1` unlocks at `★2`.
- Day duration = `06:00` to `24:00` (`1080` game minutes) mapped to `75` real seconds at `1x` speed (`37.5s` at `2x`).
- Zero forced pop-up ads anywhere; Android may offer optional Rewarded Ad hooks, PC build is 100% ad-free, and the entire game is 100% offline playable.
- UI MUST support both Landscape (PC & horizontal mobile) and Portrait (one-handed mobile) with `env(safe-area-inset-*)` and interactive touch targets `>= 44x44px`.
- Save JSON MUST include `schemaVersion: 1` with atomic local persistence and cross-device Export/Import JSON.

## Review Focus
1. **Demolish guard on critical infrastructure:** `TowerGrid.demolishRoom` must refuse to demolish `1F` Lobby or the sole `elevator` shaft while floors `>= 2F` exist, returning `{ ok: false, reason: 'CRITICAL_STRUCTURE' }` (pinned in Task 3).
2. **Power capacity ceiling:** `TowerGrid.placeRoom` and `upgradeRoom` must block placement/upgrades when `usedPower + delta > maxPower`, returning `{ ok: false, reason: 'INSUFFICIENT_POWER' }` (pinned in Task 3).
3. **Elevator SCAN deadlock / boundary edge cases:** `ElevatorSystem.step` with 10+ waiting chibis across `1F..5F` must respect cab `capacity`, serve all UP/DOWN requests without starving top/bottom floors, and never stall when `targetFloor === currentFloor` (pinned in Task 4).
4. **Bankruptcy & Anti-Soft-Lock at `24:00`:** `DayCycleEconomy.closeDay` when net profit puts `money < 0` must enable the `cityGrantAvailable` emergency relief (1x per 5 days) without crashing or locking `Day` progression (pinned in Task 6).
5. **Malformed or legacy Save JSON import:** `SaveStorage.parseAndMigrateSave` must reject invalid JSON without mutating current state and migrate missing optional fields from `schemaVersion: 1` (pinned in Task 7).

---

### Task 1: Project Scaffold, Git Repo, Tailwind & Vitest Setup

**Files:**
- Create: `d:\Game\KomorebiTower\.gitignore`
- Create: `d:\Game\KomorebiTower\package.json`
- Create: `d:\Game\KomorebiTower\tsconfig.json`
- Create: `d:\Game\KomorebiTower\vite.config.ts`
- Create: `d:\Game\KomorebiTower\vitest.config.ts`
- Create: `d:\Game\KomorebiTower\index.html`
- Create: `d:\Game\KomorebiTower\src\style.css`
- Create: `d:\Game\KomorebiTower\src\main.ts`
- Test: `d:\Game\KomorebiTower\tests\smoke.test.ts`

**Interfaces:**
- Produces: npm scripts (`dev`, `build`, `test`, `typecheck`), Tailwind v4/PostCSS or Vite CSS setup, strict TypeScript path `@core/*` → `src/core/*`.

- [ ] **Step 1: Initialize git & `.gitignore`**
  Exclude `node_modules/`, `dist/`, `.env`, `*.jks`, `*.keystore`, `*PRIVATE*`, `android/app/build/`, `builds/`.
- [ ] **Step 2: Write failing smoke test** in `tests/smoke.test.ts` asserting `expect(1 + 1).toBe(2)` and confirming `vitest` runs.
- [ ] **Step 3: Create `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/style.css`, minimal `src/main.ts`** and install dependencies (`pixi.js`, `typescript`, `vite`, `vitest`, `tailwindcss`, `@playwright/test`).
- [ ] **Step 4: Run `npm test` and `npm run typecheck`**
  Expected: `1 passed`, `0` TypeScript errors.
- [ ] **Step 5: Commit**
  `git add .gitignore package.json tsconfig.json vite.config.ts vitest.config.ts index.html src/ tests/ docs/ && git commit -m "chore: scaffold Komorebi Tower Vite + PixiJS v8 + Vitest workspace"`

---

### Task 2: Core Data Types & Static Game Catalog

**Files:**
- Create: `d:\Game\KomorebiTower\src\core\types.ts`
- Create: `d:\Game\KomorebiTower\src\core\catalog.ts`
- Test: `d:\Game\KomorebiTower\tests\core\catalog.test.ts`

**Interfaces:**
- Produces:
  - Types: `RoomType`, `RoomInstance`, `FloorData`, `ChibiProfile`, `ChibiAgent`, `ElevatorShaft`, `EscalatorLink`, `WeatherType`, `FacadeSkinId`, `GamePhase`, `ChatterEntry`, `DailySummary`, `SavePayloadV1`, `EngineSnapshot`.
  - Constants/Helpers: `ROOM_CATALOG: Record<RoomType, RoomDef>`, `TENANT_CANDIDATES: TenantTemplate[]`, `STAR_THRESHOLDS: StarMilestone[]`, `FACADE_SKINS: FacadeSkinDef[]`, `getStarUnlockRank(star: number): number`.

- [ ] **Step 1: Write failing test** in `tests/core/catalog.test.ts`:
  - Assert every `RoomType` (`lobby`, `elevator`, `cafe`, `apartment`, `office`, `minimarket`, `escalator`, `arcade`, `utility_b1`, `express_elevator`, `restaurant`, `penthouse`, `rooftop_solar`, `rooftop_garden`, `rooftop_sign`) has `widthSlots >= 1 && widthSlots <= 6`, `buildCost > 0`, and `levels.length === 3`.
  - Assert `TENANT_CANDIDATES` contains candidates for both `apartment` and `office` with non-empty `id`, `name`, `role`, `dailyRent > 0`.
- [ ] **Step 2: Run `npx vitest run tests/core/catalog.test.ts`**
  Expected: FAIL (`Cannot find module`).
- [ ] **Step 3: Implement `src/core/types.ts` and `src/core/catalog.ts`** matching spec Section 3.2 & 3.3 exact numbers (initial plot width `6`, initial money `25000`, initial power `10`, upgrade levels `1..3`).
- [ ] **Step 4: Run `npx vitest run tests/core/catalog.test.ts`**
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/core/types.ts src/core/catalog.ts tests/core/catalog.test.ts && git commit -m "feat(core): add types and static room/tenant catalog"`

---

### Task 3: TowerGrid, Power Budget, Synergies & Critical Guards

**Files:**
- Create: `d:\Game\KomorebiTower\src\core\TowerGrid.ts`
- Test: `d:\Game\KomorebiTower\tests\core\TowerGrid.test.ts`

**Interfaces:**
- Consumes: `ROOM_CATALOG`, `RoomType`, `RoomInstance`, `FloorData` from `src/core/types.ts` & `catalog.ts`.
- Produces:
  - `class TowerGrid`:
    - `getPlotWidth(): number`
    - `expandPlot(newWidth: 8 | 10, starRating: number): ActionResult`
    - `buildFloor(floorIndex: number, starRating: number): ActionResult` (supports `-1` for `B1` at `★2`, `1` for `1F`, `n` if `n - 1` exists)
    - `placeRoom(floorIndex: number, startSlot: number, type: RoomType, starRating: number): ActionResult<{ room: RoomInstance }>`
    - `upgradeRoom(roomId: string): ActionResult<{ room: RoomInstance }>`
    - `demolishRoom(roomId: string): ActionResult<{ refund: number }>`
    - `getPowerStats(): { used: number; capacity: number }`
    - `computeSynergyBonus(): { rentBonus: number; cafeMorningMultiplier: number; noisePenaltyCount: number; starBonus: number }`
    - `getRooftopFloor(): number`

- [ ] **Step 1: Write failing tests** in `tests/core/TowerGrid.test.ts`:
  - `test_empty_plot_starts_with_width_6_and_10_power`
  - `test_rejects_upper_floor_before_ground_floor_and_rejects_b1_before_star_2`
  - `test_blocks_placement_when_power_exceeded` *(Review Focus #2)*
  - `test_blocks_demolish_of_lobby_or_last_elevator_when_upper_floors_exist` *(Review Focus #1)*
  - `test_calculates_morning_fuel_work_life_balance_and_arcade_noise_penalty`
  - `test_demolish_returns_50_percent_refund`
- [ ] **Step 2: Run `npx vitest run tests/core/TowerGrid.test.ts`**
  Expected: FAIL.
- [ ] **Step 3: Implement `TowerGrid`** enforcing slot collision checks, `B1` utility restriction, rooftop-only placement on `getRooftopFloor()`, power cap, synergy checks, and 50% refund on demolish.
- [ ] **Step 4: Run `npx vitest run tests/core/TowerGrid.test.ts`**
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/core/TowerGrid.ts tests/core/TowerGrid.test.ts && git commit -m "feat(core): implement TowerGrid, power budget, synergies, and demolish guards"`

---

### Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System

**Files:**
- Create: `d:\Game\KomorebiTower\src\core\EscalatorSystem.ts`
- Create: `d:\Game\KomorebiTower\src\core\ElevatorSystem.ts`
- Test: `d:\Game\KomorebiTower\tests\core\VerticalLogistics.test.ts`

**Interfaces:**
- Consumes: `TowerGrid` room placements (`elevator`, `express_elevator`, `escalator`).
- Produces:
  - `EscalatorSystem.findEscalatorPath(grid: TowerGrid, fromFloor: number, toFloor: number): number[] | null` (only chains consecutive floors within `1..3` connected by `escalator` rooms)
  - `class ElevatorSystem`:
    - `requestRide(chibiId: string, fromFloor: number, toFloor: number, shaftId?: string): string | null`
    - `step(dtSec: number, grid: TowerGrid): ElevatorStepEvents` (handles cab movement, door open/close dwell `0.8s`, board up to `capacity` `4/6/8`, alight passengers, wait-time LED status `green <5s`, `yellow 5..12s`, `red >12s`)
    - `getShafts(): ElevatorShaft[]`
    - `getQueueStatusForFloor(shaftId: string, floor: number): 'green' | 'yellow' | 'red'`

- [ ] **Step 1: Write failing tests** in `tests/core/VerticalLogistics.test.ts`:
  - `test_escalator_connects_1f_to_3f_and_skips_elevator`
  - `test_elevator_scan_serves_12_waiting_chibis_across_5_floors_without_deadlock` *(Review Focus #3)*
  - `test_elevator_respects_cab_capacity_and_express_stops`
  - `test_queue_wait_over_12s_triggers_red_status`
- [ ] **Step 2: Run `npx vitest run tests/core/VerticalLogistics.test.ts`**
  Expected: FAIL.
- [ ] **Step 3: Implement `EscalatorSystem.ts` and `ElevatorSystem.ts`**.
- [ ] **Step 4: Run `npx vitest run tests/core/VerticalLogistics.test.ts`**
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/core/EscalatorSystem.ts src/core/ElevatorSystem.ts tests/core/VerticalLogistics.test.ts && git commit -m "feat(core): add elevator SCAN dispatcher and 1F-3F escalator routing"`

---

### Task 5: Chibi Agent AI, Traits, Mood & Chatter

**Files:**
- Create: `d:\Game\KomorebiTower\src\core\ChibiAgentSystem.ts`
- Test: `d:\Game\KomorebiTower\tests\core\ChibiAgentSystem.test.ts`

**Interfaces:**
- Consumes: `TowerGrid`, `ElevatorSystem`, `EscalatorSystem`, `GamePhase`, `WeatherType`.
- Produces:
  - `class ChibiAgentSystem`:
    - `spawnStreetVisitor(grid: TowerGrid, phase: GamePhase, weather: WeatherType): ChibiAgent | null`
    - `syncTenants(grid: TowerGrid): void`
    - `step(dtSec: number, grid: TowerGrid, elevator: ElevatorSystem, phase: GamePhase, weather: WeatherType): { instantIncome: number; chatter: ChatterEntry[]; almanacMet: string[] }`
    - `getAgents(): ChibiAgent[]`

- [ ] **Step 1: Write failing tests** in `tests/core/ChibiAgentSystem.test.ts`:
  - `test_chibi_chooses_escalator_for_1f_to_2f_and_elevator_for_1f_to_4f`
  - `test_rainy_weather_boosts_cafe_visit_probability_by_30_percent`
  - `test_red_elevator_wait_reduces_mood_and_emits_complaint_chatter`
  - `test_cafe_purchase_emits_instant_income_and_almanac_unlock`
- [ ] **Step 2: Run `npx vitest run tests/core/ChibiAgentSystem.test.ts`**
  Expected: FAIL.
- [ ] **Step 3: Implement `ChibiAgentSystem.ts`**.
- [ ] **Step 4: Run `npx vitest run tests/core/ChibiAgentSystem.test.ts`**
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/core/ChibiAgentSystem.ts tests/core/ChibiAgentSystem.test.ts && git commit -m "feat(core): implement ChibiAgentSystem routing, mood, weather boost, and chatter"`

---

### Task 6: Day Cycle Economy (`06:00–24:00`), Tenant Renting, Mini-Events, Prestige & GameEngine

**Files:**
- Create: `d:\Game\KomorebiTower\src\core\DayCycleEconomy.ts`
- Create: `d:\Game\KomorebiTower\src\core\GameEngine.ts`
- Test: `d:\Game\KomorebiTower\tests\core\GameEngine.test.ts`

**Interfaces:**
- Consumes: `TowerGrid`, `ElevatorSystem`, `ChibiAgentSystem`, `catalog.ts`.
- Produces:
  - `class DayCycleEconomy`: `advanceClock(dtSec, speed)`, `rollWeather(day)`, `closeDay(grid, moodAvg, instantSalesToday): DailySummary`, `claimCityGrant(): ActionResult`.
  - `class GameEngine`:
    - `startNewGame(districtId?: string): void`
    - `loadSnapshot(save: SavePayloadV1): void`
    - `exportSave(): SavePayloadV1`
    - `tick(dtSec: number): EngineSnapshot`
    - `setSpeed(speed: 0 | 1 | 2): void`
    - `buildFloor(floorIndex: number): ActionResult`
    - `placeRoom(floorIndex: number, startSlot: number, type: RoomType): ActionResult`
    - `upgradeRoom(roomId: string): ActionResult`
    - `demolishRoom(roomId: string): ActionResult`
    - `rentRoomToCandidate(roomId: string, candidateId: string): ActionResult`
    - `resolveMiniEvent(eventId: string): ActionResult`
    - `setAutoRent(enabled: boolean): void`
    - `applyRewardedBonusOnSummary(): ActionResult` *(2x daily contract bonus when user opts in)*
    - `setFacadeSkin(skinId: FacadeSkinId): ActionResult`
    - `startPrestigeDistrict(districtId: string): ActionResult` *(requires `★ >= 5`, preserves Almanac & unlocked skins)*

- [ ] **Step 1: Write failing tests** in `tests/core/GameEngine.test.ts`:
  - `test_day_1_advances_from_0600_to_2400_in_75s_at_1x_and_emits_daily_summary`
  - `test_for_rent_room_requires_candidate_selection_and_pays_rent_at_close_day`
  - `test_negative_balance_at_close_day_activates_city_grant_anti_soft_lock` *(Review Focus #4)*
  - `test_milestones_unlock_facade_skins_and_star_5_unlocks_prestige_keeping_almanac`
  - `test_mini_event_repair_clears_incident_and_restores_room_efficiency`
- [ ] **Step 2: Run `npx vitest run tests/core/GameEngine.test.ts`**
  Expected: FAIL.
- [ ] **Step 3: Implement `DayCycleEconomy.ts` and `GameEngine.ts`**.
- [ ] **Step 4: Run `npx vitest run tests/core/GameEngine.test.ts`**
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/core/DayCycleEconomy.ts src/core/GameEngine.ts tests/core/GameEngine.test.ts && git commit -m "feat(core): add DayCycleEconomy, GameEngine, tenant renting, anti-soft-lock, and prestige"`

---

### Task 7: Save System & Cross-Device JSON Portability

**Files:**
- Create: `d:\Game\KomorebiTower\src\platform\SaveStorage.ts`
- Test: `d:\Game\KomorebiTower\tests\platform\SaveStorage.test.ts`

**Interfaces:**
- Consumes: `SavePayloadV1` from `src/core/types.ts`.
- Produces:
  - `parseAndMigrateSave(rawJson: string): { ok: true; payload: SavePayloadV1 } | { ok: false; error: string }`
  - `class SaveStorage`: `saveLocal(payload: SavePayloadV1): Promise<void>`, `loadLocal(): Promise<SavePayloadV1 | null>`, `exportJsonString(payload: SavePayloadV1): string`, `importJsonString(raw: string): Promise<ActionResult<SavePayloadV1>>` (uses Capacitor Preferences/Filesystem when native Android, LocalStorage/IndexedDB on Web/PC).

- [ ] **Step 1: Write failing tests** in `tests/platform/SaveStorage.test.ts`:
  - `test_roundtrip_export_and_import_preserves_day_rooms_almanac_and_money`
  - `test_malformed_json_returns_error_without_overwriting_active_save` *(Review Focus #5)*
  - `test_migrates_save_missing_optional_chatter_or_weather_fields`
- [ ] **Step 2: Run `npx vitest run tests/platform/SaveStorage.test.ts`**
  Expected: FAIL.
- [ ] **Step 3: Implement `src/platform/SaveStorage.ts`**.
- [ ] **Step 4: Run `npx vitest run tests/platform/SaveStorage.test.ts`**
  Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/platform/SaveStorage.ts tests/platform/SaveStorage.test.ts && git commit -m "feat(platform): add schema-versioned SaveStorage and JSON portability"`

---

### Task 8: PixiJS v8 Side-View Renderer, Modular Chibi, Weather VFX & Postcard Capture

**Files:**
- Create: `d:\Game\KomorebiTower\src\render\StageManager.ts`
- Create: `d:\Game\KomorebiTower\src\render\SkyBackdrop.ts`
- Create: `d:\Game\KomorebiTower\src\render\TowerRenderer.ts`
- Create: `d:\Game\KomorebiTower\src\render\ElevatorRenderer.ts`
- Create: `d:\Game\KomorebiTower\src\render\ChibiRenderer.ts`
- Create: `d:\Game\KomorebiTower\src\render\FxPool.ts`

**Interfaces:**
- Consumes: `EngineSnapshot` from `src/core/GameEngine.ts`.
- Produces:
  - `StageManager.init(container: HTMLElement): Promise<void>` (PixiJS v8 `new Application()` + `await app.init({ resizeTo: window, antialias: true })`, touch pinch/pan + mouse drag/wheel zoom, `focusFloor(floorIndex)`, `capturePostcardPng(): Promise<string>` hiding transient indicators & extracting crisp canvas image).
  - Clean `destroy()` on removed rooms/floors; pooled `FxPool` for floating `+¥`, rain streaks, sakura petals, and scaffolding dust.

- [ ] **Step 1: Implement `StageManager.ts` and `SkyBackdrop.ts`** (4-phase anime sky gradient, clouds, night stars, rain/sakura particle weather).
- [ ] **Step 2: Implement `TowerRenderer.ts` and `ElevatorRenderer.ts`** (empty Day 1 plot with glowing blueprint prompt, rooms Lv.1–Lv.3 visual interior tiers, facade skin palettes `cozy_brick`/`sakura_modern`/`shibuya_neon`, `B1` utility, rooftop sign/garden/solar, glass elevator shaft + H/K/M LEDs + `eventMode = 'static'` click handlers).
- [ ] **Step 3: Implement `ChibiRenderer.ts` and `FxPool.ts`** (2-head modular chibi characters with walk bob, squash-and-stretch, destination/mood speech bubbles `3F`/`☕`/`💢`).
- [ ] **Step 4: Run `npm run typecheck` and `npm run build` + PixiJS headless smoke check** verifying `renderer.name`, `tickerRunning: true`, non-zero canvas size, and `0` console/page errors.
- [ ] **Step 5: Commit**
  `git add src/render/ && git commit -m "feat(render): implement PixiJS v8 side-view tower, elevator, modular chibi, and weather renderer"`

---

### Task 9: Audio Manager & Local Offline BGM/SFX Assets

**Files:**
- Create: `d:\Game\KomorebiTower\src\platform\AudioManager.ts`
- Create: `d:\Game\KomorebiTower\public\assets\audio\` (generated/bundled local WAV/OGG via `D:\Tools\bfxr2` / procedural WebAudio synthesizer fallback so 0 external fetches are needed)

**Interfaces:**
- Consumes: game events (`coin`, `build`, `upgrade`, `elevator_ding`, `star_up`, `phase_change`).
- Produces: `AudioManager` with separate `bgmVolume` and `sfxVolume` buses, pitch-varied SFX, and smooth Day/Night music crossfade.

- [ ] **Step 1: Generate/bundle lightweight offline SFX (`elevator_ding`, `coin`, `build_thud`, `upgrade_chime`, `ui_tap`) and cozy Day/Night loop tracks** in `public/assets/audio/`.
- [ ] **Step 2: Implement `src/platform/AudioManager.ts`** unlocking cleanly on first user gesture (Android WebView & Desktop compliant).
- [ ] **Step 3: Run `npm run typecheck` and `npm run build`**.
- [ ] **Step 4: Commit**
  `git add src/platform/AudioManager.ts public/assets/audio/ && git commit -m "feat(audio): add dual-bus AudioManager and offline BGM/SFX"`

---

### Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals

**Files:**
- Create: `d:\Game\KomorebiTower\src\ui\i18n.ts`
- Create: `d:\Game\KomorebiTower\src\ui\TitleScreen.ts`
- Create: `d:\Game\KomorebiTower\src\ui\HudBar.ts`
- Create: `d:\Game\KomorebiTower\src\ui\BuildDock.ts`
- Create: `d:\Game\KomorebiTower\src\ui\TenantModal.ts`
- Create: `d:\Game\KomorebiTower\src\ui\DailySummaryModal.ts`
- Create: `d:\Game\KomorebiTower\src\ui\TutorialOverlay.ts`
- Create: `d:\Game\KomorebiTower\src\ui\AlmanacModal.ts`
- Create: `d:\Game\KomorebiTower\src\ui\ChatterFeed.ts`
- Create: `d:\Game\KomorebiTower\src\ui\PostcardModal.ts`
- Create: `d:\Game\KomorebiTower\src\ui\PrestigeModal.ts`
- Create: `d:\Game\KomorebiTower\src\ui\SettingsSaveModal.ts`
- Create: `d:\Game\KomorebiTower\src\platform\PlatformBridge.ts`
- Modify: `d:\Game\KomorebiTower\src\main.ts`

**Interfaces:**
- Consumes: `GameEngine`, `StageManager`, `SaveStorage`, `AudioManager`.
- Produces: Complete playable game from Title Screen → Day 1 Empty Plot Tutorial → Multi-floor Renting & Elevator Management → 24:00 Summary → Almanac / Chatter / Postcard / Facade Skins / Prestige ★5.

- [ ] **Step 1: Implement `i18n.ts` (`id` + `en`) & `PlatformBridge.ts`** (Android Back confirmation hook, optional Rewarded Ad hook disabled on PC, `env(safe-area-inset-*)` helpers).
- [ ] **Step 2: Implement `TitleScreen.ts`, `HudBar.ts`, `BuildDock.ts`, `TutorialOverlay.ts`** (responsive Landscape & Portrait layouts, `>=44px` hit targets, keyboard shortcuts `Space`, `1`, `2`, `B`, `F11`).
- [ ] **Step 3: Implement `TenantModal.ts`, `DailySummaryModal.ts`, `ChatterFeed.ts`, `AlmanacModal.ts`, `PostcardModal.ts`, `PrestigeModal.ts`, `SettingsSaveModal.ts`** and wire everything in `src/main.ts`.
- [ ] **Step 4: Run `npm test && npm run typecheck && npm run build`**
  Expected: All unit tests pass, clean TypeScript & Vite production bundle.
- [ ] **Step 5: Commit**
  `git add src/ui/ src/platform/PlatformBridge.ts src/main.ts && git commit -m "feat(ui): build adaptive Portrait/Landscape anime UI, i18n, tutorial, and modals"`

---

### Task 11: Playwright Multi-Viewport QA & `unslop-anything` Audit

**Files:**
- Create: `d:\Game\KomorebiTower\tests\e2e\ui_layout.spec.ts`

- [ ] **Step 1: Write Playwright QA suite** verifying Title Screen → Start New Game → Build Lobby/Lift + Cafe → Rent Apartment → Open Almanac/Chatter/Settings across **3 viewports**:
  - Mobile Portrait (`390x844`)
  - Mobile Landscape (`844x390`)
  - Desktop PC (`1280x720`)
  Asserting `0` page/console errors, `0` overlapping HUD buttons, `0` clipped non-scroll modals, and active PixiJS WebGL canvas.
- [ ] **Step 2: Run Playwright QA suite & `npx unslop-anything detect src/`** and fix any layout/slop issues found.
- [ ] **Step 3: Commit**
  `git add tests/e2e/ && git commit -m "test(qa): verify multi-viewport Portrait/Landscape/PC UI and PixiJS smoke"`

---

### Task 12: Play Store (Capacitor Android) + PC Desktop Build, GitHub & Build Hub Sync

**Files:**
- Create: `d:\Game\KomorebiTower\capacitor.config.ts`
- Create: `d:\Game\KomorebiTower\desktop\` (Tauri/Electron wrapper for `.exe`)

- [ ] **Step 1: Initialize Capacitor Android (`com.aelyra.komorebitower`)** with latest targetSdk, offline bundle, Android Back button plugin, and build `.apk` (+ release `.aab` config).
- [ ] **Step 2: Package Windows PC standalone build (`.exe`)** with `0` ad hooks and `F11` fullscreen support.
- [ ] **Step 3: Run final verification (`npm test && npm run typecheck && npm run build` + Playwright QA + `graphify update .`)**.
- [ ] **Step 4: Push to GitHub (`ensure_github_repo`) & sync `komorebi-tower` steps + upload build via `aelyra-hub` (`record_blueprint_work`, `complete_step_and_sync`, `publish_build`)**.
