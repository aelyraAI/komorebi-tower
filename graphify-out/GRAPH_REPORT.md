# Graph Report - KomorebiTower  (2026-12-16)

## Corpus Check
- 70 files · ~200,153 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: .xml 10, (none) 3, .properties 2)

## Summary
- 805 nodes · 2050 edges · 43 communities (28 shown, 15 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 159 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- ModalStack
- TowerRenderer.ts
- types.ts
- bootstrap
- StageManager
- PlatformBridge
- Komorebi Tower — Visual Game Design Document (`DESIGN.md`)
- SaveStorage.ts
- SkyBackdrop
- compilerOptions
- package.json
- Komorebi Tower — Master Draft 28 Karakter Utama & NPC
- ExampleInstrumentedTest.java
- devDependencies
- scripts
- ui_layout.spec.ts
- Draft Penataan Skill & Tool — Komorebi Tower
- TowerGrid
- build
- main.cjs
- dependencies
- MainActivity.java
- capacitor.config.ts
- TowerRenderer
- TenantModal.ts
- StageManager.ts
- t
- DailySummary
- LivingWorldProps
- HudBar.ts
- i18n.ts
- EngineSnapshot
- FxPool
- ChibiRenderer
- ThreeToonKit
- ElevatorRenderer.ts

## God Nodes (most connected - your core abstractions)
1. `bootstrap()` - 86 edges
2. `TowerGrid` - 52 edges
3. `EngineSnapshot` - 46 edges
4. `GameEngine` - 41 edges
5. `StageManager` - 39 edges
6. `ModalStack` - 31 edges
7. `AudioManager` - 29 edges
8. `t()` - 29 edges
9. `ElevatorSystem` - 28 edges
10. `ThreeToonKit` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Task 9: Audio Manager & Local Offline BGM/SFX Assets` --references--> `AudioManager`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/platform/AudioManager.ts
- `Task 5: Chibi Agent AI, Traits, Mood & Chatter` --references--> `EscalatorSystem`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/EscalatorSystem.ts
- `Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals` --references--> `GameEngine`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/GameEngine.ts
- `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System` --references--> `TowerGrid`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/TowerGrid.ts
- `Task 2: Core Data Types & Static Game Catalog` --references--> `RoomType`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/types.ts

## Import Cycles
- None detected.

## Communities (43 total, 15 thin omitted)

### Community 0 - "ModalStack"
Cohesion: 0.15
Nodes (4): AlmanacModal, ModalStack, PostcardModal, PostcardModalCallbacks

### Community 1 - "TowerRenderer.ts"
Cohesion: 0.19
Nodes (16): ChibiParts, UMBRELLA_PALETTE, ShaftVisual, createSpring(), dampAngle(), dampValue(), sampleWindField(), SpringState (+8 more)

### Community 2 - "types.ts"
Cohesion: 0.06
Nodes (51): vitest, ALL_CHARACTER_PROFILES, B1_BUILD_COST, CITY_GRANT_AMOUNT, CITY_GRANT_COOLDOWN_DAYS, DAY_END_MINUTE, DAY_REAL_SECONDS_1X, DAY_START_MINUTE (+43 more)

### Community 3 - "bootstrap"
Cohesion: 0.05
Nodes (15): GameEngine, ActionResult, AlmanacEntry, FacadeSkinId, MiniEvent, bootstrap(), AudioManager, BGM_FILES (+7 more)

### Community 4 - "StageManager"
Cohesion: 0.14
Nodes (3): buildTitleDemoSnapshot(), StageManager, TowerRendererCallbacks

### Community 5 - "PlatformBridge"
Cohesion: 0.12
Nodes (6): CapacitorAppPlugin, CapacitorLike, detectRuntimePlatform(), PlatformBridge, PlatformEnvironment, RuntimePlatform

### Community 6 - "Komorebi Tower — Visual Game Design Document (`DESIGN.md`)"
Cohesion: 0.04
Nodes (46): 0. Ringkasan Identitas & Peta Fitur, 1. Peta Arsitektur & Aliran Data (`src/core` ↔ `src/render` ↔ `src/ui`), 2.1 Konsep Visual Title Screen, 2.2 Konsep Visual Day 1: Tanah Kosong & Tutorial 4 Langkah, 2. Visual Fitur 1: UI Awal Game (Title Screen → Tanah Kosong Day 1), 3.1 Konsep Visual Gameplay Inti Side-View, 3.2 Struktur Grid Gedung (`B1` – `1F..NF` – `Rooftop`), 3.3 Tata Letak UI Adaptif: Landscape (PC/HP) vs Portrait (HP Satu Tangan) (+38 more)

### Community 7 - "SaveStorage.ts"
Cohesion: 0.07
Nodes (22): Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals, Task 7: Save System & Cross-Device JSON Portability, SavePayloadV1, BrowserAndCapacitorBackend, CapacitorPreferencesLike, cloneJson(), CURRENT_SAVE_SCHEMA_VERSION, isPlainObject() (+14 more)

### Community 9 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, lib, module, moduleDetection, moduleResolution (+11 more)

### Community 10 - "package.json"
Cohesion: 0.12
Nodes (16): main, name, private, type, version, @capacitor/android, @capacitor/app, @capacitor/core (+8 more)

### Community 11 - "Komorebi Tower — Master Draft 28 Karakter Utama & NPC"
Cohesion: 0.29
Nodes (6): A. Karakter Utama (`2 Karakter`), B. NPC Penghuni Apartemen & Penthouse (`12 NPC`), C. NPC Pemimpin Kantor & Profesional (`5 NPC`), D. NPC Pengunjung Jalanan & Staf Layanan (`9 NPC`), Komorebi Tower — Master Draft 28 Karakter Utama & NPC, Ringkasan Total Cast (`28 Karakter Unik`)

### Community 13 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, @capacitor/android, @capacitor/cli, electron, electron-builder, @playwright/test, tailwindcss, @tailwindcss/vite (+5 more)

### Community 14 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, build:aab, build:apk, build:apk:release, cap:sync, desktop:pack, dev (+4 more)

### Community 16 - "Draft Penataan Skill & Tool — Komorebi Tower"
Cohesion: 0.20
Nodes (9): 1. Skill Perencanaan, Metodologi & Dokumentasi (`concept-design`), 2. Skill Rendering 2D, Animasi Chibi & Shader (`2d-pixel`, `materials-vfx`), 3. Skill Simulasi Gedung, Lift, AI Chibi & Gameplay (`gameplay-ai`), 4. Skill UI/UX Adaptif Portrait & Landscape (`ui-ux`), 5. Skill & Tool Audio (`audio-music`), 6. Skill Save System & Portabilitas (`networking-backend`), 7. Skill TDD, QA, Optimasi & Rilis Play Store + PC (`qa-release`), 8. Ringkasan Item dari 211 Katalog yang **Tidak Dipakai** (Hasil Seleksi) (+1 more)

### Community 17 - "TowerGrid"
Cohesion: 0.07
Nodes (26): Review Focus, Task 11: Playwright Multi-Viewport QA & `unslop-anything` Audit, Task 12: Play Store (Capacitor Android) + PC Desktop Build, GitHub & Build Hub Sync, Task 1: Project Scaffold, Git Repo, Tailwind & Vitest Setup, Task 2: Core Data Types & Static Game Catalog, Task 3: TowerGrid, Power Budget, Synergies & Critical Guards, Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System, Task 5: Chibi Agent AI, Traits, Mood & Chatter (+18 more)

### Community 18 - "build"
Cohesion: 0.25
Nodes (8): build, appId, directories, files, productName, win, output, target

### Community 19 - "main.cjs"
Cohesion: 0.40
Nodes (3): { app, BrowserWindow }, path, electron

### Community 20 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, @capacitor/app, @capacitor/core, @capacitor/preferences, three

### Community 30 - "TowerRenderer"
Cohesion: 0.21
Nodes (4): drawBadgeCanvas(), floorTo3dBottomY(), floorTo3dCenterY(), TowerRenderer

### Community 31 - "TenantModal.ts"
Cohesion: 0.21
Nodes (8): getCharacterProfileById(), ChibiInspectorCallbacks, ChibiInspectorModal, renderChibiPortraitSvg(), formatFloorLabel(), localize(), ModalEntry, TenantModalCallbacks

### Community 32 - "StageManager.ts"
Cohesion: 0.12
Nodes (21): three, CoinStarSlot, FloatingTextSlot, ParticleSlot, FireflyActor, RippleSlot, SakuraPetalState, SwallowActor (+13 more)

### Community 33 - "t"
Cohesion: 0.29
Nodes (3): BuildDock, formatYen(), t()

### Community 34 - "DailySummary"
Cohesion: 0.33
Nodes (3): DailySummary, DailySummaryModal, DailySummaryModalCallbacks

### Community 36 - "HudBar.ts"
Cohesion: 0.16
Nodes (6): HudBar, HudBarCallbacks, PHASE_ICON, WEATHER_ICON, formatClock(), onLangChange()

### Community 37 - "i18n.ts"
Cohesion: 0.21
Nodes (9): LanguageCode, DICTIONARY, getLang(), listeners, setLang(), TranslationKey, SettingsSaveModal, SettingsSaveModalCallbacks (+1 more)

### Community 38 - "EngineSnapshot"
Cohesion: 0.21
Nodes (5): EngineSnapshot, PrestigeModal, PrestigeModalCallbacks, TenantModal, TutorialOverlayCallbacks

### Community 40 - "ChibiRenderer"
Cohesion: 0.24
Nodes (3): asymmetricStride(), ChibiRenderer, hashAgentSeed()

### Community 42 - "ElevatorRenderer.ts"
Cohesion: 0.31
Nodes (5): clamp(), ElevatorRenderer, queueStatusColor(), smoothFloorFloatToBottomY(), DEPTH_3D

## Knowledge Gaps
- **174 isolated node(s):** `config`, `{ app, BrowserWindow }`, `path`, `name`, `version` (+169 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 238 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Review Focus` connect `TowerGrid` to `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)`, `SaveStorage.ts`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **Why does `bootstrap()` connect `bootstrap` to `ModalStack`, `t`, `types.ts`, `DailySummary`, `StageManager`, `PlatformBridge`, `EngineSnapshot`, `SaveStorage.ts`, `HudBar.ts`, `i18n.ts`, `TenantModal.ts`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Why does `Komorebi Tower Implementation Plan` connect `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)` to `TowerGrid`?**
  _High betweenness centrality (0.103) - this node is a cross-community bridge._
- **Are the 66 inferred relationships involving `bootstrap()` (e.g. with `.applyRewardedBonusOnSummary()` and `.buildFloor()`) actually correct?**
  _`bootstrap()` has 66 INFERRED edges - model-reasoned connections that need verification._
- **Are the 4 inferred relationships involving `TowerGrid` (e.g. with `Task 3: TowerGrid, Power Budget, Synergies & Critical Guards` and `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System`) actually correct?**
  _`TowerGrid` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `EngineSnapshot` (e.g. with `Task 2: Core Data Types & Static Game Catalog` and `Task 8: PixiJS v8 Side-View Renderer, Modular Chibi, Weather VFX & Postcard Capture`) actually correct?**
  _`EngineSnapshot` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `config`, `{ app, BrowserWindow }`, `path` to the rest of the system?**
  _174 weakly-connected nodes found - possible documentation gaps or missing edges._