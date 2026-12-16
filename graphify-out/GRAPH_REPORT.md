# Graph Report - KomorebiTower  (2026-12-16)

## Corpus Check
- 71 files · ~204,711 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: .xml 10, (none) 3, .properties 2)

## Summary
- 830 nodes · 2146 edges · 44 communities (27 shown, 17 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 165 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- ModalStack
- TowerRenderer.ts
- types.ts
- bootstrap
- StageManager
- AlmanacModal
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
- BuildDock
- LivingWorldProps
- t
- main.ts
- EngineSnapshot
- FxPool
- ChibiRenderer
- ThreeToonKit
- ElevatorRenderer.ts
- AudioManager
- ChatterEntry

## God Nodes (most connected - your core abstractions)
1. `bootstrap()` - 90 edges
2. `TowerGrid` - 53 edges
3. `EngineSnapshot` - 51 edges
4. `GameEngine` - 43 edges
5. `StageManager` - 39 edges
6. `ModalStack` - 34 edges
7. `t()` - 32 edges
8. `AudioManager` - 29 edges
9. `ElevatorSystem` - 28 edges
10. `RoomInstance` - 27 edges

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

## Communities (44 total, 17 thin omitted)

### Community 0 - "ModalStack"
Cohesion: 0.15
Nodes (4): ModalStack, PostcardModal, PostcardModalCallbacks, PrestigeModal

### Community 1 - "TowerRenderer.ts"
Cohesion: 0.19
Nodes (16): ChibiParts, UMBRELLA_PALETTE, ShaftVisual, createSpring(), dampAngle(), dampValue(), sampleWindField(), SpringState (+8 more)

### Community 2 - "types.ts"
Cohesion: 0.06
Nodes (53): vitest, ALL_CHARACTER_PROFILES, B1_BUILD_COST, CITY_GRANT_AMOUNT, CITY_GRANT_COOLDOWN_DAYS, DAY_END_MINUTE, DAY_REAL_SECONDS_1X, DAY_START_MINUTE (+45 more)

### Community 3 - "bootstrap"
Cohesion: 0.07
Nodes (12): Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals, GameEngine, ActionResult, FacadeSkinId, MiniEvent, SavePayloadV1, bootstrap(), SaveStorage (+4 more)

### Community 4 - "StageManager"
Cohesion: 0.14
Nodes (3): buildTitleDemoSnapshot(), StageManager, TowerRendererCallbacks

### Community 6 - "Komorebi Tower — Visual Game Design Document (`DESIGN.md`)"
Cohesion: 0.04
Nodes (46): 0. Ringkasan Identitas & Peta Fitur, 1. Peta Arsitektur & Aliran Data (`src/core` ↔ `src/render` ↔ `src/ui`), 2.1 Konsep Visual Title Screen, 2.2 Konsep Visual Day 1: Tanah Kosong & Tutorial 4 Langkah, 2. Visual Fitur 1: UI Awal Game (Title Screen → Tanah Kosong Day 1), 3.1 Konsep Visual Gameplay Inti Side-View, 3.2 Struktur Grid Gedung (`B1` – `1F..NF` – `Rooftop`), 3.3 Tata Letak UI Adaptif: Landscape (PC/HP) vs Portrait (HP Satu Tangan) (+38 more)

### Community 7 - "SaveStorage.ts"
Cohesion: 0.10
Nodes (18): INITIAL_MILESTONES, AlmanacEntry, BrowserAndCapacitorBackend, CapacitorPreferencesLike, cloneJson(), CURRENT_SAVE_SCHEMA_VERSION, isPlainObject(), parseAndMigrateSave() (+10 more)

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
Cohesion: 0.06
Nodes (25): Review Focus, Task 11: Playwright Multi-Viewport QA & `unslop-anything` Audit, Task 12: Play Store (Capacitor Android) + PC Desktop Build, GitHub & Build Hub Sync, Task 1: Project Scaffold, Git Repo, Tailwind & Vitest Setup, Task 2: Core Data Types & Static Game Catalog, Task 3: TowerGrid, Power Budget, Synergies & Critical Guards, Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System, Task 5: Chibi Agent AI, Traits, Mood & Chatter (+17 more)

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
Cohesion: 0.17
Nodes (11): getCharacterProfileById(), TENANT_CANDIDATES, ChibiInspectorCallbacks, ChibiInspectorModal, renderChibiPortraitSvg(), formatFloorLabel(), localize(), ModalEntry (+3 more)

### Community 32 - "StageManager.ts"
Cohesion: 0.12
Nodes (21): three, CoinStarSlot, FloatingTextSlot, ParticleSlot, FireflyActor, RippleSlot, SakuraPetalState, SwallowActor (+13 more)

### Community 36 - "t"
Cohesion: 0.12
Nodes (10): DailySummary, MissionItem, DailySummaryModal, DailySummaryModalCallbacks, HudBar, HudBarCallbacks, PHASE_ICON, WEATHER_ICON (+2 more)

### Community 37 - "main.ts"
Cohesion: 0.15
Nodes (11): LanguageCode, DICTIONARY, getLang(), listeners, setLang(), TranslationKey, PrestigeModalCallbacks, SettingsSaveModal (+3 more)

### Community 38 - "EngineSnapshot"
Cohesion: 0.26
Nodes (4): getFloorLocationBonus(), EngineSnapshot, MyRoomsModal, TenantModal

### Community 40 - "ChibiRenderer"
Cohesion: 0.24
Nodes (3): asymmetricStride(), ChibiRenderer, hashAgentSeed()

### Community 42 - "ElevatorRenderer.ts"
Cohesion: 0.31
Nodes (5): clamp(), ElevatorRenderer, queueStatusColor(), smoothFloorFloatToBottomY(), DEPTH_3D

### Community 44 - "AudioManager"
Cohesion: 0.06
Nodes (14): ChibiStepResult, FxEvent, AudioManager, BGM_FILES, BgmMode, SFX_FILES, SfxName, sliderToGain() (+6 more)

### Community 47 - "ChatterEntry"
Cohesion: 0.32
Nodes (4): ChatterEntry, ChatterFeed, formatClock(), onLangChange()

## Knowledge Gaps
- **178 isolated node(s):** `config`, `{ app, BrowserWindow }`, `path`, `name`, `version` (+173 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 243 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Review Focus` connect `TowerGrid` to `bootstrap`, `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)`, `SaveStorage.ts`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **Why does `bootstrap()` connect `bootstrap` to `ModalStack`, `BuildDock`, `types.ts`, `StageManager`, `AlmanacModal`, `main.ts`, `t`, `EngineSnapshot`, `AudioManager`, `ChatterEntry`, `TenantModal.ts`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Why does `Komorebi Tower Implementation Plan` connect `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)` to `TowerGrid`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **Are the 69 inferred relationships involving `bootstrap()` (e.g. with `.applyRewardedBonusOnSummary()` and `.buildFloor()`) actually correct?**
  _`bootstrap()` has 69 INFERRED edges - model-reasoned connections that need verification._
- **Are the 4 inferred relationships involving `TowerGrid` (e.g. with `Task 3: TowerGrid, Power Budget, Synergies & Critical Guards` and `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System`) actually correct?**
  _`TowerGrid` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `EngineSnapshot` (e.g. with `Task 2: Core Data Types & Static Game Catalog` and `Task 8: PixiJS v8 Side-View Renderer, Modular Chibi, Weather VFX & Postcard Capture`) actually correct?**
  _`EngineSnapshot` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `config`, `{ app, BrowserWindow }`, `path` to the rest of the system?**
  _178 weakly-connected nodes found - possible documentation gaps or missing edges._