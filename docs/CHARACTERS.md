# Komorebi Tower — Master Draft Karakter Utama & NPC

Dokumen acuan resmi desain karakter dan aset 3D **Komorebi Tower** (Three.js 2.5D + Blender Toon GLB).

---

## Ringkasan Total Cast (`16 Karakter Unik`)

Pada draft awal (`DESIGN.md` & `catalog.ts`), baru terdapat **13 entri** (1 karakter pemandu `Hana`, 3 pengunjung jalanan, dan 9 kandidat penyewa di mana 3 di antaranya masih berupa nama agensi/studio generik).  
Kini seluruh roster resmi ditingkatkan menjadi **16 Karakter Unik Penuh Jiwa** dengan model 3D Blender Toon tersendiri di [`komorebi_characters.glb`](../public/assets/models/komorebi_characters.glb):

- **Karakter Utama (Main / Core Cast):** **2 Karakter** (`Hana Sakura` + `Hiroto "Hiro" Tanaka`)
- **NPC (Non-Playable Characters):** **14 Karakter**, terdiri dari:
  - **6 NPC Penghuni Hunian & Penthouse** (`4 Reguler + 2 VIP`)
  - **3 NPC Pemimpin Kantor & Bisnis** (tokoh pimpinan studio/agensi yang menyewa kantor)
  - **3 NPC Pengunjung Jalanan Khusus** (`2 Reguler + 1 VIP`)
  - **2 NPC Staf Layanan & Utilitas** (`Barista/Lobby + Kasir Konbini/B1`)

**Total Keseluruhan:** `2 Karakter Utama + 14 NPC = 16 Karakter Unik` (`Chibi_hana` s.d. `Chibi_nana`).

---

## A. Karakter Utama (`2 Karakter`)

### 1. Hana Sakura — `vis_hana` (`Chibi_hana`)
- **Pekerjaan:** Arsitek Utama & Mandor Pembangunan Menara
- **Pakaian:** *Komorebi Safety Vest Set* — Helm proyek kuning berlogo daun semanggi hijau, rompi kerja oranye reflektif (`#f97316`), kemeja kerja krem, celana jeans biru, sepatu bot konstruksi cokelat.
- **Wajah:** Mata besar amber berbinar (`warm_sparkle`), alis tegas penuh semangat, pipi merona peach.
- **Ekspresi Khas:** *Antusias Optimis* (senyum `"w"` ceria saat lantai baru jadi; ekspresi cemas fokus saat antrean lift memerah).
- **Ciri Khas:** Helm proyek kuning beremblem Komorebi + gulungan blueprint biru di tangan kanan.
- **Warna Kulit:** `#F5DEC4` (*Warm Ivory / Fair Peach*)
- **Kesukaan:** Matcha latte pagi, pembangunan lantai tepat waktu, taman atap.
- **Kekayaan:** Menengah Mapan — Konsultan Utama (Tabungan/Aset `¥185.000`).

### 2. Hiroto "Hiro" Tanaka — `main_hiro` (`Chibi_hiro`)
- **Pekerjaan:** Pemilik & Manajer Menara *(Protagonis Pemain)*
- **Pakaian:** *Skyline Navy Blazer* — Blazer biru dongker (`#1d4ed8`) di atas kemeja putih bersih, dasi kupu-kupu emas, pin lencana bintang emas di kerah, celana chino krem, sepatu loafer cokelat tua.
- **Wajah:** Mata tajam ramah biru langit (`bright_sky`), tatapan visioner.
- **Ekspresi Khas:** *Ramah Visioner & Percaya Diri*.
- **Ciri Khas:** Rambut belah tengah rapi hitam-navy + tablet manajemen menara bercahaya cyan di tangan kanan.
- **Warna Kulit:** `#E8C3A0` (*Natural Warm Tan*)
- **Kesukaan:** Arsitektur hangat, lift bebas antrean, kopi tubruk panas, pemandangan senja atap.
- **Kekayaan:** Pewaris Lahan / Tycoon Pemula (Modal proyek awal `¥25.000` + Sertifikat Tanah Komorebi).

---

## B. NPC Penghuni Apartemen & Penthouse (`6 NPC`)

| No | Nama & Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan & Sewa |
|---:|---|---|---|---|---|---|---|---|
| 1 | **Mei Takahashi**<br>`ten_mei` / `Chibi_mei` | Ilustrator Lepas | *Mustard Cozy Cardigan* (`#f59e0b`), blus putih, rok lipit cokelat | Mata lavender lembut (`soft_dreamy`), tahi lalat mungil di bawah mata · Kulit `#FBE6D4` | Melamun Kreatif / Senyum Lembut | Rambut bob plum (`#3b2b4a`), jepit rambut kuas merah, buku sketsa teal | Matcha latte hangat, pagi tenang, hujan di jendela kafe | Menengah (`¥45.000`) · Sewa `¥850/hari` |
| 2 | **Kenji Sato**<br>`ten_kenji` / `Chibi_kenji` | Programmer Indie & Game Dev | *Cyber Sky Hoodie Oversize* (`#38bdf8`), kaus hitam, celana kargo abu | Mata biru baja sayu kurang tidur (`sleepy_sharp`) · Kulit `#F1D2B6` | Fokus Koding / Sayu Chill (berbinar di Arcade) | Rambut jabrik hitam (`spiky`), headphone gaming biru di leher | Lift cepat, onigiri Konbini tengah malam, mesin Arcade | Menengah Atas (`¥120.000`) · Sewa `¥920/hari` |
| 3 | **Sora Mizuki**<br>`ten_sora` / `Chibi_sora` | Mahasiswi Musik & Penyanyi | *Pastel Melody Sweater Lilac* (`#a855f7`), rok susu, kaus kaki panjang | Mata magenta berbinar bintang (`idol_sparkle`), pipi merona cerah · Kulit `#FCE4D6` | Riang Bercahaya (hobi bersenandung) | Twin-tails pink sakura berpitakan emas + gitar akustik kayu mini | Taman atap musim sakura, sapaan lobby, kue stroberi Cafe | Pelajar Hemat (`¥28.000`) · Sewa `¥800/hari` |
| 4 | **Ren Kobayashi**<br>`ten_ren` / `Chibi_ren` | Desainer UI/UX Senior | *Emerald Minimalist Turtleneck* (`#10b981`), mantel abu muda, celana hitam | Tatapan presisi mata zamrud (`calm_refined`) · Kulit `#ECCBB0` | Elegan Perfeksionis (tenang & teliti) | Kacamata bingkai perak lensa bening + rambut belah tengah rapi | Cahaya pagi ruang tinggi, espresso, tata ruang simetris | Mapan (`¥340.000`) · Sewa `¥1.050/hari` |
| 5 | **Yuna Hoshino ★**<br>`ten_vip_yuna` / `Chibi_yuna` | Food Vlogger VIP Nasional | *Starlight Honey Trench Coat* (`#fbbf24`) & topi baret pink berry | Mata emas berbintang (`star_eyes_wink`) · Kulit `#FBE8DA` | Ekspresif Kamera (*wink* mengedip ramah) | Baret pink, rambut gelombang pastel, kamera vlog gimbal emas | Restoran bintang tinggi, pastry patisserie, lift bebas antrean | Sangat Kaya VIP (`¥2.400.000`) · Sewa `¥4.500/hari` |
| 6 | **Ryota Kurosawa ★**<br>`ten_vip_ryota` / `Chibi_ryota` | Arsitek Legendaris ★5 | *Obsidian Master Kimono-Suit* (`#334155`) & syal sutra navy | Tatapan berwibawa + kumis/janggut rapi (`wise_gentleman`) · Kulit `#D9AD8B` | Tenang Berwibawa penuh karisma | Rambut perak disisir rapi, janggut perak, tongkat arsitek kuningan | Penthouse puncak, Lift Ekspres, Taman Atap & Neon Sign | Miliarder Ultra-Rich (`¥9.800.000`) · Sewa `¥5.200/hari` |

---

## C. NPC Pemimpin Kantor & Bisnis (`3 NPC`)

| No | Nama & Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan & Sewa |
|---:|---|---|---|---|---|---|---|---|
| 7 | **Tsubasa Akiyama**<br>`ten_studio_pixel` / `Chibi_tsubasa` | Direktur Studio *Komorebi Works* | *Indigo Dev Bomber Jacket* (`#6366f1`), kaus putih, ID lanyard kantor | Mata cokelat cerah penuh ide (`bright_cheer`) · Kulit `#E5BA96` | Energik Rapat Tim (senyum lebar) | Ekor kuda hitam rapi, kartu ID lanyard di dada, konsol genggam | Croissant Cafe pagi untuk tim, ruang kerja terang | Pemilik Usaha Sukses (`¥420.000`) · Sewa `¥2.100/hari` |
| 8 | **Aoi Shimizu**<br>`ten_agency_aoi` / `Chibi_aoi` | Art Director *Aoi Creative Lab* | *Crimson Atelier Apron* (`#f43f5e`), blus biru royal, kulot putih | Mata safir tajam estetis (`sharp_artist`) · Kulit `#F8DFCA` | Fokus Artistik / Kagum Desain | Rambut biru kobalt panjang, kacamata di atas kepala, pena stylus | Camilan matcha Konbini, Taman Atap, fasad Sakura Modern | Mapan Pemilik Agensi (`¥680.000`) · Sewa `¥2.350/hari` |
| 9 | **Haruto Noda**<br>`ten_dev_haruto` / `Chibi_haruto` | Lead Konsultan Web & Audio (*Tech Guild*) | *Teal Commuter Shirt* (`#0d9488`) & rompi jas abu-abu | Alis datar disiplin (`strict_punctual`) · Kulit `#DFB18D` | Serius Tepat Waktu (cemberut saat lift merah) | Earpiece nirkabel emas di telinga + tas kerja kulit cokelat tua | Lift kecepatan tinggi, ketenangan jauh dari suara bising Arcade | Mapan Tinggi (`¥850.000`) · Sewa `¥2.250/hari` |

---

## D. NPC Pengunjung Jalanan & Staf Layanan (`5 NPC`)

| No | Nama & Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan |
|---:|---|---|---|---|---|---|---|---|
| 10 | **Mika Amano**<br>`vis_mika` / `Chibi_mika` | Mahasiswi Seni (Tamu) | *Berry Knit Sweater* (`#fb7185`) & rok suspensi denim | Mata rose berkilau (`sparkle_cheer`) · Kulit `#F7DEC8` | Antusias Ceria Penuh Warna | Bob merah anggur, baret cokelat, tabung poster gambar di punggung | Matcha hangat saat cuaca hujan & bento Konbini | Menengah Bawah (`¥18.000`) |
| 11 | **Kaito Mori**<br>`vis_kaito` / `Chibi_kaito` | Pegawai Kantoran Komuter (Tamu) | *Salaryman Sky Shirt* (`#0ea5e9`), dasi longgar, celana gelap | Tatapan santai (`easygoing`) · Kulit `#E6B995` | Santai Lega Sepulang Kerja | Dasi miring rileks & tas ransel laptop navy di punggung | Makan malam Restoran hangat, Arcade malam, onigiri Konbini | Menengah (`¥55.000`) |
| 12 | **Celeste "Sora VIP" Tachibana ★**<br>`vis_sora_vip` / `Chibi_celeste` | Kritikus Kuliner & Wisatawan VIP (Tamu) | *Imperial Gold Capelet* (`#facc15`) & gaun sutra putih gading | Mata ametis anggun (`refined_critic`) · Kulit `#FAEBDD` | Elegan Kritis Namun Adil | Rambut violet panjang berkilau, tiara emas, buku ulasan bersampul emas | Suasana guguran sakura, Cafe & Restoran Lv.2+, lift cepat | Konglomerat Muda VIP (`¥4.500.000`) |
| 13 | **Kenta Fujimoto**<br>`vis_kenta` / `Chibi_kenta` | Kepala Barista & Penyambut Lobby (Staf) | *Matcha Barista Apron* (`#16a34a`), kemeja putih, topi visor krem | Mata hangat bersahabat + lesung pipi (`warm_smile`) · Kulit `#D69F78` | Ramah Melayani | Topi visor krem & nampan perak berisi cangkir latte hangat | Jam sibuk pagi (07:00–10:00), aroma roti panggang & matcha | Menengah (`¥64.000`) |
| 14 | **Nana Tachibana**<br>`vis_nana` / `Chibi_nana` | Kasir Konbini 24 Jam & Teknisi B1 (Staf) | *Konbini Striped Vest* (`#06b6d4` + garis emas) | Mata amber lincah (`alert_cheer`) · Kulit `#F0CBB0` | Sigap & Semangat 24 Jam | Rambut bob biru malam, bando + headset B1, scanner barcode mini | Shift malam neon Shibuya, cup ramen hangat, panel surya penuh | Menengah Bawah (`¥38.000`) |
