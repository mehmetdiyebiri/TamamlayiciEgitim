import {
  SureDuaCurriculumItem,
  SureDuaItemRecord,
  SureDuaStudentRecord
} from '../types/rahle';

// Complete 73-item curriculum:
// Sheet 1 (1..49): Sübhaneke -> Duha -> (Leyl..Nebe 15 Amme Suresi) -> Ezan Duası (Standart)
// Sheet 2 (50..61): Yasin 1 -> Fetih 1 (Standart - Fetih 1 dahil)
// Sheet 2 (62..73): Fetih 2 -> Bakara 1-5 (İsteğe Bağlı / Seçmeli)
export const SURE_DUA_CURRICULUM: SureDuaCurriculumItem[] = [
  // Sheet 1 — Dualar & Kısa Sureler (Standart)
  { id: 'subhaneke', label: 'Sübhaneke', shortLabel: 'Sübhaneke', sheetGroup: 1, category: 'dua', tier: 'standart', order: 1 },
  { id: 'tahiyyat', label: 'Tahiyyat', shortLabel: 'Tahiyyat', sheetGroup: 1, category: 'dua', tier: 'standart', order: 2 },
  { id: 'salli_barik', label: 'Salli-Barik', shortLabel: 'Salli-Barik', sheetGroup: 1, category: 'dua', tier: 'standart', order: 3 },
  { id: 'rabbena', label: 'Rabbena', shortLabel: 'Rabbena', sheetGroup: 1, category: 'dua', tier: 'standart', order: 4 },
  { id: 'rabbenagfirli', label: 'Rabbenağfirli', shortLabel: 'Rabbenağfirli', sheetGroup: 1, category: 'dua', tier: 'standart', order: 5 },
  { id: 'amentu', label: 'Amentü', shortLabel: 'Amentü', sheetGroup: 1, category: 'dua', tier: 'standart', order: 6 },
  { id: 'fatiha', label: 'Fatiha', shortLabel: 'Fatiha', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 7 },
  { id: 'nas', label: 'Nas', shortLabel: 'Nas', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 8 },
  { id: 'felak', label: 'Felak', shortLabel: 'Felak', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 9 },
  { id: 'ihlas', label: 'İhlas', shortLabel: 'İhlas', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 10 },
  { id: 'tebbet', label: 'Tebbet', shortLabel: 'Tebbet', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 11 },
  { id: 'nasr', label: 'Nasr', shortLabel: 'Nasr', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 12 },
  { id: 'kafirun', label: 'Kafirun', shortLabel: 'Kafirun', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 13 },
  { id: 'kevser', label: 'Kevser', shortLabel: 'Kevser', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 14 },
  { id: 'maun', label: 'Maun', shortLabel: 'Maun', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 15 },
  { id: 'kureys', label: 'Kureyş', shortLabel: 'Kureyş', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 16 },
  { id: 'fil', label: 'Fil', shortLabel: 'Fil', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 17 },
  { id: 'ayetel_kursi', label: 'Ayetel Kürsi', shortLabel: 'Ayetel Kürsi', sheetGroup: 1, category: 'asr_ayet', tier: 'standart', order: 18 },
  { id: 'humeze', label: 'Hümeze', shortLabel: 'Hümeze', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 19 },
  { id: 'asr', label: 'Asr', shortLabel: 'Asr', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 20 },
  { id: 'tekasur', label: 'Tekasür', shortLabel: 'Tekasür', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 21 },
  { id: 'karia', label: 'Karia', shortLabel: 'Karia', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 22 },
  { id: 'adiyat', label: 'Adiyat', shortLabel: 'Adiyat', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 23 },
  { id: 'zilzal', label: 'Zilzal', shortLabel: 'Zilzal', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 24 },
  { id: 'kadir', label: 'Kadir', shortLabel: 'Kadir', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 25 },
  { id: 'beyyine', label: 'Beyyine', shortLabel: 'Beyyine', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 26 },
  { id: 'alak', label: 'Alak', shortLabel: 'Alak', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 27 },
  { id: 'tin', label: 'Tin', shortLabel: 'Tin', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 28 },
  { id: 'insirah', label: 'İnşirah', shortLabel: 'İnşirah', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 29 },
  { id: 'duha', label: '93. Duha', shortLabel: 'Duha', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 30 },

  // Duha ile Nebe arası Amme Cüzü Sureleri (92. Leyl -> 78. Nebe)
  { id: 'leyl', label: '92. Leyl', shortLabel: 'Leyl', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 31 },
  { id: 'sems', label: '91. Şems', shortLabel: 'Şems', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 32 },
  { id: 'beled', label: '90. Beled', shortLabel: 'Beled', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 33 },
  { id: 'fecr', label: '89. Fecr', shortLabel: 'Fecr', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 34 },
  { id: 'gasiye', label: '88. Gâşiye', shortLabel: 'Gâşiye', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 35 },
  { id: 'ala', label: "87. A'lâ", shortLabel: "A'lâ", sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 36 },
  { id: 'tarik', label: '86. Târık', shortLabel: 'Târık', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 37 },
  { id: 'buruc', label: '85. Bürûc', shortLabel: 'Bürûc', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 38 },
  { id: 'insikak', label: '84. İnşikâk', shortLabel: 'İnşikâk', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 39 },
  { id: 'mutaffifin', label: '83. Mutaffifîn', shortLabel: 'Mutaffifîn', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 40 },
  { id: 'infitar', label: '82. İnfitâr', shortLabel: 'İnfitâr', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 41 },
  { id: 'tekvir', label: '81. Tekvîr', shortLabel: 'Tekvîr', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 42 },
  { id: 'abese', label: '80. Abese', shortLabel: 'Abese', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 43 },
  { id: 'naziat', label: '79. Nâziât', shortLabel: 'Nâziât', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 44 },
  { id: 'nebe', label: '78. Nebe', shortLabel: 'Nebe', sheetGroup: 1, category: 'kisa_sure', tier: 'standart', order: 45 },

  { id: 'amenerrasulu', label: 'Amenerrasulu', shortLabel: 'Amenerrasulu', sheetGroup: 1, category: 'asr_ayet', tier: 'standart', order: 46 },
  { id: 'hasr_3_ayet', label: 'Haşr 3 ayet', shortLabel: 'Haşr 3 ayet', sheetGroup: 1, category: 'asr_ayet', tier: 'standart', order: 47 },
  { id: 'yemek_duasi', label: 'Yemek Duası', shortLabel: 'Yemek Duası', sheetGroup: 1, category: 'dua', tier: 'standart', order: 48 },
  { id: 'ezan_duasi', label: 'Ezan Duası', shortLabel: 'Ezan Duası', sheetGroup: 1, category: 'dua', tier: 'standart', order: 49 },

  // Sheet 2 — Uzun Sureler (Standart: Yasin 1 -> Fetih 1 dahil)
  { id: 'yasin_1', label: 'Yasin 1', shortLabel: 'YASİN 1', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 50 },
  { id: 'yasin_2', label: 'Yasin 2', shortLabel: 'YASİN 2', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 51 },
  { id: 'yasin_3', label: 'Yasin 3', shortLabel: 'YASİN 3', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 52 },
  { id: 'yasin_4', label: 'Yasin 4', shortLabel: 'YASİN 4', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 53 },
  { id: 'yasin_5', label: 'Yasin 5', shortLabel: 'YASİN 5', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 54 },
  { id: 'yasin_6', label: 'Yasin 6', shortLabel: 'YASİN 6', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 55 },
  { id: 'mulk_1', label: 'Mülk 1', shortLabel: 'MÜLK 1', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 56 },
  { id: 'mulk_2', label: 'Mülk 2', shortLabel: 'MÜLK 2', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 57 },
  { id: 'mulk_3', label: 'Mülk 3', shortLabel: 'MÜLK 3', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 58 },
  { id: 'nebe_1', label: 'Nebe 1', shortLabel: 'NEBE 1', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 59 },
  { id: 'nebe_2', label: 'Nebe 2', shortLabel: 'NEBE 2', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 60 },
  { id: 'fetih_1', label: 'Fetih 1', shortLabel: 'FETİH 1', sheetGroup: 2, category: 'uzun_sure', tier: 'standart', order: 61 },

  // Sheet 2 — Uzun Sureler (İsteğe Bağlı / Seçmeli: Fetih 2 -> Bakara 1-5)
  { id: 'fetih_2', label: 'Fetih 2', shortLabel: 'FETİH 2', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 62 },
  { id: 'fetih_3', label: 'Fetih 3', shortLabel: 'FETİH 3', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 63 },
  { id: 'fetih_4', label: 'Fetih 4', shortLabel: 'FETİH 4', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 64 },
  { id: 'fetih_5', label: 'Fetih 5', shortLabel: 'FETİH 5', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 65 },
  { id: 'rahman_1', label: 'Rahman 1', shortLabel: 'RAHMAN 1', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 66 },
  { id: 'rahman_2', label: 'Rahman 2', shortLabel: 'RAHMAN 2', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 67 },
  { id: 'rahman_3', label: 'Rahman 3', shortLabel: 'RAHMAN 3', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 68 },
  { id: 'rahman_4', label: 'Rahman 4', shortLabel: 'RAHMAN 4', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 69 },
  { id: 'hucurat_1', label: 'Hucurat 1', shortLabel: 'HUCURAT 1', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 70 },
  { id: 'hucurat_2', label: 'Hucurat 2', shortLabel: 'HUCURAT 2', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 71 },
  { id: 'hucurat_3', label: 'Hucurat 3', shortLabel: 'HUCURAT 3', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 72 },
  { id: 'bakara_1_5', label: 'Bakara 1-5', shortLabel: 'BAKARA 1-5', sheetGroup: 2, category: 'uzun_sure', tier: 'istege_bagli', order: 73 }
];

export const DUHA_NEBE_SURE_IDS: string[] = [
  'leyl', 'sems', 'beled', 'fecr', 'gasiye', 'ala', 'tarik', 'buruc',
  'insikak', 'mutaffifin', 'infitar', 'tekvir', 'abese', 'naziat', 'nebe'
];
export const DUHA_NEBE_SURE_ID_SET = new Set(DUHA_NEBE_SURE_IDS);
export const DUHA_NEBE_SURE_ITEMS = SURE_DUA_CURRICULUM.filter((i) => DUHA_NEBE_SURE_ID_SET.has(i.id));

export const STANDARD_SURE_DUA_ITEMS = SURE_DUA_CURRICULUM.filter((i) => i.tier === 'standart');
export const OPTIONAL_SURE_DUA_ITEMS = SURE_DUA_CURRICULUM.filter((i) => i.tier === 'istege_bagli');
export const SHEET1_SURE_DUA_ITEMS = SURE_DUA_CURRICULUM.filter((i) => i.sheetGroup === 1);
export const SHEET2_SURE_DUA_ITEMS = SURE_DUA_CURRICULUM.filter((i) => i.sheetGroup === 2);

const buildCompletedMap = (ids: string[]): Record<string, SureDuaItemRecord> => {
  const map: Record<string, SureDuaItemRecord> = {};
  ids.forEach((id) => {
    map[id] = {
      completed: true,
      note: 'Çizelgeden aktarıldı'
    };
  });
  return map;
};

// Exact transcribed data for all 10 students from the attached EZBER TAKİP ÇİZELGESİ photo
export function createInitialSureDuaStudents(): SureDuaStudentRecord[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sd_1_melih_irgav',
      orderNo: 1,
      studentName: 'M. Melih İRGAV',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'ayetel_kursi', 'humeze', 'asr', 'tekasur', 'karia'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_2_emin_celik',
      orderNo: 2,
      studentName: 'A. Emin ÇELİK',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'ayetel_kursi', 'humeze', 'asr', 'tekasur', 'karia', 'adiyat', 'zilzal', 'kadir', 'beyyine', 'alak', 'tin', 'insirah', 'duha'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_3_yusuf_ali_aydogan',
      orderNo: 3,
      studentName: 'Yusuf Ali AYDOĞAN',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'ayetel_kursi', 'humeze', 'asr', 'tekasur', 'karia', 'adiyat', 'zilzal', 'kadir', 'beyyine', 'insirah'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_4_ertug_eymen_donmez',
      orderNo: 4,
      studentName: 'Ertuğ Eymen DÖNMEZ',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'ayetel_kursi', 'humeze', 'asr', 'tekasur', 'karia', 'adiyat', 'zilzal', 'kadir', 'beyyine', 'alak', 'tin', 'insirah', 'duha'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_5_osman_talha_aktas',
      orderNo: 5,
      studentName: 'Osman Talha AKTAŞ',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'humeze', 'asr', 'tekasur'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_6_yakup_aras_cam',
      orderNo: 6,
      studentName: 'Yakup Aras ÇAM',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'beyyine', 'alak', 'tin', 'duha'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_7_ali_kaan_terli',
      orderNo: 7,
      studentName: 'Ali Kaan TERLİ',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_8_muhammed_er',
      orderNo: 8,
      studentName: 'Muhammed ER',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'ayetel_kursi', 'humeze', 'asr', 'tekasur', 'karia'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_9_ismail_mercan',
      orderNo: 9,
      studentName: 'İsmail MERCAN',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'nas', 'felak', 'ihlas', 'tebbet', 'nasr', 'kafirun', 'kevser', 'maun', 'kureys', 'fil',
        'ayetel_kursi', 'humeze', 'asr', 'tekasur', 'karia', 'adiyat', 'zilzal', 'kadir', 'beyyine', 'alak', 'tin', 'insirah', 'duha',
        'amenerrasulu'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    },
    {
      id: 'sd_10_emin_guvenman',
      orderNo: 10,
      studentName: 'M. Emin GÜVENMAN',
      items: buildCompletedMap([
        'subhaneke', 'tahiyyat', 'salli_barik', 'rabbena', 'rabbenagfirli',
        'fatiha', 'ihlas', 'nasr', 'kevser', 'maun', 'kureys', 'fil'
      ]),
      assignedOptionalIds: [],
      weeklyNotes: {},
      updatedAt: nowIso
    }
  ];
}

// Turkish-aware normalization for matching sheet names (e.g. "A. Emin ÇELİK") with system roster names (e.g. "AHMET EMİN ÇELİK", "70 - MUHAMMET ER")
export function normalizeSureDuaName(raw: string): string {
  return String(raw || '')
    .replace(/^\d+\s*[-–.]\s*/, '') // Strip leading school number like "38 - "
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSameSureDuaStudent(nameA: string, nameB: string): boolean {
  const a = normalizeSureDuaName(nameA);
  const b = normalizeSureDuaName(nameB);
  if (!a || !b) return false;
  if (a === b) return true;

  const tokA = a.split(' ').filter(Boolean);
  const tokB = b.split(' ').filter(Boolean);
  if (tokA.length < 2 || tokB.length < 2) return false;

  const lastA = tokA[tokA.length - 1];
  const lastB = tokB[tokB.length - 1];
  if (lastA !== lastB) return false;

  const firstsA = tokA.slice(0, -1);
  const firstsB = tokB.slice(0, -1);

  // Match e.g. "muhammed" vs "muhammet"
  const fuzzyTokenMatch = (t1: string, t2: string) => {
    if (t1 === t2) return true;
    if (t1.length === 1 && t2.startsWith(t1)) return true;
    if (t2.length === 1 && t1.startsWith(t2)) return true;
    if (t1.length >= 5 && t2.length >= 5 && t1.slice(0, -1) === t2.slice(0, -1)) return true;
    return false;
  };

  // Every token in the shorter first-name list must match a token in the longer list
  const [shorter, longer] = firstsA.length <= firstsB.length ? [firstsA, firstsB] : [firstsB, firstsA];
  return shorter.every((st) => longer.some((lt) => fuzzyTokenMatch(st, lt)));
}

export function findMatchingSureDuaStudent(
  students: SureDuaStudentRecord[],
  targetName?: string | null
): SureDuaStudentRecord | undefined {
  if (!targetName) return undefined;
  return students.find((s) => isSameSureDuaStudent(s.studentName, targetName));
}

// Week helpers (Monday-based ISO week keys: YYYY-MM-DD)
export function getWeekKeyFromDate(dateInput?: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(`${dateInput}T12:00:00`) : new Date(dateInput || Date.now());
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    return getWeekKeyFromDate(fallback);
  }
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const dayNum = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayNum}`;
}

export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const d = new Date(`${weekKey}T12:00:00`);
  if (Number.isNaN(d.getTime())) return getWeekKeyFromDate();
  d.setDate(d.getDate() + deltaWeeks * 7);
  return getWeekKeyFromDate(d);
}

const SHORT_MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export function formatWeekRangeLabel(weekKey: string): string {
  const start = new Date(`${weekKey}T12:00:00`);
  if (Number.isNaN(start.getTime())) return weekKey;
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const sDay = start.getDate();
  const eDay = end.getDate();
  const sMon = SHORT_MONTHS_TR[start.getMonth()];
  const eMon = SHORT_MONTHS_TR[end.getMonth()];
  const eYear = end.getFullYear();

  if (start.getMonth() === end.getMonth()) {
    return `${sDay}–${eDay} ${sMon} ${eYear}`;
  }
  return `${sDay} ${sMon} – ${eDay} ${eMon} ${eYear}`;
}

export interface SureDuaStudentStats {
  standardCompleted: number;
  standardTotal: number;
  standardPct: number;
  sheet1Completed: number;
  sheet1Total: number;
  sheet2StandardCompleted: number;
  sheet2StandardTotal: number;
  optionalAssigned: number;
  optionalCompleted: number;
  optionalTotal: number;
  totalCompleted: number;
  weekCompletedCount: number;
}

export function calculateSureDuaStudentStats(
  student: SureDuaStudentRecord,
  activeWeekKey?: string,
  curriculumOverride?: SureDuaCurriculumItem[]
): SureDuaStudentStats {
  const activeCurriculum =
    Array.isArray(curriculumOverride) && curriculumOverride.length > 0
      ? curriculumOverride
      : SURE_DUA_CURRICULUM;
  const standardList = activeCurriculum.filter((i) => i.tier === 'standart');
  const optionalList = activeCurriculum.filter((i) => i.tier === 'istege_bagli');
  const sheet1List = activeCurriculum.filter((i) => i.sheetGroup === 1);

  const items = student.items || {};
  const assignedOpt = new Set(student.assignedOptionalIds || []);

  let standardCompleted = 0;
  let sheet1Completed = 0;
  let sheet2StandardCompleted = 0;
  let optionalCompleted = 0;
  let weekCompletedCount = 0;

  activeCurriculum.forEach((item) => {
    const rec = items[item.id];
    const done = Boolean(rec?.completed);
    if (done) {
      if (item.tier === 'standart') {
        standardCompleted++;
        if (item.sheetGroup === 1) sheet1Completed++;
        else sheet2StandardCompleted++;
      } else {
        optionalCompleted++;
      }
      if (activeWeekKey && rec?.weekKey === activeWeekKey) {
        weekCompletedCount++;
      }
    }
  });

  const standardTotal = standardList.length;
  const standardPct = standardTotal > 0 ? Math.round((standardCompleted / standardTotal) * 100) : 0;

  // Assigned optional includes explicitly assigned + any already completed optional items
  const effectiveAssignedSet = new Set(assignedOpt);
  optionalList.forEach((opt) => {
    if (items[opt.id]?.completed) effectiveAssignedSet.add(opt.id);
  });

  return {
    standardCompleted,
    standardTotal,
    standardPct,
    sheet1Completed,
    sheet1Total: sheet1List.length,
    sheet2StandardCompleted,
    sheet2StandardTotal: Math.max(0, standardTotal - sheet1List.length),
    optionalAssigned: effectiveAssignedSet.size,
    optionalCompleted,
    optionalTotal: optionalList.length,
    totalCompleted: standardCompleted + optionalCompleted,
    weekCompletedCount
  };
}
