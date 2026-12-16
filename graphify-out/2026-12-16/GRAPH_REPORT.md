# Graph Report - KomorebiTower  (2026-12-16)

## Corpus Check
- 68 files · ~196,297 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: .xml 10, (none) 3, .properties 2)

## Summary
- 785 nodes · 1974 edges · 42 communities (24 shown, 18 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 153 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- ModalStack
- ElevatorSystem
- types.ts
- bootstrap
- StageManager
- AudioManager.ts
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
- AudioManager
- build
- CharacterGlbIntegrity.test.ts
- dependencies
- MainActivity.java
- capacitor.config.ts
- main.ts
- TenantModal.ts
- EngineSnapshot
- t
- DailySummary
- LivingWorldProps
- HudBar
- i18n.ts
- PlatformBridge
- HudBar.ts
- TutorialOverlay
- TitleScreen

## God Nodes (most connected - your core abstractions)
1. `bootstrap()` - 82 edges
2. `TowerGrid` - 52 edges
3. `EngineSnapshot` - 42 edges
4. `GameEngine` - 40 edges
5. `StageManager` - 39 edges
6. `AudioManager` - 29 edges
7. `ElevatorSystem` - 28 edges
8. `ModalStack` - 28 edges
9. `ThreeToonKit` - 27 edges
10. `t()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System` --references--> `TowerGrid`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/TowerGrid.ts
- `Task 9: Audio Manager & Local Offline BGM/SFX Assets` --references--> `AudioManager`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/platform/AudioManager.ts
- `Task 5: Chibi Agent AI, Traits, Mood & Chatter` --references--> `EscalatorSystem`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/EscalatorSystem.ts
- `Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals` --references--> `GameEngine`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/GameEngine.ts
- `Task 5: Chibi Agent AI, Traits, Mood & Chatter` --references--> `TowerGrid`  [INFERRED]
  docs/superpowers/plans/2026-12-15-komorebi-tower-implementation.md → src/core/TowerGrid.ts

## Import Cycles
- None detected.

## Communities (42 total, 18 thin omitted)

### Community 0 - "ModalStack"
Cohesion: 0.15
Nodes (4): AlmanacModal, ModalStack, PostcardModal, PrestigeModal

### Community 1 - "ElevatorSystem"
Cohesion: 0.10
Nodes (16): Review Focus, Task 11: Playwright Multi-Viewport QA & `unslop-anything` Audit, Task 12: Play Store (Capacitor Android) + PC Desktop Build, GitHub & Build Hub Sync, Task 1: Project Scaffold, Git Repo, Tailwind & Vitest Setup, Task 2: Core Data Types & Static Game Catalog, Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System, Task 5: Chibi Agent AI, Traits, Mood & Chatter, Task 6: Day Cycle Economy (`06:00–24:00`), Tenant Renting, Mini-Events, Prestige & GameEngine (+8 more)

### Community 2 - "types.ts"
Cohesion: 0.06
Nodes (55): Task 3: TowerGrid, Power Budget, Synergies & Critical Guards, vitest, ALL_CHARACTER_PROFILES, B1_BUILD_COST, CITY_GRANT_AMOUNT, CITY_GRANT_COOLDOWN_DAYS, DAY_END_MINUTE, DAY_REAL_SECONDS_1X (+47 more)

### Community 3 - "bootstrap"
Cohesion: 0.14
Nodes (5): GameEngine, ActionResult, AlmanacEntry, MiniEvent, bootstrap()

### Community 4 - "StageManager"
Cohesion: 0.10
Nodes (5): Task 8: PixiJS v8 Side-View Renderer, Modular Chibi, Weather VFX & Postcard Capture, FxPool, buildTitleDemoSnapshot(), StageManager, TowerRendererCallbacks

### Community 5 - "AudioManager.ts"
Cohesion: 0.12
Nodes (10): BGM_FILES, BgmMode, SFX_FILES, SfxName, sliderToGain(), CapacitorAppPlugin, CapacitorLike, detectRuntimePlatform() (+2 more)

### Community 6 - "Komorebi Tower — Visual Game Design Document (`DESIGN.md`)"
Cohesion: 0.04
Nodes (46): 0. Ringkasan Identitas & Peta Fitur, 1. Peta Arsitektur & Aliran Data (`src/core` ↔ `src/render` ↔ `src/ui`), 2.1 Konsep Visual Title Screen, 2.2 Konsep Visual Day 1: Tanah Kosong & Tutorial 4 Langkah, 2. Visual Fitur 1: UI Awal Game (Title Screen → Tanah Kosong Day 1), 3.1 Konsep Visual Gameplay Inti Side-View, 3.2 Struktur Grid Gedung (`B1` – `1F..NF` – `Rooftop`), 3.3 Tata Letak UI Adaptif: Landscape (PC/HP) vs Portrait (HP Satu Tangan) (+38 more)

### Community 7 - "SaveStorage.ts"
Cohesion: 0.08
Nodes (21): Task 10: Adaptive Anime UI (`ID/EN`), Tutorial Hana & All Retention Modals, Task 7: Save System & Cross-Device JSON Portability, SavePayloadV1, BrowserAndCapacitorBackend, CapacitorPreferencesLike, cloneJson(), CURRENT_SAVE_SCHEMA_VERSION, isPlainObject() (+13 more)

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

### Community 18 - "build"
Cohesion: 0.25
Nodes (8): build, appId, directories, files, productName, win, output, target

### Community 19 - "CharacterGlbIntegrity.test.ts"
Cohesion: 0.17
Nodes (4): { app, BrowserWindow }, path, electron, GltfJson

### Community 20 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, @capacitor/app, @capacitor/core, @capacitor/preferences, three

### Community 30 - "main.ts"
Cohesion: 0.24
Nodes (4): ModalEntry, PostcardModalCallbacks, PrestigeModalCallbacks, TutorialOverlayCallbacks

### Community 31 - "TenantModal.ts"
Cohesion: 0.21
Nodes (6): FacadeSkinId, AlmanacModalCallbacks, renderChibiPortraitSvg(), formatFloorLabel(), TenantModal, TenantModalCallbacks

### Community 32 - "EngineSnapshot"
Cohesion: 0.05
Nodes (52): three, EngineSnapshot, asymmetricStride(), ChibiParts, ChibiRenderer, hashAgentSeed(), UMBRELLA_PALETTE, clamp() (+44 more)

### Community 33 - "t"
Cohesion: 0.21
Nodes (5): RoomType, BuildDock, BuildDockCallbacks, formatYen(), t()

### Community 34 - "DailySummary"
Cohesion: 0.33
Nodes (3): DailySummary, DailySummaryModal, DailySummaryModalCallbacks

### Community 37 - "i18n.ts"
Cohesion: 0.19
Nodes (10): LanguageCode, LocalizedText, DICTIONARY, getLang(), listeners, setLang(), TranslationKey, SettingsSaveModal (+2 more)

### Community 39 - "HudBar.ts"
Cohesion: 0.21
Nodes (8): ChatterEntry, ChatterFeed, HudBarCallbacks, PHASE_ICON, WEATHER_ICON, formatClock(), localize(), onLangChange()

## Knowledge Gaps
- **172 isolated node(s):** `config`, `{ app, BrowserWindow }`, `path`, `name`, `version` (+167 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 234 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Review Focus` connect `ElevatorSystem` to `types.ts`, `StageManager`, `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)`, `SaveStorage.ts`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **Why does `bootstrap()` connect `bootstrap` to `ModalStack`, `t`, `DailySummary`, `StageManager`, `AudioManager.ts`, `PlatformBridge`, `SaveStorage.ts`, `HudBar.ts`, `HudBar`, `i18n.ts`, `TitleScreen`, `TutorialOverlay`, `AudioManager`, `main.ts`, `TenantModal.ts`?**
  _High betweenness centrality (0.107) - this node is a cross-community bridge._
- **Why does `Komorebi Tower Implementation Plan` connect `Komorebi Tower — Visual Game Design Document (`DESIGN.md`)` to `ElevatorSystem`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Are the 63 inferred relationships involving `bootstrap()` (e.g. with `.applyRewardedBonusOnSummary()` and `.buildFloor()`) actually correct?**
  _`bootstrap()` has 63 INFERRED edges - model-reasoned connections that need verification._
- **Are the 4 inferred relationships involving `TowerGrid` (e.g. with `Task 3: TowerGrid, Power Budget, Synergies & Critical Guards` and `Task 4: Vertical Logistics — Elevator SCAN Dispatcher & Escalator System`) actually correct?**
  _`TowerGrid` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `EngineSnapshot` (e.g. with `Task 2: Core Data Types & Static Game Catalog` and `Task 8: PixiJS v8 Side-View Renderer, Modular Chibi, Weather VFX & Postcard Capture`) actually correct?**
  _`EngineSnapshot` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `config`, `{ app, BrowserWindow }`, `path` to the rest of the system?**
  _172 weakly-connected nodes found - possible documentation gaps or missing edges._