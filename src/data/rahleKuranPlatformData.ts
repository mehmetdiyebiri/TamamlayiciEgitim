// ============================================================================
// RAHLE KUR'AN ÖĞRENME PLATFORMU — VERİ KATMANI
// Mahreç Koçu, Tecvid Koçu, Sesli Öğrenme ve Gölgeli Mushaf içerikleri
// ============================================================================

export type MahrecRegionId = 'cevf' | 'halk' | 'lisan' | 'sefetan' | 'haysum';

export interface MahrecLetter {
  id: string;
  arabic: string;
  name: string;
  translit: string;
  subPoint: string;
  quality: 'Kalın' | 'İnce' | 'Peltek' | 'Genizli' | 'Med';
  tip: string;
  exampleArabic: string;
  exampleRead: string;
}

export interface MahrecRegion {
  id: MahrecRegionId;
  title: string;
  arabicName: string;
  shortLabel: string;
  summary: string;
  anatomicalDetail: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  svgColor: string;
  letters: MahrecLetter[];
}

export interface SimilarLetterComparison {
  id: string;
  title: string;
  letters: {
    arabic: string;
    name: string;
    keyPoint: string;
    exampleArabic: string;
    exampleRead: string;
    meaning: string;
  }[];
  contrastTip: string;
}

export interface MahrecQuizQuestion {
  id: string;
  prompt: string;
  arabicFocus?: string;
  options: { id: string; label: string }[];
  correctId: string;
  explanation: string;
}

export const MAHREC_REGIONS: MahrecRegion[] = [
  {
    id: 'cevf',
    title: 'Ağız ve Boğaz Boşluğu',
    arabicName: 'الجَوْف',
    shortLabel: 'Cevf (Boşluk)',
    summary: 'Med (uzatma) harfleri olan Elif, Vav ve Ya bu açık hava boşluğundan serbestçe çıkar.',
    anatomicalDetail: 'Dil, dudak veya boğaza çarpmadan doğrudan ağız ve boğaz içindeki serbest hava sütunundan uzatılarak seslendirilir.',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-800',
    accentBorder: 'border-sky-200',
    svgColor: '#0284c7',
    letters: [
      {
        id: 'elif_med',
        arabic: 'ا',
        name: 'Med Elifi',
        translit: 'â',
        subPoint: 'Ağız boşluğu — üstün sonrası sakin elif',
        quality: 'Med',
        tip: 'Çeneyi doğal açarak sesi genze kaçırmadan düz ve berrak uzat.',
        exampleArabic: 'قَالَ',
        exampleRead: 'kâle'
      },
      {
        id: 'vav_med',
        arabic: 'و',
        name: 'Med Vavı',
        translit: 'û',
        subPoint: 'Ağız boşluğu — ötre sonrası sakin vav',
        quality: 'Med',
        tip: 'Dudakları öne doğru yuvarla, ses boşluktan akıcı şekilde uzasın.',
        exampleArabic: 'يَقُولُ',
        exampleRead: 'yekûlü'
      },
      {
        id: 'ya_med',
        arabic: 'ي',
        name: 'Med Yası',
        translit: 'î',
        subPoint: 'Ağız boşluğu — esre sonrası sakin ya',
        quality: 'Med',
        tip: 'Alt çeneyi hafifçe indirerek ince ve temiz bir "î" sesi çıkar.',
        exampleArabic: 'قِيلَ',
        exampleRead: 'kîle'
      }
    ]
  },
  {
    id: 'halk',
    title: 'Boğaz Bölgesi',
    arabicName: 'الحَلْق',
    shortLabel: 'Halk (Boğaz)',
    summary: 'Altı boğaz harfi; boğazın alt, orta ve üst kısımlarından üç ayrı noktada oluşur.',
    anatomicalDetail: 'Göğse bitişik en alt kısımdan (ء ه), orta boğaz sıkışmasından (ع ح) ve ağza yakın üst boğazdan (غ خ) çıkar.',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-900',
    accentBorder: 'border-amber-200',
    svgColor: '#d97706',
    letters: [
      {
        id: 'hemze',
        arabic: 'ء',
        name: 'Hemze',
        translit: 'e / i / u',
        subPoint: 'Boğazın en altı (göğse yakın)',
        quality: 'İnce',
        tip: 'Ses tellerini anlık kapatıp net ve keskin bir başlangıçla aç.',
        exampleArabic: 'أَنْعَمْتَ',
        exampleRead: "en'amte"
      },
      {
        id: 'he_guzel',
        arabic: 'ه',
        name: 'Güzel He',
        translit: 'h',
        subPoint: 'Boğazın en altı',
        quality: 'İnce',
        tip: 'Türkçedeki yumuşak "h" gibi derin ve nefesli çıkar, hırıltı yapma.',
        exampleArabic: 'هُدًى',
        exampleRead: 'hüden'
      },
      {
        id: 'ayn',
        arabic: 'ع',
        name: 'Ayn',
        translit: "'a",
        subPoint: 'Boğazın tam ortası',
        quality: 'İnce',
        tip: 'Boğaz ortasını hafifçe sıkarak akıcı ve derin bir ses üret, hemze gibi kesme.',
        exampleArabic: 'نَعْبُدُ',
        exampleRead: "na'büdü"
      },
      {
        id: 'ha_keskin',
        arabic: 'ح',
        name: 'Ha (Mühmele)',
        translit: 'ḥ',
        subPoint: 'Boğazın tam ortası',
        quality: 'İnce',
        tip: 'Kışın camı buğulandırır gibi boğaz ortasından temiz, hırıltısız ve keskin nefes ver.',
        exampleArabic: 'الرَّحْمٰنِ',
        exampleRead: 'er-raḥmâni'
      },
      {
        id: 'gayn',
        arabic: 'غ',
        name: 'Gayn',
        translit: 'ğ',
        subPoint: 'Boğazın en üstü (ağza yakın)',
        quality: 'Kalın',
        tip: 'Yumuşak damak yakınında hafif gargara titreşimiyle kalın çıkar.',
        exampleArabic: 'غَيْرِ',
        exampleRead: 'ğayri'
      },
      {
        id: 'hi',
        arabic: 'خ',
        name: 'Hı',
        translit: 'ḫ',
        subPoint: 'Boğazın en üstü (ağza yakın)',
        quality: 'Kalın',
        tip: 'Boğaz üstünde hafif hırıltılı ve kalın nefesle seslendir.',
        exampleArabic: 'خَلَقَ',
        exampleRead: 'ḫaleka'
      }
    ]
  },
  {
    id: 'lisan',
    title: 'Dil Bölgesi',
    arabicName: 'اللِّسَان',
    shortLabel: 'Lisan (Dil)',
    summary: 'Kur’an harflerinin en büyük grubu (18 harf) dilin kökü, ortası, yan kenarı ve ucundan çıkar.',
    anatomicalDetail: 'Dil kökü kalın harflerde yukarı kalkar (ق ك); dil ortası damakla buluşur (ج ش ي); dil kenarı azı dişlere yaslanır (ض); dil ucu ön dişlerle temas eder.',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-900',
    accentBorder: 'border-emerald-200',
    svgColor: '#059669',
    letters: [
      {
        id: 'kaf',
        arabic: 'ق',
        name: 'Kaf',
        translit: 'k (kalın)',
        subPoint: 'Dil kökü + yumuşak üst damak (küçük dil yakını)',
        quality: 'Kalın',
        tip: 'Dilin en arkasını yukarı kaldır, dolgun ve tok bir ses çıkar.',
        exampleArabic: 'قُلْ',
        exampleRead: 'kul'
      },
      {
        id: 'kef',
        arabic: 'ك',
        name: 'Kef',
        translit: 'k (ince)',
        subPoint: 'Dil kökü (Kaf’ın biraz önü) + sert damak',
        quality: 'İnce',
        tip: 'Kaf’a göre daha önden, ince ve sakin halde hafif nefesli oku.',
        exampleArabic: 'كِتَابٌ',
        exampleRead: 'kitâbün'
      },
      {
        id: 'cim',
        arabic: 'ج',
        name: 'Cim',
        translit: 'c',
        subPoint: 'Dil ortası + üst damak ortası',
        quality: 'İnce',
        tip: 'Dil ortasını damağa sağlam temas ettir, "j" gibi yayma.',
        exampleArabic: 'جَنَّاتٍ',
        exampleRead: 'cennâtin'
      },
      {
        id: 'dad',
        arabic: 'ض',
        name: 'Dad',
        translit: 'ḍ',
        subPoint: 'Dil yan kenarı + üst azı dişleri',
        quality: 'Kalın',
        tip: 'Dil yanını üst azı dişlerine yaslayıp uzatarak (istitale) kalın çıkar; "z" veya "d" yapma.',
        exampleArabic: 'وَلَا الضَّالِّينَ',
        exampleRead: 'veled-ḍâllîn'
      },
      {
        id: 'ti',
        arabic: 'ط',
        name: 'Tı',
        translit: 'ṭ',
        subPoint: 'Dil ucu + üst ön diş kökleri',
        quality: 'Kalın',
        tip: 'Dil kökünü yukarı kaldırıp kalın ve güçlü bir "t" oku.',
        exampleArabic: 'الصِّرَاطَ',
        exampleRead: 'es-ṣırâṭa'
      },
      {
        id: 'sad',
        arabic: 'ص',
        name: 'Sad',
        translit: 'ṣ',
        subPoint: 'Dil ucu + alt ön diş iç yüzeyi',
        quality: 'Kalın',
        tip: 'Islıklı (safir) ve kalın bir "s" çıkar; dudakları öne uzatma.',
        exampleArabic: 'صَبْرًا',
        exampleRead: 'ṣabran'
      },
      {
        id: 'se_peltek',
        arabic: 'ث',
        name: 'Peltek Se',
        translit: 's̱ (peltek)',
        subPoint: 'Dil ucu + üst ön dişlerin kenarı',
        quality: 'Peltek',
        tip: 'Dil ucunu üst dişlerin ucuna nazikçe dokundur, ıslık yapmadan yumuşak üfle.',
        exampleArabic: 'كَوْثَرَ',
        exampleRead: 'kevs̱era'
      },
      {
        id: 'zel_peltek',
        arabic: 'ذ',
        name: 'Peltek Zel',
        translit: 'ẕ (peltek)',
        subPoint: 'Dil ucu + üst ön dişlerin kenarı',
        quality: 'Peltek',
        tip: 'Dil ucu diş ucunda iken ince ve yumuşak peltek "z" çıkar.',
        exampleArabic: 'الَّذِينَ',
        exampleRead: 'elleẕîne'
      },
      {
        id: 'zi_peltek',
        arabic: 'ظ',
        name: 'Peltek Zı',
        translit: 'ẓ (kalın peltek)',
        subPoint: 'Dil ucu + üst ön dişlerin kenarı (dil kökü kalkık)',
        quality: 'Peltek',
        tip: 'Zel ile aynı noktadan ama dil kökü kalkık biçimde kalın peltek oku.',
        exampleArabic: 'عَظِيمٌ',
        exampleRead: "'aẓîmün"
      },
      {
        id: 'ra',
        arabic: 'ر',
        name: 'Ra',
        translit: 'r',
        subPoint: 'Dil ucu sırtı + üst diş eti',
        quality: 'Kalın',
        tip: 'Dil ucunu tek bir yumuşak dokunuşla titret, aşırı "rrrr" diye yuvarlama.',
        exampleArabic: 'رَبِّ',
        exampleRead: 'rabbi'
      }
    ]
  },
  {
    id: 'sefetan',
    title: 'Dudak Bölgesi',
    arabicName: 'الشَّفَتَان',
    shortLabel: 'Şefetan (Dudak)',
    summary: 'İki dudağın kapanması, yuvarlanması veya üst dişin alt dudağa dokunmasıyla 4 harf çıkar.',
    anatomicalDetail: 'Üst ön dişler alt dudağın içine değdiğinde Fe (ف); iki dudak kapandığında Be (ب) ve Mim (م); dudaklar yuvarlandığında Vav (و) oluşur.',
    accentBg: 'bg-violet-50',
    accentText: 'text-violet-900',
    accentBorder: 'border-violet-200',
    svgColor: '#7c3aed',
    letters: [
      {
        id: 'fe',
        arabic: 'ف',
        name: 'Fe',
        translit: 'f',
        subPoint: 'Üst ön diş uçları + alt dudağın iç yüzeyi',
        quality: 'İnce',
        tip: 'Üst dişlerini alt dudağının nemli iç kısmına hafifçe değdirip nefes ver.',
        exampleArabic: 'فِي',
        exampleRead: 'fî'
      },
      {
        id: 'be',
        arabic: 'ب',
        name: 'Be',
        translit: 'b',
        subPoint: 'İki dudağın ıslak kısımlarının kapanması',
        quality: 'İnce',
        tip: 'Dudakları net kapatıp aç; cezimli geldiğinde hafif kalkale ile bırak.',
        exampleArabic: 'بِسْمِ',
        exampleRead: 'bismi'
      },
      {
        id: 'mim',
        arabic: 'م',
        name: 'Mim',
        translit: 'm',
        subPoint: 'İki dudağın kuru kısımlarının kapanması + hafif geniz',
        quality: 'Genizli',
        tip: 'Dudakları zorlamadan kapat, sesin bir kısmı genizden aksın.',
        exampleArabic: 'مَالِكِ',
        exampleRead: 'mâliki'
      },
      {
        id: 'vav_harekeli',
        arabic: 'و',
        name: 'Vav (Harekeli)',
        translit: 'v / w',
        subPoint: 'İki dudağın öne doğru yuvarlanması',
        quality: 'İnce',
        tip: 'Üst dişleri alt dudağa değdirme! İki dudağı "o" der gibi öne topla.',
        exampleArabic: 'وَالْعَصْرِ',
        exampleRead: "vel-'aṣr"
      }
    ]
  },
  {
    id: 'haysum',
    title: 'Geniz Bölgesi',
    arabicName: 'الخَيْشُوم',
    shortLabel: 'Hayşum (Geniz)',
    summary: 'Gunne sesi (şeddeli Nun ve Mim ile İhfa, İdgam-ı Meal Gunne, İklab) burun boşluğundan çıkar.',
    anatomicalDetail: 'Burnun ağız boşluğuna açılan üst kanalıdır. Burnu parmakla kapattığında gunne sesi kesiliyorsa doğru noktadasın.',
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-900',
    accentBorder: 'border-rose-200',
    svgColor: '#e11d48',
    letters: [
      {
        id: 'nun_gunne',
        arabic: 'نّ',
        name: 'Şeddeli Nun (Gunne)',
        translit: 'nn (genizli)',
        subPoint: 'Dil ucu + geniz (Hayşum) rezonansı',
        quality: 'Genizli',
        tip: 'Sesi 1,5–2 elif miktarı genizde tatlı bir tınıyla tut.',
        exampleArabic: 'إِنَّا',
        exampleRead: 'innâ'
      },
      {
        id: 'mim_gunne',
        arabic: 'مّ',
        name: 'Şeddeli Mim (Gunne)',
        translit: 'mm (genizli)',
        subPoint: 'Kapalı dudak + geniz (Hayşum) rezonansı',
        quality: 'Genizli',
        tip: 'Dudakları yumuşakça kapalı tutarken sesi burun yolundan 2 hareke uzat.',
        exampleArabic: 'عَمَّ',
        exampleRead: "'amme"
      }
    ]
  }
];

export const SIMILAR_LETTER_COMPARISONS: SimilarLetterComparison[] = [
  {
    id: 'ha_he_hi',
    title: 'Üç Farklı "H" Sesi: ه — ح — خ',
    letters: [
      { arabic: 'ه', name: 'Güzel He', keyPoint: 'Boğazın en altından, yumuşak ve rahat', exampleArabic: 'هُوَ', exampleRead: 'hüve', meaning: 'O' },
      { arabic: 'ح', name: 'Ha', keyPoint: 'Boğaz ortasından, keskin ve hırıltısız', exampleArabic: 'حَمْدُ', exampleRead: 'ḥamdü', meaning: 'Hamd' },
      { arabic: 'خ', name: 'Hı', keyPoint: 'Boğaz üstünden, kalın ve hırıltılı', exampleArabic: 'خَيْرٌ', exampleRead: 'ḫayrun', meaning: 'Hayır' }
    ],
    contrastTip: 'Boğazı üç kat gibi düşün: en alt katta (ه) yumuşak, orta katta (ح) buğu nefesi gibi keskin, üst katta (خ) kalın ve hırıltılı.'
  },
  {
    id: 'se_sin_sad',
    title: 'Üç Farklı "S" Sesi: ث — س — ص',
    letters: [
      { arabic: 'ث', name: 'Peltek Se', keyPoint: 'Dil ucu üst diş kenarında, ıslıksız', exampleArabic: 'ثُمَّ', exampleRead: 's̱ümme', meaning: 'Sonra' },
      { arabic: 'س', name: 'Sin', keyPoint: 'Dil ucu alt diş iç yüzünde, ince ıslıklı', exampleArabic: 'سَمِيعٌ', exampleRead: 'semîun', meaning: 'İşiten' },
      { arabic: 'ص', name: 'Sad', keyPoint: 'Sin ile aynı uç, dil kökü kalkık ve kalın', exampleArabic: 'صَادِقٌ', exampleRead: 'ṣâdikun', meaning: 'Doğru sözlü' }
    ],
    contrastTip: 'ث harfinde kesinlikle ıslık çıkmaz; س ince ve keskindir; ص ise ağzı dolduran kalın ve ıslıklı bir "s" sesidir.'
  },
  {
    id: 'zel_ze_zi_dad',
    title: 'Z ve D Ailesi: ذ — ز — ظ — ض',
    letters: [
      { arabic: 'ذ', name: 'Peltek Zel', keyPoint: 'İnce peltek (dil ucu üst diş ucunda)', exampleArabic: 'ذِكْرٌ', exampleRead: 'ẕikrun', meaning: 'Zikir' },
      { arabic: 'ز', name: 'Keskin Ze', keyPoint: 'Arı vızıltısı gibi keskin ve ince', exampleArabic: 'زَكَاةً', exampleRead: 'zekâten', meaning: 'Zekât' },
      { arabic: 'ظ', name: 'Peltek Zı', keyPoint: 'Kalın peltek (dil kökü kalkık)', exampleArabic: 'ظُلْمٌ', exampleRead: 'ẓulmun', meaning: 'Zulüm' },
      { arabic: 'ض', name: 'Dad', keyPoint: 'Dil yan kenarı üst azı dişlerinde, tok kalın', exampleArabic: 'ضَرَبَ', exampleRead: 'ḍarabe', meaning: 'Örnek verdi' }
    ],
    contrastTip: 'ذ ve ظ peltektir (dil ucu dişlere değer). ز keskin vızıltılıdır. ض harfinde ise dil ucu değil, dilin yan kenarı azı dişlerine yaslanır.'
  },
  {
    id: 'te_ti_kaf_kef',
    title: 'İnce & Kalın Eşler: ت/ط ve ك/ق',
    letters: [
      { arabic: 'ت', name: 'İnce Te', keyPoint: 'İnce, hafif nefesli', exampleArabic: 'تَابَ', exampleRead: 'tâbe', meaning: 'Tövbe etti' },
      { arabic: 'ط', name: 'Kalın Tı', keyPoint: 'Kalın, güçlü, dolgun', exampleArabic: 'طَابَ', exampleRead: 'ṭâbe', meaning: 'Hoş oldu' },
      { arabic: 'ك', name: 'İnce Kef', keyPoint: 'Sert damaktan ince', exampleArabic: 'كَلْبٌ', exampleRead: 'kelbün', meaning: 'Köpek' },
      { arabic: 'ق', name: 'Kalın Kaf', keyPoint: 'Yumuşak damaktan kalın', exampleArabic: 'قَلْبٌ', exampleRead: 'kalbün', meaning: 'Kalp' }
    ],
    contrastTip: 'İnce-kalın farkı Kur’an’da anlamı tamamen değiştirir: كَلْب (köpek) ile قَلْب (kalp) arasındaki tek fark Kaf’ın mahrecidir.'
  }
];

export const MAHREC_QUIZ_QUESTIONS: MahrecQuizQuestion[] = [
  {
    id: 'mq1',
    prompt: 'Aşağıdaki harflerden hangisi boğazın tam ortasından (Vastu’l-Halk) çıkar?',
    arabicFocus: 'ع — ح',
    options: [
      { id: 'a', label: 'Ayn (ع) ve Ha (ح)' },
      { id: 'b', label: 'Fe (ف) ve Mim (م)' },
      { id: 'c', label: 'Kaf (ق) ve Kef (ك)' },
      { id: 'd', label: 'Sin (س) ve Sad (ص)' }
    ],
    correctId: 'a',
    explanation: 'Ayn (ع) ve Ha (ح) harfleri boğazın orta kısmının hafifçe daraltılmasıyla çıkar.'
  },
  {
    id: 'mq2',
    prompt: 'Dil ucunun üst ön dişlerin kenarına nazikçe dokunmasıyla çıkan "peltek harfler" grubu hangisidir?',
    options: [
      { id: 'a', label: 'س — ص — ز' },
      { id: 'b', label: 'ث — ذ — ظ' },
      { id: 'c', label: 'ت — ط — د' },
      { id: 'd', label: 'ه — ح — خ' }
    ],
    correctId: 'b',
    explanation: 'Peltek Se (ث), Peltek Zel (ذ) ve Kalın Peltek Zı (ظ) harfleri dil ucunun üst diş kenarına temasıyla çıkar.'
  },
  {
    id: 'mq3',
    prompt: 'Vav (و) harfini harekeli okurken yapılan en yaygın mahreç hatası nedir?',
    arabicFocus: 'وَالْعَصْرِ',
    options: [
      { id: 'a', label: 'İki dudağı öne doğru yuvarlamak' },
      { id: 'b', label: 'Üst dişleri alt dudağa değdirip "f/v" gibi okumak' },
      { id: 'c', label: 'Boğazı serbest bırakmak' },
      { id: 'd', label: 'Dili aşağıda tutmak' }
    ],
    correctId: 'b',
    explanation: 'Arapça Vav (و) harfinde dişler alt dudağa değmez; iki dudak öne doğru yuvarlanarak seslendirilir.'
  },
  {
    id: 'mq4',
    prompt: 'Gunne sesinin (şeddeli Nun ve Mim tınısının) çıktığı mahreç bölgesi hangisidir?',
    arabicFocus: 'إِنَّا — عَمَّ',
    options: [
      { id: 'a', label: 'Cevf (Ağız boşluğu)' },
      { id: 'b', label: 'Halk (Boğaz)' },
      { id: 'c', label: 'Hayşum (Geniz)' },
      { id: 'd', label: 'Lisan (Dil kökü)' }
    ],
    correctId: 'c',
    explanation: 'Gunne tınısı burun boşluğunun üst kısmı olan Hayşum (Geniz) bölgesinden çıkar.'
  },
  {
    id: 'mq5',
    prompt: 'Dilin yan kenarının üst azı dişlerine yaslanmasıyla çıkan ve Arapçaya özgü sayılan harf hangisidir?',
    arabicFocus: 'ض',
    options: [
      { id: 'a', label: 'Dad (ض)' },
      { id: 'b', label: 'Cim (ج)' },
      { id: 'c', label: 'Gayn (غ)' },
      { id: 'd', label: 'Ra (ر)' }
    ],
    correctId: 'a',
    explanation: 'Dad (ض) harfi dilin sağ veya sol yan kenarının üst azı dişlerine yaslanması ve sesin uzamasıyla (istitale) çıkar.'
  },
  {
    id: 'mq6',
    prompt: 'قَلْبٌ (kalp) ve كَلْبٌ (köpek) kelimelerini birbirinden ayıran mahreç farkı nerededir?',
    arabicFocus: 'قَلْبٌ / كَلْبٌ',
    options: [
      { id: 'a', label: 'Dudakların kapanma derecesindedir' },
      { id: 'b', label: 'Kaf dil kökünün gerisinden kalın, Kef biraz önünden ince çıkar' },
      { id: 'c', label: 'İkisi de boğazın en altından çıkar' },
      { id: 'd', label: 'Aralarında mahreç farkı yoktur' }
    ],
    correctId: 'b',
    explanation: 'Kaf (ق) dil kökü ile yumuşak damaktan kalın; Kef (ك) ise biraz daha önde sert damaktan ince çıkar.'
  }
];

// ============================================================================
// 2. TECVİD KOÇU — RENK KODLU ÖRNEKLER + HER KURAL ALTINDA 4 SORULUK ALIŞTIRMA
// ============================================================================

export interface TajweedSegment {
  text: string;
  highlight?: boolean;
}

export interface TecvidExample {
  arabicSegments: TajweedSegment[];
  fullArabic: string;
  translit: string;
  surahRef: string;
  note: string;
}

export interface TecvidQuizItem {
  id: string;
  question: string;
  arabicSample?: string;
  options: { id: string; label: string }[];
  correctId: string;
  explanation: string;
}

export interface TecvidRule {
  id: string;
  title: string;
  arabicTitle: string;
  category: 'Sakin Nun & Tenvin' | 'Medler' | 'Harf Sıfatları & Mim';
  colorHex: string;
  chipBg: string;
  chipText: string;
  chipBorder: string;
  highlightClass: string;
  shortDesc: string;
  lettersLabel: string;
  durationLabel: string;
  howToRead: string;
  commonMistake: string;
  examples: TecvidExample[];
  quiz: TecvidQuizItem[];
}

export const TECVID_RULES: TecvidRule[] = [
  {
    id: 'ihfa',
    title: 'İhfa (Gizleme)',
    arabicTitle: 'الإِخْفَاء',
    category: 'Sakin Nun & Tenvin',
    colorHex: '#059669',
    chipBg: 'bg-emerald-50',
    chipText: 'text-emerald-900',
    chipBorder: 'border-emerald-200',
    highlightClass: 'text-emerald-700 bg-emerald-100/80 px-1 rounded-md',
    shortDesc: 'Sakin nun (نْ) veya tenvinden sonra 15 ihfa harfinden biri gelirse nun sesi genizde gizlenir.',
    lettersLabel: 'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك (15 Harf)',
    durationLabel: '1,5 – 2 Elif Miktarı (Gunneli)',
    howToRead: 'Dil ucunu üst diş etine tam değdirmeden bir sonraki harfin mahrecine hazırla ve sesi genizden (gunne ile) akıt.',
    commonMistake: 'Sakin nunu açıkça "n" diye okuyup izhara dönüştürmek veya dili damağa yapıştırmak.',
    examples: [
      {
        arabicSegments: [{ text: 'مِ' }, { text: 'نْ شَ', highlight: true }, { text: 'رِّ مَا خَلَقَ' }],
        fullArabic: 'مِنْ شَرِّ مَا خَلَقَ',
        translit: 'mi(n) şerri mâ ḫalek',
        surahRef: 'Felak, 2',
        note: 'Sakin nundan sonra "ش" geldiği için nun sesi genizde gizlenir.'
      },
      {
        arabicSegments: [{ text: 'أَ' }, { text: 'نْـتُ', highlight: true }, { text: 'مْ عَابِدُونَ' }],
        fullArabic: 'أَنْتُمْ عَابِدُونَ',
        translit: 'e(n)tüm âbidûn',
        surahRef: 'Kâfirûn, 3',
        note: 'Sakin nundan sonra "ت" gelmiştir; ince ihfa yapılır.'
      },
      {
        arabicSegments: [{ text: 'وَمَ' }, { text: 'نْ قَ', highlight: true }, { text: 'تَلَ' }],
        fullArabic: 'وَمَنْ قَتَلَ',
        translit: 've me(n) katele',
        surahRef: 'Nisâ, 92',
        note: 'Kalın "ق" harfinden önce geldiği için ihfanın gunnesi kalın tutulur.'
      }
    ],
    quiz: [
      {
        id: 'ihfa_q1',
        question: 'Aşağıdaki ayet parçalarının hangisinde İhfa kuralı vardır?',
        options: [
          { id: 'a', label: 'مِنْ شَرِّ (Min şerri)' },
          { id: 'b', label: 'مِنْ خَوْفٍ (Min havfin)' },
          { id: 'c', label: 'مِنْ رَبِّهِمْ (Mir-rabbihim)' },
          { id: 'd', label: 'مِنْ بَعْدِ (Mim ba’di)' }
        ],
        correctId: 'a',
        explanation: 'ش (Şın) 15 ihfa harfinden biridir. خ İzhar, ر İdgam-ı Bila Gunne, ب ise İklab harfidir.'
      },
      {
        id: 'ihfa_q2',
        question: 'İhfa yapılırken dil ucu nasıl konumlandırılmalıdır?',
        options: [
          { id: 'a', label: 'Üst diş etine sıkıca bastırılır' },
          { id: 'b', label: 'Boşta bırakılarak sonraki harfin mahrecine yaklaşılır ve genizden gunne yapılır' },
          { id: 'c', label: 'Dudaklar tamamen kapatılır' },
          { id: 'd', label: 'Hiç durmadan hızlıca geçilir' }
        ],
        correctId: 'b',
        explanation: 'İhfada dil ucu nun mahrecine tam yapışmaz; ses 1,5–2 hareke boyunca genizden (Hayşum) gelir.'
      },
      {
        id: 'ihfa_q3',
        question: 'İhfa harfleri toplam kaç tanedir?',
        options: [
          { id: 'a', label: '6 harf' },
          { id: 'b', label: '15 harf' },
          { id: 'c', label: '5 harf' },
          { id: 'd', label: '4 harf' }
        ],
        correctId: 'b',
        explanation: 'İzhar (6), İdgam (6) ve İklab (1) dışındaki kalan 15 harf İhfa harfidir.'
      },
      {
        id: 'ihfa_q4',
        question: '«مِنْ قَبْلِ» okunuşunda ihfanın gunnesi nasıl seslendirilir?',
        arabicSample: 'مِنْ قَبْلِ',
        options: [
          { id: 'a', label: 'İnce bir gunne ile' },
          { id: 'b', label: 'Kalın harf (ق) sebebiyle kalın bir gunne ile' },
          { id: 'c', label: 'Gunnesiz ve keskin' },
          { id: 'd', label: 'Mim harfine çevrilerek' }
        ],
        correctId: 'b',
        explanation: 'İhfada gunne, kendisinden sonra gelen harfe uyar; ق kalın olduğu için gunne de kalın tutulur.'
      }
    ]
  },
  {
    id: 'izhar',
    title: 'İzhar (Açık Okuma)',
    arabicTitle: 'الإِظْهَار',
    category: 'Sakin Nun & Tenvin',
    colorHex: '#0284c7',
    chipBg: 'bg-sky-50',
    chipText: 'text-sky-900',
    chipBorder: 'border-sky-200',
    highlightClass: 'text-sky-700 bg-sky-100/80 px-1 rounded-md',
    shortDesc: 'Sakin nun veya tenvinden sonra 6 boğaz harfinden biri gelirse nun sesi açık, net ve tutmadan okunur.',
    lettersLabel: 'ء ه ع ح غ خ (6 Boğaz Harfi)',
    durationLabel: 'Tutulmaz (Doğal Kısa Süre)',
    howToRead: 'Sakin nunu kendi mahrecinden (dil ucu + üst diş eti) net bir "n" olarak çıkar ve beklemeden boğaz harfine geç.',
    commonMistake: 'Sakin nun üzerinde gereksiz yere gunne tutmak veya hafifçe sekteli/kalkaleli okumak.',
    examples: [
      {
        arabicSegments: [{ text: 'أَ' }, { text: 'نْـعَ', highlight: true }, { text: 'مْتَ عَلَيْهِمْ' }],
        fullArabic: 'أَنْعَمْتَ عَلَيْهِمْ',
        translit: "en'amte aleyhim",
        surahRef: 'Fâtiha, 7',
        note: 'Sakin nundan sonra boğaz harfi "ع" geldiği için nun açık okunur.'
      },
      {
        arabicSegments: [{ text: 'مِ' }, { text: 'نْ خَ', highlight: true }, { text: 'وْفٍ' }],
        fullArabic: 'مِنْ خَوْفٍ',
        translit: 'min ḫavf',
        surahRef: 'Kureyş, 4',
        note: 'Sakin nundan sonra "خ" gelmiştir; tutmadan açık okunur.'
      },
      {
        arabicSegments: [{ text: 'كُفُ' }, { text: 'وًا أَ', highlight: true }, { text: 'حَدٌ' }],
        fullArabic: 'كُفُوًا أَحَدٌ',
        translit: 'küfüven eḥad',
        surahRef: 'İhlâs, 4',
        note: 'Tenvinden sonra hemze (أ) geldiği için tenvin net bir "n" sesiyle biter.'
      }
    ],
    quiz: [
      {
        id: 'izhar_q1',
        question: 'İzhar harfleri hangi mahreç bölgesine aittir?',
        options: [
          { id: 'a', label: 'Dudak harfleri' },
          { id: 'b', label: 'Boğaz harfleri (ء ه ع ح غ خ)' },
          { id: 'c', label: 'Dil ucu peltek harfleri' },
          { id: 'd', label: 'Med harfleri' }
        ],
        correctId: 'b',
        explanation: 'Sakin nun dil ucundan, izhar harfleri ise boğazdan çıktığı için aralarında mesafe vardır; bu yüzden açık okunurlar.'
      },
      {
        id: 'izhar_q2',
        question: 'Fâtiha Suresi’ndeki «أَنْعَمْتَ» kelimesinde hangi tecvid kuralı bulunur?',
        arabicSample: 'أَنْعَمْتَ',
        options: [
          { id: 'a', label: 'İhfa' },
          { id: 'b', label: 'İzhar' },
          { id: 'c', label: 'İklab' },
          { id: 'd', label: 'Kalkale' }
        ],
        correctId: 'b',
        explanation: 'Sakin nundan sonra boğaz harflerinden Ayn (ع) geldiği için İzhar yapılır.'
      },
      {
        id: 'izhar_q3',
        question: '«فَصَلِّ لِرَبِّكَ وَانْحَرْ» ayetinde İzhar hangi iki harf arasında gerçekleşir?',
        arabicSample: 'وَانْحَرْ',
        options: [
          { id: 'a', label: 'Sakin Nun (نْ) ile Ha (ح) arasında' },
          { id: 'b', label: 'Sad (ص) ile Lam (ل) arasında' },
          { id: 'c', label: 'Ra (ر) ile Be (ب) arasında' },
          { id: 'd', label: 'Vav (و) ile Elif (ا) arasında' }
        ],
        correctId: 'a',
        explanation: '«وَانْحَرْ» kelimesinde sakin nundan sonra boğaz harfi ح geldiğinden İzhar olur.'
      },
      {
        id: 'izhar_q4',
        question: 'İzhar okunurken gunne uzatılır mı?',
        options: [
          { id: 'a', label: 'Evet, 4 elif uzatılır' },
          { id: 'b', label: 'Hayır, tutmadan doğal ve açık okunur' },
          { id: 'c', label: 'Yalnızca dururken uzatılır' },
          { id: 'd', label: 'Mim harfine çevrilir' }
        ],
        correctId: 'b',
        explanation: 'İzhar kelime anlamıyla "açıkça belirtmek" demektir; ekstra gunne tutmadan akıcı biçimde okunur.'
      }
    ]
  },
  {
    id: 'idgam',
    title: 'İdgam (Birleştirme)',
    arabicTitle: 'الإِدْغَام',
    category: 'Sakin Nun & Tenvin',
    colorHex: '#7c3aed',
    chipBg: 'bg-violet-50',
    chipText: 'text-violet-900',
    chipBorder: 'border-violet-200',
    highlightClass: 'text-violet-700 bg-violet-100/80 px-1 rounded-md',
    shortDesc: 'Sakin nun veya tenvinden sonra «يَرْمَلُون» harfleri gelirse iki harf şeddeli gibi tek harfte birleşir.',
    lettersLabel: 'Gunneli: ي م ن و (Yemnû) · Gunnesiz: ل ر',
    durationLabel: 'Yemnû: 1,5–2 Elif Gunne · ل ر: Gunnesiz',
    howToRead: 'ي م ن و harflerinde birleştirirken sesi genizde tut (Meal Gunne); ل ve ر harflerinde ise nunu tamamen yok edip gunnesiz geç (Bila Gunne).',
    commonMistake: 'ل ve ر harflerinde genizden gunne sesi çıkarmak veya aynı kelime içindeki «دُنْيَا» gibi kelimelerde idgam yapmak.',
    examples: [
      {
        arabicSegments: [{ text: 'فَمَ' }, { text: 'نْ يَ', highlight: true }, { text: 'عْمَلْ' }],
        fullArabic: 'فَمَنْ يَعْمَلْ',
        translit: "femey-ya'mel",
        surahRef: 'Zilzâl, 7',
        note: 'İdgam-ı Meal Gunne: Sakin nun "ي" içine katılır ve gunne ile tutulur.'
      },
      {
        arabicSegments: [{ text: 'مِ' }, { text: 'نْ رَ', highlight: true }, { text: 'بِّهِمْ' }],
        fullArabic: 'مِنْ رَبِّهِمْ',
        translit: 'mir-rabbihim',
        surahRef: 'Bakara, 5',
        note: 'İdgam-ı Bila Gunne: Nun tamamen "ر" harfine dönüşür, geniz sesi verilmez.'
      },
      {
        arabicSegments: [{ text: 'هُدً' }, { text: 'ى لِ', highlight: true }, { text: 'لْمُتَّقِينَ' }],
        fullArabic: 'هُدًى لِلْمُتَّقِينَ',
        translit: 'hüdel-lil-müttekîn',
        surahRef: 'Bakara, 2',
        note: 'Tenvinden sonra "ل" gelmiştir; gunnesiz olarak "hüdel-lil..." okunur.'
      }
    ],
    quiz: [
      {
        id: 'idgam_q1',
        question: 'İdgam-ı Bila Gunne (gunnesiz birleştirme) harfleri hangileridir?',
        options: [
          { id: 'a', label: 'ل ve ر' },
          { id: 'b', label: 'ي ve و' },
          { id: 'c', label: 'م ve ن' },
          { id: 'd', label: 'ب ve ف' }
        ],
        correctId: 'a',
        explanation: 'Lam (ل) ve Ra (ر) harfleri sakin nun veya tenvinden sonra geldiğinde gunnesiz birleştirilir.'
      },
      {
        id: 'idgam_q2',
        question: '«مِنْ مَسَدٍ» ifadesinde hangi kural uygulanır?',
        arabicSample: 'مِنْ مَسَدٍ',
        options: [
          { id: 'a', label: 'İzhar' },
          { id: 'b', label: 'İdgam-ı Meal Gunne (Mim ile birleştirme)' },
          { id: 'c', label: 'İdgam-ı Bila Gunne' },
          { id: 'd', label: 'Kalkale' }
        ],
        correctId: 'b',
        explanation: 'Sakin nundan sonra Yemnû (ي م ن و) harflerinden Mim (م) geldiği için gunneli idgam yapılır: "mim-mesed".'
      },
      {
        id: 'idgam_q3',
        question: '«دُنْيَا» (dünyâ) kelimesinde neden İdgam yapılmaz?',
        arabicSample: 'دُنْيَا',
        options: [
          { id: 'a', label: 'ي harfi idgam harfi olmadığı için' },
          { id: 'b', label: 'Sakin nun ve ي aynı kelime içinde bulunduğu için (İzhar-ı Mutlak)' },
          { id: 'c', label: 'Kelimenin sonunda elif bulunduğu için' },
          { id: 'd', label: 'Kalın harf olduğu için' }
        ],
        correctId: 'b',
        explanation: 'İdgam iki ayrı kelimede olur; aynı kelimede (دُنْيَا, بُنْيَان, صِنْوَان, قِنْوَان) açık okunur.'
      },
      {
        id: 'idgam_q4',
        question: '«وَيْلٌ لِكُلِّ» ifadesinin doğru okunuşu hangisidir?',
        arabicSample: 'وَيْلٌ لِكُلِّ',
        options: [
          { id: 'a', label: 'Veylün likülli' },
          { id: 'b', label: 'Veylül-likülli (gunnesiz)' },
          { id: 'c', label: 'Veylüm likülli' },
          { id: 'd', label: 'Veylü likülli' }
        ],
        correctId: 'b',
        explanation: 'Tenvinden sonra Lam (ل) geldiği için İdgam-ı Bila Gunne ile "veylül-likülli" okunur.'
      }
    ]
  },
  {
    id: 'iklab',
    title: 'İklab (Çevirme)',
    arabicTitle: 'الإِقْلَاب',
    category: 'Sakin Nun & Tenvin',
    colorHex: '#d97706',
    chipBg: 'bg-amber-50',
    chipText: 'text-amber-900',
    chipBorder: 'border-amber-200',
    highlightClass: 'text-amber-800 bg-amber-100/90 px-1 rounded-md',
    shortDesc: 'Sakin nun veya tenvinden sonra Be (ب) harfi gelirse nun sesi hafifçe Mim (م) sesine çevrilir.',
    lettersLabel: 'ب (Tek Harf: Be)',
    durationLabel: '1,5 – 2 Elif Miktarı (Gunneli)',
    howToRead: 'Dudakları çok sıkmadan yumuşakça yaklaştırıp sakin nunu halis bir mim sesi ve geniz gunnesiyle Be harfine bağla.',
    commonMistake: 'Dudakları aşırı bastırıp sert şeddeli mim gibi okumak veya hiç çevirmeden "n-b" demek.',
    examples: [
      {
        arabicSegments: [{ text: 'مِ' }, { text: 'نْ بَ', highlight: true }, { text: 'عْدِ' }],
        fullArabic: 'مِنْ بَعْدِ',
        translit: "mim ba'di",
        surahRef: 'Bakara, 27',
        note: 'Mushaf’ta sakin nunun üzerinde çoğu zaman küçük bir "م" işareti bulunur.'
      },
      {
        arabicSegments: [{ text: 'سَمِي' }, { text: 'عٌ بَ', highlight: true }, { text: 'صِيرٌ' }],
        fullArabic: 'سَمِيعٌ بَصِيرٌ',
        translit: 'semîum baṣîr',
        surahRef: 'İsrâ, 1',
        note: 'Tenvinden sonra "ب" geldiği için "semîum baṣîr" şeklinde okunur.'
      },
      {
        arabicSegments: [{ text: 'لَيُ' }, { text: 'نْـبَ', highlight: true }, { text: 'ذَنَّ' }],
        fullArabic: 'لَيُنْبَذَنَّ',
        translit: 'leyümbeẕenne',
        surahRef: 'Hümeze, 4',
        note: 'İklab tek kelime içinde de geçerlidir.'
      }
    ],
    quiz: [
      {
        id: 'iklab_q1',
        question: 'İklab kuralının tek harfi hangisidir?',
        options: [
          { id: 'a', label: 'م (Mim)' },
          { id: 'b', label: 'ب (Be)' },
          { id: 'c', label: 'ف (Fe)' },
          { id: 'd', label: 'ن (Nun)' }
        ],
        correctId: 'b',
        explanation: 'Sakin nun veya tenvinden sonra sadece Be (ب) harfi geldiğinde İklab olur.'
      },
      {
        id: 'iklab_q2',
        question: '«أَنْبِئْهُمْ» kelimesinde İklab kuralı nasıl uygulanır?',
        arabicSample: 'أَنْبِئْهُمْ',
        options: [
          { id: 'a', label: 'Nun sesi Be’den önce Mim’e çevrilip gunne ile tutulur (embi’hüm)' },
          { id: 'b', label: 'Nun açık okunur (enbi’hüm)' },
          { id: 'c', label: 'Be harfi okunmaz' },
          { id: 'd', label: 'Kalkale yapılır' }
        ],
        correctId: 'a',
        explanation: 'Tek kelime içinde dahi olsa sakin nundan sonra ب gelince İklab yapılır.'
      },
      {
        id: 'iklab_q3',
        question: 'Mushaflarda İklab yerlerini kolayca tanımak için hangi küçük işaret yer alır?',
        options: [
          { id: 'a', label: 'Küçük Mim (م) işareti' },
          { id: 'b', label: 'Küçük Sad (ص) işareti' },
          { id: 'c', label: 'Üç nokta işareti' },
          { id: 'd', label: 'Küçük Kef (ك) işareti' }
        ],
        correctId: 'a',
        explanation: 'Sakin nunun üzerinde veya tenvinin yanında yer alan küçük «م» işareti İklab’ı hatırlatır.'
      },
      {
        id: 'iklab_q4',
        question: 'Aşağıdakilerden hangisi İklab örneğidir?',
        options: [
          { id: 'a', label: 'عَلِيمٌ بِذَاتِ الصُّدُورِ' },
          { id: 'b', label: 'عَلِيمٌ حَكِيمٌ' },
          { id: 'c', label: 'غَفُورٌ رَحِيمٌ' },
          { id: 'd', label: 'مِنْ دُونِ' }
        ],
        correctId: 'a',
        explanation: '«عَلِيمٌ بِذَاتِ» ifadesinde tenvinden sonra ب geldiği için İklab vardır.'
      }
    ]
  },
  {
    id: 'medler',
    title: 'Med Kuralları (Uzatmalar)',
    arabicTitle: 'أَحْكَامُ المَدّ',
    category: 'Medler',
    colorHex: '#e11d48',
    chipBg: 'bg-rose-50',
    chipText: 'text-rose-900',
    chipBorder: 'border-rose-200',
    highlightClass: 'text-rose-700 bg-rose-100/80 px-1 rounded-md',
    shortDesc: 'Med harfleri (ا و ي) tek başına 1 elif (Med-i Tabii); hemze veya sükun gelince 4 elif (Muttasıl, Munfasıl, Lazım, Arız) uzatılır.',
    lettersLabel: 'Med Harfleri: ا — و — ي · Sebebi: Hemze (ء) veya Sükun (ْ / ّ)',
    durationLabel: 'Tabii: 1 Elif · Muttasıl/Munfasıl/Lazım: 4 Elif',
    howToRead: 'Uzatma süresini parmak ritmi gibi dengeli ölç; Med-i Tabii’yi yutma, Med-i Muttasıl ve Lazım’da ise 4 elif ölçüsünü koru.',
    commonMistake: 'Med-i Tabii harflerini hiç uzatmadan hızlı geçmek veya med harfi olmayan harekeli harfleri uzatmak.',
    examples: [
      {
        arabicSegments: [{ text: 'إِذَا ' }, { text: 'جَاءَ', highlight: true }, { text: ' نَصْرُ اللّٰهِ' }],
        fullArabic: 'إِذَا جَاءَ نَصْرُ اللّٰهِ',
        translit: 'iẕâ câêe naṣrullâh',
        surahRef: 'Nasr, 1',
        note: 'Med-i Muttasıl: Med harfi (ا) ve hemze (ء) aynı kelimede; 4 elif uzatılır.'
      },
      {
        arabicSegments: [{ text: 'إِ' }, { text: 'نَّا أَ', highlight: true }, { text: 'عْطَيْنَاكَ الْكَوْثَرَ' }],
        fullArabic: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
        translit: "innâââ e'ṭaynâkel-kevs̱er",
        surahRef: 'Kevser, 1',
        note: 'Med-i Munfasıl: Med harfi bir kelimenin sonunda, hemze sonraki kelimenin başındadır.'
      },
      {
        arabicSegments: [{ text: 'وَلَا ' }, { text: 'الضَّالِّ', highlight: true }, { text: 'ينَ' }],
        fullArabic: 'وَلَا الضَّالِّينَ',
        translit: 'veled-ḍâââllîn',
        surahRef: 'Fâtiha, 7',
        note: 'Med-i Lazım: Med harfinden sonra şedde (sükun-u lazım) geldiği için mutlaka 4 elif uzatılır.'
      }
    ],
    quiz: [
      {
        id: 'med_q1',
        question: '«وَلَا الضَّالِّينَ» kelimesindeki uzun meddin türü nedir?',
        arabicSample: 'الضَّالِّينَ',
        options: [
          { id: 'a', label: 'Med-i Tabii' },
          { id: 'b', label: 'Med-i Lazım (Kelime-i Musakkale)' },
          { id: 'c', label: 'Med-i Munfasıl' },
          { id: 'd', label: 'Med-i Lin' }
        ],
        correctId: 'b',
        explanation: 'Med elifinden sonra şeddeli Lam (لِّ) geldiği için 4 elif uzatılması vacip olan Med-i Lazım vardır.'
      },
      {
        id: 'med_q2',
        question: 'Med harfi ile hemze AYNI kelimede bulunursa hangi med oluşur?',
        arabicSample: 'السَّمَاءُ — جَاءَ',
        options: [
          { id: 'a', label: 'Med-i Muttasıl' },
          { id: 'b', label: 'Med-i Munfasıl' },
          { id: 'c', label: 'Med-i Arız' },
          { id: 'd', label: 'Med-i Tabii' }
        ],
        correctId: 'a',
        explanation: 'Muttasıl "bitişik" demektir; med harfi ile hemze aynı kelimede yan yana geldiğinde Med-i Muttasıl olur.'
      },
      {
        id: 'med_q3',
        question: '«إِنَّا أَعْطَيْنَاكَ» ayetinde «إِنَّا» ile «أَعْطَيْنَاكَ» arasında hangi med vardır?',
        arabicSample: 'إِنَّا أَعْطَيْنَاكَ',
        options: [
          { id: 'a', label: 'Med-i Munfasıl' },
          { id: 'b', label: 'Med-i Muttasıl' },
          { id: 'c', label: 'Med-i Lazım' },
          { id: 'd', label: 'Kalkale' }
        ],
        correctId: 'a',
        explanation: 'Med harfi ilk kelimenin sonunda, hemze ikinci kelimenin başında olduğu için Med-i Munfasıl (ayrı med) olur.'
      },
      {
        id: 'med_q4',
        question: 'Ayet sonunda durduğumuz için geçici sükun oluşmasıyla yapılan med hangisidir?',
        arabicSample: 'الْعَالَمِينَ ← نْ',
        options: [
          { id: 'a', label: 'Med-i Lazım' },
          { id: 'b', label: 'Med-i Arız' },
          { id: 'c', label: 'Med-i Muttasıl' },
          { id: 'd', label: 'İklab' }
        ],
        correctId: 'b',
        explanation: 'Durak (vakıf) sebebiyle son harf cezimli okunduğunda öncesindeki med harfi Med-i Arız olur.'
      }
    ]
  },
  {
    id: 'kalkale',
    title: 'Kalkale (Vurgulu Sekme)',
    arabicTitle: 'القَلْقَلَة',
    category: 'Harf Sıfatları & Mim',
    colorHex: '#0d9488',
    chipBg: 'bg-teal-50',
    chipText: 'text-teal-900',
    chipBorder: 'border-teal-200',
    highlightClass: 'text-teal-800 bg-teal-100/90 px-1 rounded-md',
    shortDesc: 'ق ط ب ج د (Kutbu Cedin) harfleri cezimli geldiğinde mahreçten güçlü ve net bir sekme/yankı ile bırakılır.',
    lettersLabel: 'ق ط ب ج د — «قُطْبُ جَدٍّ» (5 Harf)',
    durationLabel: 'Anlık Net Sekme (Hareke Eklemeden)',
    howToRead: 'Mahreci kapatıp sesi kilitlemeden, üstün/esre/ötreye kaçırmadan doğal bir titreşimle serbest bırak.',
    commonMistake: 'Kalkale harfinin sonuna "e/ı" harekesi eklemek (örneğin "ahade" demek) veya sesi tamamen yutup duyulmaz kılmak.',
    examples: [
      {
        arabicSegments: [{ text: 'قُلْ هُوَ اللّٰهُ أَحَ' }, { text: 'دٌ', highlight: true }],
        fullArabic: 'قُلْ هُوَ اللّٰهُ أَحَدٌ',
        translit: 'kul hüvallâhü eḥad(e değil, sekme)',
        surahRef: 'İhlâs, 1',
        note: 'Durulduğunda "د" cezimli olur ve güçlü Kalkale-i Kübra yapılır.'
      },
      {
        arabicSegments: [{ text: 'لَمْ يَلِ' }, { text: 'دْ', highlight: true }, { text: ' وَلَمْ يُولَ' }, { text: 'دْ', highlight: true }],
        fullArabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
        translit: 'lem yelid ve lem yûled',
        surahRef: 'İhlâs, 3',
        note: 'İlk "دْ" kelime içinde küçük kalkale, sondaki durakta büyük kalkaledir.'
      },
      {
        arabicSegments: [{ text: 'بِرَبِّ الْفَلَ' }, { text: 'قِ', highlight: true }],
        fullArabic: 'بِرَبِّ الْفَلَقِ',
        translit: 'birabbil-felek',
        surahRef: 'Felak, 1',
        note: 'Ayet sonunda durulunca "ق" cezimli hale gelir ve kalın kalkale yapılır.'
      }
    ],
    quiz: [
      {
        id: 'kalkale_q1',
        question: 'Kalkale harfleri hangi meşhur kodlama ile ezberlenir?',
        options: [
          { id: 'a', label: 'Yermelûn (ي ر م ل و ن)' },
          { id: 'b', label: 'Kutbu Cedin (ق ط ب ج د)' },
          { id: 'c', label: 'Hussa Dağtın Kız' },
          { id: 'd', label: 'Ebced Hevvez' }
        ],
        correctId: 'b',
        explanation: 'Kaf, Tı, Be, Cim ve Dal harfleri «قُطْبُ جَدٍّ» (Kutbu Cedin) şeklinde kolayca hatırlanır.'
      },
      {
        id: 'kalkale_q2',
        question: 'İhlâs Suresi’nde hangi kalkale harfi tüm ayet sonlarında tekrar eder?',
        arabicSample: 'أَحَدٌ — الصَّمَدُ — يُولَدْ — أَحَدٌ',
        options: [
          { id: 'a', label: 'Dal (د)' },
          { id: 'b', label: 'Cim (ج)' },
          { id: 'c', label: 'Tı (ط)' },
          { id: 'd', label: 'Kaf (ق)' }
        ],
        correctId: 'a',
        explanation: 'İhlâs Suresi’nin 4 ayetinin tamamı durak halinde cezimli Dal (د) harfi ile biter.'
      },
      {
        id: 'kalkale_q3',
        question: 'Kalkale harfleri hangi durumda kalkaleli okunur?',
        options: [
          { id: 'a', label: 'Üstün harekeli olduklarında' },
          { id: 'b', label: 'Cezimli (sakin) olduklarında veya durakla sakin hale geldiklerinde' },
          { id: 'c', label: 'Sadece kelimenin başında olduklarında' },
          { id: 'd', label: 'Her zaman' }
        ],
        correctId: 'b',
        explanation: 'Kalkale yalnızca bu 5 harf sakin (cezimli) olduğunda veya vakıf sebebiyle cezimli durulduğunda uygulanır.'
      },
      {
        id: 'kalkale_q4',
        question: '«إِنَّا أَعْطَيْنَاكَ» kelimesinde Kalkale var mıdır?',
        arabicSample: 'أَعْطَيْنَاكَ',
        options: [
          { id: 'a', label: 'Evet, ط harfinde vardır' },
          { id: 'b', label: 'Hayır, çünkü ط harfi sakin değil üstün harekelidir' },
          { id: 'c', label: 'Evet, ع harfi kalkale harfidir' },
          { id: 'd', label: 'Evet, ك harfinde vardır' }
        ],
        correctId: 'b',
        explanation: 'ط kalkale harfidir ancak burada üstün harekeli olduğu için kalkale yapılmaz.'
      }
    ]
  },
  {
    id: 'mim_sakin',
    title: 'Sakin Mim & Gunne',
    arabicTitle: 'أَحْكَامُ المِيمِ السَّاكِنَة',
    category: 'Harf Sıfatları & Mim',
    colorHex: '#4f46e5',
    chipBg: 'bg-indigo-50',
    chipText: 'text-indigo-900',
    chipBorder: 'border-indigo-200',
    highlightClass: 'text-indigo-700 bg-indigo-100/80 px-1 rounded-md',
    shortDesc: 'Sakin mimden (مْ) sonra ب gelirse Dudak İhfası, م gelirse İdgam-ı Misleyn Meal Gunne, diğer harflerde İzhar yapılır.',
    lettersLabel: 'مْ + ب (İhfa-i Şefevi) · مْ + م (İdgam-ı Misleyn) · Diğerleri (İzhar-ı Şefevi)',
    durationLabel: 'İhfa & İdgam’da 1,5–2 Elif Gunne',
    howToRead: 'Sakin mimden sonra ب veya م geldiğinde dudakları yumuşak kapatıp genizde gunne tut; و ve ف harflerinden önce ise dudak izharını özellikle net yap.',
    commonMistake: '«عَلَيْهِمْ وَلَا» gibi sakin mim + vav geçişlerinde mim sesini gizlemek (oysa açık okunmalıdır!).',
    examples: [
      {
        arabicSegments: [{ text: 'تَرْمِيهِ' }, { text: 'مْ بِ', highlight: true }, { text: 'حِجَارَةٍ' }],
        fullArabic: 'تَرْمِيهِمْ بِحِجَارَةٍ',
        translit: 'termîhim biḥicâratin',
        surahRef: 'Fîl, 4',
        note: 'Dudak İhfası (İhfa-i Şefevi): Sakin mim + Be (ب) gunneli okunur.'
      },
      {
        arabicSegments: [{ text: 'أَطْعَمَهُ' }, { text: 'مْ مِ', highlight: true }, { text: 'نْ جُوعٍ' }],
        fullArabic: 'أَطْعَمَهُمْ مِنْ جُوعٍ',
        translit: "eṭ'amehüm min cû'",
        surahRef: 'Kureyş, 4',
        note: 'İdgam-ı Misleyn Meal Gunne: Sakin mim harekeli mime katılıp gunne ile tutulur.'
      },
      {
        arabicSegments: [{ text: 'عَلَيْهِ' }, { text: 'مْ وَ', highlight: true }, { text: 'لَا الضَّالِّينَ' }],
        fullArabic: 'عَلَيْهِمْ وَلَا الضَّالِّينَ',
        translit: 'aleyhim veled-ḍâllîn',
        surahRef: 'Fâtiha, 7',
        note: 'İzhar-ı Şefevi: Vav harfinden önce sakin mim gizlenmeden net okunur.'
      }
    ],
    quiz: [
      {
        id: 'mim_q1',
        question: 'Sakin mimden (مْ) sonra Be (ب) harfi gelirse hangi kural olur?',
        arabicSample: 'تَرْمِيهِمْ بِحِجَارَةٍ',
        options: [
          { id: 'a', label: 'Dudak İhfası (İhfa-i Şefevi)' },
          { id: 'b', label: 'İdgam-ı Bila Gunne' },
          { id: 'c', label: 'Kalkale' },
          { id: 'd', label: 'Med-i Lazım' }
        ],
        correctId: 'a',
        explanation: 'Sakin mimden sonra ب geldiğinde iki harf de dudak harfi olduğundan gunneli Dudak İhfası yapılır.'
      },
      {
        id: 'mim_q2',
        question: '«لَهُمْ مَغْفِرَةٌ» örneğinde sakin mimden sonra yine mim geldiği için ne yapılır?',
        arabicSample: 'لَهُمْ مَغْفِرَةٌ',
        options: [
          { id: 'a', label: 'İzhar-ı Şefevi' },
          { id: 'b', label: 'İdgam-ı Misleyn Meal Gunne' },
          { id: 'c', label: 'İklab' },
          { id: 'd', label: 'Sektesiz geçiş' }
        ],
        correctId: 'b',
        explanation: 'İki aynı harf (مْ + م) yan yana geldiğinde şeddeli gibi birleştirilir ve gunne tutulur.'
      },
      {
        id: 'mim_q3',
        question: 'Sakin mimden sonra hangi iki harf geldiğinde İzhar-ı Şefeviye özellikle dikkat etmek gerekir?',
        options: [
          { id: 'a', label: 'و (Vav) ve ف (Fe)' },
          { id: 'b', label: 'ب (Be) ve م (Mim)' },
          { id: 'c', label: 'ل (Lam) ve ر (Ra)' },
          { id: 'd', label: 'ق (Kaf) ve ط (Tı)' }
        ],
        correctId: 'a',
        explanation: 'و ve ف de dudak mahrecine yakın olduğu için mim yanlışlıkla gizlenebilir; bu yüzden net izhar yapılmalıdır.'
      },
      {
        id: 'mim_q4',
        question: 'Şeddeli Nun (نّ) ve Şeddeli Mim (مّ) harflerinde temel tecvid uygulaması nedir?',
        arabicSample: 'إِنَّ — ثُمَّ',
        options: [
          { id: 'a', label: 'Kalkale yapmak' },
          { id: 'b', label: '1,5–2 elif miktarı genizden gunne tutmak' },
          { id: 'c', label: 'Hiç durmadan geçmek' },
          { id: 'd', label: 'Kalın okumak' }
        ],
        correctId: 'b',
        explanation: 'Şeddeli Nun ve Mim harfleri en kuvvetli gunne yerleridir; mutlaka genizde tutularak okunur.'
      }
    ]
  }
];

// ============================================================================
// 3. SESLİ ÖĞRENME — DİNLE, KAYDET & KARŞILAŞTIR İÇERİKLERİ
// ============================================================================

export interface SesliAyahLine {
  ayahNo: number;
  arabic: string;
  translit: string;
  meaning: string;
  /** Optional EveryAyah 6-digit code SSSAAA (e.g. '001001') for Qari audio with graceful fallback */
  everyAyahCode?: string;
}

export interface SesliLesson {
  id: string;
  type: 'sure' | 'harf';
  title: string;
  arabicTitle: string;
  subtitle: string;
  juzInfo: string;
  focusTip: string;
  lines: SesliAyahLine[];
}

export const SESLI_LESSONS: SesliLesson[] = [
  {
    id: 'fatiha',
    type: 'sure',
    title: 'Fâtiha Suresi',
    arabicTitle: 'سُورَةُ الْفَاتِحَة',
    subtitle: '7 Ayet · Namazın temeli',
    juzInfo: '1. Cüz · Sayfa 1',
    focusTip: '«أَنْعَمْتَ» kelimesinde izhar, «وَلَا الضَّالِّينَ» kelimesinde dad mahreci ve 4 elif Med-i Lazım’a dikkat et.',
    lines: [
      { ayahNo: 1, arabic: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ', translit: 'Bismillâhir-raḥmânir-raḥîm', meaning: 'Rahmân ve Rahîm olan Allah’ın adıyla.', everyAyahCode: '001001' },
      { ayahNo: 2, arabic: 'اَلْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِينَ', translit: 'Elḥamdü lillâhi rabbil-âlemîn', meaning: 'Hamd, âlemlerin Rabbi olan Allah’a mahsustur.', everyAyahCode: '001002' },
      { ayahNo: 3, arabic: 'اَلرَّحْمٰنِ الرَّحِيمِ', translit: 'Er-raḥmânir-raḥîm', meaning: 'O, Rahmân’dır ve Rahîm’dir.', everyAyahCode: '001003' },
      { ayahNo: 4, arabic: 'مَالِكِ يَوْمِ الدِّينِ', translit: 'Mâliki yevmid-dîn', meaning: 'Din (hesap) gününün sahibidir.', everyAyahCode: '001004' },
      { ayahNo: 5, arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', translit: "İyyâke na'büdü ve iyyâke nesta'în", meaning: 'Yalnız sana ibadet eder ve yalnız senden yardım dileriz.', everyAyahCode: '001005' },
      { ayahNo: 6, arabic: 'اِهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', translit: 'İhdinas-ṣırâṭal-müstekîm', meaning: 'Bizi dosdoğru yola ilet.', everyAyahCode: '001006' },
      { ayahNo: 7, arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', translit: "Ṣırâṭalleẕîne en'amte aleyhim ğayril-mağḍûbi aleyhim veled-ḍâllîn", meaning: 'Kendilerine nimet verdiklerinin yoluna; gazaba uğrayanların ve sapıtanlarınkine değil.', everyAyahCode: '001007' }
    ]
  },
  {
    id: 'ihlas',
    type: 'sure',
    title: 'İhlâs Suresi',
    arabicTitle: 'سُورَةُ الْإِخْلَاص',
    subtitle: '4 Ayet · Kalkale & Tevhid',
    juzInfo: '30. Cüz · Sayfa 604',
    focusTip: 'Her ayet sonundaki «د» harfinde güçlü Kalkale yap; «كُفُوًا أَحَدٌ» geçişinde tenvin izharını net oku.',
    lines: [
      { ayahNo: 1, arabic: 'قُلْ هُوَ اللّٰهُ أَحَدٌ', translit: 'Kul hüvallâhü eḥad', meaning: 'De ki: O Allah birdir.', everyAyahCode: '112001' },
      { ayahNo: 2, arabic: 'اَللّٰهُ الصَّمَدُ', translit: 'Allâhüṣ-ṣamed', meaning: 'Allah Samed’dir (her şey O’na muhtaçtır).', everyAyahCode: '112002' },
      { ayahNo: 3, arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', translit: 'Lem yelid ve lem yûled', meaning: 'O doğurmamış ve doğurulmamıştır.', everyAyahCode: '112003' },
      { ayahNo: 4, arabic: 'وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ', translit: 'Ve lem yekül-lehû küfüven eḥad', meaning: 'Hiçbir şey O’na denk değildir.', everyAyahCode: '112004' }
    ]
  },
  {
    id: 'felak',
    type: 'sure',
    title: 'Felak Suresi',
    arabicTitle: 'سُورَةُ الْفَلَق',
    subtitle: '5 Ayet · İhfa & Kalkale',
    juzInfo: '30. Cüz · Sayfa 604',
    focusTip: '«مِنْ شَرِّ» ifadelerinde İhfa’yı genizden dengeli tut; ayet sonlarındaki «ق / ب / د» harflerinde Kalkale uygula.',
    lines: [
      { ayahNo: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', translit: "Kul e'ûẕü birabbil-felek", meaning: 'De ki: Sabahın Rabbine sığınırım.', everyAyahCode: '113001' },
      { ayahNo: 2, arabic: 'مِنْ شَرِّ مَا خَلَقَ', translit: 'Min şerri mâ ḫalek', meaning: 'Yarattığı şeylerin şerrinden.', everyAyahCode: '113002' },
      { ayahNo: 3, arabic: 'وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ', translit: 'Ve min şerri ğâsikin iẕâ vekab', meaning: 'Karanlığı çöktüğü zaman gecenin şerrinden.', everyAyahCode: '113003' },
      { ayahNo: 4, arabic: 'وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', translit: "Ve min şerrin-neffâs̱âti fil-'ukad", meaning: 'Düğümlere üfleyenlerin şerrinden.', everyAyahCode: '113004' },
      { ayahNo: 5, arabic: 'وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ', translit: 'Ve min şerri ḥâsidin iẕâ ḥased', meaning: 'Haset ettiği zaman hasetçinin şerrinden.', everyAyahCode: '113005' }
    ]
  },
  {
    id: 'nas',
    type: 'sure',
    title: 'Nâs Suresi',
    arabicTitle: 'سُورَةُ النَّاس',
    subtitle: '6 Ayet · Şeddeli Nun (Gunne)',
    juzInfo: '30. Cüz · Sayfa 604',
    focusTip: '«النَّاسِ» ve «الْخَنَّاسِ» kelimelerindeki şeddeli nunlarda 1,5–2 elif gunneyi genizden ver.',
    lines: [
      { ayahNo: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', translit: "Kul e'ûẕü birabbin-nâs", meaning: 'De ki: İnsanların Rabbine sığınırım.', everyAyahCode: '114001' },
      { ayahNo: 2, arabic: 'مَلِكِ النَّاسِ', translit: 'Melikin-nâs', meaning: 'İnsanların hükümdarına,', everyAyahCode: '114002' },
      { ayahNo: 3, arabic: 'إِلٰهِ النَّاسِ', translit: 'İlâhin-nâs', meaning: 'İnsanların ilâhına,', everyAyahCode: '114003' },
      { ayahNo: 4, arabic: 'مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', translit: 'Min şerril-vesvâsil-ḫannâs', meaning: 'Sinsi vesvesecinin şerrinden.', everyAyahCode: '114004' },
      { ayahNo: 5, arabic: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', translit: 'Elleẕî yüvesvisü fî ṣudûrin-nâs', meaning: 'Ki o, insanların göğüslerine vesvese verir.', everyAyahCode: '114005' },
      { ayahNo: 6, arabic: 'مِنَ الْجِنَّةِ وَالنَّاسِ', translit: 'Minel-cinneti ven-nâs', meaning: 'Gerek cinlerden, gerek insanlardan.', everyAyahCode: '114006' }
    ]
  },
  {
    id: 'kevser',
    type: 'sure',
    title: 'Kevser Suresi',
    arabicTitle: 'سُورَةُ الْكَوْثَر',
    subtitle: '3 Ayet · Med-i Munfasıl & İzhar',
    juzInfo: '30. Cüz · Sayfa 602',
    focusTip: '«إِنَّا أَعْطَيْنَاكَ» geçişinde 4 elif Med-i Munfasıl, «وَانْحَرْ» kelimesinde net İzhar yap.',
    lines: [
      { ayahNo: 1, arabic: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ', translit: "İnnâ e'ṭaynâkel-kevs̱er", meaning: 'Şüphesiz biz sana Kevser’i verdik.', everyAyahCode: '108001' },
      { ayahNo: 2, arabic: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ', translit: 'Feṣalli lirabbike venḥar', meaning: 'Öyleyse Rabbin için namaz kıl ve kurban kes.', everyAyahCode: '108002' },
      { ayahNo: 3, arabic: 'إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ', translit: 'İnne şânieke hüvel-ebter', meaning: 'Doğrusu sana buğzeden, soyu kesik olanın ta kendisidir.', everyAyahCode: '108003' }
    ]
  },
  {
    id: 'asr',
    type: 'sure',
    title: 'Asr Suresi',
    arabicTitle: 'سُورَةُ الْعَصْر',
    subtitle: '3 Ayet · Kalın Harfler & İhfa',
    juzInfo: '30. Cüz · Sayfa 601',
    focusTip: '«وَالْعَصْرِ» kelimesinde Ayn ve Sad mahrecini netleştir, «الْإِنْسَانَ» kelimesinde ihfayı unutma.',
    lines: [
      { ayahNo: 1, arabic: 'وَالْعَصْرِ', translit: "Vel-'aṣr", meaning: 'Asra (zamana) yemin olsun ki,', everyAyahCode: '103001' },
      { ayahNo: 2, arabic: 'إِنَّ الْإِنْسَانَ لَفِي خُسْرٍ', translit: 'İnnel-insâne lefî ḫusr', meaning: 'İnsan gerçekten ziyan içindedir.', everyAyahCode: '103002' },
      { ayahNo: 3, arabic: 'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ', translit: 'İllelleẕîne âmenû ve amilüṣ-ṣâliḥâti ve tevâṣav bil-ḥakki ve tevâṣav biṣ-ṣabr', meaning: 'Ancak iman edip salih amel işleyenler, birbirlerine hakkı ve sabrı tavsiye edenler müstesna.', everyAyahCode: '103003' }
    ]
  },
  {
    id: 'harf_talim',
    type: 'harf',
    title: 'Zor Harfler Ses Talimi',
    arabicTitle: 'تَمْرِينُ الْحُرُوف',
    subtitle: '6 Temel Mahreç Alıştırması',
    juzInfo: 'Mahreç Pratiği',
    focusTip: 'Önce örnek seslendirmeyi dinle, sonra mikrofona kendi sesini kaydedip boğaz ve peltek ses farkını karşılaştır.',
    lines: [
      { ayahNo: 1, arabic: 'أَعُوذُ — عَالَمِينَ — نَعْبُدُ', translit: "E'ûẕü — âlemîn — na'büdü", meaning: 'Ayn (ع) harfi orta boğaz talimi' },
      { ayahNo: 2, arabic: 'الرَّحْمٰنِ — الرَّحِيمِ — الْحَمْدُ', translit: 'Er-raḥmân — er-raḥîm — el-ḥamdü', meaning: 'Keskin Ha (ح) harfi orta boğaz talimi' },
      { ayahNo: 3, arabic: 'الضَّالِّينَ — الْمَغْضُوبِ — أَرْضَ', translit: 'Eḍ-ḍâllîn — el-mağḍûbi — arḍa', meaning: 'Dad (ض) harfi dil yan kenarı talimi' },
      { ayahNo: 4, arabic: 'ثُمَّ — الَّذِينَ — عَظِيمٌ', translit: "S̱ümme — elleẕîne — 'aẓîmün", meaning: 'Peltek harfler (ث ذ ظ) dil ucu talimi' },
      { ayahNo: 5, arabic: 'الصِّرَاطَ — الْمُسْتَقِيمَ — صَبْرًا', translit: 'Eṣ-ṣırâṭa — el-müstekîm — ṣabran', meaning: 'Kalın Sad (ص) ve Tı (ط) harfleri talimi' },
      { ayahNo: 6, arabic: 'قُلْ — الْفَلَقِ — قَلْبٌ', translit: 'Kul — el-felek — kalbün', meaning: 'Kalın Kaf (ق) ve kalkale talimi' }
    ]
  }
];

// ============================================================================
// 4. GÖLGELİ MUSHAF — EZBER KONTROL SAYFALARI & SURELERİ
// ============================================================================

export interface MushafAyah {
  ayahNo: number;
  words: string[];
  meaning: string;
}

export interface MushafPassage {
  id: string;
  title: string;
  arabicTitle: string;
  juzNo: number;
  mushafPage: number;
  bismillah: boolean;
  level: 'Başlangıç' | 'Orta' | 'Hafızlık Sayfası';
  ayahs: MushafAyah[];
}

export const GOLGELI_MUSHAF_PASSAGES: MushafPassage[] = [
  {
    id: 'm_fatiha',
    title: 'Fâtiha Suresi',
    arabicTitle: 'سُورَةُ الْفَاتِحَة',
    juzNo: 1,
    mushafPage: 1,
    bismillah: false,
    level: 'Başlangıç',
    ayahs: [
      { ayahNo: 1, words: ['بِسْمِ', 'اللّٰهِ', 'الرَّحْمٰنِ', 'الرَّحِيمِ'], meaning: 'Rahmân ve Rahîm olan Allah’ın adıyla.' },
      { ayahNo: 2, words: ['اَلْحَمْدُ', 'لِلّٰهِ', 'رَبِّ', 'الْعَالَمِينَ'], meaning: 'Hamd, âlemlerin Rabbi Allah’a mahsustur.' },
      { ayahNo: 3, words: ['اَلرَّحْمٰنِ', 'الرَّحِيمِ'], meaning: 'O, Rahmân ve Rahîm’dir.' },
      { ayahNo: 4, words: ['مَالِكِ', 'يَوْمِ', 'الدِّينِ'], meaning: 'Din gününün sahibidir.' },
      { ayahNo: 5, words: ['إِيَّاكَ', 'نَعْبُدُ', 'وَإِيَّاكَ', 'نَسْتَعِينُ'], meaning: 'Yalnız sana ibadet eder ve yalnız senden yardım dileriz.' },
      { ayahNo: 6, words: ['اِهْدِنَا', 'الصِّرَاطَ', 'الْمُسْتَقِيمَ'], meaning: 'Bizi dosdoğru yola ilet.' },
      { ayahNo: 7, words: ['صِرَاطَ', 'الَّذِينَ', 'أَنْعَمْتَ', 'عَلَيْهِمْ', 'غَيْرِ', 'الْمَغْضُوبِ', 'عَلَيْهِمْ', 'وَلَا', 'الضَّالِّينَ'], meaning: 'Kendilerine nimet verdiklerinin yoluna; gazaba uğrayanların ve sapıtanlarınkine değil.' }
    ]
  },
  {
    id: 'm_bakara_1_5',
    title: 'Bakara Suresi (1–5)',
    arabicTitle: 'سُورَةُ الْبَقَرَة',
    juzNo: 1,
    mushafPage: 2,
    bismillah: true,
    level: 'Hafızlık Sayfası',
    ayahs: [
      { ayahNo: 1, words: ['الٓمٓ'], meaning: 'Elif, Lâm, Mîm.' },
      { ayahNo: 2, words: ['ذٰلِكَ', 'الْكِتَابُ', 'لَا', 'رَيْبَ', 'فِيهِ', 'هُدًى', 'لِلْمُتَّقِينَ'], meaning: 'Bu, kendisinde şüphe olmayan, takva sahipleri için yol gösterici bir kitaptır.' },
      { ayahNo: 3, words: ['الَّذِينَ', 'يُؤْمِنُونَ', 'بِالْغَيْبِ', 'وَيُقِيمُونَ', 'الصَّلٰوةَ', 'وَمِمَّا', 'رَزَقْنَاهُمْ', 'يُنْفِقُونَ'], meaning: 'Onlar gayba iman ederler, namazı dosdoğru kılarlar ve kendilerine verdiğimiz rızıktan infak ederler.' },
      { ayahNo: 4, words: ['وَالَّذِينَ', 'يُؤْمِنُونَ', 'بِمَا', 'أُنْزِلَ', 'إِلَيْكَ', 'وَمَا', 'أُنْزِلَ', 'مِنْ', 'قَبْلِكَ', 'وَبِالْآخِرَةِ', 'هُمْ', 'يُوقِنُونَ'], meaning: 'Sana indirilene ve senden önce indirilene iman ederler; ahirete de kesin olarak inanırlar.' },
      { ayahNo: 5, words: ['أُولٰئِكَ', 'عَلٰى', 'هُدًى', 'مِنْ', 'رَبِّهِمْ', 'وَأُولٰئِكَ', 'هُمُ', 'الْمُفْلِحُونَ'], meaning: 'İşte onlar Rablerinden bir hidayet üzeredirler ve kurtuluşa erenler de onlardır.' }
    ]
  },
  {
    id: 'm_nebe_1_11',
    title: 'Nebe Suresi (1–11)',
    arabicTitle: 'سُورَةُ النَّبَأ',
    juzNo: 30,
    mushafPage: 582,
    bismillah: true,
    level: 'Hafızlık Sayfası',
    ayahs: [
      { ayahNo: 1, words: ['عَمَّ', 'يَتَسَاءَلُونَ'], meaning: 'Birbirlerine neyi sorup duruyorlar?' },
      { ayahNo: 2, words: ['عَنِ', 'النَّبَإِ', 'الْعَظِيمِ'], meaning: 'O büyük haberi (kıyamet haberini) mi?' },
      { ayahNo: 3, words: ['الَّذِي', 'هُمْ', 'فِيهِ', 'مُخْتَلِفُونَ'], meaning: 'Ki onlar onda ayrılığa düşmektedirler.' },
      { ayahNo: 4, words: ['كَلَّا', 'سَيَعْلَمُونَ'], meaning: 'Hayır! Yakında bilecekler.' },
      { ayahNo: 5, words: ['ثُمَّ', 'كَلَّا', 'سَيَعْلَمُونَ'], meaning: 'Yine hayır! Yakında bilecekler.' },
      { ayahNo: 6, words: ['أَلَمْ', 'نَجْعَلِ', 'الْأَرْضَ', 'مِهَادًا'], meaning: 'Biz yeryüzünü bir döşek yapmadık mı?' },
      { ayahNo: 7, words: ['وَالْجِبَالَ', 'أَوْتَادًا'], meaning: 'Dağları da birer kazık?' },
      { ayahNo: 8, words: ['وَخَلَقْنَاكُمْ', 'أَزْوَاجًا'], meaning: 'Sizi çift çift yarattık.' },
      { ayahNo: 9, words: ['وَجَعَلْنَا', 'نَوْمَكُمْ', 'سُبَاتًا'], meaning: 'Uykunuzu bir dinlenme kıldık.' },
      { ayahNo: 10, words: ['وَجَعَلْنَا', 'اللَّيْلَ', 'لِبَاسًا'], meaning: 'Geceyi bir örtü yaptık.' },
      { ayahNo: 11, words: ['وَجَعَلْنَا', 'النَّهَارَ', 'مَعَاشًا'], meaning: 'Gündüzü de geçim vakti kıldık.' }
    ]
  },
  {
    id: 'm_duha',
    title: 'Duhâ Suresi (Tam)',
    arabicTitle: 'سُورَةُ الضُّحٰى',
    juzNo: 30,
    mushafPage: 596,
    bismillah: true,
    level: 'Orta',
    ayahs: [
      { ayahNo: 1, words: ['وَالضُّحٰى'], meaning: 'Kuşluk vaktine andolsun,' },
      { ayahNo: 2, words: ['وَاللَّيْلِ', 'إِذَا', 'سَجٰى'], meaning: 'Karanlığı çöktüğü vakit geceye andolsun ki,' },
      { ayahNo: 3, words: ['مَا', 'وَدَّعَكَ', 'رَبُّكَ', 'وَمَا', 'قَلٰى'], meaning: 'Rabbin seni terk etmedi ve sana darılmadı.' },
      { ayahNo: 4, words: ['وَلَلْآخِرَةُ', 'خَيْرٌ', 'لَكَ', 'مِنَ', 'الْأُولٰى'], meaning: 'Ahiret senin için dünyadan elbette daha hayırlıdır.' },
      { ayahNo: 5, words: ['وَلَسَوْفَ', 'يُعْطِيكَ', 'رَبُّكَ', 'فَتَرْضٰى'], meaning: 'Rabbin sana verecek ve sen razı olacaksın.' },
      { ayahNo: 6, words: ['أَلَمْ', 'يَجِدْكَ', 'يَتِيمًا', 'فَآوٰى'], meaning: 'Seni yetim bulup da barındırmadı mı?' },
      { ayahNo: 7, words: ['وَوَجَدَكَ', 'ضَالًّا', 'فَهَدٰى'], meaning: 'Seni yol ararken bulup doğru yola iletmedi mi?' },
      { ayahNo: 8, words: ['وَوَجَدَكَ', 'عَائِلًا', 'فَأَغْنٰى'], meaning: 'Seni yoksul bulup zenginleştirmedi mi?' },
      { ayahNo: 9, words: ['فَأَمَّا', 'الْيَتِيمَ', 'فَلَا', 'تَقْهَرْ'], meaning: 'Öyleyse yetimi sakın ezme.' },
      { ayahNo: 10, words: ['وَأَمَّا', 'السَّائِلَ', 'فَلَا', 'تَنْهَرْ'], meaning: 'El açıp isteyeni de sakın azarlama.' },
      { ayahNo: 11, words: ['وَأَمَّا', 'بِنِعْمَةِ', 'رَبِّكَ', 'فَحَدِّثْ'], meaning: 'Rabbinin nimetini ise şükranla anlat.' }
    ]
  },
  {
    id: 'm_insirah',
    title: 'İnşirâh Suresi (Tam)',
    arabicTitle: 'سُورَةُ الشَّرْح',
    juzNo: 30,
    mushafPage: 596,
    bismillah: true,
    level: 'Orta',
    ayahs: [
      { ayahNo: 1, words: ['أَلَمْ', 'نَشْرَحْ', 'لَكَ', 'صَدْرَكَ'], meaning: 'Biz senin göğsünü açıp genişletmedik mi?' },
      { ayahNo: 2, words: ['وَوَضَعْنَا', 'عَنْكَ', 'وِزْرَكَ'], meaning: 'Senden o ağır yükünü indirmedik mi?' },
      { ayahNo: 3, words: ['الَّذِي', 'أَنْقَضَ', 'ظَهْرَكَ'], meaning: 'Ki o senin sırtını bükmüştü.' },
      { ayahNo: 4, words: ['وَرَفَعْنَا', 'لَكَ', 'ذِكْرَكَ'], meaning: 'Senin şanını yüceltmedik mi?' },
      { ayahNo: 5, words: ['فَإِنَّ', 'مَعَ', 'الْعُسْرِ', 'يُسْرًا'], meaning: 'Şüphesiz zorlukla beraber bir kolaylık vardır.' },
      { ayahNo: 6, words: ['إِنَّ', 'مَعَ', 'الْعُسْرِ', 'يُسْرًا'], meaning: 'Gerçekten zorlukla beraber bir kolaylık vardır.' },
      { ayahNo: 7, words: ['فَإِذَا', 'فَرَغْتَ', 'فَانْصَبْ'], meaning: 'Öyleyse bir işi bitirince diğerine koyul.' },
      { ayahNo: 8, words: ['وَإِلٰى', 'رَبِّكَ', 'فَارْغَبْ'], meaning: 'Ve yalnızca Rabbine yönel.' }
    ]
  },
  {
    id: 'm_mulk_1_5',
    title: 'Mülk Suresi (1–5)',
    arabicTitle: 'سُورَةُ الْمُلْك',
    juzNo: 29,
    mushafPage: 562,
    bismillah: true,
    level: 'Hafızlık Sayfası',
    ayahs: [
      { ayahNo: 1, words: ['تَبَارَكَ', 'الَّذِي', 'بِيَدِهِ', 'الْمُلْكُ', 'وَهُوَ', 'عَلٰى', 'كُلِّ', 'شَيْءٍ', 'قَدِيرٌ'], meaning: 'Mülk elinde bulunan Allah ne yücedir! O, her şeye kadirdir.' },
      { ayahNo: 2, words: ['الَّذِي', 'خَلَقَ', 'الْمَوْتَ', 'وَالْحَيٰوةَ', 'لِيَبْلُوَكُمْ', 'أَيُّكُمْ', 'أَحْسَنُ', 'عَمَلًا', 'وَهُوَ', 'الْعَزِيزُ', 'الْغَفُورُ'], meaning: 'Hanginizin daha güzel amel yapacağını sınamak için ölümü ve hayatı yaratan O’dur.' },
      { ayahNo: 3, words: ['الَّذِي', 'خَلَقَ', 'سَبْعَ', 'سَمٰوَاتٍ', 'طِبَاقًا', 'مَا', 'تَرٰى', 'فِي', 'خَلْقِ', 'الرَّحْمٰنِ', 'مِنْ', 'تَفَاوُتٍ'], meaning: 'Yedi göğü birbiriyle tam uyum içinde yaratan O’dur; Rahmân’ın yaratışında hiçbir düzensizlik göremezsin.' },
      { ayahNo: 4, words: ['ثُمَّ', 'ارْجِعِ', 'الْبَصَرَ', 'كَرَّتَيْنِ', 'يَنْقَلِبْ', 'إِلَيْكَ', 'الْبَصَرُ', 'خَاسِئًا', 'وَهُوَ', 'حَسِيرٌ'], meaning: 'Sonra gözünü tekrar tekrar çevir bak; göz aradığı kusuru bulamadan yorgun düşer.' },
      { ayahNo: 5, words: ['وَلَقَدْ', 'زَيَّنَّا', 'السَّمَاءَ', 'الدُّنْيَا', 'بِمَصَابِيحَ'], meaning: 'Andolsun biz en yakın göğü kandillerle (yıldızlarla) süsledik.' }
    ]
  },
  {
    id: 'm_ihlas_felak_nas',
    title: 'Muavvizeteyn & İhlâs',
    arabicTitle: 'الْإِخْلَاصُ وَالْمُعَوِّذَتَانِ',
    juzNo: 30,
    mushafPage: 604,
    bismillah: true,
    level: 'Başlangıç',
    ayahs: [
      { ayahNo: 1, words: ['قُلْ', 'هُوَ', 'اللّٰهُ', 'أَحَدٌ'], meaning: 'De ki: O Allah birdir.' },
      { ayahNo: 2, words: ['اَللّٰهُ', 'الصَّمَدُ'], meaning: 'Allah Samed’dir.' },
      { ayahNo: 3, words: ['لَمْ', 'يَلِدْ', 'وَلَمْ', 'يُولَدْ'], meaning: 'Doğurmamış ve doğurulmamıştır.' },
      { ayahNo: 4, words: ['وَلَمْ', 'يَكُنْ', 'لَهُ', 'كُفُوًا', 'أَحَدٌ'], meaning: 'Hiçbir şey O’na denk değildir.' },
      { ayahNo: 5, words: ['قُلْ', 'أَعُوذُ', 'بِرَبِّ', 'الْفَلَقِ'], meaning: 'De ki: Sabahın Rabbine sığınırım.' },
      { ayahNo: 6, words: ['مِنْ', 'شَرِّ', 'مَا', 'خَلَقَ'], meaning: 'Yarattığı şeylerin şerrinden.' },
      { ayahNo: 7, words: ['قُلْ', 'أَعُوذُ', 'بِرَبِّ', 'النَّاسِ'], meaning: 'De ki: İnsanların Rabbine sığınırım.' },
      { ayahNo: 8, words: ['مَلِكِ', 'النَّاسِ', 'إِلٰهِ', 'النَّاسِ'], meaning: 'İnsanların hükümdarına, insanların ilâhına.' }
    ]
  }
];
