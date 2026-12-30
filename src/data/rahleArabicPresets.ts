import { ArabicStudyMode, ArabicStudySet } from '../types/rahleArabic';
import { QURAN_500_PRESET_SETS } from './rahleQuran500Words';

export const ARABIC_STUDY_MODE_META: Record<
  ArabicStudyMode,
  { label: string; shortLabel: string; description: string }
> = {
  eslestirme: {
    label: 'Eşleştirme Etkinliği',
    shortLabel: 'Eşleştirme',
    description: 'Arapça kelime/cümleleri doğru Türkçe karşılıklarıyla eşleştir',
  },
  bosluk: {
    label: 'Boşluk Doldurma',
    shortLabel: 'Boşluk Doldurma',
    description: 'Anlama ve örnek bağlama göre eksik Arapça ifadeyi tamamla',
  },
  coktan_secmeli: {
    label: 'Çoktan Seçmeli Soru',
    shortLabel: 'Çoktan Seçmeli',
    description: '4 şıklı hızlı test ile hem Arapça hem Türkçe karşılıkları pekiştir',
  },
  flashcard: {
    label: 'Hafıza Kartı (Flashcard)',
    shortLabel: 'Hafıza Kartı',
    description: 'Ön/arka çevrilebilir kartlarla aktif hatırlama ve öz değerlendirme',
  },
  akilli_tekrar: {
    label: 'Akıllı Tekrar Önerisi',
    shortLabel: 'Akıllı Tekrar',
    description: 'En çok karıştırdığın ve zorlandığın kelimeleri öncelikli olarak çalıştırır',
  },
};

const DAILY_SENTENCES_PRESET: ArabicStudySet = {
  id: 'preset-gunluk-cumleler',
  title: 'Günlük Arapça ve Dua Cümleleri',
  description: 'Günlük hayatta ve ders ortamında kullanılan 8 güzel Arapça ifade ve dua cümlesi.',
  targetType: 'all',
  targetClasses: [],
  createdBy: 'Rahle Müfredat',
  createdAt: '2025-01-11T00:00:00.000Z',
  isPreset: true,
  level: 'temel',
  packCategory: 'gunluk',
  items: [
    {
      id: 'pc-1',
      entryType: 'cumle',
      arabic: 'السَّلاَمُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
      turkish: 'Allah’ın selamı ve rahmeti üzerinize olsun',
      transliteration: 'Es-selâmü aleyküm ve rahmetullâh',
    },
    {
      id: 'pc-2',
      entryType: 'cumle',
      arabic: 'جَزَاكَ اللَّهُ خَيْرًا',
      turkish: 'Allah seni hayırla mükâfatlandırsın',
      transliteration: 'Cezâkellâhu hayran',
    },
    {
      id: 'pc-3',
      entryType: 'cumle',
      arabic: 'رَبِّ زِدْنِي عِلْمًا وَفَهْمًا',
      turkish: 'Rabbim, ilmimi ve anlayışımı artır',
      transliteration: 'Rabbi zidnî ilmen ve fehmen',
    },
    {
      id: 'pc-4',
      entryType: 'cumle',
      arabic: 'إِنَّ مَعَ العُسْرِ يُسْرًا',
      turkish: 'Şüphesiz zorlukla beraber bir kolaylık vardır',
      transliteration: 'İnne me‘al-usri yüsrâ',
    },
    {
      id: 'pc-5',
      entryType: 'cumle',
      arabic: 'الحَمْدُ لِلَّهِ رَبِّ العَالَمِينَ',
      turkish: 'Hamd, âlemlerin Rabbi Allah’a mahsustur',
      transliteration: 'Elhamdülillâhi Rabbil-âlemîn',
    },
    {
      id: 'pc-6',
      entryType: 'cumle',
      arabic: 'تَوَكَّلْتُ عَلَى اللَّهِ',
      turkish: 'Allah’a güvenip dayandım',
      transliteration: 'Tevekkeltü alallâh',
    },
    {
      id: 'pc-7',
      entryType: 'cumle',
      arabic: 'أَسْتَغْفِرُ اللَّهَ العَظِيمَ',
      turkish: 'Yüce Allah’tan bağışlanma dilerim',
      transliteration: 'Estağfirullâhel-azîm',
    },
    {
      id: 'pc-8',
      entryType: 'cumle',
      arabic: 'اللَّهُمَّ بَارِكْ لَنَا فِي أَوْقَاتِنَا',
      turkish: 'Allah’ım, vakitlerimizi bereketli kıl',
      transliteration: 'Allâhümme bârik lenâ fî evkâtinâ',
    },
  ],
};

export const RAHLE_ARABIC_PRESET_SETS: ArabicStudySet[] = [
  ...QURAN_500_PRESET_SETS,
  DAILY_SENTENCES_PRESET,
];

export { QURAN_500_PRESET_SETS };
