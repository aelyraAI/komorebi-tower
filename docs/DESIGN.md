# Komorebi Tower — Visual Game Design Document (`DESIGN.md`)

> **Dokumen Acuan Visual & Fitur Utama** untuk pengembangan **Komorebi Tower** (Anime Chibi Side-View Tower Tycoon — **Google Play Store + PC**).  
> Dokumen ini melengkapi spesifikasi teknis di [2026-12-15-komorebi-tower-design.md](./superpowers/specs/2026-12-15-komorebi-tower-design.md) dengan **visual konsep, diagram alur, serta wireframe tata letak** untuk setiap fitur utama agar arah pembangunan game jelas dari awal hingga rilis.

---

## 0. Ringkasan Identitas & Peta Fitur

| Elemen | Keputusan Desain |
| :--- | :--- |
| **Judul Game** | **Komorebi Tower** |
| **Genre** | Mid-Core Anime Chibi Side-View Tower Tycoon |
| **Platform Target** | Google Play Store (Android `.aab`/`.apk` via Capacitor) & PC Windows (`.exe` via Tauri/Electron) |
| **Engine & Stack** | PixiJS v8 (2D WebGL2) + TypeScript + Vite + Tailwind HTML UI |
| **Mode Layar** | Adaptif **Landscape** (PC & HP horizontal) + **Portrait** (HP satu tangan) |
| **Prinsip Monetisasi** | **0 iklan pop-up paksa** (Android: *Rewarded Ad* opsional saja; PC: bersih tanpa iklan) |
| **Bahasa & Akses** | Bilingual **Indonesia (`id`)** & **English (`en`)**, **100% Offline Playable** |
| **Pratinjau Interaktif** | Buka [interactive_preview.html](./visuals/interactive_preview.html) di browser untuk melihat simulasi lift & tab UI hidup |

---

## 1. Peta Arsitektur & Aliran Data (`src/core` ↔ `src/render` ↔ `src/ui`)

Seluruh simulasi dijalankan secara deterministik di `src/core` (bebas DOM/WebGL sehingga mudah diuji unit test), lalu disinkronkan ke renderer PixiJS (`src/render`) dan overlay UI (`src/ui`).

```mermaid
flowchart LR
    subgraph CORE["src/core (Pure TypeScript Simulation)"]
        GE["GameEngine\n(Fixed Timestep Loop)"]
        TG["TowerGrid\n(B1, 1F..NF, Rooftop, Slots)"]
        ES["ElevatorSystem & Escalator\n(SCAN Dispatch, Wait Timer)"]
        CA["ChibiAgentSystem\n(Pathfinding, Mood, Traits)"]
        DC["DayCycleEconomy\n(06:00-24:00, Weather, Rent, ★)"]
        GE --> TG
        GE --> ES
        GE --> CA
        GE --> DC
    end

    subgraph RENDER["src/render (PixiJS v8 WebGL2)"]
        SM["StageManager\n(Pan, Zoom, Safe Bounds)"]
        SB["SkyBackdrop\n(4-Phase Sky + Rain/Sakura)"]
        TR["TowerRenderer\n(Rooms Lv.1-3, Scaffolding)"]
        ER["ElevatorRenderer\n(Glass Shaft, Cab, H/K/M LED)"]
        CR["ChibiRenderer\n(Modular 2-Head Chibi + Bubbles)"]
        FP["FxPool\n(Floating Coins, Dust, Stars)"]
    end

    subgraph UI["src/ui (Adaptive HTML/Tailwind)"]
        TS["TitleScreen"]
        HUD["HudBar + BuildDock"]
        MOD["Modals: Rent / 24:00 / Almanac / Chatter / Postcard"]
    end

    subgraph PLAT["src/platform"]
        ST["SaveStorage (Auto-Save + JSON Export/Import)"]
        AU["AudioManager (Day/Night BGM + SFX)"]
        PB["PlatformBridge (Android Back + Optional Rewarded Ad)"]
    end

    GE -- "Snapshot & Events" --> RENDER
    GE -- "State Updates" --> UI
    UI -- "Player Commands" --> GE
    GE <--> PLAT
```

---

## 2. Visual Fitur 1: UI Awal Game (Title Screen → Tanah Kosong Day 1)

### 2.1 Konsep Visual Title Screen
![Title Screen Concept](./visuals/01_title_screen.jpg)

**Elemen Wajib di Title Screen:**
- Latar langit anime pagi cerah dengan ilustrasi **tanah kosong di kiri** dan **gedung awal 2 lantai di kanan** sebagai simbol progres game.
- **3 Maskot Chibi** di depan lahan (*Hana Arsitek*, *Barista Kafe*, *Pekerja Kantor*).
- Tombol utama besar & ramah sentuh (`min-height: 48px`):
  - **`MULAI BARU / NEW TOWER`** (membuka Day 1 Tanah Kosong)
  - **`LANJUTKAN / CONTINUE`** (aktif jika ada save lokal)
  - **`PENGATURAN / SETTINGS`** (bahasa `ID/EN`, BGM/SFX, Import/Export Save JSON)
- Lencana **Cloud/Local Save Status** + tombol cepat mute audio.

### 2.2 Konsep Visual Day 1: Tanah Kosong & Tutorial 4 Langkah
![Day 1 Empty Plot Tutorial](./visuals/02_day1_empty_plot.jpg)

**Alur Onboarding Day 1 (`06:00 AM`, Modal Awal `¥ 25,000`):**
1. Pemain disambut lahan berumput selebar **6 slot grid** dengan kotak blueprint berkedip di `1F`: **`[+] BANGUN LANTAI 1 (LOBBY & LIFT)`**.
2. **Arsitek Chibi Hana** memandu 4 langkah singkat (bisa di-*Skip* kapan saja):
   - *Langkah 1:* Bangun **Lobby Utama + Poros Lift #1** di `1F`.
   - *Langkah 2:* Bangun **Kafe Anime** atau **Apartemen Studio** di sampingnya (animasi *scaffolding* 1.5 detik).
   - *Langkah 3:* Klik ruangan `KOSONG` → pilih kandidat penyewa chibi → tekan **`SEWAKAN!`**.
   - *Langkah 4:* Amati chibi pertama datang, naik lift, dan menghasilkan koin/sewa pertama!

---

## 3. Visual Fitur 2: Gameplay Side-View, Grid Gedung & Tata Letak Adaptif

### 3.1 Konsep Visual Gameplay Inti Side-View
![Side-View Gameplay Concept](./visuals/03_gameplay_sideview.jpg)

### 3.2 Struktur Grid Gedung (`B1` – `1F..NF` – `Rooftop`)

```text
          +---------------------------------------------------------+
ROOFTOP   |  [ Solar Panel (-Biaya) ]   [ Taman Atap (+★) ]  [SIGN] | <-- Naik otomatis di atas lantai tertinggi
          +---------------------------------------------------------+
  3F      | [  Kantor Studio Indie (3 slot)  ] | LIFT | [ Kafe (2) ]|
          +------------------------------------+------+-------------+
  2F      | [ Apartemen 2A (2) ] | [ Apartemen 2B (2) ] | LIFT | ESK| <-- Eskalator 1F-3F kurangi antrean lift
          +----------------------+--------------------+------+----+
  1F      | [   Lobby Utama (2)  ] | LIFT | [  Kafe Anime (2) ]| ESK| <-- Pintu masuk jalan (kiri & kanan)
==========+========================+======+====================+====+== Trotoar & Jalan
  B1      | [ Ruang Utilitas / Panel Listrik (2 slot) ] | (Terbuka ★2)| <-- Basement khusus utilitas
          +---------------------------------------------+-------------+
            Slot 0   Slot 1         Slot 2  Slot 3 Slot 4  Slot 5
                       (Lebar awal 6 slot -> 8 slot ★3 -> 10 slot ★4)
```

### 3.3 Tata Letak UI Adaptif: Landscape (PC/HP) vs Portrait (HP Satu Tangan)

```text
MODE LANDSCAPE (PC & HP Horizontal) — >78% Area Gedung Terbuka
+----------------------------------------------------------------------+
| [☀️ DAY 04 · 09:30 | ★ 4.2 | 👥 24]          [¥ 125,400] [1x][2x][⏸]|
+----------------------------------------------------------------------+
|  💬 Chatter                                              📷 Postcard  |
|                                                                      |
|                     [ KAMERA SIDE-VIEW GEDUNG ]                      |
|                    (Pan drag / Pinch & Wheel Zoom)                   |
|                                                                      |
|                                                         📖 Almanac   |
+----------------------------------------------------------------------+
|  [🏗️ Lantai] [🛏️ Apartemen] [☕ Kafe] [💻 Kantor] [🛗 Lift] [🔧 Upgrade] |
+----------------------------------------------------------------------+

MODE PORTRAIT (HP Satu Tangan) — Safe-Area Notch & Jempol
+----------------------------------+
| [☀️ DAY 04 · 09:30] [¥ 125,400]  |
| [★ 4.2 | 👥 24]     [1x][2x][⏸] |
+----------------------------------+
| 💬 Chatter       📷      📖      |
|                                  |
|       [ GEDUNG SIDE-VIEW ]       |
|       (Scroll vertikal/zoom)     |
|                                  |
+----------------------------------+
| ◀ [🏗️][🛏️][☕][💻][🛗][🔧] ▶     | <-- Scrollable thumb dock (>=44px)
+----------------------------------+
```

---

## 4. Visual Fitur 3: Gameplay Loop, Siklus Hari (`Day 1 → Day N`) & Ekonomi

### 4.1 Core Gameplay Loop
```mermaid
flowchart TD
    A["Tanah Kosong (Day 1 · 06:00)"] --> B["Bangun Lantai & Ruangan\n(Lobby, Kafe, Apartemen, Kantor)"]
    B --> C["Sewakan Ruangan Kosong\n(Pilih Kandidat Chibi -> SEWAKAN!)"]
    C --> D["Siklus Harian 06:00 - 24:00\n(Pagi -> Siang -> Sore -> Malam)"]
    D --> E["Chibi Beraktivitas & Pakai Lift\n(Kafe cetak koin instan, Lift antre H/K/M)"]
    E --> F["Tutup Hari 24:00\n(Rekap Sewa + Sinergi - Listrik + Update ★)"]
    F --> G{"Saldo Negatif?\n(Anti-Soft-Lock)"}
    G -- "Ya" --> H["Bongkar 50% Refund /\nDana Bantuan Kota"]
    G -- "Tidak" --> I["Auto-Save & Masuk Day Berikutnya"]
    H --> I
    I --> J["Upgrade Ruangan Lv.1-3,\nLift Ekspres, B1, & Rooftop"]
    J --> B
```

### 4.2 Ritme 1 Hari & Cuaca Anime (75 Detik @ `1x`)
```text
06:00 ────────── 10:00 ───────────── 16:00 ─────────── 20:00 ────────── 24:00
  │                │                   │                 │                │
  ▼                ▼                   ▼                 ▼                ▼
[PAGI]           [SIANG]             [SORE]            [MALAM]        [TUTUP HARI]
Langit Biru      Terang Cerah        Senja Oranye      Bintang+Neon    Rekap Sewa,
Pekerja Masuk    Tamu Kafe/Toko      Jam Sibuk Turun   Apartemen/      Rating ★ &
& Sarapan Kafe   Ramai Belanja       & Pulang Kantor   Arcade Ramai    Auto-Save
```

---

## 5. Visual Fitur 4: Logistik Lift, Eskalator & AI Chibi NPC

### 5.1 State Machine Chibi & Pemilihan Rute Vertikal
```mermaid
stateDiagram-v2
    [*] --> SpawnAtFloorOrStreet
    SpawnAtFloorOrStreet --> WalkHorizontal: Tujuan sama lantai
    SpawnAtFloorOrStreet --> UseEscalator: Jarak 1-2 lantai (1F-3F) & Eskalator ada
    SpawnAtFloorOrStreet --> WalkToElevator: Tujuan beda lantai

    WalkToElevator --> QueueWait: Tekan tombol Naik/Turun\n(Tampil balon 3F/4F)
    QueueWait --> MoodPenalty: Tunggu > 12s (LED Merah 💢)
    MoodPenalty --> BoardCab: Kabin tiba & muat
    QueueWait --> BoardCab: Kabin tiba & kapasitas cukup

    BoardCab --> RideElevator: Bergerak sesuai SCAN Dispatcher
    RideElevator --> AlightAtTarget: Tiba di lantai tujuan
    UseEscalator --> AlightAtTarget

    AlightAtTarget --> RoomActivity: Masuk Kafe/Kantor/Apartemen\n(Bayar Koin / Kerja / Istirahat)
    RoomActivity --> [*]
```

### 5.2 Aturan Visual Indikator Antrean Lift
| Lama Tunggu Rata-Rata | Lampu LED Pintu Lift | Reaksi Chibi | Dampak ke Gedung |
| :--- | :---: | :--- | :--- |
| `< 5 detik` | 🟢 **Hijau** | Tersenyum (`😊`) | Mood naik, Rating `★` bertambah |
| `5 – 12 detik` | 🟡 **Kuning** | Biasa (`3F`) | Netral |
| `> 12 detik` | 🔴 **Merah** | Kesal (`💢`) + keluhan di Chatter | Mood & Rating `★` turun (solusi: Upgrade Kabin / tambah Eskalator / Lift Ekspres) |

---

## 6. Visual Fitur 5: Cuaca, Malam Neon, Basement `B1`, Eskalator & Rooftop

![Weather Night Rooftop & Basement Concept](./visuals/04_weather_night_rooftop_b1.jpg)

**Detail Fitur di Gambar Konsep Ini:**
- **Cuaca Dinamis per Day:**
  - *Sunny:* Kondisi normal seimbang.
  - *Rainy Day:* Efek rintik hujan diagonal di luar gedung + tamu berteduh ke **Kafe & Minimarket (`+30%` pengunjung)**.
  - *Sakura Breeze:* Kelopak sakura beterbangan di depan menara + **Mood seluruh penghuni `+10%`**.
- **Basement `B1` (Terbuka `★2`):** Menampung **Ruang Utilitas / Panel Listrik** (`+12 Daya`) dengan chibi teknisi supaya lantai atas bebas mesin.
- **Eskalator (`1F–3F`):** Menghubungkan lantai bawah secara langsung sehingga pengunjung kafe/minimarket tidak memenuhi antrean lift pekerja kantor.
- **Rooftop Dinamis:** Selalu menempel di puncak gedung; bisa dipasang **Solar Panel** (hemat biaya perawatan listrik), **Taman Atap** (bonus `+★` & sinergi kantor), dan **Papan Neon Komorebi**.

---

## 7. Visual Fitur 6: Panel Sewa, Rekap `24:00`, Chibi Almanac, Chatter & Upgrade Interior

![UI Modals, Chibi Lineup & Room Upgrades](./visuals/05_ui_modals_and_chibi_sheet.jpg)

### 7.1 Wireframe Detail Tiap Modal UI
1. **Panel Penyewaan (`FOR RENT → SEWAKAN!`):**
   ```text
   +------------------------------------------+
   | 🏠 APARTEMEN 2A — KOSONG (For Rent)      |
   +------------------------------------------+
   | [😊] Mika (Streamer) · ¥ 1,800 / hari    |
   |      Suka: Dekat Kafe | Anti: Bising     |
   |      [ SEWAKAN! ]                        |
   +------------------------------------------+
   | [👔] Ren (Desainer)  · ¥ 1,500 / hari    |
   |      Suka: Lift Cepat                    |
   |      [ SEWAKAN! ]                        |
   +------------------------------------------+
   ```
2. **Rekap Tutup Hari (`24:00`) & Monetisasi Adil:**
   ```text
   +------------------------------------------+
   | 🌙 REKAP HARIAN — DAY 04 SELESAI         |
   +------------------------------------------+
   |  Sewa Apartemen & Kantor : + ¥ 12,400    |
   |  Penjualan Kafe & Toko   : + ¥  4,800    |
   |  Bonus Sinergi Combo     : + ¥  1,200    |
   |  Biaya Listrik & Rawat   : - ¥  4,200    |
   | ---------------------------------------- |
   |  LABA BERSIH             : + ¥ 14,200    |
   |  Rating Gedung: ★ 4.2 (+0.2)             |
   +------------------------------------------+
   |  [ 🎬 Bonus Kontrak x2 (Opsional) ]      | <-- Hanya Android (Rewarded Ad)
   |  [       LANJUT KE DAY 05 ▶       ]      | <-- Tombol utama langsung lanjut
   +------------------------------------------+
   ```
3. **Papan Komentar (*Chibi Chatter Feed*):**
   - Panel melayang ringkas berisi 3–4 celotehan terbaru penghuni (mis. *"Kopi 1F enak banget! ★★★★☆"* atau *"Lift 3F agak antre pas jam 8 pagi 💢"*), memberi petunjuk perbaikan tanpa tabel rumit.
4. **Buku Tamu (*Chibi Almanac*) & Tema Fasad (*Milestone Skins*):**
   - Koleksi profil chibi yang pernah singgah (*Baru → Langganan → Bestie*) + tombol ganti skin gedung (**Cozy Brick**, **Sakura Modern**, **Shibuya Neon**).
5. **Mode Foto (*Tower Postcard*):**
   - Menyembunyikan seluruh tombol HUD, meng-zoom kamera agar seluruh menara dari `1F` sampai atap terlihat utuh, lalu menyimpan gambar PNG bersih dengan watermark *Komorebi Tower*.

---

## 8. Roadmap Progres Rating (`★1 → ★5`) & *New Tower Prestige*

```mermaid
flowchart LR
    S1["★1 Awal\nLobby, Lift #1, Kafe,\nApartemen Studio\n(6 Slot)"] --> S2["★2 Berkembang\nKantor Indie, Minimarket,\nEskalator 1F-3F, B1 Utilitas"]
    S2 --> S3["★3 Menara Ramai\nLift #2 / Ekspres, Arcade,\nAuto-Sewa, Plot 8 Slot"]
    S3 --> S4["★4 Landmark Kota\nRestoran Panorama,\nPlot 10 Slot, Tamu VIP"]
    S4 --> S5["★5 Menara Impian\nPenthouse & Sky Lounge,\nTema Neon Eksklusif"]
    S5 --> PR["New Tower Prestige\nBuka Distrik Pantai / Kampus\n(Almanac & Skin Tetap Utuh)"]
```

---

## 9. Daftar Aset Visual Referensi di Repository
- [01_title_screen.jpg](./visuals/01_title_screen.jpg) — Konsep Title Screen & Maskot Chibi
- [02_day1_empty_plot.jpg](./visuals/02_day1_empty_plot.jpg) — Konsep Tanah Kosong Day 1 & Tutorial Hana
- [03_gameplay_sideview.jpg](./visuals/03_gameplay_sideview.jpg) — Konsep Gameplay Side-View, Lift & HUD
- [04_weather_night_rooftop_b1.jpg](./visuals/04_weather_night_rooftop_b1.jpg) — Konsep Cuaca Hujan, Malam Neon, Rooftop & Basement B1
- [05_ui_modals_chibi_sheet.jpg](./visuals/05_ui_modals_chibi_sheet.jpg) — Konsep Modal Sewa, Rekap 24:00, Chibi Almanac & Upgrade Lv.1–Lv.3
- [interactive_preview.html](./visuals/interactive_preview.html) — Pratinjau HTML Interaktif (Simulasi Lift + Wireframe HP/PC)
