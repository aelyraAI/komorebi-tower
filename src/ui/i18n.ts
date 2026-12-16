import type { LanguageCode, LocalizedText } from '@core/types';

export type { LanguageCode };

const DICTIONARY = {
  id: {
    // App & Title
    'app.title': 'KOMOREBI TOWER',
    'app.subtitle': 'Bangun Menara Impian Chibi di Atas Cahaya Pagi',
    'title.newTower': 'Mulai Baru',
    'title.continue': 'Lanjutkan',
    'title.settings': 'Pengaturan',
    'title.noSave': 'Belum ada menara tersimpan',
    'title.saveInfo': 'Day {day} · ★{star} · {money}',
    'title.offlineBadge': '100% Offline Playable',
    'title.soundOn': 'Suara Aktif',
    'title.soundOff': 'Suara Bisu',

    // Common
    'common.close': 'Tutup',
    'common.cancel': 'Batal',
    'common.confirm': 'Konfirmasi',
    'common.back': 'Kembali',
    'common.skip': 'Lewati',
    'common.next': 'Lanjut',
    'common.done': 'Selesai',
    'common.locked': 'Terkunci',
    'common.unlocked': 'Terbuka',
    'common.active': 'Aktif',
    'common.apply': 'Gunakan',
    'common.yes': 'Ya',
    'common.no': 'Tidak',

    // HUD
    'hud.day': 'DAY {day}',
    'hud.phase.morning': 'Pagi',
    'hud.phase.afternoon': 'Siang',
    'hud.phase.evening': 'Sore',
    'hud.phase.night': 'Malam',
    'hud.weather.sunny': 'Cerah',
    'hud.weather.rainy': 'Hujan (+30% Kafe)',
    'hud.weather.sakura': 'Sakura (+10% Mood)',
    'hud.pop': 'Populasi',
    'hud.power': 'Daya',
    'hud.speed.pause': 'Jeda',
    'hud.speed.1x': '1x',
    'hud.speed.2x': '2x',
    'hud.cam.1f': '1F',
    'hud.cam.top': 'Atap',
    'hud.chatter': 'Chatter',
    'hud.rooms': 'Ruangan',
    'hud.crewCap': 'Kapasitas Kru Proyek: {cap} pekerja',
    'hud.almanac': 'Almanac',
    'hud.postcard': 'Postcard',
    'hud.settings': 'Menu',
    'hud.eventResolve': 'Tangani',

    // Build Dock
    'dock.floorUp': '+1 Lantai ({cost})',
    'dock.floorB1': '+Basement B1 ({cost})',
    'dock.expand8': 'Lahan 8 Slot ({cost})',
    'dock.expand10': 'Lahan 10 Slot ({cost})',
    'dock.cat.all': 'Semua',
    'dock.cat.infrastructure': 'Akses',
    'dock.cat.commercial': 'Toko',
    'dock.cat.residential': 'Hunian',
    'dock.cat.office': 'Kantor',
    'dock.cat.utility': 'Utilitas',
    'dock.cat.rooftop': 'Atap',
    'dock.placing': 'Mode Bangun: {name} · Ketuk slot di menara',
    'dock.cancelPlace': 'Batal Pilih',
    'dock.needStar': 'Butuh ★{star}',
    'dock.slots': '{n} slot',
    'dock.powerCost': '-{n}⚡',
    'dock.powerGain': '+{n}⚡',
    'dock.selectedRoom': '{name} · {floor} (Lv.{level})',
    'dock.action.rent': 'Sewakan',
    'dock.action.inspect': 'Detail',
    'dock.action.upgrade': 'Upgrade ({cost})',
    'dock.action.repair': 'Perbaiki',
    'dock.action.demolish': 'Bongkar (+{refund})',
    'dock.maxLevel': 'Maks Lv.5',

    // Tutorial
    'tut.speaker': 'Arsitek Hana',
    'tut.stepLabel': 'Langkah {step} / 4',
    'tut.step1.title': 'Bangun Fondasi Lantai 1',
    'tut.step1.body': 'Tekan "+1 Lantai" di bawah, lalu pasang Lobby Utama dan Poros Lift Pertama di 1F!',
    'tut.step2.title': 'Tambah Kafe atau Apartemen',
    'tut.step2.body': 'Pilih Kafe Anime atau Apartemen Studio dan letakkan di sebelah Lobby untuk menarik chibi pertama.',
    'tut.step3.title': 'Sewakan Ruangan Kosong',
    'tut.step3.body': 'Ketuk ruangan bertanda KOSONG lalu pilih kandidat chibi dan tekan "Sewakan!"',
    'tut.step4.title': 'Nikmati Menara Hidup!',
    'tut.step4.body': 'Amati chibi datang dari jalan, naik lift, jajan kopi, dan menghasilkan pendapatan harian.',

    // Tenant & Room Modal
    'tenant.title': '{name} · {floor}',
    'tenant.level': 'Level {level}/3',
    'tenant.status.vacant': 'KOSONG — Siap Disewakan',
    'tenant.status.occupied': 'Disewa oleh {name}',
    'tenant.status.operating': 'Aktif Beroperasi',
    'tenant.status.incident': 'Butuh Perbaikan Ringan!',
    'tenant.rentPerDay': '{amount}/hari',
    'tenant.chooseCandidate': 'Pilih Kandidat Penyewa (For Rent)',
    'tenant.noCandidates': 'Semua kandidat yang cocok sudah menyewa di menara ini.',
    'tenant.rentBtn': 'Sewakan!',
    'tenant.autoRent': 'Auto-Sewa Otomatis',
    'tenant.autoRentLock': 'Buka di ★3',
    'tenant.upgradeTitle': 'Tingkatkan Ruangan',
    'tenant.upgradeBtn': 'Upgrade ke Lv.{level} ({cost})',
    'tenant.repairBtn': 'Perbaiki Sekarang',
    'tenant.demolishBtn': 'Bongkar (+{refund})',
    'tenant.demolishCritical': 'Struktur utama (Lobby 1F / Lift terakhir) tidak bisa dibongkar saat masih ada lantai atas.',
    'tenant.synergyHint': 'Daya: {power} · Kapasitas: {cap} chibi',
    'tenant.synergyMorning': '☕ Morning Fuel (+25% Kafe)',
    'tenant.synergyWorkLife': '🌿 Work-Life (+20% Sewa)',
    'tenant.synergyNoise': '⚠️ Bising: Arcade sebelah Apartemen (-Mood)',
    'tenant.bonusBusyStreet': '🏙️ Lantai Ramai (+15%)',
    'tenant.bonusSkyView': '✨ Pemandangan Tinggi (+{pct}%)',
    'tenant.needUtilityB1': '🔒 Lv.4+ butuh Ruang Utilitas (B1)',

    // My Rooms & Mission Strip
    'missions.claim': 'Klaim +{reward}',
    'myrooms.title': 'Daftar Ruangan Saya',
    'myrooms.total': 'Total Ruangan',
    'myrooms.rent': 'Sewa / Hari',
    'myrooms.help': 'Butuh Bantuan',
    'myrooms.tab.all': 'Semua',
    'myrooms.tab.alerts': 'Masalah',
    'myrooms.empty': 'Belum ada ruangan di kategori ini.',
    'myrooms.status.incident': 'Perlu Perbaikan!',
    'myrooms.status.building': 'Sedang Dibangun...',
    'myrooms.status.vacant': 'Belum Disewa',
    'myrooms.status.ok': 'Beroperasi Baik',
    'myrooms.focusBtn': 'Lihat',

    // Chibi Inspector Modal
    'chibi.cat.main': 'KARAKTER UTAMA',
    'chibi.cat.tenant': 'PENGHUNI MENARA',
    'chibi.cat.visitor': 'PENGUNJUNG',
    'chibi.cat.staff': 'STAF LAYANAN',
    'chibi.cat.worker': 'TIM KONSTRUKSI',
    'chibi.vipBadge': 'VIP ★',
    'chibi.moodLabel': 'Suasana Hati',
    'chibi.state.walking': 'Berjalan ke {floor}',
    'chibi.state.waiting_elevator': 'Mengantre Lift ke {floor}',
    'chibi.state.riding_elevator': 'Di Dalam Lift ke {floor}',
    'chibi.state.using_escalator': 'Naik Eskalator ke {floor}',
    'chibi.state.in_room': 'Beraktivitas di {floor}',
    'chibi.state.working_construction': 'Membangun & merakit di {floor}',
    'chibi.state.leaving': 'Pulang meninggalkan menara',
    'chibi.workerBio': 'Tim konstruksi andalan Komorebi Tower dengan helm keselamatan dan perkakas lengkap.',
    'chibi.trait': 'Ciri Khas',
    'chibi.likes': 'Kesukaan',
    'chibi.outfit': 'Pakaian',
    'chibi.wealth': 'Kekayaan',
    'chibi.focusFloor': 'Lihat di {floor}',

    // Daily Summary Modal
    'summary.title': 'Rekap Harian — Day {day}',
    'summary.subtitle': 'Jam operasional 06:00–24:00 selesai & tersimpan otomatis',
    'summary.rent': 'Sewa Apartemen & Kantor',
    'summary.sales': 'Penjualan Kafe, Toko & Arcade',
    'summary.synergy': 'Bonus Sinergi Menara',
    'summary.upkeep': 'Biaya Listrik & Perawatan',
    'summary.netProfit': 'Laba Bersih',
    'summary.balance': 'Saldo Baru',
    'summary.star': 'Rating Menara',
    'summary.mood': 'Rata-rata Mood',
    'summary.redQueue': 'Antrean Lift Merah',
    'summary.reward2x': 'Bonus Kontrak x2 (Opsional)',
    'summary.rewardApplied': 'Bonus x2 Sudah Diterima!',
    'summary.cityGrant': 'Klaim Dana Bantuan Kota (+¥5,000)',
    'summary.continueDay': 'Lanjut ke Day {nextDay} ▶',

    // Chatter Feed
    'chatter.title': 'Chibi Chatter',
    'chatter.empty': 'Belum ada komentar penghuni. Bangun kafe atau apartemen!',

    // Almanac Modal
    'almanac.title': 'Buku Tamu & Fasad',
    'almanac.tab.chibis': 'Chibi Almanac',
    'almanac.tab.milestones': 'Milestone',
    'almanac.tab.skins': 'Tema Fasad',
    'almanac.empty': 'Belum ada chibi yang singgah. Sambut pengunjung pertamamu!',
    'almanac.visits': '{n}x kunjungan · Day {day}',
    'almanac.fam.new': 'Baru',
    'almanac.fam.regular': 'Langganan',
    'almanac.fam.bestie': 'Bestie',
    'almanac.vip': 'VIP',
    'almanac.ms.done': 'Selesai (Day {day})',
    'almanac.ms.pending': 'Belum Tercapai',
    'almanac.skin.locked': 'Buka lewat Milestone',

    // Postcard Modal
    'postcard.title': 'Tower Postcard',
    'postcard.caption': 'Foto bersih tanpa HUD — siap dibagikan!',
    'postcard.retake': 'Foto Ulang',
    'postcard.download': 'Simpan PNG',
    'postcard.share': 'Bagikan',
    'postcard.shared': 'Postcard dibagikan!',
    'postcard.downloaded': 'Postcard disimpan!',
    'postcard.empty': 'Memotret menara...',

    // Prestige Modal
    'prestige.title': 'Ekspansi Distrik (Prestige ★5)',
    'prestige.lockedTitle': 'Menara Belum Mencapai ★5',
    'prestige.lockedDesc': 'Capai Rating ★5.0 untuk membuka distrik baru! Chibi Almanac dan Tema Fasad akan tetap tersimpan permanen.',
    'prestige.unlockedDesc': 'Selamat! Menaramu menjadi ikon kota. Pilih distrik baru untuk memulai menara baru sambil mempertahankan semua koleksi Almanac & Skin Fasad.',
    'prestige.district.seaside': 'Distrik Pinggir Pantai',
    'prestige.district.seasideDesc': 'Angin laut segar dengan bonus kafe pagi & wisatawan ramah.',
    'prestige.district.campus': 'Distrik Kampus Sakura',
    'prestige.district.campusDesc': 'Ramai mahasiswa & studio kreatif dengan trafik lift dinamis.',
    'prestige.startBtn': 'Buka Distrik Baru',

    // Settings & Save Modal
    'settings.title': 'Pengaturan & Save Data',
    'settings.audio': 'Audio',
    'settings.bgm': 'Volume BGM',
    'settings.sfx': 'Volume SFX',
    'settings.language': 'Bahasa / Language',
    'settings.saveSection': 'Portabilitas Save (JSON)',
    'settings.exportCopy': 'Salin JSON',
    'settings.exportDownload': 'Unduh .json',
    'settings.importBtn': 'Impor JSON',
    'settings.importFile': 'Pilih File .json',
    'settings.importPlaceholder': 'Tempel JSON save Komorebi Tower di sini...',
    'settings.copyOk': 'Save JSON disalin ke clipboard!',
    'settings.importOk': 'Save berhasil dimuat!',
    'settings.importErr': 'Format save JSON tidak valid.',
    'settings.toTitle': 'Kembali ke Title Screen',
    'settings.exitTitle': 'Keluar dari Komorebi Tower?',
    'settings.exitDesc': 'Progres sudah tersimpan otomatis di perangkat ini.',
    'settings.exitConfirm': 'Keluar Game',
  },
  en: {
    'app.title': 'KOMOREBI TOWER',
    'app.subtitle': 'Build a Cozy Anime Chibi Tower Under Morning Sunlight',
    'title.newTower': 'New Tower',
    'title.continue': 'Continue',
    'title.settings': 'Settings',
    'title.noSave': 'No saved tower found yet',
    'title.saveInfo': 'Day {day} · ★{star} · {money}',
    'title.offlineBadge': '100% Offline Playable',
    'title.soundOn': 'Audio On',
    'title.soundOff': 'Muted',

    'common.close': 'Close',
    'common.cancel': 'Cancel',
    'common.confirm': 'Confirm',
    'common.back': 'Back',
    'common.skip': 'Skip',
    'common.next': 'Next',
    'common.done': 'Done',
    'common.locked': 'Locked',
    'common.unlocked': 'Unlocked',
    'common.active': 'Active',
    'common.apply': 'Apply',
    'common.yes': 'Yes',
    'common.no': 'No',

    'hud.day': 'DAY {day}',
    'hud.phase.morning': 'Morning',
    'hud.phase.afternoon': 'Afternoon',
    'hud.phase.evening': 'Evening',
    'hud.phase.night': 'Night',
    'hud.weather.sunny': 'Sunny',
    'hud.weather.rainy': 'Rainy (+30% Cafe)',
    'hud.weather.sakura': 'Sakura (+10% Mood)',
    'hud.pop': 'Pop',
    'hud.power': 'Power',
    'hud.speed.pause': 'Pause',
    'hud.speed.1x': '1x',
    'hud.speed.2x': '2x',
    'hud.cam.1f': '1F',
    'hud.cam.top': 'Top',
    'hud.chatter': 'Chatter',
    'hud.rooms': 'Rooms',
    'hud.crewCap': 'Construction Crew Capacity: {cap} workers',
    'hud.almanac': 'Almanac',
    'hud.postcard': 'Postcard',
    'hud.settings': 'Menu',
    'hud.eventResolve': 'Resolve',

    'dock.floorUp': '+1 Floor ({cost})',
    'dock.floorB1': '+Basement B1 ({cost})',
    'dock.expand8': 'Expand 8 Slots ({cost})',
    'dock.expand10': 'Expand 10 Slots ({cost})',
    'dock.cat.all': 'All',
    'dock.cat.infrastructure': 'Access',
    'dock.cat.commercial': 'Shops',
    'dock.cat.residential': 'Living',
    'dock.cat.office': 'Office',
    'dock.cat.utility': 'Utility',
    'dock.cat.rooftop': 'Rooftop',
    'dock.placing': 'Build Mode: {name} · Tap a slot on the tower',
    'dock.cancelPlace': 'Cancel',
    'dock.needStar': 'Needs ★{star}',
    'dock.slots': '{n} slots',
    'dock.powerCost': '-{n}⚡',
    'dock.powerGain': '+{n}⚡',
    'dock.selectedRoom': '{name} · {floor} (Lv.{level})',
    'dock.action.rent': 'Rent',
    'dock.action.inspect': 'Details',
    'dock.action.upgrade': 'Upgrade ({cost})',
    'dock.action.repair': 'Repair',
    'dock.action.demolish': 'Demolish (+{refund})',
    'dock.maxLevel': 'Max Lv.5',

    'tut.speaker': 'Architect Hana',
    'tut.stepLabel': 'Step {step} / 4',
    'tut.step1.title': 'Build the 1F Foundation',
    'tut.step1.body': 'Tap "+1 Floor" below, then place a Main Lobby and your first Elevator on 1F!',
    'tut.step2.title': 'Add a Cafe or Apartment',
    'tut.step2.body': 'Pick Anime Cafe or Studio Apartment and place it beside the Lobby to welcome chibis.',
    'tut.step3.title': 'Rent Out Vacant Rooms',
    'tut.step3.body': 'Tap a VACANT room, choose a chibi candidate, and hit "Rent!"',
    'tut.step4.title': 'Watch Your Tower Come Alive!',
    'tut.step4.body': 'Watch chibis arrive from the street, ride elevators, grab coffee, and earn daily profits.',

    'tenant.title': '{name} · {floor}',
    'tenant.level': 'Level {level}/3',
    'tenant.status.vacant': 'VACANT — Ready to Rent',
    'tenant.status.occupied': 'Occupied by {name}',
    'tenant.status.operating': 'Operating Normally',
    'tenant.status.incident': 'Minor Repair Needed!',
    'tenant.rentPerDay': '{amount}/day',
    'tenant.chooseCandidate': 'Choose Tenant Candidate (For Rent)',
    'tenant.noCandidates': 'All matching candidates are already living or working in your tower.',
    'tenant.rentBtn': 'Rent!',
    'tenant.autoRent': 'Auto-Rent Vacant Rooms',
    'tenant.autoRentLock': 'Unlocks at ★3',
    'tenant.upgradeTitle': 'Upgrade Room',
    'tenant.upgradeBtn': 'Upgrade to Lv.{level} ({cost})',
    'tenant.repairBtn': 'Repair Now',
    'tenant.demolishBtn': 'Demolish (+{refund})',
    'tenant.demolishCritical': 'Critical core structure (1F Lobby / sole elevator) cannot be demolished while upper floors exist.',
    'tenant.synergyHint': 'Power: {power} · Capacity: {cap} chibis',
    'tenant.synergyMorning': '☕ Morning Fuel (+25% Cafe)',
    'tenant.synergyWorkLife': '🌿 Work-Life (+20% Rent)',
    'tenant.synergyNoise': '⚠️ Noise: Arcade beside Apartment (-Mood)',
    'tenant.bonusBusyStreet': '🏙️ Busy Street (+15%)',
    'tenant.bonusSkyView': '✨ Sky View (+{pct}%)',
    'tenant.needUtilityB1': '🔒 Lv.4+ needs Basement Utility (B1)',

    'missions.claim': 'Claim +{reward}',
    'myrooms.title': 'My Rooms',
    'myrooms.total': 'Total Rooms',
    'myrooms.rent': 'Daily Rent',
    'myrooms.help': 'Need Help',
    'myrooms.tab.all': 'All',
    'myrooms.tab.alerts': 'Alerts',
    'myrooms.empty': 'No rooms in this category yet.',
    'myrooms.status.incident': 'Needs Repair!',
    'myrooms.status.building': 'Under Construction...',
    'myrooms.status.vacant': 'For Rent',
    'myrooms.status.ok': 'Operating Smoothly',
    'myrooms.focusBtn': 'View',

    // Chibi Inspector Modal
    'chibi.cat.main': 'MAIN CAST',
    'chibi.cat.tenant': 'TOWER RESIDENT',
    'chibi.cat.visitor': 'VISITOR',
    'chibi.cat.staff': 'SERVICE STAFF',
    'chibi.cat.worker': 'CONSTRUCTION CREW',
    'chibi.vipBadge': 'VIP ★',
    'chibi.moodLabel': 'Current Mood',
    'chibi.state.walking': 'Walking to {floor}',
    'chibi.state.waiting_elevator': 'Waiting for Lift to {floor}',
    'chibi.state.riding_elevator': 'Riding Elevator to {floor}',
    'chibi.state.using_escalator': 'Riding Escalator to {floor}',
    'chibi.state.in_room': 'Relaxing on {floor}',
    'chibi.state.working_construction': 'Building & assembling on {floor}',
    'chibi.state.leaving': 'Heading home',
    'chibi.workerBio': 'Dedicated Komorebi Tower construction crew equipped with safety gear and power tools.',
    'chibi.trait': 'Signature Trait',
    'chibi.likes': 'Likes',
    'chibi.outfit': 'Outfit',
    'chibi.wealth': 'Wealth Tier',
    'chibi.focusFloor': 'Focus Camera on {floor}',

    'summary.title': 'Daily Summary — Day {day}',
    'summary.subtitle': '06:00–24:00 operations complete & auto-saved',
    'summary.rent': 'Apartment & Office Rent',
    'summary.sales': 'Cafe, Shop & Arcade Sales',
    'summary.synergy': 'Tower Synergy Bonus',
    'summary.upkeep': 'Power & Maintenance',
    'summary.netProfit': 'Net Profit',
    'summary.balance': 'New Balance',
    'summary.star': 'Tower Rating',
    'summary.mood': 'Average Mood',
    'summary.redQueue': 'Red Queue Alerts',
    'summary.reward2x': '2x Contract Bonus (Optional)',
    'summary.rewardApplied': '2x Bonus Applied!',
    'summary.cityGrant': 'Claim City Emergency Grant (+¥5,000)',
    'summary.continueDay': 'Continue to Day {nextDay} ▶',

    'chatter.title': 'Chibi Chatter',
    'chatter.empty': 'No resident chatter yet. Build a cafe or apartment!',

    'almanac.title': 'Chibi Almanac & Skins',
    'almanac.tab.chibis': 'Chibi Almanac',
    'almanac.tab.milestones': 'Milestones',
    'almanac.tab.skins': 'Facade Skins',
    'almanac.empty': 'No chibis met yet. Welcome your first visitors!',
    'almanac.visits': '{n} visits · Day {day}',
    'almanac.fam.new': 'New',
    'almanac.fam.regular': 'Regular',
    'almanac.fam.bestie': 'Bestie',
    'almanac.vip': 'VIP',
    'almanac.ms.done': 'Unlocked (Day {day})',
    'almanac.ms.pending': 'In Progress',
    'almanac.skin.locked': 'Unlock via Milestone',

    'postcard.title': 'Tower Postcard',
    'postcard.caption': 'Clean HUD-free snapshot — ready to save or share!',
    'postcard.retake': 'Retake',
    'postcard.download': 'Save PNG',
    'postcard.share': 'Share',
    'postcard.shared': 'Postcard shared!',
    'postcard.downloaded': 'Postcard downloaded!',
    'postcard.empty': 'Capturing tower snapshot...',

    'prestige.title': 'District Prestige (★5)',
    'prestige.lockedTitle': 'Reach ★5 Tower Rating First',
    'prestige.lockedDesc': 'Grow your tower to ★5.0 to unlock new districts! Your Chibi Almanac and Facade Skins stay permanently.',
    'prestige.unlockedDesc': 'Congratulations! Your tower is a city icon. Start fresh in a new district while keeping every Chibi Almanac entry & Facade Skin.',
    'prestige.district.seaside': 'Seaside Harbor District',
    'prestige.district.seasideDesc': 'Breezy oceanfront avenue with brisk morning cafe commuters.',
    'prestige.district.campus': 'Sakura Campus District',
    'prestige.district.campusDesc': 'Lively university & indie studio quarter with dynamic lift traffic.',
    'prestige.startBtn': 'Launch New District',

    'settings.title': 'Settings & Save Data',
    'settings.audio': 'Audio',
    'settings.bgm': 'BGM Volume',
    'settings.sfx': 'SFX Volume',
    'settings.language': 'Language / Bahasa',
    'settings.saveSection': 'Save Portability (JSON)',
    'settings.exportCopy': 'Copy JSON',
    'settings.exportDownload': 'Download .json',
    'settings.importBtn': 'Import JSON',
    'settings.importFile': 'Pick .json File',
    'settings.importPlaceholder': 'Paste Komorebi Tower JSON save here...',
    'settings.copyOk': 'Save JSON copied to clipboard!',
    'settings.importOk': 'Save loaded successfully!',
    'settings.importErr': 'Invalid save JSON payload.',
    'settings.toTitle': 'Return to Title Screen',
    'settings.exitTitle': 'Exit Komorebi Tower?',
    'settings.exitDesc': 'Your progress is safely auto-saved locally.',
    'settings.exitConfirm': 'Exit Game',
  },
} as const;

export type TranslationKey = keyof (typeof DICTIONARY)['id'];

let currentLang: LanguageCode = 'id';
const listeners = new Set<(lang: LanguageCode) => void>();

export function getLang(): LanguageCode {
  return currentLang;
}

export function setLang(lang: LanguageCode): void {
  if (currentLang === lang) return;
  currentLang = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
  for (const cb of listeners) {
    cb(lang);
  }
}

export function onLangChange(cb: (lang: LanguageCode) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const table = DICTIONARY[currentLang] ?? DICTIONARY.id;
  let text: string = table[key] ?? DICTIONARY.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return text;
}

export function localize(text: LocalizedText): string {
  return currentLang === 'en' ? text.en : text.id;
}

export function formatYen(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.round(Math.abs(amount));
  return `${sign}¥ ${abs.toLocaleString('en-US')}`;
}

export function formatClock(minuteOfDay: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.floor(minuteOfDay)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatFloorLabel(floorIndex: number): string {
  if (floorIndex === -1) return 'B1';
  return `${floorIndex}F`;
}
