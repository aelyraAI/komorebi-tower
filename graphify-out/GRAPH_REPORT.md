# Graph Report - KomorebiTower  (2026-12-15)

## Corpus Check
- 62 files · ~178,612 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 19 file(s) not represented in the graph (top: .xml 10, (none) 3, .properties 2)

## Summary
- 677 nodes · 1645 edges · 37 communities (22 shown, 15 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 146 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- ModalStack
- TowerGrid
- types.ts
- bootstrap
- EngineSnapshot
- AudioManager
- Komorebi Tower — Visual Game Design Document (`DESIGN.md`)
- SaveStorage.ts
- SkyBackdrop
- compilerOptions
- package.json
- BuildDock.ts
- ExampleInstrumentedTest.java
- devDependencies
- scripts
- ui_layout.spec.ts
- Draft Penataan Skill & Tool — Komorebi Tower
- FxPool
- build
- main.cjs
- dependencies
- MainActivity.java
- capacitor.config.ts
- i18n.ts
- t
- HudBar
- DailySummary
- main.ts
- ChatterFeed
- .render

## God Nodes (most connected - your core abstractions)
1. `bootstrap()` - 82 edges
2. `TowerGrid` - 51 edges
3. `GameEngine` - 40 edges
4. `EngineSnapshot` - 40 edges
5. `AudioManager` - 29 edges
6. `ModalStack` - 28 edges
7. `ElevatorSystem` - 27 edges
8. `t()` - 27 edges
9. `RoomType` - 23 edges
10. `ActionResult` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Task 7: Save System & Cross-Device JSON Portability` --references--> `SavePayloadV1`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/types.ts
- `Task 9: Audio Manager & Local Offline BGM/SFX Assets` --references--> `AudioManager`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/platform/AudioManager.ts
- `Task 5: Chibi Agent AI, Traits, Mood & Chatter` --references--> `EscalatorSystem`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/EscalatorSystem.ts
- `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System` --references--> `TowerGrid`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/TowerGrid.ts
- `Task 2: Core Data Types & Static Game Catalog` --references--> `RoomType`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/types.ts

## Import Cycles
- None detected.

## Communities (37 total, 15 thin omitted)

### Community 0 - "ModalStack"
Cohesion: 0.16
Nodes (4): ModalStack, PrestigeModal, PrestigeModalCallbacks, SettingsSaveModal

### Community 1 - "TowerGrid"
Cohesion: 0.07
Nodes (23): Review Focus, Task 11: Playwright Multi-Viewport QA & `unslop-anything` Audit, Task 12: Play Store (Capacitor Android) + PC Desktop Build, GitHub & Build Hub Sync, Task 1: Project Scaffold, Git Repo, Tailwind & Vitest Setup, Task 2: Core Data Types & Static Game Catalog, Task 3: TowerGrid, Power Budget, Synergies & Critical Guards, Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System, Task 5: Chibi Agent AI, Traits, Mood & Chatter (+15 more)

### Community 2 - "types.ts"
Cohesion: 0.09
Nodes (42): vitest, B1_BUILD_COST, CITY_GRANT_AMOUNT, CITY_GRANT_COOLDOWN_DAYS, DAY_END_MINUTE, DAY_REAL_SECONDS_1X, DAY_START_MINUTE, EXPAND_10_COST (+34 more)

### Community 3 - "bootstrap"
Cohesion: 0.08
Nodes (10): Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals, GameEngine, ActionResult, MiniEvent, SavePayloadV1, bootstrap(), SaveStorage, StorageBackend (+2 more)

### Community 4 - "EngineSnapshot"
Cohesion: 0.09
Nodes (20): pixi.js, EngineSnapshot, ChibiRenderer, ChibiVisual, parseHexColor(), ElevatorRenderer, STATUS_COLOR, FloatingTextSlot (+12 more)

### Community 5 - "AudioManager"
Cohesion: 0.06
Nodes (12): AudioManager, BGM_FILES, BgmMode, SFX_FILES, SfxName, sliderToGain(), CapacitorAppPlugin, CapacitorLike (+4 more)

### Community 6 - "Komorebi Tower — Visual Game Design Document (`DESIGN.md`)"
Cohesion: 0.04
Nodes (46): 0. Ringkasan Identitas & Peta Fitur, 1. Peta Arsitektur & Aliran Data (`src/core` ↔ `src/render` ↔ `src/ui`), 2.1 Konsep Visual Title Screen, 2.2 Konsep Visual Day 1: Tanah Kosong & Tutorial 4 Langkah, 2. Visual Fitur 1: UI Awal Game (Title Screen → Tanah Kosong Day 1), 3.1 Konsep Visual Gameplay Inti Side-View, 3.2 Struktur Grid Gedung (`B1` – `1F..NF` – `Rooftop`), 3.3 Tata Letak UI Adaptif: Landscape (PC/HP) vs Portrait (HP Satu Tangan) (+38 more)

### Community 7 - "SaveStorage.ts"
Cohesion: 0.12
Nodes (16): BrowserAndCapacitorBackend, CapacitorPreferencesLike, cloneJson(), CURRENT_SAVE_SCHEMA_VERSION, isPlainObject(), parseAndMigrateSave(), sanitizeAlmanac(), sanitizeElevators() (+8 more)

### Community 8 - "SkyBackdrop"
Cohesion: 0.14
Nodes (9): CloudItem, lerpColor(), lerpNumber(), PHASE_PALETTES, RainDrop, SakuraPetal, SkyBackdrop, SkyPalette (+1 more)

### Community 9 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, lib, module, moduleDetection, moduleResolution (+11 more)

### Community 10 - "package.json"
Cohesion: 0.12
Nodes (15): main, name, private, type, version, @capacitor/android, @capacitor/app, @capacitor/core (+7 more)

### Community 11 - "BuildDock.ts"
Cohesion: 0.15
Nodes (9): getStarUnlockRank(), RoomCategory, BuildDock, BuildDockCallbacks, CategoryFilter, ROOM_ICONS, ROOM_ORDER, formatFloorLabel() (+1 more)

### Community 13 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, @capacitor/android, @capacitor/cli, electron, electron-builder, @playwright/test, tailwindcss, @tailwindcss/vite (+4 more)

### Community 14 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:aab, build:apk, build:apk:release, cap:sync, desktop:pack, dev (+4 more)

### Community 16 - "Draft Penataan Skill & Tool — Komorebi Tower"
Cohesion: 0.20
Nodes (9): 1. Skill Perencanaan, Metodologi & Dokumentasi (`concept-design`), 2. Skill Rendering 2D, Animasi Chibi & Shader (`2d-pixel`, `materials-vfx`), 3. Skill Simulasi Gedung, Lift, AI Chibi & Gameplay (`gameplay-ai`), 4. Skill UI/UX Adaptif Portrait & Landscape (`ui-ux`), 5. Skill & Tool Audio (`audio-music`), 6. Skill Save System & Portabilitas (`networking-backend`), 7. Skill TDD, QA, Optimasi & Rilis Play Store + PC (`qa-release`), 8. Ringkasan Item dari 211 Katalog yang **Tidak Dipakai** (Hasil Seleksi) (+1 more)

### Community 18 - "build"
Cohesion: 0.25
Nodes (8): build, appId, directories, files, productName, win, output, target

### Community 19 - "main.cjs"
Cohesion: 0.29
Nodes (3): { app, BrowserWindow }, path, electron

### Community 20 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, @capacitor/app, @capacitor/core, @capacitor/preferences, pixi.js

### Community 30 - "i18n.ts"
Cohesion: 0.16
Nodes (15): LanguageCode, LocalizedText, HudBarCallbacks, PHASE_ICON, WEATHER_ICON, DICTIONARY, formatClock(), getLang() (+7 more)

### Community 31 - "t"
Cohesion: 0.24
Nodes (7): FacadeSkinId, AlmanacModal, AlmanacModalCallbacks, renderChibiPortraitSvg(), t(), TenantModalCallbacks, TutorialOverlayCallbacks

### Community 33 - "DailySummary"
Cohesion: 0.33
Nodes (3): DailySummary, DailySummaryModal, DailySummaryModalCallbacks

### Community 34 - "main.ts"
Cohesion: 0.27
Nodes (3): ModalEntry, PostcardModal, PostcardModalCallbacks

## Knowledge Gaps
- **155 isolated node(s):** `config`, `{ app, BrowserWindow }`, `path`, `name`, `version` (+150 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 211 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Review Focus` connect `TowerGrid` to `FxPool`, `bootstrap`, `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)`, `SaveStorage.ts`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **Why does `Komorebi Tower Implementation Plan` connect `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)` to `TowerGrid`?**
  _High betweenness centrality (0.121) - this node is a cross-community bridge._
- **Why does `bootstrap()` connect `bootstrap` to `HudBar`, `DailySummary`, `main.ts`, `ChatterFeed`, `EngineSnapshot`, `AudioManager`, `ModalStack`, `.render`, `BuildDock.ts`, `t`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **Are the 63 inferred relationships involving `bootstrap()` (e.g. with `.applyRewardedBonusOnSummary()` and `.buildFloor()`) actually correct?**
  _`bootstrap()` has 63 INFERRED edges - model-reasoned connections that need verification._
- **Are the 4 inferred relationships involving `TowerGrid` (e.g. with `Task 3: TowerGrid, Power Budget, Synergies & Critical Guards` and `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System`) actually correct?**
  _`TowerGrid` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `EngineSnapshot` (e.g. with `Task 2: Core Data Types & Static Game Catalog` and `Task 8: PixiJS v8 Side-View Renderer, Modular Chibi, Weather VFX & Postcard Capture`) actually correct?**
  _`EngineSnapshot` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `AudioManager` (e.g. with `Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals` and `Task 9: Audio Manager & Local Offline BGM/SFX Assets`) actually correct?**
  _`AudioManager` has 2 INFERRED edges - model-reasoned connections that need verification._