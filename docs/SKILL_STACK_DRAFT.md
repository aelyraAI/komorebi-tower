# Draft Penataan Skill & Tool — Komorebi Tower

> **Hasil Scan Katalog `skill.aelyra.my.id`:** **211 item** dipindai (`ai-skill`, `desktop-tool`, `cli-tool`, `agent-suite`, `mcp-server`), status pengecekan versi: **`allUpToDate: true` (0 outdated)**.  
> Dokumen ini berisi **draft susunan skill & tool terpilih** untuk seluruh siklus pembuatan **Komorebi Tower** (*PixiJS v8 + TypeScript + Capacitor Android Play Store + PC Desktop*).

---

## 1. Skill Perencanaan, Metodologi & Dokumentasi (`concept-design`)

| ID Skill (`skill.aelyra.my.id`) | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-brainstorming` | Eksplorasi ide, pembeda pasar, visual preview, & spec desain (**Selesai**) | `...\superpowers\skills\brainstorming\SKILL.md` |
| `skill-writing-plans` | Memecah spec & `DESIGN.md` menjadi langkah kerja teknis berurutan | `...\superpowers\skills\writing-plans\SKILL.md` |
| `skill-subagent-driven-development` / `skill-executing-plans` | Eksekusi terstruktur per modul terisolasi + review antar-langkah | `...\superpowers\skills\...\SKILL.md` |
| `skill-game-docs` | Menjaga konsistensi `DESIGN.md`, spec fitur, & cek link dokumen | `...\awesome-gamedev\skills\game-docs\SKILL.md` |
| `skill-graphify` | Peta arsitektur & relasi kode (`graphify update .`) seiring kode bertumbuh | `...\config\skills\graphify\SKILL.md` |
| `skill-claude-code-game-studios` & `tool-claude-code-game-studios` | Checklist audit studio (Ekonomi, Performa, QA & Play Store Release) | `D:\Tools\Claude-Code-Game-Studios` |

---

## 2. Skill Rendering 2D, Animasi Chibi & Shader (`2d-pixel`, `materials-vfx`)

| ID Skill / Tool | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-pixijs-rendering` | **Skill inti renderer**: PixiJS v8 async init, `Assets` atlas, scene graph `Container`/`Sprite`, pointer pan/drag tanpa bug | `...\awesome-gamedev-engines\skills\pixijs-rendering\SKILL.md` |
| `skill-character-rigging` | Struktur data rig chibi 2-kepala modular (layer rambut, wajah, seragam, tangan/kaki, pivot) | `...\config\skills\character-rigging\SKILL.md` |
| `skill-pose-library-design` | Library pose & ekspresi chibi (*jalan, antre lift, minum kopi, kerja, kesal 💢*) | `...\config\skills\pose-library-design\SKILL.md` |
| `skill-canvas-procedural-animation` | Efek 2D prosedural: *squash & stretch* chibi, partikel koin, rintik hujan, kelopak sakura | `...\config\skills\canvas-procedural-animation\SKILL.md` |
| `skill-character-animation-qa` | Audit frame & kelancaran animasi karakter 2D sebelum rilis | `...\config\skills\character-animation-qa\SKILL.md` |
| `tool-rigby2d` *(Opsional aset kompleks)* | Auto-rig PSD ber-layer dengan export runtime resmi JS/WASM PixiJS | `D:\Tools\Rigby2D` |
| `tool-pixelorama` *(Opsional ikon/sprite)* | Editor 2D cepat untuk icon ruangan, props kecil, & export PNG/spritesheet | `D:\Tools\Pixelorama` |
| `skill-shader-programming` & `tool-glsl-studies` | Shader gradasi langit anime 4 fase (Pagi–Malam), kilau jendela malam & overlay cuaca | `D:\Tools\glsl-studies` |

---

## 3. Skill Simulasi Gedung, Lift, AI Chibi & Gameplay (`gameplay-ai`)

| ID Skill | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-game-ai` | Pathfinding rute lantai + pemilihan **Eskalator (1F–3F)** vs **Poros Lift / Lift Ekspres** | `...\awesome-gamedev\skills\game-ai\SKILL.md` |
| `skill-ai-behavior-trees-utility-ai` | Utility scoring chibi memilih tujuan (sarapan kafe, belanja minimarket, kerja kantor, pulang) | `...\awesome-gamedev\skills\ai-behavior-trees-utility-ai\SKILL.md` |
| `skill-dialogue-systems` | Alur tutorial interaktif Arsitek Hana (4 langkah Day 1) & generator teks *Chibi Chatter* | `...\awesome-gamedev\skills\dialogue-systems\SKILL.md` |
| `skill-game-feel` | *Juice* permainan: pantulan ruang saat dibangun, floating `+¥`, getar ringan, efek naik `★` | `...\awesome-gamedev\skills\game-feel\SKILL.md` |
| `skill-camera-systems` | Kamera side-view smooth: *drag pan*, *pinch-to-zoom* HP, *wheel zoom* PC, batas gedung & tombol cepat `1F/Atas` | `...\awesome-gamedev\skills\camera-systems\SKILL.md` |
| `skill-input-systems` | Kontrol terpadu sentuh HP + mouse/keyboard shortcut PC (`Space`, `1`, `2`, `B`, `F11`) | `...\awesome-gamedev\skills\input-systems\SKILL.md` |

---

## 4. Skill UI/UX Adaptif Portrait & Landscape (`ui-ux`)

| ID Skill | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-game-ui-ux` | Aturan wajib HUD: *event-driven*, anchor responsif, **safe-area notch HP**, ukuran sentuh ≥44px | `...\awesome-gamedev\skills\game-ui-ux\SKILL.md` |
| `skill-tailwind-design-system` | Token tema warna anime, komponen modal konsisten (`For Rent`, `Rekap 24:00`, `Almanac`, `Postcard`) | `...\config\skills\tailwind-design-system\SKILL.md` |
| `skill-mobile-games` | Prinsip performa baterai, orientasi Portrait/Landscape, kontrol jempol, & standar store mobile | `...\config\skills\mobile-games\SKILL.md` |
| `skill-build-mobile-threejs-games` | Panduan teknis **Capacitor Android** (Gradle, keystore release `.aab`/`.apk`, audit multi-viewport HP) | `...\config\skills\build-mobile-threejs-games\SKILL.md` |
| `skill-unslop-anything` | Audit otomatis UI HTML/Tailwind agar bebas tampilan generik / overlap / kartu bertumpuk | Detector CLI (`npx unslop-anything`) |

---

## 5. Skill & Tool Audio (`audio-music`)

| ID Skill / Tool | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-audio-design` | Bus volume terpisah (Master / BGM / SFX), transisi musik Siang ↔ Malam, & variasi pitch SFX | `...\awesome-gamedev\skills\audio-design\SKILL.md` |
| `tool-bfxr2` | Pembuatan SFX 100% gratis & offline: denting lift (*ting!*), koin (*cling!*), suara bangun/upgrade | `D:\Tools\bfxr2` |
| `tool-ace-step` *(atau `skill-music`)* | Musik BGM anime *lo-fi / city-pop* santai (Siang ceria & Malam tenang) | `D:\Tools\ACE-Step-1.5` |
| `skill-sound-effects` / `skill-elevenlabs` | Alternatif generasi SFX/suara khusus bila ingin sentuhan VO pendek chibi | `...\config\skills\sound-effects\SKILL.md` |

---

## 6. Skill Save System & Portabilitas (`networking-backend`)

| ID Skill | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-save-systems` | Auto-save tiap `24:00` & pasca bangun, *atomic write*, `schemaVersion` anti-reset saat update, plus **Export/Import JSON** antara HP & PC | `...\awesome-gamedev\skills\save-systems\SKILL.md` |

---

## 7. Skill TDD, QA, Optimasi & Rilis Play Store + PC (`qa-release`)

| ID Skill / MCP | Peran di Proyek Komorebi Tower | Lokasi / Referensi |
| :--- | :--- | :--- |
| `skill-test-driven-development` | Menulis unit test dulu (Vitest) untuk seluruh logika `src/core/` (Lift, Eskalator, Sewa, Anti-Soft-Lock) | `...\superpowers\skills\test-driven-development\SKILL.md` |
| `skill-systematic-debugging` | Investigasi bug berbasis bukti & reproduksi sebelum perbaikan | `...\superpowers\skills\systematic-debugging\SKILL.md` |
| `skill-performance-optimization` | **Object pooling** (chibi, floating coins, partikel hujan/sakura) & minimalkan *draw call* PixiJS agar bebas GC lag | `...\awesome-gamedev\skills\performance-optimization\SKILL.md` |
| `skill-playwright-recording` | Audit UI otomatis multi-viewport (**Portrait HP**, **Landscape HP**, **PC 1080p**) cek 0 overlap / 0 clipping | `...\config\skills\playwright-recording\SKILL.md` |
| `skill-verification-before-completion` | Gerbang verifikasi penuh (`vitest`, `tsc`, `vite build`, Playwright QA, APK/EXE test) sebelum klaim selesai | `...\superpowers\skills\verification-before-completion\SKILL.md` |
| `skill-steam-publish` *(Fase Rilis PC)* | Panduan build & distribusi PC Steam bila nanti dipublikasikan ke Steam selain `.exe` standalone | `...\awesome-gamedev-engines\skills\steam-publish\SKILL.md` |
| `skill-aelyra-skill-hub` & `mcp-aelyra-hub` | Daftarkan blueprint `komorebi-tower` ke `skill.aelyra.my.id`, auto-repo GitHub (`aelyraAI`), & `publish_build` ke `build.aelyra.my.id` | MCP `aelyra-hub` |

---

## 8. Ringkasan Item dari 211 Katalog yang **Tidak Dipakai** (Hasil Seleksi)
Agar tetap ramping dan fokus (*YAGNI*), kelompok berikut sengaja tidak dipakai di **Komorebi Tower**:
- **3D Modeling / Blender / Voxel (`mcp-blender`, `tool-blockbench`, `tool-goxel`, `tool-unirig`, `skill-threejs-*` 3D):** Tidak relevan karena game kita 2D PixiJS WebGL side-view.
- **Engine Lain (`godot-*`, `unity-*`, `unreal-*`, `roblox-*`, `phaser-*`, `pygame-*`, `bevy-*`):** Tidak dipakai karena stack proyek ini **PixiJS v8 + TypeScript + Capacitor + PC Desktop**.
