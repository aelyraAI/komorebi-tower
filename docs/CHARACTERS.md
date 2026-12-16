# Komorebi Tower — Master Draft 28 Karakter Utama & NPC

Dokumen acuan resmi desain karakter dan aset 3D **Komorebi Tower** (Three.js 2.5D + Blender Toon GLB + Bespoke Anime Face Decals).

---

## Ringkasan Total Cast (`28 Karakter Unik`)

Pada draft awal (`DESIGN.md` & `catalog.ts`), baru terdapat **13 entri** (1 pemandu `Hana`, 3 tamu jalanan, dan 9 penyewa dengan 3 nama agensi/studio generik).  
Kini seluruh cast diperbanyak dan ditingkatkan drastis menjadi **28 Karakter Unik Penuh Jiwa** dengan model 3D sculpted Blender + tekstur wajah anime ekspresif tersendiri di [`komorebi_characters.glb`](../public/assets/models/komorebi_characters.glb):

- **Karakter Utama (Main / Core Cast):** **2 Karakter** (`Hana Sakura` + `Hiroto "Hiro" Tanaka`)
- **NPC (Non-Playable Characters):** **26 Karakter**, terdiri dari:
  - **12 NPC Penghuni Apartemen & Penthouse** (`8 Reguler + 4 VIP`)
  - **5 NPC Pemimpin Kantor & Profesional** (Studio Game, Agensi Ilustrasi, Konsultan Web, Koki Eksekutif, Dokter Klinik)
  - **6 NPC Pengunjung Jalanan Khusus** (`5 Reguler + 1 VIP`)
  - **3 NPC Staf Layanan & Taman** (Barista Lobby, Kasir Konbini/B1, Florist Taman Atap)

**Total Keseluruhan:** `2 Karakter Utama + 26 NPC = 28 Karakter Unik` (`Chibi_hana` s.d. `Chibi_pipi`).

---

## A. Karakter Utama (`2 Karakter`)

| No | Nama & ID / Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan |
|---:|---|---|---|---|---|---|---|---|
| 1 | **Hana Sakura**<br>`vis_hana` / `Chibi_hana` | Arsitek Utama & Mandor Pembangunan Menara | *Komorebi Safety Vest Set* (helm kuning, rompi oranye reflektif, kemeja krem, jeans biru, bot cokelat) | Mata amber bulat berbinar + pipi `//` peach · Kulit `#F5DEC4` (*Warm Ivory*) | Antusias Optimis (senyum `"w"` ceria) | Helm proyek berlogo daun semanggi hijau, rambut ahoge, & gulungan blueprint biru | Matcha latte pagi, pembangunan lantai tepat waktu, taman atap | Menengah Mapan — Konsultan Utama (`¥185.000`) |
| 2 | **Hiroto "Hiro" Tanaka**<br>`main_hiro` / `Chibi_hiro` | Pemilik & Manajer Menara *(Protagonis Pemain)* | *Skyline Navy Blazer* (blazer dongker, kemeja putih, dasi kupu-kupu & pin bintang emas, chino krem) | Mata biru langit *tsurime* tajam percaya diri · Kulit `#E8C3A0` (*Warm Tan*) | Ramah Visioner & Percaya Diri (senyum miring hangat) | Rambut belah tengah + ahoge, pin emas kerah, & tablet manajemen bercahaya | Arsitektur hangat, lift bebas antrean, kopi tubruk, senja atap | Pewaris Lahan / Tycoon Pemula (Modal `¥25.000` + Lahan) |

---

## B. NPC Penghuni Apartemen & Penthouse (`12 NPC`)

| No | Nama & ID / Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan & Sewa |
|---:|---|---|---|---|---|---|---|---|
| 1 | **Mei Takahashi**<br>`ten_mei` / `Chibi_mei` | Ilustrator Lepas | *Mustard Cozy Cardigan*, blus putih, rok lipit cokelat | Mata lavender *tareme* sayu + tahi lalat + rona `///` · Kulit `#FBE6D4` | Melamun Kreatif / Senyum Lembut | Bob plum tua, jepit kuas merah, buku sketsa teal | Matcha hangat, pagi tenang, rintik hujan | Menengah (`¥45.000`) · Sewa `¥850/hari` |
| 2 | **Kenji Sato**<br>`ten_kenji` / `Chibi_kenji` | Programmer Indie & Game Dev | *Cyber Sky Hoodie Oversize*, celana kargo abu, sneakers putih | Mata biru baja *half-lid* + kantung mata tipikal · Kulit `#F1D2B6` | Fokus Koding / Sayu Santai | Rambut jabrik (`spiky`) & headphone biru di leher | Lift cepat, jajan Konbini malam, Arcade | Menengah Atas (`¥120.000`) · Sewa `¥920/hari` |
| 3 | **Sora Mizuki**<br>`ten_sora` / `Chibi_sora` | Mahasiswi Musik & Penyanyi | *Pastel Melody Sweater Lilac*, rok putih, kaus kaki panjang | Mata magenta berbintang idol · Kulit `#FCE4D6` | Riang Bercahaya (tertawa lebar `D`) | Twin-tails pink sakura pita emas & gitar akustik kayu | Taman atap musim sakura, sapaan lobby, kue stroberi | Pelajar Hemat (`¥28.000`) · Sewa `¥800/hari` |
| 4 | **Ren Kobayashi**<br>`ten_ren` / `Chibi_ren` | Desainer UI/UX Senior | *Emerald Minimalist Turtleneck*, mantel abu, celana slim hitam | Mata zamrud tajam di balik kacamata kotak perak · Kulit `#ECCBB0` | Elegan Perfeksionis (garis bibir tenang) | Kacamata kotak perak, belah tengah rapi, cangkir espresso | Cahaya pagi, espresso ganda, simetri tata letak | Mapan (`¥340.000`) · Sewa `¥1.050/hari` |
| 5 | **Mochi Kirishima**<br>`ten_mochi` / `Chibi_mochi` | Streamer & VTuber Indie | *Nekomimi Pastel Hoodie* bertelinga kucing putih-pink | Mata emas pupil kucing vertikal · Kulit `#FFE9DE` | Usil Imut Mulut Kucing `":3"` + rona `///` | Tudung telinga kucing, jepit pita, & mic podcast pink | Arcade malam, soda stroberi Konbini, WiFi kencang | Menengah Atas (`¥165.000`) · Sewa `¥980/hari` |
| 6 | **Daiki Takeda**<br>`ten_daiki` / `Chibi_daiki` | Atlet Basket & Pelatih Fisik | *Crimson #7 Hoops Jersey* tanpa lengan & headband putih | Mata amber menyala + plester X di pipi + tawa lebar · Kulit `#C68B59` | Bersemangat Penuh Energi | Kulit tan atletis, plester pipi, headband, bola basket oranye | Taman atap pagi, Restoran berprotein, eskalator | Menengah (`¥92.000`) · Sewa `¥900/hari` |
| 7 | **Fumiko Hayakawa**<br>`ten_fumiko` / `Chibi_fumiko` | Novelis Misteri Klasik | *Burgundy Knit Shawl* & rok panjang wol indigo | Mata pemalu di balik kacamata bulat besar + blush halus · Kulit `#F7DFC9` | Misterius Pemalu | Kepang samping indigo, kacamata bulat, buku novel kulit | Hari hujan di Cafe, lantai tenang jauh dari Arcade | Menengah Atas (`¥210.000`) · Sewa `¥940/hari` |
| 8 | **Rio Nishimura**<br>`ten_rio` / `Chibi_rio` | DJ & Produser Musik Elektronik | *Neon Street Bomber* hitam-ungu & sneaker cyan | Tertutup kacamata *Cyberpunk Visor Neon* · Kulit `#E0AC82` | Keren Percaya Diri (senyum miring) | Rambut pirang undercut, visor cyan-ungu, headphone DJ & turntable | Arcade malam, fasad Shibuya Neon, Rooftop Sign | Mapan (`¥280.000`) · Sewa `¥1.020/hari` |
| 9 | **Yuna Hoshino ★**<br>`ten_vip_yuna` / `Chibi_yuna` | Food Vlogger VIP Nasional | *Starlight Honey Trench Coat* & baret pink berry | Mata emas bintang & kedipan kanan (`wink`) · Kulit `#FBE8DA` | Ekspresif Kamera (`wink` ramah) | Baret pink, rambut gelombang pastel, kamera gimbal emas | Restoran ★4+, patisserie Cafe, ulasan cepat | Sangat Kaya VIP (`¥2.400.000`) · Sewa `¥4.500/hari` |
| 10 | **Ryota Kurosawa ★**<br>`ten_vip_ryota` / `Chibi_ryota` | Arsitek Legendaris ★5 | *Obsidian Master Kimono-Suit* & syal sutra navy | Mata amber tajam, alis silver, kumis + janggut rapi · Kulit `#D9AD8B` | Tenang Berwibawa penuh karisma | Rambut perak elegan & tongkat ukur arsitek kuningan | Penthouse puncak, Lift Ekspres, Taman Atap & Sign | Miliarder ★5 (`¥9.800.000`) · Sewa `¥5.200/hari` |
| 11 | **Rei Kanzaki ★**<br>`ten_vip_rei` / `Chibi_rei` | Idol Pop & Aktris Penthouse | *Starlight Idol Dress* lavender-mutiara & pita pink | Mata ametis bintang ganda & bulu mata lentik · Kulit `#FFF0E6` | Mempesona Bintang Panggung (`o` bernyanyi) | Rambut perak-lavender panjang, mahkota mutiara, mic kristal | Lift Ekspres privat, Taman Atap sakura, Penthouse Lv.3 | Superstar VIP (`¥6.200.000`) · Sewa `¥4.950/hari` |
| 12 | **Genji Saionji ★**<br>`ten_vip_genji` / `Chibi_genji` | Sultan Kolektor Seni & Upacara Teh | *Grand Shogun Haori* brokat cokelat-emas & obi sutra | Mata terpejam tersenyum damai (`⌣ ⌣`) + kumis klasik · Kulit `#D6A680` | Bijaksana Tenang (*Serene Fox Smile*) | Kumis melengkung, haori brokat emas, & kipas lipat | Lantai tinggi tenang, matcha Cafe pagi, Taman Atap Zen | Ultra-Billionaire (`¥18.000.000`) · Sewa `¥5.600/hari` |

---

## C. NPC Pemimpin Kantor & Profesional (`5 NPC`)

| No | Nama & ID / Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan & Sewa |
|---:|---|---|---|---|---|---|---|---|
| 13 | **Tsubasa Akiyama**<br>`ten_studio_pixel` / `Chibi_tsubasa` | Direktur Studio *Komorebi Works* | *Indigo Dev Bomber Jacket*, kaus putih, lanyard ID | Mata cokelat cerah + senyum gigi lebar · Kulit `#E5BA96` | Energik Rapat Tim | Ekor kuda hitam rapi, kartu lanyard, gamepad genggam | Croissant Cafe pagi untuk tim, kantor terang | Pengusaha Sukses (`¥420.000`) · Sewa `¥2.100/hari` |
| 14 | **Aoi Shimizu**<br>`ten_agency_aoi` / `Chibi_aoi` | Art Director *Aoi Creative Lab* | *Crimson Atelier Apron*, blus biru royal, kulot putih | Mata safir *tsurime* bersayap tajam · Kulit `#F8DFCA` | Fokus Artistik / Kagum Estetika | Rambut biru kobalt panjang, kacamata di kepala, pena stylus | Camilan matcha Konbini, Taman Atap, Sakura Modern | Mapan (`¥680.000`) · Sewa `¥2.350/hari` |
| 15 | **Haruto Noda**<br>`ten_dev_haruto` / `Chibi_haruto` | Konsultan Audio & Web (*Tech Guild*) | *Teal Commuter Shirt* & rompi jas abu-abu | Alis datar berkerut serius & mata sempit · Kulit `#DFB18D` | Serius Tepat Waktu (tegas!) | Earpiece nirkabel emas & tas kerja kulit cokelat tua | Lift cepat, ketenangan jauh dari suara bising Arcade | Mapan Tinggi (`¥850.000`) · Sewa `¥2.250/hari` |
| 16 | **Gin Watanabe**<br>`ten_chef_gin` / `Chibi_gin` | Koki Eksekutif & Konsultan Kuliner | *Master Chef Double Coat* putih & syal merah | Mata melengkung puas + kumis cokelat tebal melingkar · Kulit `#D49B72` | Bersemangat Bangga (`"O!"` puas) | Topi koki tinggi putih (*toque*), kumis tebal, sendok sup perak | Restoran ramai, Cafe bakery pagi, pengiriman tepat waktu | Koki Selebritas (`¥1.150.000`) · Sewa `¥2.450/hari` |
| 17 | **Dr. Akari Hori**<br>`ten_doc_akari` / `Chibi_akari` | Dokter Klinik & Konsultan Kesehatan | *Clinic White Coat* jas dokter & stetoskop mint | Mata hijau-teal lembut + kacamata bulat + senyum ramah · Kulit `#FDE7D9` | Lembut Menenangkan Penuh Empati | Sanggul rambut marun, klip medik hijau, stetoskop di bahu | Taman Atap hijau, Panel Surya ramah lingkungan, lift halus | Kepala Klinik (`¥1.400.000`) · Sewa `¥2.600/hari` |

---

## D. NPC Pengunjung Jalanan & Staf Layanan (`9 NPC`)

| No | Nama & ID / Prefab | Pekerjaan | Pakaian | Wajah & Warna Kulit | Ekspresi | Ciri Khas | Kesukaan | Kekayaan |
|---:|---|---|---|---|---|---|---|---|
| 18 | **Mika Amano**<br>`vis_mika` / `Chibi_mika` | Mahasiswi Seni (Tamu) | *Berry Knit Sweater*, rok suspensi denim | Mata rose berkilau + bintik *freckles* di pipi · Kulit `#F7DEC8` | Antusias Ceria Penuh Warna | Bob merah anggur, baret cokelat, tabung gambar gulung | Matcha hangat saat hujan & bento Konbini | Menengah Bawah (`¥18.000`) |
| 19 | **Kaito Mori**<br>`vis_kaito` / `Chibi_kaito` | Pegawai Kantoran Komuter (Tamu) | *Salaryman Sky Shirt*, dasi kendur, celana gelap | Mata sayu rileks + senyum miring lega · Kulit `#E6B995` | Santai Lega Sepulang Kerja | Dasi miring santai & tas ransel laptop navy | Makan malam Restoran, Arcade malam, Konbini | Menengah (`¥55.000`) |
| 20 | **Celeste "Sora VIP" Tachibana ★**<br>`vis_sora_vip` / `Chibi_celeste` | Reviewer Kuliner & Wisata VIP (Tamu) | *Imperial Gold Capelet* & gaun sutra gading | Mata violet *tsurime* tajam + alis terangkat · Kulit `#FAEBDD` | Elegan Kritis Namun Adil | Rambut violet panjang, tiara emas, buku ulasan bersampul emas | Suasana guguran sakura, Cafe & Restoran Lv.2+, lift cepat | Konglomerat Muda VIP (`¥4.500.000`) |
| 21 | **Kenta Fujimoto**<br>`vis_kenta` / `Chibi_kenta` | Kepala Barista & Penyambut Lobby (Staf) | *Komorebi Matcha Barista Apron* & topi visor krem | Mata cokelat ramah + lesung pipi & tawa hangat · Kulit `#D69F78` | Ramah Melayani | Topi visor krem & nampan perak berisi latte panas | Jam sibuk pagi (07:00–10:00), aroma roti panggang & matcha | Menengah (`¥64.000`) |
| 22 | **Nana Tachibana**<br>`vis_nana` / `Chibi_nana` | Kasir Konbini 24 Jam & Teknisi B1 (Staf) | *Konbini Striped Vest* putih-toska-emas & polo navy | Mata amber berbinar bintang + mulut terbuka ceria · Kulit `#F0CBB0` | Sigap & Semangat 24 Jam | Bob biru malam, bando + headset B1, scanner barcode | Shift malam neon Shibuya, cup ramen panas, daya B1/surya penuh | Menengah Bawah (`¥38.000`) |
| 23 | **Takeo Honda**<br>`vis_takeo` / `Chibi_takeo` | Kurir Pos & Paket Ekspres (Tamu) | *Express Courier Blue* & topi kurir biru | Mata melengkung ceria `^ ^` + kumis silver ramah · Kulit `#D9A57C` | Ramah Ceria (*Ojisan* penuh semangat) | Topi kurir biru, kumis hangat, & kotak paket kardus di tangan | Lift tidak macet, Lobby terang, eskalator cepat 1F–3F | Menengah (`¥74.000`) |
| 24 | **Koharu Mizuno**<br>`vis_koharu` / `Chibi_koharu` | Penjaga Taman & Penjual Bunga (Staf) | *Botanical Straw Hat* topi jerami & gaun kebun zaitun | Mata hijau daun lembut + *freckles* alami · Kulit `#F6DCC4` | Ceria Lembut (*Sunny Garden Smile*) | Topi jerami berpita hijau, kepang kembar, gembor penyiram tanaman | Cuaca cerah & sakura, Taman Atap luas, kehijauan menara | Menengah (`¥52.000`) |
| 25 | **Leo Fernandez**<br>`vis_leo` / `Chibi_leo` | Turis Fotografer Arsitektur (Tamu) | *Aloha Sunset Shirt* oranye tropis & bucket hat krem | Mata cokelat cerah + alis tebal & senyum lebar gigi putih · Kulit `#9A6340` | Ramah Antusias (*Traveler Grin*) | Kulit tan hangat cokelat gelap, rambut ikal mengembang, kamera DSLR | Pemandangan senja atap, *Tower Postcard*, Restoran khas | Menengah Atas (`¥310.000`) |
| 26 | **Yuki "Pipi" Aoyama**<br>`vis_pipi` / `Chibi_pipi` | Siswi Penggemar Arcade & Es Krim (Tamu) | *Navy Sailor Seifuku* & ransel randoseru merah | Mata oranye berbinar bintang raksasa + mulut `":3"` · Kulit `#FFE8D9` | Polos Bersemangat & Bahagia | Cepol ganda *odango* oranye madu, kerah pelaut, es krim stroberi | Mesin Arcade lantai 2+, es krim & permen Konbini, Cafe | Pelajar SD (`¥4.500`) |
