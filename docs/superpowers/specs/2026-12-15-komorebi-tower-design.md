# Komorebi Tower — Design Specification

- **Date:** 2026-12-15
- **Project Location:** `d:\Game\KomorebiTower`
- **Target Platforms:** Google Play Store (Android `.aab` / `.apk` via Capacitor) & PC Desktop (Windows `.exe` via Tauri/Electron)
- **Visual Style:** 2D Anime Chibi Cel-Shaded Side-View (Orthographic Cutaway)
- **Genre:** Mid-Core Anime Tower Tycoon & Vertical Logistics Simulator

---

## 1. Vision, Audience & Market Differentiators

### 1.1 Core Premise
Pemain memulai dari **tanah kosong** di **Day 1 (`06:00`)**, membangun gedung bertingkat lantai demi lantai dari **Lantai 1 (`1F`)** ke atas (serta utilitas di **Basement `B1`**), menyewakan ruangan kepada karakter **anime chibi** yang hidup, mengatur lalu lintas **lift & eskalator** di jam sibuk harian, dan mengembangkan menara dari bangunan kecil hingga menara pencakar langit anime ★5.

### 1.2 Competitive Differentiation vs. Play Store Alternatives
Berdasarkan audit game sejenis di Google Play Store (*Skyscraper Simulator*, *Tiny Tower*, *Project Highrise*):
1. **Anime Chibi HD Cel-Shaded:** Menggantikan *pixel-art* generik dan visual kaku dengan karakter anime chibi 2-kepala yang ekspresif serta pencahayaan anime 4 fase (Pagi, Siang, Senja, Malam).
2. **Real Vertical Logistics (Accessible):** Lift memiliki kapasitas kabin, antrean fisik per lantai, indikator tunggu warna (Hijau/Kuning/Merah), dan **eskalator lantai bawah (`1F–3F`)** untuk memisahkan pengunjung toko dari penghuni lantai atas.
3. **Living Chibi Tenants:** Penyewa bukan angka anonim—memiliki nama, profesi, *trait* kesukaan/ketidaksukaan, balon ekspresi (`3F`, `☕`, `💢`), serta kontrak sewa yang dipilih pemain (`For Rent → Sewakan!`).
4. **Adaptive Portrait & Landscape + Full Cross-Platform:** Satu engine penuh yang otomatis menyesuaikan UI untuk **Landscape** (PC & HP horizontal) dan **Portrait** (HP satu tangan), tanpa pemangkasan fitur di Android.
5. **Player-First Monetization:** **0 iklan pop-up paksa**. Versi Android hanya menawarkan *Rewarded Ad* opsional (bonus kontrak x2 di tutup hari / percepat konstruksi), sedangkan versi PC 100% bebas iklan.
6. **100% Offline Playable & Bilingual:** Jalan penuh tanpa internet dengan dukungan bahasa **Indonesia (`id`)** dan **English (`en`)**.

---

## 2. Technical Architecture & Module Boundaries

### 2.1 Tech Stack
- **Rendering:** PixiJS v8 (2D WebGL2 sprite batching, texture atlas, particle/object pooling, target 60 FPS).
- **Language & Build:** TypeScript + Vite.
- **UI Overlay:** HTML5 + Tailwind CSS (adaptif Portrait/Landscape + `env(safe-area-inset-*)` untuk notch/nav bar Android).
- **Testing:** Vitest (untuk seluruh logika simulasi inti) + Playwright (untuk audit UI multi-viewport HP & PC).
- **Mobile Packaging:** Capacitor Android (`com.aelyra.komorebitower`) → `.apk` & signed `.aab`.
- **Desktop Packaging:** Tauri (atau Electron fallback) → Windows `.exe`.

### 2.2 Isolated Directory & Unit Architecture
Setiap unit memiliki tanggung jawab tunggal dan batas antarmuka yang jelas:

```text
d:\Game\KomorebiTower\
├── docs/superpowers/specs/          # Dokumen desain ini
├── src/
│   ├── core/                        # PURE TypeScript (tanpa DOM/PixiJS, 100% unit-testable)
│   │   ├── types.ts                 # Definisi grid, ruangan, chibi, lift, misi, save state
│   │   ├── catalog.ts               # Data statik ruangan, harga, sinergi, kandidat tenant, milestone
│   │   ├── TowerGrid.ts             # Manajemen lantai B1..NF, slot horizontal, konstruksi & upgrade Lv.1-3
│   │   ├── ElevatorSystem.ts        # Dispatcher lift (antrean naik/turun, kapasitas, express stops, wait timer)
│   │   ├── EscalatorSystem.ts       # Rute cepat jarak pendek (1F-3F)
│   │   ├── ChibiAgentSystem.ts      # AI state machine NPC chibi (spawn, jalan, antre, naik lift, jajan/kerja, mood)
│   │   ├── DayCycleEconomy.ts       # Jam harian 06:00-24:00, rush hour, sewa harian, biaya listrik/perawatan, anti-soft-lock
│   │   └── GameEngine.ts            # Orkes simulasi deterministik fixed-timestep + event emitter ke UI/Renderer
│   ├── render/                      # PixiJS v8 2D WebGL Layer (hanya membaca snapshot/event dari GameEngine)
│   │   ├── StageManager.ts          # Setup Pixi Application, kamera pan/zoom (mouse drag/wheel + touch pinch/pan)
│   │   ├── SkyBackdrop.ts           # Gradasi langit anime 4 fase + awan + bintang + ground/road
│   │   ├── TowerRenderer.ts         # Render lantai, interior ruangan Lv.1-3, rooftop dinamis, konstruksi scaffolding
│   │   ├── ElevatorRenderer.ts      # Poros kaca, animasi kabel/kabin, pintu buka-tutup, lampu antrean H/K/M
│   │   ├── ChibiRenderer.ts         # Render chibi modular (kepala, rambut, baju, animasi jalan, balon ekspresi)
│   │   └── FxPool.ts                # Object pool untuk floating coins (+¥), bintang rating, debu konstruksi
│   ├── ui/                          # Adaptive HTML/CSS UI (Landscape + Portrait + Safe Area)
│   │   ├── i18n.ts                  # Kamus Bahasa Indonesia & English
│   │   ├── TitleScreen.ts           # Layar awal (Mulai Baru, Lanjutkan, Pengaturan, Pilih Bahasa)
│   │   ├── HudBar.ts                # Top HUD (Day/Clock, Phase, Rating ★, Populasi, Uang, Speed 1x/2x/Pause)
│   │   ├── BuildDock.ts             # Palet bangun bawah/samping (Lantai, Ruangan, Lift, Eskalator, Upgrade/Bongkar)
│   │   ├── TenantModal.ts           # Panel pilih penyewa ("For Rent → Sewakan!") & detail ruangan
│   │   ├── DailySummaryModal.ts     # Rekap Tutup Hari (24:00): pemasukan, pengeluaran, bonus sinergi, opsi Rewarded x2 (Android)
│   │   ├── TutorialOverlay.ts       # Panduan interaktif 4 langkah Day 1 bersama Arsitek Hana (bisa Skip)
│   │   ├── SettingsSaveModal.ts     # Audio volume, bahasa, Export/Import Save JSON, Exit dialog Android
│   │   ├── AlmanacModal.ts          # Buku Tamu & Koleksi Chibi (Almanac), milestone & tema fasad
│   │   ├── PostcardModal.ts         # Mode Foto "Tower Postcard" (capture bersih tanpa HUD)
│   │   ├── ChatterFeed.ts           # Papan komentar & review singkat chibi (Tower Feed)
│   │   └── PrestigeModal.ts         # Buka Distrik Baru setelah menara mencapai ★5
│   ├── platform/                    # Adapter platform (Web/PC vs Capacitor Android)
│   │   ├── SaveStorage.ts           # Auto-save lokal (IndexedDB/LocalStorage + Capacitor Preferences)
│   │   ├── AudioManager.ts          # BGM siang/malam + SFX lift, koin, ketuk bangun
│   │   └── PlatformBridge.ts        # Deteksi Android Back button, safe area, Rewarded Ad hook (opsional Android)
│   └── main.ts                      # Entry point boot & loop
├── android/                         # Proyek Capacitor Android
└── tests/                           # Vitest unit tests (core/) & Playwright UI layout tests
```

---

## 3. Core Gameplay Mechanics & Game Rules

### 3.1 Tower Grid & Expansion
- **Dimensi Plot Awal:** Lebar **6 unit grid** per lantai (`slot 0..5`).
  - Saat mencapai **★3**, pemain dapat membeli perluasan tanah menjadi **8 unit grid**.
  - Saat mencapai **★4**, perluasan maksimal menjadi **10 unit grid**.
- **Indeks Lantai:**
  - `B1` (Basement — terbuka di `★2`): Khusus ruang utilitas agar tidak mengurangi estetika lantai atas.
  - `1F` (Lantai Dasar): Wajib dibangun pertama kali di atas tanah kosong (**Lobby Utama** + **Poros Lift #1**).
  - `2F` ke atas: Dibangun satu per satu oleh pemain dengan syarat lantai di bawahnya sudah ada dan memiliki koneksi vertikal (Poros Lift atau Eskalator).
- **Rooftop Dinamis:** Otomatis berada di atas lantai tertinggi saat ini (`maxFloor + 1`). Dapat dipasang fasilitas atap (*Solar Panel*, *Taman Atap*, *Papan Neon Komorebi*).

### 3.2 Room Catalog & Upgrade Tiers (`Lv.1 → Lv.3`)
Setiap ruangan memiliki ukuran slot, kebutuhan daya listrik, tipe pemasukan, dan tampilan visual interior yang berubah pada **Lv.1, Lv.2, dan Lv.3**:

| Tipe Ruangan | Lebar (Slot) | Buka di Rating | Daya Listrik | Model Pendapatan | Peran & Upgrade Lv.1→3 |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **Lobby Utama** | 2 | ★1 | 1 | Tarik pengunjung | Pintu masuk jalan; upgrade mempercantik resepsionis & +kapasitas spawn tamu |
| **Poros Lift Utama** | 1 | ★1 | 2 | Biaya operasional | Melayani seluruh lantai terhubung; upgrade menambah **kecepatan** & **kapasitas kabin (4→6→8 chibi)** |
| **Kafe & Bakery Anime** | 2 | ★1 | 2 | **Koin Instan** per pelanggan | Ramai pagi & siang; upgrade menambah menu, meja, & harga jual |
| **Apartemen Studio** | 2 | ★1 | 2 | **Sewa Harian** (`24:00`) | 1–2 penghuni menetap; harus disewakan via panel pilih kandidat chibi |
| **Kantor Studio Indie** | 3 | ★2 | 3 | **Sewa Harian Besar** (`24:00`) | 3 pekerja komuter pagi–sore; sensitif waktu tunggu lift |
| **Minimarket** | 2 | ★2 | 2 | **Koin Instan** per pelanggan | Kebutuhan harian penghuni apartemen & pekerja kantor |
| **Eskalator (1F–3F)** | 1 | ★2 | 1 | Bebas biaya sewa | Menghubungkan 2 lantai berurutan (`1F↔2F`, `2F↔3F`), mengalihkan tamu agar tidak antre lift |
| **Arcade / Karaoke** | 2 | ★3 | 3 | **Koin Instan** sore–malam | Ramai malam hari; memicu penalti bising jika bersebelahan dengan Apartemen |
| **Ruang Utilitas (B1)** | 2 | ★2 | **+12 Kapasitas** | Biaya perawatan ringan | Menyediakan suplai listrik tambahan & ruang servis teknisi |
| **Lift Ekspres** | 1 | ★3 | 3 | Biaya operasional | Hanya berhenti di `1F` dan lantai target atas (`≥4F`) untuk mencegah macet di menara tinggi |
| **Restoran Panorama** | 3 | ★4 | 4 | **Koin Instan Tinggi** | Menarik tamu VIP; butuh minim ★4 |
| **Penthouse & Sky Lounge** | 4 | ★5 | 4 | **Sewa Harian Tertinggi** | Hunian mewah lantai atas dengan bonus Rating Bintang besar |

### 3.3 Room Synergy & Placement Rules
- **Morning Fuel (`Apartemen` ↔ `Kafe` pada jarak ≤1 lantai):** +25% kunjungan kafe di fase Pagi.
- **Work-Life Balance (`Kantor` bersebelahan/1 lantai dengan `Minimarket` atau `Taman Atap`):** +20% tarif sewa kantor.
- **Quiet Zone Penalty (`Apartemen` bersebelahan langsung dengan `Arcade/Karaoke`):** Mood penghuni turun -15%/hari & muncul gelembung keluhan musik.
- **Power Constraint:** Total daya yang dipakai tidak boleh melebihi kapasitas daya (*Grid Awal: 10 daya* + *Panel B1 / Solar Rooftop*). Jika daya penuh, UI memberi indikator jelas untuk memasang *Ruang Utilitas B1* atau *Solar Panel*.

### 3.4 Elevator & Escalator Simulation (Vertical Logistics)
- **Pathfinding Chibi:**
  1. Jika tujuan di lantai yang sama → berjalan horizontal.
  2. Jika selisih ≤1–2 lantai di `1F–3F` dan tersedia **Eskalator** terhubung → chibi otomatis memilih eskalator (lebih cepat, antrean nol).
  3. Untuk lantai lainnya → chibi berjalan ke **Poros Lift** terdekat yang menjangkau lantai tujuan, masuk antrean naik/turun, dan menampilkan balon tujuan (mis. `3F`).
- **Algoritma Dispatch Lift (SCAN / Smart Nearest-Request):**
  - Kabin bergerak ke arah permintaan aktif (*UP* atau *DOWN*), berhenti di lantai yang memiliki penumpang keluar atau pengantre searah jika kapasitas kabin belum penuh.
- **Indikator Lampu Antrean Real-Time:**
  - **Hijau:** Rata-rata tunggu `< 5 detik` (Mood +).
  - **Kuning:** Rata-rata tunggu `5–12 detik` (Normal).
  - **Merah:** Rata-rata tunggu `> 12 detik` (Mood turun, muncul ikon `💢` pada chibi; jika terus merah, Rating Gedung turun).

### 3.5 Day Cycle (`Day 1 → Day N`), Renting & Mini-Events
- **Durasi Hari:** `06:00` s/d `24:00` (18 jam dalam game = **75 detik** nyata pada `1x`, **37.5 detik** pada `2x`, plus `Pause`).
- **4 Fase Harian:**
  1. **Pagi (`06:00–10:00`):** Langit biru cerah; pekerja datang dari jalan menuju Kantor; penghuni Apartemen sarapan di Kafe.
  2. **Siang (`10:00–16:00`):** Tamu luar berdatangan ke Kafe, Minimarket, Restoran.
  3. **Sore (`16:00–20:00`):** Langit senja oranye; pekerja kantor turun ke Lobby (`1F`), memicu jam sibuk turun lift.
  4. **Malam (`20:00–24:00`):** Langit malam berbintang + lampu jendela ruangan menyala hangat; penghuni santai di Apartemen/Arcade/Lounge.
- **Proses Sewa (`For Rent → Sewakan!`):**
  - Apartemen/Kantor baru berstatus `KOSONG`. Pemain mengetuk ruangan tersebut → muncul 2–3 kandidat chibi (nama, profesi, tarif sewa/hari, preferensi) → klik **Sewakan!**. (Tersedia saklar **Auto-Sewa** yang terbuka di ★3).
- **Mini-Event Harian & Kerusakan Ringan:**
  - Setiap 2–3 Day muncul event singkat: misal *Kunjungan Food Vlogger VIP* (jika antrean lift lancar, dapat bonus uang + rating) atau kerusakan ringan (*Mesin Kopi Macet / Servis Lift*) yang cukup diketuk pemain untuk diperbaiki chibi teknisi.
- **Tutup Hari (`24:00`):**
  - Menampilkan **Rekap Harian**: Pendapatan Sewa Tetap + Pendapatan Toko/Kafe + Bonus Sinergi − Biaya Perawatan Listrik/Gedung = **Laba Bersih** + pembaruan **Rating Bintang (★)**.
  - Memicu **Auto-Save** sebelum masuk **Day berikutnya (`06:00`)**.

### 3.6 Economic Safety Net (Anti-Soft-Lock)
Agar pemain tidak pernah macet total akibat salah kelola uang:
- **Bongkar / Jual Ruangan:** Ruangan (selain Lobby 1F & Poros Lift terakhir) bisa dibongkar dengan pengembalian dana **50% biaya bangun**.
- **Dana Hibah / Pinjaman Kota Darurat:** Jika saldo `< 0` saat tutup hari dan tidak cukup menutup perawatan, muncul opsi bantuan dana darurat kota tanpa bunga (maks. 1x per 5 hari) atau kontrak mini darurat agar permainan tetap berjalan.

---

## 4. Visual, Camera, UI/UX & Audio Direction

### 4.1 Anime Chibi & Building Visuals
- **Chibi Modular (2-Head Proportion):** Kepala besar ekspresif (mata anime, variasi gaya & warna rambut, seragam/baju sesuai profesi) agar terbaca jelas baik saat zoom dekat di 1 ruangan maupun zoom-out melihat gedung 10+ lantai.
- **Skema Konstruksi:** Saat membangun lantai/ruangan baru, tampil animasi perancah (*scaffolding*) singkat (~1.5 detik) disertai chibi arsitek/tukang sebelum ruangan aktif.

### 4.2 Camera & Adaptive Controls (HP + PC)
- **Kontrol Kamera:**
  - **HP (Touch):** Geser 1 jari (*pan* vertikal/horizontal), *pinch-to-zoom* 2 jari, tombol cepat loncat ke `Atas / Lobby 1F`.
  - **PC (Mouse + Keyboard):** Drag mouse / edge pan, scroll wheel zoom, tombol cepat `Space` (Pause/Play), `1` / `2` (Speed), `B` (Menu Bangun).
- **Adaptive HUD Layout:**
  - **Landscape (PC & HP Horizontal):** Top bar tipis di kiri/kanan atas, palet bangun horisontal kompak di bawah tengah (menjaga >78% layar bersih untuk melihat gedung).
  - **Portrait (HP Satu Tangan):** Top bar 2-baris ringkas di bawah *safe-area* atas, palet bangun *scrollable* jempol di bawah dengan tombol besar minimal `44x44px`.

### 4.3 Audio Design
- **BGM Dinamis:** Musik lo-fi / city-pop anime santai dengan transisi halus antara tema Siang (ceria) dan Malam (tenang), disertai kontrol volume terpisah untuk BGM & SFX.
- **SFX Tactile:** Denting lift (*"ting!"*), suara koin (*"cling!"*), suara letak bangunan (*"thud!"*), dan efek naik bintang (*fanfare* singkat).

### 4.4 Retention, Collection & Sharing Features
- **Mode Foto *"Tower Postcard"*:** Tombol kamera yang menyembunyikan seluruh HUD dan merender tampilan utuh gedung dari `1F` sampai atap lengkap dengan watermark *Komorebi Tower* untuk disimpan/dibagikan ke media sosial.
- **Buku Tamu Chibi (*Chibi Almanac*):** Album koleksi seluruh penyewa unik & tamu VIP yang pernah tinggal/berkunjung, lengkap dengan bio singkat dan level keakraban (*Baru → Langganan → Bestie*).
- **Milestone & Tema Fasad Gedung:** Pencapaian progres (mis. *5 Lantai Sebelum Day 7*, *Zero Antrean Merah Seharian*) membuka skin tema tampilan luar gedung (**Cozy Brick**, **Sakura Modern**, **Shibuya Neon**).
- **Cuaca Anime Ringan (*Sunny / Sakura Breeze / Rainy Day*):** Pergantian hari dapat memicu cuaca khusus; *Rainy Day* menampilkan rintik hujan di luar jendela & menaikkan omzet Kafe/Minimarket (`+30%`), sedangkan *Sakura Breeze* memunculkan kelopak bunga & menaikkan mood penghuni (`+10%`).
- **Papan Komentar Penghuni (*Chibi Chatter / Review Feed*):** Celotehan review singkat chibi (`★★★★☆` / keluhan antrean lift / pujian kopi) sebagai umpan balik gameplay paling intuitif bagi pemain.
- **Ekspansi Distrik / *New Tower Prestige* (Setelah ★5):** Membuka distrik baru (*Distrik Pinggir Pantai* / *Distrik Kampus*) saat menara mencapai ★5 sambil mempertahankan koleksi *Chibi Almanac*, skin fasad, dan bonus permanen *Blueprint*.

---

## 5. Save System, Platform Compliance & Release Scope

### 5.1 Save & Portability
- **Auto-Save:** Tersimpan otomatis setiap pergantian Day (`24:00`) dan pasca aksi bangun/upgrade.
- **Cross-Device Portability:** Menu **Export Save (JSON/Kode)** & **Import Save** agar pemain dapat memindahkan progres antara versi HP Play Store dan versi PC.

### 5.2 Play Store & PC Compliance
- **Google Play Store:** Target Android API level terbaru (via Capacitor Gradle config), konfirmasi dialog saat menekan tombol *Back* Android, *safe-area* penuh, dan kebijakan privasi siap isi (*offline-first*, tidak mengumpulkan data pribadi sensitif).
- **PC Desktop:** Paket `.exe` via Tauri/Electron tanpa elemen iklan apa pun, mendukung window resize bebas & fullscreen toggle (`F11`).

---

## 6. Phased Delivery Plan Overview (High-Level)

1. **Phase 1 — Core Simulation & Playable Loop (MVP):**
   - `core/` pure TS engine (Grid, Day 1–N, Lift, Chibi AI, Sewa & Ekonomi) + unit tests lengkap.
   - `render/` PixiJS v8 (Langit 4 fase, tanah kosong → lantai bertingkat, lift bergerak, chibi jalan & naik lift, floating coins).
   - `ui/` Title Screen, HUD Day/Money/Speed, Build Dock, Panel Sewa (`For Rent`), Tutup Hari Rekap, Tutorial 4 langkah Day 1, Auto-save.
2. **Phase 2 — Depth, Differentiation & Polish:**
   - Eskalator (`1F–3F`), Lift Ekspres, Basement `B1` Utilitas, Rooftop dinamis, Sinergi Ruangan, Star Rating `★1–★5`, Mini-event/kerusakan, Audio BGM/SFX, Bilingual `ID/EN`, Mode Foto *Tower Postcard*, *Chibi Almanac*, *Milestone Facade Skins*, Cuaca Anime, *Chibi Chatter*, dan *New Tower Prestige*.
3. **Phase 3 — QA, Play Store Build & PC Build:**
   - Playwright multi-viewport QA (Portrait & Landscape HP + Desktop 1080p, 0 overlaps/clipping).
   - Build & verifikasi Android Capacitor `.apk` / signed `.aab` + Windows PC `.exe`.
   - Sinkronisasi GitHub repo (`aelyraAI/komorebi-tower`) & `build.aelyra.my.id`.
