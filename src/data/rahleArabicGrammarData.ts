import { ArabicStudyEntry, ArabicStudySet } from '../types/rahleArabic';

export type ArabicGrammarLevel = 'temel' | 'ileri';

export interface ArabicGrammarTableRow {
  label: string;
  arabicExample: string;
  translit: string;
  explanation: string;
}

export interface ArabicGrammarQuranExample {
  arabic: string;
  highlightNote: string;
  turkish: string;
  reference: string;
}

export interface ArabicGrammarExercise {
  id: string;
  question: string;
  arabicSnippet?: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface ArabicGrammarRuleTopic {
  id: string;
  level: ArabicGrammarLevel;
  order: number;
  title: string;
  arabicTitle: string;
  shortDesc: string;
  summary: string;
  keyPoints: string[];
  tableColumns: [string, string, string];
  tableRows: ArabicGrammarTableRow[];
  quranExamples: ArabicGrammarQuranExample[];
  exercises: ArabicGrammarExercise[];
  practiceItems: ArabicStudyEntry[];
}

export const RAHLE_ARABIC_GRAMMAR_TOPICS: ArabicGrammarRuleTopic[] = [
  // =========================================================================
  // TEMEL KURALLAR (1–6)
  // =========================================================================
  {
    id: 'gram-isim-fiil-harf',
    level: 'temel',
    order: 1,
    title: 'İsim – Fiil – Harf (Kelime Türleri)',
    arabicTitle: 'أَقْسَامُ الْكَلِمَةِ',
    shortDesc: 'Arapçada her kelime bu üç temel sınıftan birine girer.',
    summary:
      'Arapça dilbilgisinin ilk adımı kelimeleri doğru sınıflandırmaktır. İsimler zamana bağlı olmayan varlık ve kavramları, fiiller bir zamana bağlı eylemleri, harfler ise tek başına tam anlam taşımayıp kelimeler arasında bağ kuran edatları gösterir.',
    keyPoints: [
      'İsim işaretleri: Başında ال (el-) takısı, sonunda tenvin (ٌ ٍ ً) veya kapalı tâ (ة) bulunması, harf-i cer alabilmesi.',
      'Fiil işaretleri: Mazi (geçmiş), muzari (şimdiki/geniş) veya emir kipiyle bir zaman ve eylem bildirmesi; قَدْ، سَ، سَوْفَ alabilmesi.',
      'Harf (edat): Tek başına anlamı tamamlanmayan, cümlede anlam ve irab ilişkisi kuran kelimelerdir (فِي، مِنْ، وَ، إِنَّ).',
    ],
    tableColumns: ['Tür', 'Örnek', 'Ayırt Edici Özellik'],
    tableRows: [
      {
        label: 'İsim (اِسْم)',
        arabicExample: 'الْكِتَابُ / رَحْمَةٌ',
        translit: 'El-kitâbu / Rahmetun',
        explanation: 'ال takısı, tenvin veya ة alır; zamana bağlı değildir.',
      },
      {
        label: 'Fiil (فِعْل)',
        arabicExample: 'كَتَبَ / يَعْلَمُ / اقْرَأْ',
        translit: 'Ketebe / Ya‘lemu / İkra’',
        explanation: 'Geçmiş, şimdiki veya emir zamanı bildirir.',
      },
      {
        label: 'Harf (حَرْف)',
        arabicExample: 'فِي / مِنْ / إِلَى / وَ',
        translit: 'Fî / Min / İlâ / Ve',
        explanation: 'Başka kelimelerle birleştiğinde anlam kazanır.',
      },
    ],
    quranExamples: [
      {
        arabic: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
        highlightNote: 'اقْرَأْ ve خَلَقَ fiil; بِـ harf; اسْمِ ve رَبِّ isimdir.',
        turkish: 'Yaratan Rabbinin adıyla oku!',
        reference: 'Alak, 1',
      },
      {
        arabic: 'الْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِينَ',
        highlightNote: 'الْحَمْدُ (ال takılı isim), لِـ (harf-i cer), اللّٰهِ ve رَبِّ isimdir.',
        turkish: 'Hamd, âlemlerin Rabbi Allah’a mahsustur.',
        reference: 'Fâtiha, 2',
      },
    ],
    exercises: [
      {
        id: 'ifh-1',
        question: 'Aşağıdaki kelimelerden hangisi başında ال takısı aldığı için kesinlikle İSİMdir?',
        options: ['يَعْلَمُ', 'الْكِتَابُ', 'قَالَ', 'عَلَى'],
        correctIndex: 1,
        explanation: 'ال (marife) takısı yalnızca isimlerin başına gelir.',
      },
      {
        id: 'ifh-2',
        question: '“اقْرَأْ” (Oku!) kelimesinin türü nedir?',
        arabicSnippet: 'اقْرَأْ بِاسْمِ رَبِّكَ',
        options: ['İsim', 'Harf-i cer', 'Fiil (Emir)', 'İşaret zamiri'],
        correctIndex: 2,
        explanation: 'اقْرَأْ bir eylem ve emir kipi bildirdiği için fiildir.',
      },
      {
        id: 'ifh-3',
        question: '“فِي السَّمَاءِ” ifadesinde “فِي” kelimesi hangi türdendir?',
        options: ['Harf (Edat)', 'Mazi fiil', 'Çoğul isim', 'Sıfat'],
        correctIndex: 0,
        explanation: 'فِي (-de/-da) tek başına tam anlam taşımayan bir harf-i cerdir.',
      },
      {
        id: 'ifh-4',
        question: 'Aşağıdakilerden hangisi bir ismin temel işaretlerinden biri DEĞİLDİR?',
        options: ['Başında ال takısı bulunması', 'Sonunda tenvin alması', 'Harf-i cer ile mecrur olması', 'Geçmiş veya şimdiki zaman bildirmesi'],
        correctIndex: 3,
        explanation: 'Zaman bildirmek fiillerin ayırt edici özelliğidir.',
      },
    ],
    practiceItems: [
      { id: 'gr-ifh-1', entryType: 'kelime', arabic: 'اِسْم', turkish: 'İsim (varlık veya kavram adı)', transliteration: 'İsm', root: 'س - م - و' },
      { id: 'gr-ifh-2', entryType: 'kelime', arabic: 'فِعْل', turkish: 'Fiil (zamanlı eylem)', transliteration: 'Fi‘l', root: 'ف - ع - ل' },
      { id: 'gr-ifh-3', entryType: 'kelime', arabic: 'حَرْف', turkish: 'Harf / Edat', transliteration: 'Harf', root: 'ح - ر - ف' },
      { id: 'gr-ifh-4', entryType: 'kelime', arabic: 'الْكِتَابُ', turkish: 'Kitap (ال takılı isim)', transliteration: 'El-Kitâb', root: 'ك - ت - ب' },
      { id: 'gr-ifh-5', entryType: 'kelime', arabic: 'اقْرَأْ', turkish: 'Oku! (emir fiili)', transliteration: 'İkra’', root: 'ق - ر - أ' },
      { id: 'gr-ifh-6', entryType: 'kelime', arabic: 'فِي', turkish: '-de, -da (harf-i cer)', transliteration: 'Fî', root: 'Edat' },
    ],
  },

  {
    id: 'gram-muzekker-muennes',
    level: 'temel',
    order: 2,
    title: 'Müzekker – Müennes (Eril ve Dişil)',
    arabicTitle: 'الْمُذَكَّرُ وَالْمُؤَنَّثُ',
    shortDesc: 'Arapçada tüm isimler eril (müzekker) veya dişil (müennes) olarak ayrılır.',
    summary:
      'Türkçeden farklı olarak Arapçada her ismin dilbilgisel bir cinsiyeti vardır. Sıfatlar, zamirler ve fiiller ismin müzekker veya müennes oluşuna göre uyum sağlar.',
    keyPoints: [
      'Asıl olan müzekkerliktir; müenneslik alameti taşımayan kelimeler çoğunlukla müzekkerdir (قَلَمٌ، كِتَابٌ، رَجُلٌ).',
      'En yaygın müenneslik alameti kelimenin sonundaki kapalı tâ (ة) harfidir: جَنَّةٌ، رَحْمَةٌ، آيَةٌ، صَلَاةٌ.',
      'Diğer alametler: Elif-i maksure (ى — دُنْيَا، كُبْرَى) ve elif-i memdude (اء — سَمَاءٌ، صَحْرَاءُ).',
      'Semai (işitmeye dayalı) müennesler: Alamet taşımadığı halde dişil kabul edilen kelimeler (شَمْسٌ، أَرْضٌ، نَارٌ، نَفْسٌ، عَيْنٌ، يَدٌ).',
    ],
    tableColumns: ['Kategori', 'Örnekler', 'Kural'],
    tableRows: [
      { label: 'Müzekker (Eril)', arabicExample: 'كِتَابٌ / مَسْجِدٌ / مُؤْمِنٌ', translit: 'Kitâbun / Mescidun / Mü’minun', explanation: 'Dişillik alameti taşımaz.' },
      { label: 'Müennes (ة ile)', arabicExample: 'مُؤْمِنَةٌ / جَنَّةٌ / رَحْمَةٌ', translit: 'Mü’minetun / Cennetun / Rahmetun', explanation: 'Sonuna ة eklenerek dişil yapılır.' },
      { label: 'Elif-i Maksure / Memdude', arabicExample: 'الدُّنْيَا / السَّمَاءُ', translit: 'Ed-dünyâ / Es-semâ’', explanation: 'Sonu ى veya اء ile biten müennesler.' },
      { label: 'Semai Müennes', arabicExample: 'الشَّمْسُ / الْأَرْضُ / النَّفْسُ', translit: 'Eş-şems / El-ard / En-nefs', explanation: 'Alamet olmadan dişil sayılan Kur’an kelimeleri.' },
    ],
    quranExamples: [
      {
        arabic: 'وَالشَّمْسِ وَضُحَاهَا',
        highlightNote: 'الشَّمْسُ semai müennes olduğu için zamiri müennes (هَا) gelmiştir.',
        turkish: 'Güneşe ve onun kuşluk vaktindeki aydınlığına andolsun.',
        reference: 'Şems, 1',
      },
      {
        arabic: 'يَا أَيَّتُهَا النَّفْسُ الْمُطْمَئِنَّةُ',
        highlightNote: 'النَّفْسُ semai müennes olduğundan sıfatı الْمُطْمَئِنَّةُ (ة ile) uyumlu gelmiştir.',
        turkish: 'Ey huzura ermiş nefis!',
        reference: 'Fecr, 27',
      },
    ],
    exercises: [
      {
        id: 'mm-1',
        question: 'Aşağıdaki kelimelerden hangisi kapalı tâ (ة) alametiyle MÜENNES bir isimdir?',
        options: ['كِتَابٌ', 'رَحْمَةٌ', 'عِلْمٌ', 'قَمَرٌ'],
        correctIndex: 1,
        explanation: 'رَحْمَةٌ sonunda kapalı tâ (ة) taşıdığı için müennestir.',
      },
      {
        id: 'mm-2',
        question: 'Alamet taşımadığı halde Kur’an’da semai müennes kabul edilen kelime hangisidir?',
        options: ['قَلْبٌ', 'يَوْمٌ', 'الشَّمْسُ', 'بَيْتٌ'],
        correctIndex: 2,
        explanation: 'الشَّمْسُ (Güneş) Arapçada semai müennestir.',
      },
      {
        id: 'mm-3',
        question: '“مُؤْمِنٌ” (inanan erkek) kelimesinin müennes biçimi hangisidir?',
        options: ['مُؤْمِنُونَ', 'مُؤْمِنَةٌ', 'مُؤْمِنَانِ', 'إِيمَانٌ'],
        correctIndex: 1,
        explanation: 'Sonuna kapalı tâ (ة) getirilerek مُؤْمِنَةٌ (inanan kadın) yapılır.',
      },
      {
        id: 'mm-4',
        question: '“أَرْضٌ” ve “نَارٌ” kelimelerinin ortak dilbilgisi özelliği nedir?',
        options: ['İkisi de fiildir', 'İkisi de semai müennestir', 'İkisi de çoğuldur', 'İkisi de harf-i cerdir'],
        correctIndex: 1,
        explanation: 'أَرْضٌ (yer) ve نَارٌ (ateş) alametsiz semai müennes isimlerdir.',
      },
    ],
    practiceItems: [
      { id: 'gr-mm-1', entryType: 'kelime', arabic: 'مُؤْمِنٌ / مُؤْمِنَةٌ', turkish: 'Mümin (eril / dişil)', transliteration: 'Mü’min / Mü’mine' },
      { id: 'gr-mm-2', entryType: 'kelime', arabic: 'صَالِحٌ / صَالِحَةٌ', turkish: 'Salih / Saliha', transliteration: 'Sâlih / Sâliha' },
      { id: 'gr-mm-3', entryType: 'kelime', arabic: 'الشَّمْسُ', turkish: 'Güneş (semai müennes)', transliteration: 'Eş-Şems', root: 'ش - م - س' },
      { id: 'gr-mm-4', entryType: 'kelime', arabic: 'الْأَرْضُ', turkish: 'Yeryüzü (semai müennes)', transliteration: 'El-Ard', root: 'أ - ر - ض' },
      { id: 'gr-mm-5', entryType: 'kelime', arabic: 'النَّفْسُ', turkish: 'Nefis, can (semai müennes)', transliteration: 'En-Nefs', root: 'ن - ف - س' },
      { id: 'gr-mm-6', entryType: 'kelime', arabic: 'الدُّنْيَا', turkish: 'Dünya (elif-i maksure müennes)', transliteration: 'Ed-Dünyâ', root: 'د - ن - و' },
    ],
  },

  {
    id: 'gram-tekil-ikil-cogul',
    level: 'temel',
    order: 3,
    title: 'Tekil – İkil – Çoğul (Müfred – Müsenna – Cem‘)',
    arabicTitle: 'الْمُفْرَدُ وَالْمُثَنَّى وَالْجَمْعُ',
    shortDesc: 'Arapçada sayı bakımından isimler tekil, ikil (2 varlık) ve çoğul (3+) olarak üçe ayrılır.',
    summary:
      'Arapçanın en ayırt edici özelliklerinden biri iki varlığı gösteren "müsenna (ikil)" yapısının bulunmasıdır. Çoğullar ise düzenli eril, düzenli dişil ve kırık çoğul olmak üzere üç biçimde yapılır.',
    keyPoints: [
      'İkil (Müsenna): Tekil ismin sonuna ref halinde انِ (-âni), nasb/cer halinde يْنِ (-eyni) eklenir (مُسْلِمَانِ / مُسْلِمَيْنِ).',
      'Düzenli Eril Çoğul (Cem‘-i Müzekker Sâlim): Sonuna ونَ (-ûne) veya ينَ (-îne) eklenir (مُؤْمِنُونَ / مُؤْمِنِينَ).',
      'Düzenli Dişil Çoğul (Cem‘-i Müennes Sâlim): Kapalı tâ düşürülüp اتٌ / اتٍ eklenir (مُؤْمِنَاتٌ / آيَاتٌ).',
      'Kırık Çoğul (Cem‘-i Teksîr): Kelimenin iç yapısı değişir (كِتَابٌ ← كُتُبٌ, قَلْبٌ ← قُلُوبٌ, رَسُولٌ ← رُسُلٌ).',
    ],
    tableColumns: ['Sayı Biçimi', 'Örnek', 'Ek / Değişim'],
    tableRows: [
      { label: 'Müfred (Tekil)', arabicExample: 'مُؤْمِنٌ / آيَةٌ', translit: 'Mü’minun / Âyetun', explanation: '1 varlığı gösterir.' },
      { label: 'Müsenna (İkil)', arabicExample: 'جَنَّتَانِ / بَحْرَيْنِ', translit: 'Cennetâni / Bahreyni', explanation: 'Sonuna انِ veya يْنِ gelir (2 varlık).' },
      { label: 'Cem‘ Müzekker Sâlim', arabicExample: 'الصَّابِرُونَ / الصَّابِرِينَ', translit: 'Es-sâbirûne / Es-sâbirîne', explanation: 'Sonuna ونَ veya ينَ gelir (3+).' },
      { label: 'Cem‘ Müennes Sâlim', arabicExample: 'مُسْلِمَاتٌ / حَسَنَاتٌ', translit: 'Müslimâtun / Hasenâtun', explanation: 'Sonu اتٌ / اتٍ ile biter.' },
      { label: 'Cem‘-i Teksîr (Kırık)', arabicExample: 'قَلْبٌ ← قُلُوبٌ • رَسُولٌ ← رُسُلٌ', translit: 'Kalb → Kulûb • Resûl → Rusül', explanation: 'Kelime kalıbı içten değişir.' },
    ],
    quranExamples: [
      {
        arabic: 'مَرَجَ الْبَحْرَيْنِ يَلْتَقِيَانِ',
        highlightNote: 'الْبَحْرَيْنِ (iki deniz) ikil isimdir; يْنِ eki almıştır.',
        turkish: 'İki denizi birbirine kavuşmak üzere salıvermiştir.',
        reference: 'Rahmân, 19',
      },
      {
        arabic: 'إِنَّ الْمُسْلِمِينَ وَالْمُسْلِمَاتِ وَالْمُؤْمِنِينَ وَالْمُؤْمِنَاتِ',
        highlightNote: 'Düzenli eril çoğul (ينَ) ve düzenli dişil çoğul (اتِ) yan yana gelmiştir.',
        turkish: 'Şüphesiz Müslüman erkekler ve Müslüman kadınlar, mümin erkekler ve mümin kadınlar...',
        reference: 'Ahzâb, 35',
      },
    ],
    exercises: [
      {
        id: 'tic-1',
        question: '“جَنَّتَانِ” (iki cennet) kelimesinin sayı bakımından biçimi nedir?',
        options: ['Tekil (Müfred)', 'İkil (Müsenna)', 'Düzenli eril çoğul', 'Kırık çoğul'],
        correctIndex: 1,
        explanation: 'Sonundaki انِ eki iki varlığı gösteren ikil (müsenna) alametidir.',
      },
      {
        id: 'tic-2',
        question: '“قَلْبٌ” (kalp) kelimesinin Kur’an’da sık geçen kırık çoğulu hangisidir?',
        options: ['قَلْبُونَ', 'قَلْبَانِ', 'قُلُوبٌ', 'قَلْبَاتٌ'],
        correctIndex: 2,
        explanation: 'قَلْبٌ kelimesinin kırık çoğulu قُلُوبٌ (kalpler) şeklindedir.',
      },
      {
        id: 'tic-3',
        question: '“الصَّادِقِينَ” kelimesi hangi çoğul türüne örnektir?',
        options: ['Cem‘-i Müzekker Sâlim', 'Cem‘-i Müennes Sâlim', 'Cem‘-i Teksîr', 'Müsenna'],
        correctIndex: 0,
        explanation: 'Sonunda ينَ eki bulunduğu için düzenli eril çoğuldur.',
      },
      {
        id: 'tic-4',
        question: '“آيَةٌ” (ayet) kelimesinin çoğulu hangisidir?',
        options: ['آيَتَانِ', 'آيَاتٌ', 'آيُونَ', 'أَيَّامٌ'],
        correctIndex: 1,
        explanation: 'آيَةٌ düzenli dişil çoğul yapılarak آيَاتٌ olur.',
      },
    ],
    practiceItems: [
      { id: 'gr-tic-1', entryType: 'kelime', arabic: 'جَنَّتَانِ', turkish: 'İki cennet (ikil)', transliteration: 'Cennetâni', root: 'ج - ن - ن' },
      { id: 'gr-tic-2', entryType: 'kelime', arabic: 'الْمُؤْمِنُونَ', turkish: 'Müminler (düzenli eril çoğul)', transliteration: 'El-Mü’minûn', root: 'أ - م - ن' },
      { id: 'gr-tic-3', entryType: 'kelime', arabic: 'الْمُؤْمِنَاتُ', turkish: 'Mümin kadınlar (düzenli dişil çoğul)', transliteration: 'El-Mü’minât', root: 'أ - م - ن' },
      { id: 'gr-tic-4', entryType: 'kelime', arabic: 'قُلُوبٌ', turkish: 'Kalpler (kırık çoğul)', transliteration: 'Kulûb', root: 'ق - ل - ب' },
      { id: 'gr-tic-5', entryType: 'kelime', arabic: 'كُتُبٌ', turkish: 'Kitaplar (kırık çoğul)', transliteration: 'Kütüb', root: 'ك - ت - ب' },
      { id: 'gr-tic-6', entryType: 'kelime', arabic: 'رُسُلٌ', turkish: 'Peygamberler / Elçiler (kırık çoğul)', transliteration: 'Rusül', root: 'ر - س - ل' },
    ],
  },

  {
    id: 'gram-isaret-sahis-zamirleri',
    level: 'temel',
    order: 4,
    title: 'İşaret ve Şahıs Zamirleri',
    arabicTitle: 'الضَّمَائِرُ وَأَسْمَاءُ الْإِشَارَةِ',
    shortDesc: 'Ayrık/bitişik şahıs zamirleri ve yakın-uzak işaret isimleri.',
    summary:
      'Kur’an ayetlerinin anlamını çözerken kimin konuştuğunu ve kime hitap edildiğini bilmek zamirlerle mümkündür. Şahıs zamirleri ayrı yazılanlar (münfasıl) ve kelime sonuna bitişenler (muttasıl) olarak ikiye ayrılır.',
    keyPoints: [
      'Ayrık Şahıs Zamirleri (Münfasıl): هُوَ (o), هُمْ (onlar), هِيَ (o-dişil), أَنْتَ (sen), أَنْتُمْ (siz), أَنَا (ben), نَحْنُ (biz).',
      'Bitişik Zamirler (Muttasıl): İsimlere bitiştiğinde iyelik (-im, -in, -i) anlamı katar: رَبِّي (Rabbim), رَبُّكَ (Rabbin), رَبُّنَا (Rabbimiz), رَبُّهُمْ (Rableri).',
      'Yakın İşaret İsimleri: هٰذَا (bu - eril), هٰذِهِ (bu - dişil), هٰؤُلَاءِ (bunlar).',
      'Uzak İşaret İsimleri: ذٰلِكَ (şu/o - eril), تِلْكَ (şu/o - dişil), أُولٰئِكَ (işte onlar).',
    ],
    tableColumns: ['Grup', 'Arapça', 'Türkçe Karşılığı'],
    tableRows: [
      { label: 'Münfasıl Zamirler', arabicExample: 'هُوَ • هُمْ • أَنْتَ • أَنْتُمْ • أَنَا • نَحْنُ', translit: 'Hüve • Hüm • Ente • Entüm • Ene • Nahnü', explanation: 'Cümlede özne (mübteda) olarak ayrı yazılır.' },
      { label: 'Muttasıl İyelik', arabicExample: 'كِتَابِي • كِتَابُكَ • كِتَابُهُ • كِتَابُنَا', translit: 'Kitâbî • Kitâbüke • Kitâbühû • Kitâbünâ', explanation: 'Kitabım, kitabın, kitabı, kitabımız.' },
      { label: 'Yakın İşaret', arabicExample: 'هٰذَا • هٰذِهِ • هٰؤُلَاءِ', translit: 'Hâzâ • Hâzihî • Hâülâi', explanation: 'Bu (eril), bu (dişil), bunlar.' },
      { label: 'Uzak İşaret', arabicExample: 'ذٰلِكَ • تِلْكَ • أُولٰئِكَ', translit: 'Zâlike • Tilke • Ülâike', explanation: 'Şu/o (eril), şu/o (dişil), işte onlar.' },
    ],
    quranExamples: [
      {
        arabic: 'ذٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ',
        highlightNote: 'ذٰلِكَ yücelik ifade eden uzak işaret ismi; فِيهِ içindeki هِ bitişik zamirdir.',
        turkish: 'İşte o kitap; onda hiçbir şüphe yoktur.',
        reference: 'Bakara, 2',
      },
      {
        arabic: 'أُولٰئِكَ عَلَى هُدًى مِنْ رَبِّهِمْ',
        highlightNote: 'أُولٰئِكَ (işte onlar) işaret ismi; رَبِّهِمْ içindeki هِمْ (onların) bitişik zamirdir.',
        turkish: 'İşte onlar Rablerinden bir hidayet üzeredirler.',
        reference: 'Bakara, 5',
      },
    ],
    exercises: [
      {
        id: 'isz-1',
        question: '“رَبُّنَا” kelimesindeki “نَا” bitişik zamiri hangi anlamı katar?',
        options: ['Benim Rabbim', 'Senin Rabbin', 'Bizim Rabbimiz', 'Onların Rabbi'],
        correctIndex: 2,
        explanation: 'نَا bitişik zamiri "bizim" anlamı katar: رَبُّنَا = Rabbimiz.',
      },
      {
        id: 'isz-2',
        question: '“أُولٰئِكَ هُمُ الْمُفْلِحُونَ” ayetinde “أُولٰئِكَ” ne anlama gelir?',
        options: ['Bu (tekil)', 'İşte onlar (çoğul uzak işaret)', 'Biz', 'Sen'],
        correctIndex: 1,
        explanation: 'أُولٰئِكَ uzak çoğul işaret ismidir ve "işte onlar" demektir.',
      },
      {
        id: 'isz-3',
        question: 'Müennes (dişil) tekil bir varlığı yakından göstermek için hangi işaret ismi kullanılır?',
        options: ['هٰذَا', 'هٰذِهِ', 'ذٰلِكَ', 'هُمْ'],
        correctIndex: 1,
        explanation: 'هٰذِهِ yakın müennes işaret ismidir.',
      },
      {
        id: 'isz-4',
        question: '“رَبِّكَ” kelimesinin Türkçe karşılığı nedir?',
        options: ['Senin Rabbin', 'Benim Rabbim', 'Onun Rabbi', 'Sizin Rabbiniz'],
        correctIndex: 0,
        explanation: 'كَ bitişik zamiri "senin" (eril tekil) anlamı verir.',
      },
    ],
    practiceItems: [
      { id: 'gr-isz-1', entryType: 'kelime', arabic: 'رَبُّنَا', turkish: 'Rabbimiz (نَا bitişik zamiri)', transliteration: 'Rabbünâ' },
      { id: 'gr-isz-2', entryType: 'kelime', arabic: 'رَبُّكَ', turkish: 'Senin Rabbin (كَ zamiri)', transliteration: 'Rabbüke' },
      { id: 'gr-isz-3', entryType: 'kelime', arabic: 'هٰذَا / هٰذِهِ', turkish: 'Bu (eril / dişil)', transliteration: 'Hâzâ / Hâzihî' },
      { id: 'gr-isz-4', entryType: 'kelime', arabic: 'ذٰلِكَ / تِلْكَ', turkish: 'Şu, o (eril / dişil)', transliteration: 'Zâlike / Tilke' },
      { id: 'gr-isz-5', entryType: 'kelime', arabic: 'أُولٰئِكَ', turkish: 'İşte onlar', transliteration: 'Ülâike' },
      { id: 'gr-isz-6', entryType: 'kelime', arabic: 'نَحْنُ / هُمْ', turkish: 'Biz / Onlar', transliteration: 'Nahnü / Hüm' },
    ],
  },

  {
    id: 'gram-harfi-cerler',
    level: 'temel',
    order: 5,
    title: 'Harf-i Cerler (İsmi Mecrur Kılan Edatlar)',
    arabicTitle: 'حُرُوفُ الْجَرِّ',
    shortDesc: 'İsimlerin başına gelerek onlara yön, konum, sebep anlamı katan ve sonunu esreli yapan edatlar.',
    summary:
      'Harf-i cerler yalnızca isimlerin başına gelir ve ardından gelen tekil ismin son harekesini kesra (esre) yapar. Kur’an ayetlerindeki en sık edat grubudur.',
    keyPoints: [
      'Temel Harf-i Cerler: مِنْ (-den), إِلَى (-e doğru), عَنْ (-den/hakkında), عَلَى (üzerinde), فِي (-de/içinde), بِـ (ile), لِـ (için/-e ait), كَـ (gibi).',
      'Kural: Harf-i cer + İsim = Car ve Mecrur. Tekil ismin sonu esre (ِ veya ٍ) olur: فِي الْبَيْتِ، مِنَ السَّمَاءِ.',
      'بِـ، لِـ، كَـ harfleri takip eden isme bitişik yazılır: بِسْمِ اللّٰهِ، لِلّٰهِ، كَالْجِبَالِ.',
    ],
    tableColumns: ['Harf-i Cer', 'Örnek Kullanım', 'Anlamı'],
    tableRows: [
      { label: 'مِنْ / إِلَى', arabicExample: 'مِنَ الْمَسْجِدِ إِلَى الْمَسْجِدِ', translit: 'Minel-mescidi ilel-mescidi', explanation: 'Mescitten mescide (-den / -e).' },
      { label: 'فِي / عَلَى', arabicExample: 'فِي الْأَرْضِ • عَلَى الصِّرَاطِ', translit: 'Fil-ardi • Ales-sırâti', explanation: 'Yeryüzünde / Yol üzerinde.' },
      { label: 'بِـ / لِـ', arabicExample: 'بِذِكْرِ اللّٰهِ • لِلْعَالَمِينَ', translit: 'Bizikrillâhi • Lil-âlemîn', explanation: 'Allah’ı anmakla / Âlemler için.' },
      { label: 'عَنْ / كَـ', arabicExample: 'عَنِ النَّعِيمِ • كَالْفَرَاشِ', translit: 'Anin-naîmi • Kel-ferâşi', explanation: 'Nimetten / Pervaneler gibi.' },
    ],
    quranExamples: [
      {
        arabic: 'أَلَا بِذِكْرِ اللّٰهِ تَطْمَئِنُّ الْقُلُوبُ',
        highlightNote: 'بِـ harf-i cerri ذِكْرِ kelimesinin sonunu esreli (mecrur) yapmıştır.',
        turkish: 'Bilin ki kalpler ancak Allah’ı anmakla huzur bulur.',
        reference: 'Ra‘d, 28',
      },
      {
        arabic: 'إِنَّا لِلّٰهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ',
        highlightNote: 'لِـ (Allah’a aitiz) ve إِلَى (O’na döneceğiz) iki temel harf-i cerdir.',
        turkish: 'Şüphesiz biz Allah’a aidiz ve yine O’na döneceğiz.',
        reference: 'Bakara, 156',
      },
    ],
    exercises: [
      {
        id: 'hc-1',
        question: '“فِي السَّمَاءِ” ifadesinde السَّمَاءِ kelimesinin sonunun esreli (ِ) olmasının sebebi nedir?',
        options: ['Mazi fiil olması', 'Başında فِي harf-i cerri bulunması', 'Çoğul olması', 'Müennes olması'],
        correctIndex: 1,
        explanation: 'Harf-i cerler kendilerinden sonra gelen tekil ismin son harekesini kesra (esre) yapar.',
      },
      {
        id: 'hc-2',
        question: '“... ile” anlamı veren ve isme bitişik yazılan harf-i cer hangisidir?',
        options: ['عَنْ', 'بِـ', 'مِنْ', 'إِلَى'],
        correctIndex: 1,
        explanation: 'بِـ (bâ) harf-i cerri isme bitişir ve "ile" anlamı verir (بِسْمِ اللّٰهِ).',
      },
      {
        id: 'hc-3',
        question: '“لِلّٰهِ” ifadesindeki “لِـ” harf-i cerri hangi anlamı katar?',
        options: ['Üzerinde', 'İçinde', 'İçin / -e ait', '-den önce'],
        correctIndex: 2,
        explanation: 'لِـ aidiyet ve "için" anlamı katar: لِلّٰهِ = Allah’a mahsustur.',
      },
      {
        id: 'hc-4',
        question: 'Aşağıdakilerden hangisi bir harf-i cer DEĞİLDİR?',
        options: ['عَلَى', 'مِنْ', 'كَتَبَ', 'إِلَى'],
        correctIndex: 2,
        explanation: 'كَتَبَ "yazdı" anlamında mazi fiildir; harf-i cer değildir.',
      },
    ],
    practiceItems: [
      { id: 'gr-hc-1', entryType: 'kelime', arabic: 'مِنْ', turkish: '-den, -dan (harf-i cer)', transliteration: 'Min' },
      { id: 'gr-hc-2', entryType: 'kelime', arabic: 'إِلَى', turkish: '-e, -a doğru (harf-i cer)', transliteration: 'İlâ' },
      { id: 'gr-hc-3', entryType: 'kelime', arabic: 'عَلَى', turkish: 'Üzerinde, üzerine', transliteration: 'Alâ' },
      { id: 'gr-hc-4', entryType: 'kelime', arabic: 'بِـ', turkish: 'İle, vasıtasıyla (bitişik)', transliteration: 'Bi-' },
      { id: 'gr-hc-5', entryType: 'kelime', arabic: 'لِـ', turkish: 'İçin, -e mahsus (bitişik)', transliteration: 'Li-' },
      { id: 'gr-hc-6', entryType: 'kelime', arabic: 'عَنْ', turkish: '-den, hakkında', transliteration: 'An' },
    ],
  },

  {
    id: 'gram-isim-sifat-tamlamasi',
    level: 'temel',
    order: 6,
    title: 'İsim Tamlaması (İzafet) ve Sıfat Tamlaması',
    arabicTitle: 'الْإِضَافَةُ وَالنَّعْتُ',
    shortDesc: 'Arapçada en sık rastlanan iki temel tamlama yapısını ayırt etme kuralları.',
    summary:
      'İsim tamlamasında (izafet) iki isim aidiyet ilişkisi kurar (رَسُولُ اللّٰهِ = Allah’ın elçisi). Sıfat tamlamasında ise sıfat, nitelediği isme (mevsuf) 4 yönden tam uyum gösterir (الصِّرَاطَ الْمُسْتَقِيمَ = dosdoğru yol).',
    keyPoints: [
      'İsim Tamlaması (Muzaf + Muzafun İleyh): 1. isim (Muzaf) ال takısı ve tenvin ALMAZ; 2. isim (Muzafun İleyh) daima MECRUR (esreli) olur.',
      'Sıfat Tamlaması (Mevsuf + Sıfat): Sıfat daima isimden SONRA gelir ve 4 yönden uyar: (1) Belirlilik (ال), (2) Cinsiyet, (3) Sayı, (4) Hareke (İrab).',
      'Kısa fark testi: İlk kelimede ال yoksa ve ikincisi esreliyse → İsim Tamlaması; her iki kelimede de ال ve aynı hareke varsa → Sıfat Tamlaması!',
    ],
    tableColumns: ['Tamlama', 'Kur’an Örneği', 'Kural Özeti'],
    tableRows: [
      { label: 'İsim Tamlaması', arabicExample: 'رَسُولُ اللّٰهِ / يَوْمُ الدِّينِ', translit: 'Resûlullâhi / Yevmü’d-dîni', explanation: 'Muzaf (ال yok) + Muzafun ileyh (esreli).' },
      { label: 'Sıfat Tamlaması (Marife)', arabicExample: 'الصِّرَاطَ الْمُسْتَقِيمَ', translit: 'Es-sırâta’l-müstakîme', explanation: 'Her ikisi de ال takılı, müzekker, tekil, üstün.' },
      { label: 'Sıfat Tamlaması (Nekra)', arabicExample: 'أَجْرٌ عَظِيمٌ / كِتَابٌ مُبِينٌ', translit: 'Ecrun azîmun / Kitâbun mübînun', explanation: 'Her ikisi de nekra (tenvinli), müzekker, tekil, ötre.' },
    ],
    quranExamples: [
      {
        arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
        highlightNote: 'الصِّرَاطَ (mevsuf) + الْمُسْتَقِيمَ (sıfat): 4 yönden tam uyumlu sıfat tamlaması.',
        turkish: 'Bizi dosdoğru yola ilet.',
        reference: 'Fâtiha, 6',
      },
      {
        arabic: 'مَالِكِ يَوْمِ الدِّينِ',
        highlightNote: 'يَوْمِ الدِّينِ (din günü): Muzaf ال almamış, muzafun ileyh الدِّينِ esreli gelmiştir.',
        turkish: 'Din (hesap) gününün sahibidir.',
        reference: 'Fâtiha, 4',
      },
    ],
    exercises: [
      {
        id: 'ist-1',
        question: '“كِتَابُ اللّٰهِ” (Allah’ın kitabı) hangi tamlama türüdür?',
        options: ['Sıfat tamlaması', 'İsim tamlaması (İzafet)', 'Fiil cümlesi', 'Harf-i cer grubu'],
        correctIndex: 1,
        explanation: 'كِتَابُ ال ve tenvin almamış, اللّٰهِ esreli gelmiştir; bu bir isim tamlamasıdır.',
      },
      {
        id: 'ist-2',
        question: 'Sıfat tamlamasında sıfat, mevsufa kaç yönden uymak zorundadır?',
        options: ['Yalnızca cinsiyet', '2 yönden', '4 yönden (Belirlilik, Cinsiyet, Sayı, İrab)', 'Uyum aranmaz'],
        correctIndex: 2,
        explanation: 'Arapçada sıfat mevsufa belirlilik, cinsiyet, sayı ve hareke olmak üzere 4 yönden uyar.',
      },
      {
        id: 'ist-3',
        question: '“عَذَابٌ أَلِيمٌ” (elem verici azap) ifadesi neden sıfat tamlamasıdır?',
        options: ['İki kelime de tenvinli, tekil, müzekker ve ötreli uyumludur', 'İkinci kelime esrelidir', 'Başında harf-i cer vardır', 'Fiille başlamıştır'],
        correctIndex: 0,
        explanation: 'Her iki kelime 4 yönden de birebir uyum içindedir.',
      },
      {
        id: 'ist-4',
        question: 'İsim tamlamasında (izafet) 1. kelimenin (muzaf) temel kuralı nedir?',
        options: ['Daima ال takısı alır', 'ال takısı ve tenvin almaz', 'Daima fiil olur', 'Sadece çoğul olabilir'],
        correctIndex: 1,
        explanation: 'Muzaf asla ال takısı ve tenvin almaz.',
      },
    ],
    practiceItems: [
      { id: 'gr-ist-1', entryType: 'cumle', arabic: 'رَسُولُ اللّٰهِ', turkish: 'Allah’ın elçisi (İsim tamlaması)', transliteration: 'Resûlullâh' },
      { id: 'gr-ist-2', entryType: 'cumle', arabic: 'يَوْمُ الدِّينِ', turkish: 'Din / hesap günü (İsim tamlaması)', transliteration: 'Yevmü’d-dîn' },
      { id: 'gr-ist-3', entryType: 'cumle', arabic: 'الصِّرَاطَ الْمُسْتَقِيمَ', turkish: 'Dosdoğru yol (Sıfat tamlaması)', transliteration: 'Es-sırâta’l-müstakîm' },
      { id: 'gr-ist-4', entryType: 'cumle', arabic: 'أَجْرٌ عَظِيمٌ', turkish: 'Büyük mükâfat (Sıfat tamlaması)', transliteration: 'Ecrun azîm' },
      { id: 'gr-ist-5', entryType: 'cumle', arabic: 'كِتَابٌ مُبِينٌ', turkish: 'Apaçık kitap (Sıfat tamlaması)', transliteration: 'Kitâbun mübîn' },
      { id: 'gr-ist-6', entryType: 'cumle', arabic: 'بَيْتُ اللّٰهِ', turkish: 'Allah’ın evi (İsim tamlaması)', transliteration: 'Beytullâh' },
    ],
  },

  // =========================================================================
  // İLERİ KURALLAR (7–10)
  // =========================================================================
  {
    id: 'gram-fiil-cekimleri',
    level: 'ileri',
    order: 7,
    title: 'Mazi – Muzari – Emir Fiil Çekimleri',
    arabicTitle: 'الْمَاضِي وَالْمُضَارِعُ وَالْأَمْرُ',
    shortDesc: 'Arapça fiillerin zaman kipleri, muzaraat harfleri (أنيت) ve emir kipi oluşturma.',
    summary:
      'Arapça fiiller üç temel kipte çekilir: Geçmiş zamanı anlatan Mazi, şimdiki/geniş/gelecek zamanı anlatan Muzari ve istek/buyruk bildiren Emir. Muzari fiiller daima أ، ن، ي، ت (ENEYTÜ) harflerinden biriyle başlar.',
    keyPoints: [
      'Mazi (Geçmiş): Şahıs ekleri fiilin SONUNA eklenir: كَتَبَ (yazdı), كَتَبُوا (yazdılar), كَتَبْتَ (yazdın), كَتَبْتُ (yazdım), كَتَبْنَا (yazdık).',
      'Muzari (Şimdiki/Geniş): Başına أ (ben), ن (biz), ي (o/onlar), ت (sen/siz/o-dişil) gelir: يَعْلَمُ (bilir), نَعْبُدُ (ibadet ederiz), تَعْمَلُونَ (yaparsınız).',
      'Emir Kipi: Muzarinin muhatap (ت) halinden türetilir; sonu cezimlenir: تَعْلَمُ ← اِعْلَمْ (bil!), تَذْكُرُ ← اُذْكُرْ (an!).',
      'Gelecek vurgusu için muzarinin başına سَـ (yakın gelecek) veya سَوْفَ (uzak gelecek) gelir.',
    ],
    tableColumns: ['Kip / Şahıs', 'Örnek Çekim', 'Anlamı'],
    tableRows: [
      { label: 'Mazi (Geçmiş)', arabicExample: 'عَلِمَ • عَلِمُوا • عَلِمْتَ • عَلِمْنَا', translit: 'Alime • Alimû • Alimte • Alimnâ', explanation: 'Bildi, bildiler, bildin, bildik.' },
      { label: 'Muzari (أنيت)', arabicExample: 'أَعْلَمُ • نَعْلَمُ • يَعْلَمُ • تَعْلَمُونَ', translit: 'A‘lemu • Na‘lemu • Ya‘lemu • Ta‘lemûne', explanation: 'Biliyorum, biliyoruz, biliyor, biliyorsunuz.' },
      { label: 'Emir (Buyruk)', arabicExample: 'اِقْرَأْ • اُذْكُرْ • اِصْبِرْ • اُدْعُ', translit: 'İkra’ • Üzkür • İsbir • Üd‘u', explanation: 'Oku, an, sabret, dua et.' },
    ],
    quranExamples: [
      {
        arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        highlightNote: 'نَعْبُدُ ve نَسْتَعِينُ başındaki ن (biz) muzaraat harfiyle geniş zamanlı çoğul çekimdir.',
        turkish: 'Yalnız sana ibadet eder ve yalnız senden yardım dileriz.',
        reference: 'Fâtiha, 5',
      },
      {
        arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي',
        highlightNote: 'اذْكُرُونِي ve اشْكُرُوا çoğul emir; أَذْكُرْكُمْ ise "ben" (أ) muzari çekimidir.',
        turkish: 'Öyleyse beni anın ki ben de sizi anayım; bana şükredin.',
        reference: 'Bakara, 152',
      },
    ],
    exercises: [
      {
        id: 'fc-1',
        question: '“نَعْبُدُ” (ibadet ederiz) fiilinin başındaki “ن” harfi hangi özneyi gösterir?',
        options: ['Ben (أَنَا)', 'Biz (نَحْنُ)', 'O (هُوَ)', 'Onlar (هُمْ)'],
        correctIndex: 1,
        explanation: 'Muzari fiilin başındaki ن harfi "biz" öznesini gösterir.',
      },
      {
        id: 'fc-2',
        question: '“كَتَبُوا” fiilinin zamanı ve öznesi nedir?',
        options: ['Mazi — Onlar yazdılar', 'Muzari — Yazıyor', 'Emir — Yazın', 'Mazi — Ben yazdım'],
        correctIndex: 0,
        explanation: 'Mazi fiilin sonundaki وَا (vav-ı cemaa) "onlar" öznesini verir.',
      },
      {
        id: 'fc-3',
        question: 'Aşağıdakilerden hangisi muzaraat harfleri (أنيت) arasında yer ALMAZ?',
        options: ['أ', 'ن', 'ي', 'م'],
        correctIndex: 3,
        explanation: 'Muzaraat harfleri yalnızca أ، ن، ي، ت harfleridir.',
      },
      {
        id: 'fc-4',
        question: '“اِصْبِرْ” (Sabret!) hangi fiil kipindedir?',
        options: ['Mazi', 'Muzari', 'Emir', 'Masdar'],
        correctIndex: 2,
        explanation: 'اِصْبِرْ sonu cezimli emir kipidir.',
      },
    ],
    practiceItems: [
      { id: 'gr-fc-1', entryType: 'kelime', arabic: 'عَلِمَ / يَعْلَمُ', turkish: 'Bildi / Biliyor', transliteration: 'Alime / Ya‘lemu', root: 'ع - ل - م' },
      { id: 'gr-fc-2', entryType: 'kelime', arabic: 'نَعْبُدُ', turkish: 'İbadet ederiz (Biz - Muzari)', transliteration: 'Na‘büdü', root: 'ع - ب - د' },
      { id: 'gr-fc-3', entryType: 'kelime', arabic: 'آمَنُوا', turkish: 'İman ettiler (Onlar - Mazi)', transliteration: 'Âmenû', root: 'أ - م - ن' },
      { id: 'gr-fc-4', entryType: 'kelime', arabic: 'اُذْكُرْ', turkish: 'An, zikret! (Emir)', transliteration: 'Üzkür', root: 'ذ - ك - ر' },
      { id: 'gr-fc-5', entryType: 'kelime', arabic: 'اِصْبِرْ', turkish: 'Sabret! (Emir)', transliteration: 'İsbir', root: 'ص - ب - ر' },
      { id: 'gr-fc-6', entryType: 'kelime', arabic: 'تَعْمَلُونَ', turkish: 'Yapıyorsunuz (Siz - Muzari)', transliteration: 'Ta‘melûn', root: 'ع - م - ل' },
    ],
  },

  {
    id: 'gram-isim-fiil-cumlesi',
    level: 'ileri',
    order: 8,
    title: 'İsim Cümlesi ve Fiil Cümlesi',
    arabicTitle: 'الْجُمْلَةُ الْاِسْمِيَّةُ وَالْفِعْلِيَّةُ',
    shortDesc: 'Mübteda–Haber dizilimi ile Fiil–Fail–Mefulün Bih yapısını ayırma.',
    summary:
      'Arapçada cümlenin türü ilk kelimesine göre belirlenir. İsimle başlayan cümleye İsim Cümlesi (Mübteda + Haber), fiille başlayan cümleye Fiil Cümlesi (Fiil + Fail + Mefulün Bih) denir.',
    keyPoints: [
      'İsim Cümlesi = Mübteda (özne, genelde marife & merfu/ötreli) + Haber (yüklem, genelde nekra & merfu/ötreli): اللّٰهُ عَلِيمٌ (Allah bilendir).',
      'Fiil Cümlesi = Fiil + Fail (işi yapan, merfu/ötreli) + Mefulün Bih (nesne, mansub/üstünlü): خَلَقَ اللّٰهُ السَّمَاوَاتِ.',
      'Anlam ince farkı: İsim cümlesi süreklilik ve sabitlik (اللّٰهُ غَفُورٌ), fiil cümlesi ise yenilenen eylem ve hareket bildirir.',
    ],
    tableColumns: ['Cümle Türü', 'Ögeler', 'Örnek & Çözümleme'],
    tableRows: [
      { label: 'İsim Cümlesi', arabicExample: 'اللّٰهُ رَحِيمٌ', translit: 'Allâhu Rahîmun', explanation: 'اللّٰهُ = Mübteda (ötre) • رَحِيمٌ = Haber (ötre).' },
      { label: 'Fiil Cümlesi', arabicExample: 'أَنْزَلَ اللّٰهُ الْكِتَابَ', translit: 'Enzelallâhu’l-kitâbe', explanation: 'أَنْزَلَ = Fiil • اللّٰهُ = Fail (ötre) • الْكِتَابَ = Meful (üstün).' },
      { label: 'İnne ile İsim Cümlesi', arabicExample: 'إِنَّ اللّٰهَ عَلِيمٌ', translit: 'İnnallâhe alîmun', explanation: 'إِنَّ ismini (اللّٰهَ) üstün, haberini (عَلِيمٌ) ötre yapar.' },
    ],
    quranExamples: [
      {
        arabic: 'اللّٰهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ',
        highlightNote: 'İsimle başladığı için İsim Cümlesidir: اللّٰهُ mübteda, نُورُ haberdir.',
        turkish: 'Allah göklerin ve yerin nurudur.',
        reference: 'Nûr, 35',
      },
      {
        arabic: 'خَلَقَ اللّٰهُ السَّمَاوَاتِ وَالْأَرْضَ بِالْحَقِّ',
        highlightNote: 'خَلَقَ (fiil) + اللّٰهُ (fail - ötre) + السَّمَاوَاتِ وَالْأَرْضَ (mefulün bih).',
        turkish: 'Allah gökleri ve yeri hak ile yarattı.',
        reference: 'Ankebût, 44',
      },
    ],
    exercises: [
      {
        id: 'ifc-1',
        question: '“اللّٰهُ عَلِيمٌ حَكِيمٌ” cümlesi hangi cümle türüdür?',
        options: ['Fiil cümlesi', 'İsim cümlesi (Mübteda + Haber)', 'Şart cümlesi', 'Emir cümlesi'],
        correctIndex: 1,
        explanation: 'İsim (اللّٰهُ) ile başladığı için isim cümlesidir.',
      },
      {
        id: 'ifc-2',
        question: '“أَنْزَلَ اللّٰهُ الْقُرْآنَ” fiil cümlesinde “الْقُرْآنَ” ögesinin görevi nedir?',
        options: ['Fiil', 'Fail (Özne)', 'Mefulün Bih (Nesne)', 'Mübteda'],
        correctIndex: 2,
        explanation: 'Eylemden etkilenen ve sonu üstün (mansub) olan الْقُرْآنَ mefulün bihtir.',
      },
      {
        id: 'ifc-3',
        question: 'İsim cümlesinin başına “إِنَّ” geldiğinde mübtedanın harekesi nasıl değişir?',
        options: ['Ötre kalır', 'Üstün (mansub) olur', 'Esre olur', 'Cezim olur'],
        correctIndex: 1,
        explanation: 'إِنَّ ismini nasb (üstün), haberini ref (ötre) yapar: إِنَّ اللّٰهَ غَفُورٌ.',
      },
      {
        id: 'ifc-4',
        question: 'Fiil cümlesinde işi yapan ögeye (özneye) ne ad verilir ve harekesi nasıldır?',
        options: ['Mefulün bih — üstün', 'Fail — merfu (ötre)', 'Haber — esre', 'Muzaf — cezim'],
        correctIndex: 1,
        explanation: 'Fiil cümlesinde özne Faildir ve daima merfu (tekilde ötreli) olur.',
      },
    ],
    practiceItems: [
      { id: 'gr-ifc-1', entryType: 'cumle', arabic: 'اللّٰهُ عَلِيمٌ حَكِيمٌ', turkish: 'Allah her şeyi bilen, hikmet sahibidir (İsim cümlesi)', transliteration: 'Allâhu alîmun hakîm' },
      { id: 'gr-ifc-2', entryType: 'cumle', arabic: 'إِنَّ اللّٰهَ مَعَ الصَّابِرِينَ', turkish: 'Şüphesiz Allah sabredenlerle beraberdir (İnne + İsim)', transliteration: 'İnnallâhe mea’s-sâbirîn' },
      { id: 'gr-ifc-3', entryType: 'cumle', arabic: 'خَلَقَ اللّٰهُ الْإِنْسَانَ', turkish: 'Allah insanı yarattı (Fiil + Fail + Meful)', transliteration: 'Haleka’llâhu’l-insâne' },
      { id: 'gr-ifc-4', entryType: 'cumle', arabic: 'أَنْزَلَ اللّٰهُ الْكِتَابَ', turkish: 'Allah kitabı indirdi (Fiil cümlesi)', transliteration: 'Enzelallâhu’l-kitâbe' },
      { id: 'gr-ifc-5', entryType: 'kelime', arabic: 'الْمُبْتَدَأُ وَالْخَبَرُ', turkish: 'Mübteda ve Haber (İsim cümlesi ögeleri)', transliteration: 'El-Mübtede’ ve’l-Haber' },
      { id: 'gr-ifc-6', entryType: 'kelime', arabic: 'الْفَاعِلُ وَالْمَفْعُولُ', turkish: 'Fail (özne) ve Meful (nesne)', transliteration: 'El-Fâil ve’l-Mef‘ûl' },
    ],
  },

  {
    id: 'gram-irab-temelleri',
    level: 'ileri',
    order: 9,
    title: 'İrab Temelleri (Ref – Nasb – Cer – Cezm)',
    arabicTitle: 'أَسَاسِيَّاتُ الْإِعْرَابِ',
    shortDesc: 'Kelime sonundaki hareke ve harf değişimlerinin cümledeki görevini çözme.',
    summary:
      'İrab, bir kelimenin cümle içindeki görevine (özne, nesne, tamlama, şart) bağlı olarak sonunun değişmesidir. İrabı bilmek, ayetlerde "kim yaptı" (fail) ile "kime/neye yapıldı" (meful) farkını hatasız anlamayı sağlar.',
    keyPoints: [
      'Ref (Ötre ُ / و / ا): Mübteda, Haber, Fail ve muzari fiilin yalın hali merfudur.',
      'Nasb (Üstün َ / ي): Mefulün bih (nesne), إِنَّ ismi, zaman/mekân zarfları ve أَنْ/لَنْ alan muzari mansubdur.',
      'Cer (Esre ِ / ي): Yalnızca isimlere özgüdür; harf-i cerden sonra gelen isim ve muzafun ileyh mecrurdur.',
      'Cezm (Sükûn ْ): Yalnızca muzari fiillere özgüdür; لَمْ، لَا (nehiy) veya şart edatlarından sonra gelir.',
    ],
    tableColumns: ['İrab Hali', 'Asli / Fer‘i Alamet', 'Görüldüğü Başlıca Yerler'],
    tableRows: [
      { label: 'Ref (رَفْع)', arabicExample: 'الْمُؤْمِنُ / الْمُؤْمِنُونَ', translit: 'Damme (ُ) / Vav (و)', explanation: 'Fail, Mübteda, Haber.' },
      { label: 'Nasb (نَصْب)', arabicExample: 'الْكِتَابَ / الْمُؤْمِنِينَ', translit: 'Fetha (َ) / Ya (ي)', explanation: 'Mefulün bih, إِنَّ ismi, zarf.' },
      { label: 'Cer (جَرّ)', arabicExample: 'فِي الْكِتَابِ / لِلْمُؤْمِنِينَ', translit: 'Kesra (ِ) / Ya (ي)', explanation: 'Harf-i cer sonrası ve Muzafun ileyh.' },
      { label: 'Cezm (جَزْم)', arabicExample: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', translit: 'Sükûn (ْ) / Nun düşmesi', explanation: 'لَمْ ile olumsuzlaşan muzari fiiller.' },
    ],
    quranExamples: [
      {
        arabic: 'إِنَّمَا يَخْشَى اللّٰهَ مِنْ عِبَادِهِ الْعُلَمَاءُ',
        highlightNote: 'الْعُلَمَاءُ ötreli olduğu için FAİL (korkanlar âlimlerdir), اللّٰهَ üstünlü olduğu için MEFULdür!',
        turkish: 'Kulları içinde Allah’tan ancak ilim sahipleri gereğince korkar.',
        reference: 'Fâtır, 28',
      },
      {
        arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
        highlightNote: 'لَمْ cezm edatı geldiği için يَلِدْ ve يُولَدْ fiilleri sükûnla meczum olmuştur.',
        turkish: 'O doğurmamış ve doğurulmamıştır.',
        reference: 'İhlâs, 3',
      },
    ],
    exercises: [
      {
        id: 'irb-1',
        question: '“إِنَّمَا يَخْشَى اللّٰهَ مِنْ عِبَادِهِ الْعُلَمَاءُ” ayetinde fail (özne) hangisidir ve nasıl anlarız?',
        options: ['اللّٰهَ — üstün harekesinden', 'الْعُلَمَاءُ — ötre (ref) harekesinden', 'عِبَادِهِ — esre harekesinden', 'يَخْشَى — fiil olduğundan'],
        correctIndex: 1,
        explanation: 'الْعُلَمَاءُ kelimesi merfu (ötreli) olduğu için cümlenin failidir; irab anlamı belirler.',
      },
      {
        id: 'irb-2',
        question: 'Yalnızca İSİMLERE özgü olan irab hali hangisidir?',
        options: ['Cezm', 'Cer (Kesra / Esre)', 'Ref', 'Nasb'],
        correctIndex: 1,
        explanation: 'Fiiller cer olmaz; Cer yalnızca isimlere özgüdür.',
      },
      {
        id: 'irb-3',
        question: '“لَمْ يَلِدْ” ifadesinde “يَلِدْ” fiilinin sonunun sükûn (ْ) olmasının sebebi nedir?',
        options: ['Mazi fiil olması', 'Başında لَمْ cezm edatı bulunması', 'Harf-i cer alması', 'Mübteda olması'],
        correctIndex: 1,
        explanation: 'لَمْ muzari fiili cezm eder ve anlamı geçmiş olumsuza çevirir.',
      },
      {
        id: 'irb-4',
        question: 'Düzenli eril çoğulda (الْمُؤْمِنُونَ ← الْمُؤْمِنِينَ) nasb ve cer alameti nedir?',
        options: ['Vav (و)', 'Elif (ا)', 'Ya (ي)', 'Tenvin'],
        correctIndex: 2,
        explanation: 'Cem‘-i müzekker sâlim ref halinde و ile, nasb ve cer halinde ي ile irablanır.',
      },
    ],
    practiceItems: [
      { id: 'gr-irb-1', entryType: 'kelime', arabic: 'الرَّفْعُ (ـُ)', turkish: 'Ref hali (ötre — fail, mübteda, haber)', transliteration: 'Er-Ref‘' },
      { id: 'gr-irb-2', entryType: 'kelime', arabic: 'النَّصْبُ (ـَ)', turkish: 'Nasb hali (üstün — meful, inne ismi)', transliteration: 'En-Nasb' },
      { id: 'gr-irb-3', entryType: 'kelime', arabic: 'الْجَرُّ (ـِ)', turkish: 'Cer hali (esre — harf-i cer, muzafun ileyh)', transliteration: 'El-Cerr' },
      { id: 'gr-irb-4', entryType: 'kelime', arabic: 'الْجَزْمُ (ـْ)', turkish: 'Cezm hali (sükûn — lem ile muzari fiil)', transliteration: 'El-Cezm' },
      { id: 'gr-irb-5', entryType: 'cumle', arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', turkish: 'Doğurmadı ve doğurulmadı (Cezm örneği)', transliteration: 'Lem yelid ve lem yûled' },
      { id: 'gr-irb-6', entryType: 'cumle', arabic: 'إِنَّمَا يَخْشَى اللّٰهَ الْعُلَمَاءُ', turkish: 'Allah’tan ancak âlimler hakkıyla korkar (İrab farkı)', transliteration: 'İnnemâ yahşallâhe’l-ulemâ’' },
    ],
  },

  {
    id: 'gram-sulasi-mucerred-mezid',
    level: 'ileri',
    order: 10,
    title: 'Sülasi Mücerred ve Mezid Bablar',
    arabicTitle: 'الثُّلَاثِيُّ الْمُجَرَّدُ وَالْمَزِيدُ',
    shortDesc: '3 harfli yalın köklerin (mücerred) ek harflerle (mezid bablar) kazandığı yeni anlam nüansları.',
    summary:
      'Arapçanın en güçlü yönü kök–kalıp (vezin) sistemidir. 3 harfli bir kök (Sülasi Mücerred), başına veya içine 1–3 ek harf alarak Mezid Bablara geçtiğinde ettirgenlik, çokluk, karşılıklılık veya isteme gibi zengin anlamlar kazanır.',
    keyPoints: [
      'Sülasi Mücerred (فَعَلَ / فَعِلَ / فَعُلَ): 3 asli harften oluşur: عَلِمَ (bildi), نَزَلَ (indi), غَفَرَ (bağışladı).',
      'İf‘âl Babı (أَفْعَلَ): Genellikle geçişli/ettirgen yapar: نَزَلَ (indi) ← أَنْزَلَ (indirdi), خَرَجَ (çıktı) ← أَخْرَجَ (çıkardı).',
      'Tef‘îl Babı (فَعَّلَ): Ettirgenlik veya aşamalı/çokluk katar: عَلِمَ (bildi) ← عَلَّمَ (öğretti), نَزَّلَ (parça parça indirdi).',
      'Müfâale (فَاعَلَ): Karşılıklılık (جَاهَدَ، قَاتَلَ) • İfti‘âl (اِفْتَعَلَ): Gayret/dönüşlülük (اِهْتَدَى، اِتَّقَى) • İstif‘âl (اِسْتَفْعَلَ): Talep/isteme: غَفَرَ (bağışladı) ← اِسْتَغْفَرَ (bağışlanma diledi).',
    ],
    tableColumns: ['Bab & Kalıp', 'Kökten Türeyen Örnek', 'Anlam Katkısı'],
    tableRows: [
      { label: 'Mücerred (فَعَلَ)', arabicExample: 'عَلِمَ • نَزَلَ • غَفَرَ', translit: 'Alime • Nezele • Gafera', explanation: 'Yalın kök anlamı (bildi, indi, bağışladı).' },
      { label: 'İf‘âl (أَفْعَلَ)', arabicExample: 'أَنْزَلَ • أَخْرَجَ • أَسْلَمَ', translit: 'Enzele • Ehrace • Esleme', explanation: 'Ettirgenlik: indirdi, çıkardı, teslim oldu.' },
      { label: 'Tef‘îl (فَعَّلَ)', arabicExample: 'عَلَّمَ • نَزَّلَ • بَشَّرَ', translit: 'Alleme • Nezzele • Beşşera', explanation: 'Öğretti, parça parça indirdi, müjdeledi.' },
      { label: 'Tefe‘‘ul (تَفَعَّلَ)', arabicExample: 'تَفَكَّرَ • تَدَبَّرَ • تَذَكَّرَ', translit: 'Tefekkera • Tedebbera • Tezekkera', explanation: 'Dönüşlülük & derin çaba (derin düşündü).' },
      { label: 'İstif‘âl (اِسْتَفْعَلَ)', arabicExample: 'اِسْتَغْفَرَ • اِسْتَعَانَ • اِسْتَكْبَرَ', translit: 'İstağfera • İsteâne • İstekbera', explanation: 'İsteme/talep: bağışlanma diledi, yardım istedi.' },
    ],
    quranExamples: [
      {
        arabic: 'نَزَّلَ عَلَيْكَ الْكِتَابَ بِالْحَقِّ ... وَأَنْزَلَ التَّوْرَاةَ وَالْإِنْجِيلَ',
        highlightNote: 'نَزَّلَ (Tef‘îl: Kur’an’ın 23 yılda parça parça indirilmesi) ile أَنْزَلَ (İf‘âl: toplu indirme) ince farkı!',
        turkish: 'Sana Kitab’ı hak olarak (parça parça) indirdi; Tevrat ve İncil’i de indirdi.',
        reference: 'Âl-i İmrân, 3',
      },
      {
        arabic: 'فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّارًا',
        highlightNote: 'اسْتَغْفِرُوا (İstif‘âl babı): غَفَرَ köküne "bağışlanma dileme" anlamı katmıştır.',
        turkish: 'Dedim ki: Rabbinizden bağışlanma dileyin; şüphesiz O çok bağışlayıcıdır.',
        reference: 'Nûh, 10',
      },
    ],
    exercises: [
      {
        id: 'smm-1',
        question: '“غَفَرَ” (bağışladı) kökünden “اِسْتَغْفَرَ” (bağışlanma diledi) hangi mezid bab ile türetilmiştir?',
        options: ['İf‘âl (أَفْعَلَ)', 'Tef‘îl (فَعَّلَ)', 'İstif‘âl (اِسْتَفْعَلَ)', 'Müfâale (فَاعَلَ)'],
        correctIndex: 2,
        explanation: 'اِسْتَـ ön eki alan İstif‘âl babı çoğunlukla "isteme, talep etme" anlamı katar.',
      },
      {
        id: 'smm-2',
        question: '“عَلِمَ” (bildi) fiili Tef‘îl babına (عَلَّمَ) aktarıldığında anlamı ne olur?',
        options: ['Bilmek istedi', 'Öğretti', 'Unuttu', 'Bildiğini sandı'],
        correctIndex: 1,
        explanation: 'Orta harfin şeddelenmesiyle kurulan Tef‘îl babı عَلَّمَ (öğretti) anlamı verir.',
      },
      {
        id: 'smm-3',
        question: 'Kur’an’da “نَزَّلَ” (Tef‘îl) ile “أَنْزَلَ” (İf‘âl) arasındaki belirgin anlam nüansı nedir?',
        options: ['Anlam farkı yoktur', 'نَزَّلَ aşamalı/parça parça indirmeyi, أَنْزَلَ genel/toplu indirmeyi vurgular', 'نَزَّلَ olumsuz fiildir', 'أَنْزَلَ emir kipidir'],
        correctIndex: 1,
        explanation: 'Tef‘îl babı (نَزَّلَ) çokluk ve tedrici (parça parça) indirme nüansı taşır.',
      },
      {
        id: 'smm-4',
        question: '“خَرَجَ” (çıktı) sülasi mücerred fiilinin İf‘âl babındaki “çıkardı” karşılığı hangisidir?',
        options: ['أَخْرَجَ', 'اِسْتَخْرَجَ', 'تَخَرَّجَ', 'خَارَجَ'],
        correctIndex: 0,
        explanation: 'Başına hemze getirilerek İf‘âl babında أَخْرَجَ (çıkardı) yapılır.',
      },
    ],
    practiceItems: [
      { id: 'gr-smm-1', entryType: 'kelime', arabic: 'عَلِمَ ← عَلَّمَ', turkish: 'Bildi → Öğretti (Tef‘îl babı)', transliteration: 'Alime → Alleme', root: 'ع - ل - م' },
      { id: 'gr-smm-2', entryType: 'kelime', arabic: 'نَزَلَ ← أَنْزَلَ / نَزَّلَ', turkish: 'İndi → İndirdi / Parça parça indirdi', transliteration: 'Nezele → Enzele / Nezzele', root: 'ن - ز - ل' },
      { id: 'gr-smm-3', entryType: 'kelime', arabic: 'غَفَرَ ← اِسْتَغْفَرَ', turkish: 'Bağışladı → Bağışlanma diledi (İstif‘âl)', transliteration: 'Gafera → İstağfera', root: 'غ - ف - ر' },
      { id: 'gr-smm-4', entryType: 'kelime', arabic: 'خَرَجَ ← أَخْرَجَ', turkish: 'Çıktı → Çıkardı (İf‘âl babı)', transliteration: 'Harace → Ehrace', root: 'خ - ر - ج' },
      { id: 'gr-smm-5', entryType: 'kelime', arabic: 'تَفَكَّرَ / تَدَبَّرَ', turkish: 'Derin düşündü / Tedebbür etti (Tefe‘‘ul)', transliteration: 'Tefekkera / Tedebbera', root: 'ف - ك - ر' },
      { id: 'gr-smm-6', entryType: 'kelime', arabic: 'اِهْتَدَى', turkish: 'Hidayeti buldu (İfti‘âl babı)', transliteration: 'İhtedâ', root: 'ه - د - ي' },
    ],
  },
];

export function buildStudySetFromGrammarTopic(
  topic: ArabicGrammarRuleTopic,
  options?: {
    targetType?: 'all' | 'class' | 'student';
    targetClasses?: string[];
    targetStudent?: string;
    createdBy?: string;
  }
): ArabicStudySet {
  return {
    id: `ar-grammar-${topic.id}-${Date.now()}`,
    title: `Arapça Kural Çalışması: ${topic.title}`,
    description: topic.shortDesc,
    targetType: options?.targetType || 'all',
    targetClasses: options?.targetClasses || [],
    targetStudent: options?.targetStudent,
    items: topic.practiceItems.map((it, idx) => ({
      ...it,
      id: `${topic.id}-item-${idx + 1}`,
    })),
    createdBy: options?.createdBy || 'Rahle Kurallar',
    createdAt: new Date().toISOString(),
    level: topic.level,
    packCategory: 'kurallar',
  };
}
