import {
  BloomLevel,
  PusulaBloomQuestion,
  PusulaPracticeMcq,
  PusulaTopicStudyPack,
} from '../types/pusula';
import { PUSULA_ALL_CURRICULUMS } from './pusulaCurriculum';

export const BLOOM_META: Record<
  BloomLevel,
  {
    label: string;
    shortDesc: string;
    badgeBg: string;
    badgeText: string;
    border: string;
  }
> = {
  kavrama: {
    label: 'Kavrama',
    shortDesc: 'Temel anlamlandırma ve açıklama',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    border: 'border-blue-200',
  },
  analiz: {
    label: 'Analiz',
    shortDesc: 'İlişki kurma, karşılaştırma ve parçalara ayırma',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-700',
    border: 'border-purple-200',
  },
  sentez: {
    label: 'Sentez',
    shortDesc: 'Yeni durum üretme ve özgün çözüm tasarlama',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    border: 'border-amber-200',
  },
  degerlendirme: {
    label: 'Değerlendirme',
    shortDesc: 'Eleştirel yargı, hata tespiti ve gerekçelendirme',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    border: 'border-emerald-200',
  },
};

/**
 * Infers the matching PUSULA_ALL_CURRICULUMS key from a class name such as
 * "5-A", "5/B", "6A", "7-C", "8-A", "9/A", "10-B", "11-C", "12-TM".
 */
export function inferCurriculumCategoryFromClass(className?: string | null): string | null {
  const raw = String(className || '').trim();
  if (!raw) return null;

  const upper = raw.toLocaleUpperCase('tr-TR');
  if (upper.includes('KPSS') && PUSULA_ALL_CURRICULUMS['KPSS']) return 'KPSS';
  if (upper.includes('AGS') && PUSULA_ALL_CURRICULUMS['AGS']) return 'AGS';
  if (upper.includes('LGS') && PUSULA_ALL_CURRICULUMS['LGS']) return 'LGS';
  if ((upper.includes('YKS') || upper.includes('TYT') || upper.includes('AYT')) && PUSULA_ALL_CURRICULUMS['YKS']) {
    return 'YKS';
  }

  const gradeMatch = raw.match(/(?:^|[^0-9])(1[0-2]|[5-9])(?:\s*[.\-/]?\s*[A-Za-zÇĞİÖŞÜçğıöşü]|(?:\s*\.\s*sınıf)|\s*$)/i);
  const num = gradeMatch ? parseInt(gradeMatch[1], 10) : NaN;
  if (Number.isNaN(num)) return null;

  const map: Record<number, string> = {
    5: '5. Sınıf',
    6: '6. Sınıf',
    7: '7. Sınıf',
    8: 'LGS',
    9: '9. Sınıf',
    10: '10. Sınıf',
    11: '11. Sınıf',
    12: 'YKS',
  };

  const target = map[num];
  return target && PUSULA_ALL_CURRICULUMS[target] ? target : null;
}

export function normalizeTopicKey(str: string): string {
  return String(str || '')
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
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function makeTopicContentKey(category: string, subject: string, topicName: string): string {
  return `${normalizeTopicKey(category)}__${normalizeTopicKey(subject)}__${normalizeTopicKey(topicName)}`;
}

// Curated high-depth packs matched by keyword patterns
interface CuratedEntry {
  match: (normTopic: string, normSub: string) => boolean;
  pack: PusulaTopicStudyPack;
}

const CURATED_ENTRIES: CuratedEntry[] = [
  // ================= MATEMATİK =================
  {
    match: (t, s) => s.includes('mat') && (t.includes('carpan') || t.includes('ebob') || t.includes('ekok') || t.includes('asal')),
    pack: {
      summary:
        'Bir doğal sayıyı kalansız bölen her pozitif tam sayı o sayının çarpanı (böleni) olarak adlandırılır. Asal sayılar yalnızca 1’e ve kendisine bölünebilen 1’den büyük doğal sayılardır. İki veya daha fazla sayının ortak bölenlerinin en büyüğü EBOB, ortak katlarının en küçüğü ise EKOK olarak tanımlanır ve paylaşma–birleştirme problemlerinin temelini oluşturur.',
      keyConcepts: [
        { term: 'Asal Sayı', definition: 'Yalnızca 1 ve kendisine kalansız bölünebilen, 1’den büyük doğal sayılardır (2, 3, 5, 7, 11...). En küçük ve tek çift asal sayı 2’dir.' },
        { term: 'Asal Çarpanlara Ayırma', definition: 'Her bileşik sayı asal sayıların çarpımı biçiminde tek türlü yazılabilir (ör. 72 = 2³ · 3²).' },
        { term: 'EBOB (En Büyük Ortak Bölen)', definition: 'Büyük parçaları eşit küçük parçalara ayırma, çuvallara bölme veya eşit aralıklı ağaç dikme problemlerinde kullanılır.' },
        { term: 'EKOK (En Küçük Ortak Kat)', definition: 'Küçük parçalardan büyük bütün oluşturma, nöbet/zil/sefer buluşma zamanlarını hesaplama problemlerinde kullanılır.' },
        { term: 'Aralarında Asal Sayılar', definition: '1’den başka ortak pozitif böleni olmayan sayılardır. EBOB’ları 1, EKOK’ları çarpımlarına eşittir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Eşit Kaplara Paylaştırma (EBOB)',
          problem: '36 litre zeytinyağı ve 48 litre ayçiçeği yağı birbirine karıştırılmadan, hiç artmayacak biçimde eşit hacimli en büyük şişelere doldurulacaktır. En az kaç şişe gerekir?',
          solution: '1. Adım: Eşit en büyük şişe hacmi = EBOB(36, 48). 36 = 2²·3² ve 48 = 2⁴·3 olduğundan ortak asal çarpanların küçük üsleri alınır: 2²·3 = 12 litre.\n2. Adım: Şişe sayısı = (36 / 12) + (48 / 12) = 3 + 4 = 7 şişe gerekir.',
        },
        {
          title: 'Örnek 2: Nöbet Buluşma Zamanı (EKOK)',
          problem: 'İki farklı zil sırasıyla 15 dakika ve 20 dakikada bir çalmaktadır. İlk kez saat 09.00’da birlikte çaldıklarına göre ikinci kez saat kaçta birlikte çalarlar?',
          solution: '1. Adım: Tekrar birlikte çalma süresi = EKOK(15, 20). 15 = 3·5 ve 20 = 2²·5 → EKOK = 2²·3·5 = 60 dakika (1 saat).\n2. Adım: 09.00 + 1 saat = 10.00’da yeniden birlikte çalarlar.',
        },
      ],
      watchOuts: [
        '1 sayısı asal değildir; en küçük asal sayı 2’dir ve 2 dışındaki tüm asal sayılar tektir.',
        'Aralarında asal sayıların kendilerinin asal olması şart değildir (örneğin 8 ile 9 aralarında asaldır).',
        'İki doğal sayının çarpımı, EBOB ile EKOK’larının çarpımına daima eşittir: a · b = EBOB(a, b) · EKOK(a, b).',
        'Problemde bütünden parçaya gidiliyorsa EBOB, parçadan bütüne gidiliyorsa EKOK kullanılır.',
      ],
      studyMinutes: 35,
      mcqTest: [
        {
          id: 'cur_ebob_1',
          question: '120 sayısının asal çarpanlarına ayrılmış biçimi aşağıdakilerden hangisidir?',
          options: ['2² · 3 · 5', '2³ · 3 · 5', '2³ · 3² · 5', '2⁴ · 3 · 5'],
          correctIndex: 1,
          explanation: '120 = 8 × 15 = 2³ × 3 × 5 olduğundan doğru seçenek 2³ · 3 · 5’tir.',
        },
        {
          id: 'cur_ebob_2',
          question: 'Aşağıdaki sayı çiftlerinden hangisi aralarında asaldır?',
          options: ['14 ve 21', '15 ve 25', '9 ve 16', '12 ve 18'],
          correctIndex: 2,
          explanation: '9 = 3² ve 16 = 2⁴ sayılarının 1 dışında ortak böleni yoktur; bu nedenle aralarında asaldırlar.',
        },
        {
          id: 'cur_ebob_3',
          question: 'EBOB(24, 36) + EKOK(12, 18) işleminin sonucu kaçtır?',
          options: ['42', '48', '54', '60'],
          correctIndex: 1,
          explanation: 'EBOB(24, 36) = 12 ve EKOK(12, 18) = 36’dır. Toplamları 12 + 36 = 48 olur.',
        },
        {
          id: 'cur_ebob_4',
          question: 'Kenar uzunlukları 18 m ve 24 m olan dikdörtgen bahçenin çevresine köşelere de gelmek şartıyla eşit aralıklarla en az kaç ağaç dikilir?',
          options: ['12', '14', '16', '18'],
          correctIndex: 1,
          explanation: 'Aralık = EBOB(18, 24) = 6 m. Çevre = 2·(18 + 24) = 84 m. Ağaç sayısı = 84 / 6 = 14’tür.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_ebob_1',
          level: 'kavrama',
          question: 'İki doğal sayının aralarında asal olması ile asal sayı olması arasındaki farkı bir örnekle açıklayınız.',
          solution: 'Asal sayı yalnızca 1 ve kendisine bölünen tek bir sayıdır (ör. 7). Aralarında asal olma ise iki sayının 1’den başka ortak böleninin olmamasıdır; sayılar tek başına bileşik olabilir (ör. 8 ve 15 aralarında asaldır).',
          rubricHint: 'Tekil asal tanımı + bileşik sayılardan oluşan aralarında asal örnek beklenir.',
        },
        {
          id: 'bl_ebob_2',
          level: 'analiz',
          question: 'A = 2³ · 3² · 5 ve B = 2² · 3³ · 7 olarak veriliyor. EBOB(A, B) ve EKOK(A, B) değerlerini asal çarpanları inceleyerek karşılaştırınız.',
          solution: 'EBOB için yalnızca ortak asal tabanların küçük üsleri alınır: 2² · 3² = 36. EKOK için tüm asal tabanların büyük üsleri alınır: 2³ · 3³ · 5 · 7 = 7560. EKOK / EBOB oranı ortak olmayan ve artan çarpanları (2 · 3 · 5 · 7 = 210) verir.',
          rubricHint: 'Ortak taban-küçük üs ve tüm taban-büyük üs ayrımının doğru kurulması gerekir.',
        },
        {
          id: 'bl_ebob_3',
          level: 'sentez',
          question: 'Hem EBOB hem EKOK kavramını aynı senaryoda kullanmayı gerektiren, cevabı 12 olan özgün bir günlük hayat problemi kurunuz ve çözünüz.',
          solution: 'Örnek senaryo: 40 cm ve 60 cm uzunluğundaki çubuklar eşit en büyük parçalara bölünür (EBOB = 20 cm). Bu parçalardan bir robot 20 saniyede 1 adım, diğeri 30 saniyede 1 adım atıyorsa 12 dakikada (720 sn) kaç kez birlikte adım atarlar? EKOK(20, 30) = 60 sn = 1 dk → 12 dakikada 12 kez.',
          rubricHint: 'Senaryo günlük hayata uygun, veriler tutarlı ve çözüm adımları eksiksiz olmalıdır.',
        },
        {
          id: 'bl_ebob_4',
          level: 'degerlendirme',
          question: 'Bir öğrenci "12 ile 18’in EKOK’u bulunurken iki sayı çarpılır, sonuç 216 olur" iddiasında bulunuyor. Bu yargıyı değerlendiriniz ve hatayı düzeltiniz.',
          solution: 'İddia yanlıştır. EKOK ancak iki sayı aralarında asal olduğunda çarpımlarına eşittir. 12 ve 18’in ortak böleni EBOB(12, 18) = 6 olduğundan EKOK = (12 × 18) / 6 = 36’dır.',
          rubricHint: 'a·b = EBOB·EKOK ilişkisine dayanarak hatayı gerekçeli biçimde çürütmelidir.',
        },
      ],
    },
  },
  {
    match: (t, s) => s.includes('mat') && (t.includes('uslu') || t.includes('ustel')),
    pack: {
      summary:
        'Üslü ifadeler, bir sayının kendisiyle tekrarlı çarpımının kısa gösterimidir (aⁿ). Tabanları aynı olan üslü ifadelerde çarpma yaparken üsler toplanır, bölme yaparken payın üssünden paydanın üssü çıkarılır. Negatif üs, sayının çarpma işlemine göre tersini ifade eder; bilimsel gösterim ise çok büyük ve çok küçük sayıların 1 ≤ |a| < 10 olacak biçimde a · 10ⁿ olarak yazılmasıdır.',
      keyConcepts: [
        { term: 'Sıfırıncı Kuvvet', definition: 'Sıfırdan farklı her gerçek sayının sıfırıncı kuvveti 1’dir (a⁰ = 1, a ≠ 0).' },
        { term: 'Negatif Üs', definition: 'a⁻ⁿ = 1 / aⁿ biçiminde tanımlanır; negatif üs sayının işaretini değil, pay-payda yerini değiştirir.' },
        { term: 'Üssün Üssü', definition: '(aᵐ)ⁿ = aᵐ·ⁿ kuralıyla üsler çarpılır. Parantezin yeri işareti belirler.' },
        { term: 'Bilimsel Gösterim', definition: '1 ≤ |a| < 10 ve n bir tam sayı olmak üzere a · 10ⁿ biçimindeki yazıma denir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Taban Eşitleme ile İşlem',
          problem: '(8⁴ · 4⁻²) / 2⁵ işleminin sonucunu bulunuz.',
          solution: 'Tüm ifadeleri 2 tabanında yazalım:\n8⁴ = (2³)⁴ = 2¹²,  4⁻² = (2²)⁻² = 2⁻⁴.\nPay = 2¹² · 2⁻⁴ = 2⁸. Bölüm = 2⁸ / 2⁵ = 2⁸⁻⁵ = 2³ = 8.',
        },
        {
          title: 'Örnek 2: Bilimsel Gösterim',
          problem: '0,00045 sayısının bilimsel gösterimini yazınız.',
          solution: 'Virgül 4 basamak sağa kaydırılarak katsayı 1 ile 10 arasına getirilir: 4,5. Virgül sağa kaydığı için 10’un kuvveti 4 azalır: 4,5 · 10⁻⁴.',
        },
      ],
      watchOuts: [
        '(-3)² = +9 iken -3² = -9’dur; parantez yoksa üs yalnızca sayıyı etkiler, eksi işaretini etkilemez.',
        'Negatif üs sonucu negatif yapmaz: 2⁻³ = 1/8 > 0.',
        'Bilimsel gösterimde katsayı 10 olamaz (ör. 10 · 10³ yerine 1 · 10⁴ yazılmalıdır).',
      ],
      studyMinutes: 35,
      mcqTest: [
        {
          id: 'cur_uslu_1',
          question: '(-2)⁴ + (-2³) + 5⁰ işleminin sonucu kaçtır?',
          options: ['7', '9', '15', '25'],
          correctIndex: 1,
          explanation: '(-2)⁴ = 16, (-2³) = -8, 5⁰ = 1 → 16 - 8 + 1 = 9.',
        },
        {
          id: 'cur_uslu_2',
          question: '27² · 9⁻² işleminin sonucu aşağıdakilerden hangisidir?',
          options: ['3', '9', '27', '81'],
          correctIndex: 1,
          explanation: '27² = (3³)² = 3⁶ ve 9⁻² = (3²)⁻² = 3⁻⁴. Çarpım 3⁶⁻⁴ = 3² = 9’dur.',
        },
        {
          id: 'cur_uslu_3',
          question: '320 000 000 sayısının bilimsel gösterimi hangisidir?',
          options: ['32 · 10⁷', '3,2 · 10⁸', '0,32 · 10⁹', '3,2 · 10⁷'],
          correctIndex: 1,
          explanation: 'Katsayı 1 ≤ a < 10 koşuluna göre 3,2 seçilir; virgül 8 basamak sola kaydığı için 3,2 · 10⁸ olur.',
        },
        {
          id: 'cur_uslu_4',
          question: '4 tane 4⁵ sayısının toplamı aşağıdakilerden hangisine eşittir?',
          options: ['4⁶', '4²⁰', '16⁵', '4⁹'],
          correctIndex: 0,
          explanation: '4⁵ + 4⁵ + 4⁵ + 4⁵ = 4 · 4⁵ = 4¹⁺⁵ = 4⁶ olur.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_uslu_1',
          level: 'kavrama',
          question: '(-5)² ile -5² ifadelerinin neden farklı sonuçlar verdiğini açıklayınız.',
          solution: '(-5)² ifadesinde parantez nedeniyle -5 tabandır ve (-5)·(-5) = +25 elde edilir. -5² ifadesinde ise kare yalnızca 5’e aittir: -(5·5) = -25 bulunur.',
        },
        {
          id: 'bl_uslu_2',
          level: 'analiz',
          question: '2³⁰, 3²⁰ ve 5¹⁰ üslü sayılarını üslerini eşitleyerek küçükten büyüğe sıralayınız.',
          solution: 'Üslerin EBOB’u 10’dur: 2³⁰ = (2³)¹⁰ = 8¹⁰, 3²⁰ = (3²)¹⁰ = 9¹⁰, 5¹⁰ = 5¹⁰. Tabanlar karşılaştırıldığında 5¹⁰ < 2³⁰ < 3²⁰ elde edilir.',
        },
        {
          id: 'bl_uslu_3',
          level: 'sentez',
          question: 'Bir bakteri türü her 20 dakikada ikiye bölünmektedir. Başlangıçta 8 bakteri varsa 2 saat sonunda toplam bakteri sayısını üslü ifade olarak modelleyiniz.',
          solution: '2 saat = 120 dakika = 6 bölünme periyodu. Başlangıç 8 = 2³. Her periyotta 2 katına çıktığı için 2³ · 2⁶ = 2⁹ = 512 bakteri oluşur.',
        },
        {
          id: 'bl_uslu_4',
          level: 'degerlendirme',
          question: 'Bir öğrenci 2⁵ + 2⁵ = 2¹⁰ yazmıştır. Bu işlemin hangi kuralı karıştırdığını belirleyip doğru çözümü gösteriniz.',
          solution: 'Öğrenci çarpma kuralını (2⁵ · 2⁵ = 2¹⁰) toplama işlemine uygulamıştır. Toplamada ortak çarpan alınır: 2⁵ + 2⁵ = 2 · 2⁵ = 2⁶ olmalıdır.',
        },
      ],
    },
  },
  {
    match: (t, s) => s.includes('mat') && (t.includes('koklu') || t.includes('karekok')),
    pack: {
      summary:
        'Karekök alma, alanı verilen bir karenin bir kenar uzunluğunu bulma işlemidir. Tam kare sayıların karekökü doğal sayıdır; tam kare olmayan sayılar ise en yakın iki tam kare arasında tahmin edilir ve a√b biçiminde sadeleştirilir. Köklü ifadelerde toplama–çıkarma yalnızca kök içi aynı olan terimler arasında yapılır.',
      keyConcepts: [
        { term: 'Tam Kare Sayılar', definition: 'Bir doğal sayının karesi olan sayılardır (1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169...).' },
        { term: 'a√b Biçimine Dönüştürme', definition: 'Kök içindeki sayı, en büyük tam kare çarpanı ayrılarak kök dışına çıkarılır (ör. √72 = √(36·2) = 6√2).' },
        { term: 'Köklü İfadelerde Çarpma-Bölme', definition: 'Katsayılar kendi arasında, kök içleri kendi arasında çarpılır veya bölünür: a√b · c√d = (a·c)√(b·d).' },
        { term: 'İrrasyonel Sayılar', definition: 'a/b biçiminde yazılamayan, devirsiz sonsuz ondalık açılımlı sayılardır (√2, √3, π).' },
      ],
      examples: [
        {
          title: 'Örnek 1: Kök İçi Sadeleştirme ve Toplama',
          problem: '√50 + √32 - √18 işleminin sonucunu bulunuz.',
          solution: '√50 = 5√2, √32 = 4√2, √18 = 3√2.\nKök içleri eşitlendiğinden katsayılar toplanır/çıkarılır: (5 + 4 - 3)√2 = 6√2.',
        },
        {
          title: 'Örnek 2: Yaklaşık Değer Tahmini',
          problem: '√40 sayısı hangi iki ardışık tam sayı arasındadır ve hangisine daha yakındır?',
          solution: '36 < 40 < 49 olduğundan √36 < √40 < √49 → 6 < √40 < 7. 40 sayısı 36’ya 4 birim, 49’a 9 birim uzaklıkta olduğundan 6’ya daha yakındır.',
        },
      ],
      watchOuts: [
        '√a + √b ≠ √(a + b) eşitliği yanlıştır! Örneğin √9 + √16 = 3 + 4 = 7’dir, √25 = 5 değildir.',
        'Kök dışındaki negatif katsayı kök içine alınırken eksi işareti dışarıda bırakılır: -3√2 = -√18.',
        'Sıralama sorularında tüm sayıları kök içine (√x biçimine) almak hatayı sıfırlar.',
      ],
      studyMinutes: 35,
      mcqTest: [
        {
          id: 'cur_kok_1',
          question: '√75 - √27 + √12 işleminin sonucu kaçtır?',
          options: ['2√3', '3√3', '4√3', '5√3'],
          correctIndex: 2,
          explanation: '5√3 - 3√3 + 2√3 = 4√3 bulunur.',
        },
        {
          id: 'cur_kok_2',
          question: '√54 sayısı aşağıdaki hangi iki ardışık doğal sayı arasındadır?',
          options: ['6 ile 7', '7 ile 8', '8 ile 9', '5 ile 6'],
          correctIndex: 1,
          explanation: '49 < 54 < 64 olduğu için 7 < √54 < 8 arasındadır.',
        },
        {
          id: 'cur_kok_3',
          question: '√18 · √8 işleminin sonucu kaçtır?',
          options: ['10', '12', '14', '16'],
          correctIndex: 1,
          explanation: '√(18 · 8) = √144 = 12 elde edilir.',
        },
        {
          id: 'cur_kok_4',
          question: 'Aşağıdakilerden hangisi bir rasyonel sayıdır?',
          options: ['√20', '√32', '√1,44', 'π'],
          correctIndex: 2,
          explanation: '√1,44 = √(144/100) = 12/10 = 1,2 olduğundan rasyoneldir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_kok_1',
          level: 'kavrama',
          question: 'Bir sayının tam kare olup olmadığını karekök kavramıyla nasıl ayırt edersiniz?',
          solution: 'Bir doğal sayının karekökü yine bir doğal sayı çıkıyorsa (ör. √64 = 8) tam karedir; aksi hâlde kök dışına tam çıkmaz ve tam kare değildir.',
        },
        {
          id: 'bl_kok_2',
          level: 'analiz',
          question: '3√5, 2√11 ve 4√3 sayılarını kök içine alarak karşılaştırınız.',
          solution: '3√5 = √45, 2√11 = √44, 4√3 = √48. Kök içlerine göre sıralama: 2√11 < 3√5 < 4√3 olur.',
        },
        {
          id: 'bl_kok_3',
          level: 'sentez',
          question: 'Alanı 72 cm² olan bir kareden kenar uzunluğu √8 cm olan kaç tane eş kare kesilebileceğini geometrik olarak modelleyiniz.',
          solution: 'Büyük karenin kenarı √72 = 6√2 cm, küçük karenin kenarı √8 = 2√2 cm. Her kenar boyunca 6√2 / 2√2 = 3 kare sığar. Toplam 3 × 3 = 9 kare kesilebilir.',
        },
        {
          id: 'bl_kok_4',
          level: 'degerlendirme',
          question: '"√9 + √16 = √25 = 5" çözümünü yapan bir öğrencinin hatasını tespit ederek doğru kavramı açıklayınız.',
          solution: 'Karekök toplama üzerine dağılmaz. Önce her kök ayrı hesaplanmalıdır: √9 = 3 ve √16 = 4 olduğundan toplam 3 + 4 = 7’dir.',
        },
      ],
    },
  },
  {
    match: (t, s) => s.includes('mat') && (t.includes('sayilar_ve_nicelikler') || t.includes('tam_sayilar') || t.includes('rasyonel') || t.includes('temel_kavramlar')),
    pack: {
      summary:
        'Sayılar ve nicelikler konusu; doğal sayılar, tam sayılar, kesirler/rasyonel sayılar ve basamak değeri ilişkilerinin kavranmasını kapsar. Sayı doğrusunda konumlandırma, mutlak değer, karşılaştırma ve işlem önceliği bu ünitenin temel yapı taşlarıdır.',
      keyConcepts: [
        { term: 'İşlem Önceliği', definition: 'Sırasıyla: Üslü ifadeler → Parantez içi → Çarpma/Bölme (soldan sağa) → Toplama/Çıkarma (soldan sağa).' },
        { term: 'Mutlak Değer (|x|)', definition: 'Bir sayının sayı doğrusunda sıfıra olan uzaklığıdır ve hiçbir zaman negatif olamaz (|-7| = 7).' },
        { term: 'Sayı Kümeleri İlişkisi', definition: 'Doğal Sayılar (ℕ) ⊂ Tam Sayılar (ℤ) ⊂ Rasyonel Sayılar (ℚ) ⊂ Gerçek Sayılar (ℝ).' },
        { term: 'Kesir / Ondalık Dönüşümü', definition: 'Payda 10, 100 veya 1000 yapılarak ya da pay paydaya bölünerek rasyonel sayılar ondalık gösterime çevrilir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: İşlem Önceliği Uygulaması',
          problem: '24 ÷ 6 + 3 × (8 - 2²) işleminin sonucunu bulunuz.',
          solution: '1. Üs ve parantez: 2² = 4 → (8 - 4) = 4.\n2. Bölme ve çarpma: 24 ÷ 6 = 4 ve 3 × 4 = 12.\n3. Toplama: 4 + 12 = 16.',
        },
        {
          title: 'Örnek 2: Tam Sayılarla Sıcaklık Farkı',
          problem: 'Gece sıcaklığı -5 °C olan bir şehirde gündüz sıcaklık +9 °C ölçülmüştür. Sıcaklık kaç derece artmıştır?',
          solution: 'Artış miktarı = Son değer - İlk değer = (+9) - (-5) = 9 + 5 = 14 °C artmıştır.',
        },
      ],
      watchOuts: [
        'Çarpma ve bölme aynı önceliğe sahiptir; hangisi soldaysa önce o yapılır (ör. 18 ÷ 3 × 2 = 6 × 2 = 12).',
        'İki negatif tam sayının çarpımı veya bölümü pozitiftir.',
        'Rasyonel sayılarda payda hiçbir zaman sıfır olamaz.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: 'cur_say_1',
          question: '36 ÷ 4 × 3 - 5 işleminin sonucu kaçtır?',
          options: ['-2', '12', '22', '27'],
          correctIndex: 2,
          explanation: 'Soldan sağa 36 ÷ 4 = 9, 9 × 3 = 27, 27 - 5 = 22 olur.',
        },
        {
          id: 'cur_say_2',
          question: '|-12| + (-8) - (-5) işleminin sonucu kaçtır?',
          options: ['-1', '5', '9', '15'],
          correctIndex: 2,
          explanation: '|-12| = 12. 12 + (-8) = 4. 4 - (-5) = 4 + 5 = 9.',
        },
        {
          id: 'cur_say_3',
          question: 'Aşağıdaki kesirlerden hangisi 3/4 kesrine denk değildir?',
          options: ['6/8', '9/12', '15/20', '12/18'],
          correctIndex: 3,
          explanation: '12/18 sadeleştirildiğinde 2/3 olur; diğerleri 3/4’e denktir.',
        },
        {
          id: 'cur_say_4',
          question: 'Sayı doğrusunda -3 ile +4 arasında kaç tane tam sayı vardır?',
          options: ['5', '6', '7', '8'],
          correctIndex: 1,
          explanation: 'Arasındaki tam sayılar: -2, -1, 0, 1, 2, 3 olmak üzere 6 tanedir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_say_1',
          level: 'kavrama',
          question: 'Bir sayının mutlak değeri neden her zaman sıfır veya pozitif çıkar? Sayı doğrusu üzerinden açıklayınız.',
          solution: 'Mutlak değer bir sayının başlangıç noktasına (0’a) olan uzaklığını gösterir. Uzaklık negatif olamayacağı için |-a| = a ≥ 0’dır.',
        },
        {
          id: 'bl_say_2',
          level: 'analiz',
          question: 'Negatif iki rasyonel sayı (-2/3 ve -3/4) karşılaştırılırken pozitif karşılıklarına göre sıralama yönü nasıl değişir?',
          solution: 'Pozitiflerde 2/3 = 8/12 < 9/12 = 3/4’tür. Negatif sayılarda sıfırdan uzaklaştıkça sayı küçüldüğü için sıralama ters döner: -3/4 < -2/3.',
        },
        {
          id: 'bl_say_3',
          level: 'sentez',
          question: 'Bir asansörün -2. kattan başlayıp 6 kat çıkması, ardından 5 kat inmesi durumunu tam sayılarla ifade eden bir problem kurup son katı hesaplayınız.',
          solution: 'Model: (-2) + (+6) + (-5) = (+4) + (-5) = -1. Asansör zemin katın 1 kat altındaki -1. katta durur.',
        },
        {
          id: 'bl_say_4',
          level: 'degerlendirme',
          question: 'Bir öğrenci 20 - 4 × 3 işlemini önce 20 - 4 = 16, sonra 16 × 3 = 48 şeklinde yapmıştır. Çözümün doğruluğunu değerlendiriniz.',
          solution: 'Çözüm işlem önceliğini ihlal ettiği için yanlıştır. Çarpma çıkarmadan önce yapılmalıdır: 4 × 3 = 12, ardından 20 - 12 = 8 bulunmalıdır.',
        },
      ],
    },
  },
  {
    match: (t, s) => s.includes('mat') && (t.includes('oran') || t.includes('yuzde')),
    pack: {
      summary:
        'Oran, iki çokluğun bölme yoluyla karşılaştırılmasıdır; iki oranın eşitliğine orantı denir. Doğru orantıda çokluklar aynı oranda artıp azalırken (x/y = k), ters orantıda biri artarken diğeri aynı oranda azalır (x·y = k). Yüzde hesaplamaları ise paydası 100 olan özel oranlar olup indirim, zam, kâr–zarar ve faiz problemlerinde kullanılır.',
      keyConcepts: [
        { term: 'Doğru Orantı', definition: 'Çokluklardan biri artarken diğeri de aynı oranda artıyorsa doğru orantılıdır (x/y = k).' },
        { term: 'Ters Orantı', definition: 'Çokluklardan biri artarken diğeri aynı oranda azalıyorsa ters orantılıdır (x·y = k).' },
        { term: 'Yüzde Artış / Azalış', definition: 'Bir A sayısının %p fazlası A·(100 + p)/100, %p eksiği A·(100 - p)/100 ile bulunur.' },
        { term: 'Kâr ve Zarar', definition: 'Satış Fiyatı = Maliyet + Kâr veya Maliyet - Zarar; oranlar aksi belirtilmedikçe maliyet üzerinden hesaplanır.' },
      ],
      examples: [
        {
          title: 'Örnek 1: İndirim ve KDV Hesabı',
          problem: 'Etiket fiyatı 400 TL olan bir montta %25 indirim yapılmıştır. Montun indirimli fiyatı kaç TL’dir?',
          solution: 'İndirim tutarı = 400 × (25 / 100) = 100 TL.\nİndirimli fiyat = 400 - 100 = 300 TL (veya doğrudan 400 × 0,75 = 300 TL).',
        },
        {
          title: 'Örnek 2: Ters Orantılı İşçi Problemi',
          problem: 'Aynı kapasitedeki 6 işçi bir işi 10 günde bitiriyorsa, 4 işçi aynı işi kaç günde bitirir?',
          solution: 'İşçi sayısı azaldıkça gün sayısı artar (ters orantı). 6 × 10 = 4 × x → 60 = 4x → x = 15 gün.',
        },
      ],
      watchOuts: [
        'Art arda yapılan %20 zam ve %20 indirim başlangıç fiyatına geri dönmez (%4 azalış olur: 100 → 120 → 96).',
        'Orantı kurarken önce çoklukların doğru mu ters mi orantılı olduğu kontrol edilmelidir.',
        'Birimli oranlarda (ör. km/saat ile m/s) birim dönüşümü yapmadan işlem yapılmamalıdır.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: 'cur_or_1',
          question: '250 sayısının %16’sı kaçtır?',
          options: ['32', '36', '40', '44'],
          correctIndex: 2,
          explanation: '250 × 16 / 100 = 4000 / 100 = 40’tır.',
        },
        {
          id: 'cur_or_2',
          question: '%20 kârla 360 TL’ye satılan bir ürünün maliyet fiyatı kaç TL’dir?',
          options: ['280', '290', '300', '310'],
          correctIndex: 2,
          explanation: 'Maliyetin %120’si 360 TL ise maliyet = 360 × 100 / 120 = 300 TL’dir.',
        },
        {
          id: 'cur_or_3',
          question: 'Sabit hızla 3 saatte 240 km yol giden bir araç, aynı hızla 5 saatte kaç km gider?',
          options: ['360', '380', '400', '420'],
          correctIndex: 2,
          explanation: 'Doğru orantı: saatte 240/3 = 80 km gider. 5 saatte 5 × 80 = 400 km yol alır.',
        },
        {
          id: 'cur_or_4',
          question: '100 TL’lik bir ürüne önce %10 zam, ardından zamlı fiyat üzerinden %10 indirim yapılırsa son fiyat kaç TL olur?',
          options: ['98', '99', '100', '101'],
          correctIndex: 1,
          explanation: '100 → %10 zam = 110 TL. 110’un %10’u 11 TL’dir. 110 - 11 = 99 TL olur.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_or_1',
          level: 'kavrama',
          question: 'Doğru orantı ile ters orantıyı günlük hayattan birer örnekle açıklayınız.',
          solution: 'Doğru orantı: Alınan ekmek sayısı arttıkça ödenecek tutar artar. Ters orantı: Sabit bir mesafede hız arttıkça varış süresi azalır.',
        },
        {
          id: 'bl_or_2',
          level: 'analiz',
          question: 'Bir mağaza "1 alana 2.’si %50 indirimli" kampanyası ile "Tüm ürünlerde net %25 indirim" kampanyasını aynı fiyattaki 2 ürün için karşılaştırınız.',
          solution: 'Her ürün 100 TL olsun. 1. kampanyada 100 + 50 = 150 TL ödenir (200 TL yerine %25 indirim). 2. kampanyada 75 + 75 = 150 TL ödenir. Eşit fiyatlı 2 üründe iki kampanya aynı avantajı sunar; ancak tek ürün alımında 2. kampanya avantajlıdır.',
        },
        {
          id: 'bl_or_3',
          level: 'sentez',
          question: 'Bir haritanın 1/500.000 ölçeğini kullanarak iki şehir arası gerçek uzaklığı 120 km olan bir harita problemi tasarlayıp harita uzunluğunu santimetre cinsinden bulunuz.',
          solution: '120 km = 12.000.000 cm. Harita uzunluğu = 12.000.000 / 500.000 = 24 cm olarak bulunur.',
        },
        {
          id: 'bl_or_4',
          level: 'degerlendirme',
          question: '"Bir ürünün fiyatına %25 zam yapılıp sonra %25 indirim yapılırsa fiyat değişmez" görüşünü matematiksel olarak değerlendiriniz.',
          solution: 'Görüş yanlıştır çünkü ikinci yüzde daha yüksek olan zamlı fiyat üzerinden uygulanır: 100 → 125 → 125 × 0,75 = 93,75 TL (%6,25 düşüş olur).',
        },
      ],
    },
  },
  {
    match: (t, s) => s.includes('mat') && (t.includes('cebir') || t.includes('denklem') || t.includes('esitsizlik') || t.includes('egim')),
    pack: {
      summary:
        'Cebirsel ifadeler, bilinmeyen nicelikleri harfler (değişkenler) yardımıyla temsil etmemizi sağlar. Özdeşlikler değişkenin aldığı her değer için doğru olan eşitliklerdir; denklemler ise yalnızca belirli değerler için sağlanır. Doğrusal denklemlerin grafikleri koordinat düzleminde bir doğru oluşturur ve doğrunun dikliği eğim (m = dikey / yatay) ile ölçülür.',
      keyConcepts: [
        { term: 'Benzer Terimler', definition: 'Değişkenleri ve değişken kuvvetleri aynı olan terimlerdir; toplama-çıkarma yalnızca benzer terimler arasında yapılır.' },
        { term: 'Temel Özdeşlikler', definition: '(a+b)² = a²+2ab+b², (a-b)² = a²-2ab+b², a²-b² = (a-b)(a+b).' },
        { term: 'Doğrusal Denklem ve Eğim', definition: 'y = mx + n biçimindeki doğruda x’in katsayısı m doğrunun eğimini verir.' },
        { term: 'Eşitsizlik Yönü', definition: 'Bir eşitsizliğin her iki tarafı negatif bir sayı ile çarpılır veya bölünürse eşitsizlik yön değiştirir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: İki Kare Farkı ile Hızlı Hesaplama',
          problem: '53² - 47² işleminin sonucunu özdeşlik kullanarak bulunuz.',
          solution: 'a² - b² = (a - b)(a + b) özdeşliği uygulanır:\n(53 - 47) · (53 + 47) = 6 · 100 = 600.',
        },
        {
          title: 'Örnek 2: Denklem Çözümü',
          problem: '3(x - 2) + 5 = 2x + 7 denklemini sağlayan x değerini bulunuz.',
          solution: 'Parantezi açalım: 3x - 6 + 5 = 2x + 7 → 3x - 1 = 2x + 7.\nBilinmeyenleri bir tarafa alalım: 3x - 2x = 7 + 1 → x = 8.',
        },
      ],
      watchOuts: [
        'Eşitsizliği negatif sayıya bölerken yön değiştirmeyi unutmayın (-2x < 10 ⇒ x > -5).',
        '(a + b)² ifadesinde ortadaki 2ab terimi mutlaka yazılmalıdır; a² + b² değildir.',
        'Bir doğrunun eğimini bulurken y yalnız bırakılmalıdır (ax + by + c = 0 için m = -a/b).',
      ],
      studyMinutes: 35,
      mcqTest: [
        {
          id: 'cur_ceb_1',
          question: '2(3x - 4) = 4x + 6 denkleminin kökü kaçtır?',
          options: ['5', '6', '7', '8'],
          correctIndex: 2,
          explanation: '6x - 8 = 4x + 6 → 2x = 14 → x = 7.',
        },
        {
          id: 'cur_ceb_2',
          question: '(x - 5)² cebirsel ifadesinin açılımı aşağıdakilerden hangisidir?',
          options: ['x² - 25', 'x² - 5x + 25', 'x² - 10x + 25', 'x² + 10x + 25'],
          correctIndex: 2,
          explanation: 'Tam kare farkı özdeşliğinden x² - 2·x·5 + 5² = x² - 10x + 25 bulunur.',
        },
        {
          id: 'cur_ceb_3',
          question: '2y - 6x + 8 = 0 doğrusunun eğimi kaçtır?',
          options: ['-3', '2', '3', '6'],
          correctIndex: 2,
          explanation: 'y yalnız bırakılırsa 2y = 6x - 8 ⇒ y = 3x - 4, dolayısıyla eğim m = 3’tür.',
        },
        {
          id: 'cur_ceb_4',
          question: '-3x + 4 ≤ 19 eşitsizliğini sağlayan en küçük x tam sayısı kaçtır?',
          options: ['-6', '-5', '-4', '5'],
          correctIndex: 1,
          explanation: '-3x ≤ 15 → her iki taraf -3’e bölünür ve yön değişir: x ≥ -5. En küçük tam sayı -5’tir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_ceb_1',
          level: 'kavrama',
          question: 'Denklem ile özdeşlik arasındaki temel farkı birer örnekle açıklayınız.',
          solution: 'Denklem yalnızca belirli x değerleri için doğrudur (ör. 2x + 1 = 7 sadece x = 3 için). Özdeşlik ise x’in tüm gerçek sayı değerleri için daima doğrudur (ör. 2(x+3) = 2x + 6).',
        },
        {
          id: 'bl_ceb_2',
          level: 'analiz',
          question: 'y = 2x + 3 ile y = -2x + 3 doğrularının grafiklerini eğim ve y-eksenini kesim noktası açısından karşılaştırınız.',
          solution: 'Her iki doğru da y-eksenini (0, 3) noktasında keser. İlk doğrunun eğimi +2 olduğundan sağa yatık (artan), ikincinin eğimi -2 olduğundan sola yatıktır (azalan).',
        },
        {
          id: 'bl_ceb_3',
          level: 'sentez',
          question: 'Sabit açılış ücreti 25 TL ve kilometre başına 12 TL yazan bir taksinin ücretini doğrusal denklemle modelleyip 150 TL bütçe ile en fazla kaç tam kilometre gidilebileceğini eşitsizlikle çözünüz.',
          solution: 'Ücret: y = 12x + 25. Bütçe koşulu: 12x + 25 ≤ 150 → 12x ≤ 125 → x ≤ 10,41. En fazla 10 tam kilometre gidilebilir.',
        },
        {
          id: 'bl_ceb_4',
          level: 'degerlendirme',
          question: 'Bir öğrenci -4x > 12 eşitsizliğini x > -3 şeklinde çözmüştür. Bu sonucu bir değer deneyerek sınayınız ve hatayı düzeltiniz.',
          solution: 'x = 0 seçilirse 0 > -3 sağlanır ama orijinal eşitsizlikte -4(0) = 0 > 12 yanlıştır. Negatif sayıya bölünürken yön değişmelidir: x < -3.',
        },
      ],
    },
  },
  // ================= TÜRKÇE / EDEBİYAT =================
  {
    match: (t, s) => (s.includes('turkce') || s.includes('edebiyat') || s.includes('sozel')) && (t.includes('fiilimsi') || t.includes('eylemsi')),
    pack: {
      summary:
        'Fiilimsiler (eylemsiler), fiil kök veya gövdelerinden belirli yapım ekleriyle türeyerek cümlede isim, sıfat veya zarf görevinde kullanılan sözcüklerdir. Fiil anlamlarını tamamen yitirmezler; olumsuzluk eki (-me/-ma) alabilirler ancak kip ve kişi eki alamazlar. Üç türdür: İsim-fiil, Sıfat-fiil ve Zarf-fiil.',
      keyConcepts: [
        { term: 'İsim-Fiil (Ma-y-ış-mak)', definition: '-ma/-me, -ış/-iş/-uş/-üş, -mak/-mek ekleriyle fiilden isim türetir (ör. kitap okumak, gülüşü).' },
        { term: 'Sıfat-Fiil (An-ası-mez-ar-dik-ecek-miş)', definition: 'Fiillere gelerek varlıkları niteleyen sıfatlar veya adlaşmış sıfat-fiiller yapar (ör. koşan çocuk, tanıdıklar).' },
        { term: 'Zarf-Fiil (Bağ-Fiil)', definition: '-ıp, -arak, -ken, -alı, -madan, -ınca, -dıkça, -r...-mez gibi eklerle yüklemi durum veya zaman yönünden niteler.' },
        { term: 'Kalıcı İsim Ayrımı', definition: 'Dolma, dondurma, çakmak, giyecek gibi eylem anlamını yitirip varlık adı olan sözcükler fiilimsi değildir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Üç Fiilimsi Türünü Aynı Cümlede Bulma',
          problem: '"Sabah erkenden uyanıp (1) pencereden bakan (2) çocuk, kuşların ötüşünü (3) dinledi." cümlesindeki fiilimsileri türlerine göre ayırınız.',
          solution: '1. uyan-ıp → Zarf-fiil (zaman/durum bildirir)\n2. bak-an → Sıfat-fiil ("çocuk" ismini niteler)\n3. öt-üş-ü → İsim-fiil (eylem adı yapar).',
        },
        {
          title: 'Örnek 2: Çekimli Fiil ile Sıfat-Fiil Farkı',
          problem: '"Sınavda çıkacak soruları çözdü." ile "Bu sorular sınavda çıkacak." cümlelerindeki "çıkacak" sözcüklerinin görev farkını belirleyiniz.',
          solution: 'İlk cümlede "çıkacak" sözcüğü "soruları" ismini nitelediği için sıfat-fiildir. İkinci cümlede ise gelecek zaman kipi almış çekimli fiil (yüklem) görevindedir.',
        },
      ],
      watchOuts: [
        'Kalıcı isimler olumsuzluk eki (-me/-ma) alamaz: "dondurmamak" diyemeyiz, bu yüzden "dondurma" fiilimsi değildir.',
        '-ken zarf-fiil eki isimlere de gelebilir (ör. "çocukken"); fiilimsi olması için mutlaka fiil kök/gövdesine gelmelidir ("gelirken").',
        'Bir cümlede kaç tane fiilimsi varsa o kadar yan cümlecik vardır.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: 'cur_fii_1',
          question: 'Aşağıdaki cümlelerin hangisinde isim-fiil kullanılmıştır?',
          options: [
            'Masadaki dondurma sıcaklıktan erimiş.',
            'Düzenli kitap okumak kelime dağarcığını geliştirir.',
            'Koşarak yanımıza gelen çocuğu selamladık.',
            'Güneş doğmadan yola çıkmaya kararlıyız.',
          ],
          correctIndex: 1,
          explanation: '"okumak" sözcüğü -mak ekini alarak eylem anlamını koruyan bir isim-fiil oluşturmuştur. A şıkkındaki "dondurma" kalıcı addır.',
        },
        {
          id: 'cur_fii_2',
          question: '"Ağaçtan düşen yaprakları toplarken eski günleri hatırladı." cümlesinde hangi fiilimsi türleri vardır?',
          options: ['İsim-fiil ve sıfat-fiil', 'Sıfat-fiil ve zarf-fiil', 'İsim-fiil ve zarf-fiil', 'Yalnızca zarf-fiil'],
          correctIndex: 1,
          explanation: '"düşen" (-en) sıfat-fiil, "toplarken" (-ken) zarf-fiildir.',
        },
        {
          id: 'cur_fii_3',
          question: 'Aşağıdaki cümlelerin hangisinde adlaşmış sıfat-fiil vardır?',
          options: [
            'Gelen gideni aratır.',
            'Çalışkan öğrenciler ödüllendirildi.',
            'Yürüyerek okula ulaştı.',
            'Konuşması herkesi etkiledi.',
          ],
          correctIndex: 0,
          explanation: '"Gelen (kişi) gideni (kişiyi)" biçiminde önündeki isim düştüğü için adlaşmış sıfat-fiildir.',
        },
        {
          id: 'cur_fii_4',
          question: 'Hangi cümlede altı çizili "-ecek" eki sıfat-fiil görevinde DEĞİLDİR?',
          options: [
            'Gelecek hafta geziye gideceğiz.',
            'Okunacak kitapları rafa dizdim.',
            'Yarın sabah erkenden yola çıkacak.',
            'Yapılacak işleri sıraya koyduk.',
          ],
          correctIndex: 2,
          explanation: '"çıkacak" cümlenin yüklemidir ve gelecek zaman kipi (çekimli fiil) görevindedir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_fii_1',
          level: 'kavrama',
          question: 'Fiilimsilerin çekimli fiillerden ayrılan temel özelliklerini iki maddeyle açıklayınız.',
          solution: '1. Fiilimsiler haber veya dilek kipleri ile kişi eklerini almazlar.\n2. Cümlede tek başlarına yüklem olamazlar (ek fiil almadıkça); isim, sıfat veya zarf görevinde yan cümlecik kurarlar.',
        },
        {
          id: 'bl_fii_2',
          level: 'analiz',
          question: '"Kazma" sözcüğünü bir cümlede kalıcı isim, başka bir cümlede isim-fiil olacak biçimde kullanıp anlam farkını inceleyiniz.',
          solution: 'Kalıcı isim: "Bahçedeki kazmayı depoya kaldırdı." (alet adı). İsim-fiil: "Toprağı derin kazma işi uzun sürdü." (eylem adı, "kazmama" şeklinde olumsuz yapılabilir).',
        },
        {
          id: 'bl_fii_3',
          level: 'sentez',
          question: 'İçinde bir isim-fiil, bir sıfat-fiil ve bir zarf-fiil bulunan anlamlı tek bir cümle kurup fiilimsilerin altını belirtiniz.',
          solution: 'Örnek: "Sınavı kazanmak (isim-fiil) için planlı çalışan (sıfat-fiil) öğrenci, hedeflerine gülümseyerek (zarf-fiil) ulaştı."',
        },
        {
          id: 'bl_fii_4',
          level: 'degerlendirme',
          question: 'Bir öğrenci "Evdeyken müzik dinledim" cümlesindeki "evdeyken" sözcüğünü zarf-fiil olarak işaretlemiştir. Bu cevabı değerlendiriniz.',
          solution: 'Cevap yanlıştır. "-ken" eki bu sözcükte "ev" ismine gelmiştir. Fiilimsi olabilmesi için ekin fiil kök veya gövdesine (ör. "otururken") gelmesi gerekir.',
        },
      ],
    },
  },
  {
    match: (t, s) => (s.includes('turkce') || s.includes('edebiyat') || s.includes('sozel')) && (t.includes('sozcukte_anlam') || t.includes('cumlede_anlam') || t.includes('paragraf') || t.includes('parcada_anlam') || t.includes('deyim')),
    pack: {
      summary:
        'Anlam bilgisi; sözcüklerin bağlam içinde kazandığı gerçek, mecaz ve terim anlamlarını, cümleler arası neden-sonuç/amaç-sonuç/koşul ilişkilerini ve paragrafta ana düşünce ile yardımcı düşünceleri doğru çözümleme becerisini kapsar. Sınav sorularında en yüksek ağırlığa sahip alandır.',
      keyConcepts: [
        { term: 'Gerçek, Mecaz ve Terim Anlam', definition: 'Gerçek anlam ilk akla gelen temel anlam; mecaz anlam tamamen uzaklaşmış soyut anlam; terim anlam ise bilim/sanat/meslek dalına özgü anlamdır.' },
        { term: 'Neden-Sonuç vs. Amaç-Sonuç', definition: 'Neden-sonuçta gerekçe gerçekleşmiştir ("yağmur yağdığı için ıslandı"). Amaç-sonuçta hedef henüz gerçekleşmemiştir ("başarmak için çalıştı").' },
        { term: 'Ana Düşünce', definition: 'Yazarın paragrafı yazma amacı ve okura iletmek istediği kapsayıcı mesajdır; metnin tamamını kucaklar.' },
        { term: 'Yardımcı Düşünceler', definition: 'Ana düşünceyi destekleyen, açıklayan veya örneklendiren alt yargılardır ("değinilmemiştir" sorularının odağıdır).' },
      ],
      examples: [
        {
          title: 'Örnek 1: Bağlama Göre Anlam Değişimi',
          problem: '"Sıcak" sözcüğünü gerçek ve mecaz anlamda iki farklı cümlede inceleyiniz.',
          solution: 'Gerçek anlam: "Sıcak çorba içimizi ısıttı." (yüksek ısı).\nMecaz anlam: "Misafirleri çok sıcak karşıladı." (samimi, içten).',
        },
        {
          title: 'Örnek 2: Amaç-Sonuç ile Neden-Sonuç Ayrımı',
          problem: '"Sınavı kazanmak üzere düzenli çalışıyor." ve "Düzenli çalıştığı için sınavı kazandı." cümlelerini karşılaştırınız.',
          solution: 'İlk cümlede kazanma eylemi henüz gerçekleşmediğinden Amaç-Sonuç; ikinci cümlede çalışma eylemi gerçekleşip sonuca yol açtığından Neden-Sonuç ilişkisi vardır.',
        },
      ],
      watchOuts: [
        'Sözcüğün anlamı asla tek başına değil, içinde geçtiği cümlenin bağlamına göre belirlenir.',
        'Paragraf sorularında kendi genel kültür bilginizi değil, yalnızca metinde verilen bilgileri esas alın.',
        'Olumsuz soru köklerinde ("değinilmemiştir", "çıkarılamaz") önce seçeneklerdeki anahtar kelimeleri taramak hız kazandırır.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: 'cur_anl_1',
          question: 'Aşağıdaki cümlelerin hangisinde "kırmak" sözcüğü mecaz anlamda kullanılmıştır?',
          options: [
            'Rüzgâr bahçedeki dalı kırdı.',
            'Söylediği sert sözlerle arkadaşının kalbini kırdı.',
            'Cevizleri taşla kolayca kırdı.',
            'Bardağı düşürünce ikiye kırdı.',
          ],
          correctIndex: 1,
          explanation: '"kalbini kırmak" fiziksel parçalanma değil, üzmek anlamında mecazdır.',
        },
        {
          id: 'cur_anl_2',
          question: 'Aşağıdaki cümlelerin hangisinde amaç-sonuç ilişkisi vardır?',
          options: [
            'Geç kaldığı için otobüsü kaçırdı.',
            'Hava soğuduğundan kalın mont giydi.',
            'Kitap almak amacıyla kırtasiyeye uğradı.',
            'Çok yorulduğu için erkenden uyudu.',
          ],
          correctIndex: 2,
          explanation: 'Kitap alma eylemi bir hedef/amaç olarak ifade edilmiştir ("-mak amacıyla").',
        },
        {
          id: 'cur_anl_3',
          question: 'Bir paragrafta yazarın okura vermek istediği temel mesaja ne ad verilir?',
          options: ['Konu', 'Ana düşünce', 'Anlatım biçimi', 'Öyküleme'],
          correctIndex: 1,
          explanation: 'Konu "ne anlatılıyor?", ana düşünce ise "yazar neyi savunuyor / hangi mesajı veriyor?" sorusunun yanıtıdır.',
        },
        {
          id: 'cur_anl_4',
          question: '"Oyunun ikinci perdesinde ışıklar aniden söndü." cümlesindeki "perde" sözcüğü hangi anlamda kullanılmıştır?',
          options: ['Gerçek anlam', 'Mecaz anlam', 'Terim anlam', 'Yan anlam'],
          correctIndex: 2,
          explanation: 'Tiyatro sanatına özgü bölüm anlamında kullanıldığı için terim anlamlıdır.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_anl_1',
          level: 'kavrama',
          question: 'Paragrafın "konusu" ile "ana düşüncesi" arasındaki farkı açıklayınız.',
          solution: 'Konu metinde üzerinde durulan kavram veya olaydır (genellikle bir isim tamlamasıdır: "kitap okumanın yararları"). Ana düşünce ise yazarın bu konu hakkında savunduğu tam yargıdır ("Düzenli kitap okumak eleştirel düşünmeyi güçlendirir").',
        },
        {
          id: 'bl_anl_2',
          level: 'analiz',
          question: 'Aynı olayın nesnel ve öznel anlatım arasındaki yapısal farklarını birer cümleyle karşılaştırınız.',
          solution: 'Nesnel anlatım kanıtlanabilir veri içerir ("Film 120 dakika sürüyor"). Öznel anlatım kişisel beğeni ve yorum barındırır ("Film baştan sona büyüleyici bir atmosfere sahipti").',
        },
        {
          id: 'bl_anl_3',
          level: 'sentez',
          question: '"Zaman yönetimi" konusunda içinde en az bir koşul-sonuç ve bir karşılaştırma cümlesi bulunan 3 cümlelik kısa bir paragraf yazınız.',
          solution: 'Örnek: "Günü planlı kullanırsan hem derslerine hem hobilerine vakit kalır (koşul). Plansız çalışmak, düzenli çalışmaya göre çok daha fazla yorgunluk yaratır (karşılaştırma). Bu nedenle her akşam ertesi günün kısa planını hazırlamak başarıyı artırır."',
        },
        {
          id: 'bl_anl_4',
          level: 'degerlendirme',
          question: '"Hava güzel olduğu için pikniğe gittik" cümlesini amaç-sonuç olarak sınıflandıran bir öğrencinin hatasını gerekçeli biçimde düzeltiniz.',
          solution: 'Havanın güzel olması pikniğe gitmenin hedefi değil, önceden gerçekleşmiş sebebidir. Dolayısıyla cümle amaç-sonuç değil neden-sonuç cümlesidir.',
        },
      ],
    },
  },
  // ================= FEN BİLİMLERİ / FİZİK / KİMYA / BİYOLOJİ =================
  {
    match: (t, s) => (s.includes('fen') || s.includes('fizik')) && (t.includes('basinc') || t.includes('kaldirma')),
    pack: {
      summary:
        'Basınç, birim yüzeye dik olarak etki eden kuvvet büyüklüğüdür (P = F / S, birimi Pascal’dır). Katılar üzerlerine uygulanan kuvveti aynı yönde ve büyüklükte iletirken; sıvılar ve gazlar üzerlerine uygulanan basıncı Pascal Prensibi gereği her yöne eşit büyüklükte iletir.',
      keyConcepts: [
        { term: 'Katı Basıncı (P = G / S)', definition: 'Ağırlık (G) ile doğru, temas yüzey alanı (S) ile ters orantılıdır.' },
        { term: 'Sıvı Basıncı (P = h · d · g)', definition: 'Sıvının derinliği (h) ve yoğunluğu (d) ile doğru orantılıdır; kabın şekline ve toplam sıvı miktarına bağlı değildir.' },
        { term: 'Pascal Prensibi', definition: 'Kapalı kaptaki sıvıya uygulanan basınç, sıvının temas ettiği tüm yüzeylere aynen iletilir (hidrolik frenler, berber koltuğu).' },
        { term: 'Açık Hava Basıncı', definition: 'Atmosferdeki gazların ağırlığından kaynaklanır; Torricelli deneyiyle deniz seviyesinde 76 cmHg ölçülmüştür. Yükseklere çıkıldıkça azalır.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Katı Basıncı Karşılaştırması',
          problem: 'Ağırlığı 60 N olan bir tuğla önce 3 m², sonra 2 m² yüzey alanı üzerine konuluyor. Basınç nasıl değişir?',
          solution: 'İlk durumda P₁ = 60 / 3 = 20 Pa.\nİkinci durumda P₂ = 60 / 2 = 30 Pa. Yüzey alanı küçüldüğü için basınç 10 Pa artar.',
        },
        {
          title: 'Örnek 2: Sıvı Basıncı ve Kap Şekli',
          problem: 'Farklı şekillerdeki üç kaba aynı yükseklikte (h) su dolduruluyor. Tabanlardaki sıvı basınçlarını karşılaştırınız.',
          solution: 'Sıvı basıncı yalnızca derinlik (h), yoğunluk (d) ve yer çekimine (g) bağlıdır. Tüm kaplarda h ve su yoğunluğu eşit olduğundan taban basınçları eşittir (P₁ = P₂ = P₃).',
        },
      ],
      watchOuts: [
        'Düzgün geometrik bir katı cisim dikey olarak kesildiğinde ağırlık ve yüzey alanı aynı oranda azaldığından tabana yaptığı basınç DEĞİŞMEZ.',
        'Sıvı basıncı kabın genişliğine veya içindeki toplam su hacmine bağlı değildir; yalnızca derinliğe ve sıvı cinsine bağlıdır.',
        'Deniz seviyesinden dağ zirvesine çıkıldıkça açık hava basıncı azalır.',
      ],
      studyMinutes: 35,
      mcqTest: [
        {
          id: 'cur_bas_1',
          question: 'Aşağıdaki uygulamalardan hangisi basıncı ARTIRMAYA yöneliktir?',
          options: [
            'Kar ayakkabılarının geniş tabanlı yapılması',
            'İş makinelerinde palet kullanılması',
            'Bıçakların keskin uçlarının bilenmesi',
            'Tırların çok sayıda tekerleğe sahip olması',
          ],
          correctIndex: 2,
          explanation: 'Bıçağın ucunun bilenmesi yüzey alanını küçültür, bu da basıncı artırarak kesmeyi kolaylaştırır.',
        },
        {
          id: 'cur_bas_2',
          question: 'Sıvı basıncı aşağıdakilerden hangisine bağlı DEĞİLDİR?',
          options: ['Sıvının derinliğine', 'Sıvının yoğunluğuna', 'Kabın şekline', 'Yer çekimi ivmesine'],
          correctIndex: 2,
          explanation: 'Sıvı basıncı P = h·d·g ile hesaplanır; kabın şekline bağlı değildir.',
        },
        {
          id: 'cur_bas_3',
          question: 'Hidrolik fren sistemleri ve su cendereleri hangi fiziksel ilkeye dayanır?',
          options: ['Arşimet İlkesi', 'Pascal Prensibi', 'Ohm Yasası', 'Newton’un 3. Yasası'],
          correctIndex: 1,
          explanation: 'Sıvıların basıncı her yöne aynen iletmesi Pascal Prensibi’dir.',
        },
        {
          id: 'cur_bas_4',
          question: 'Torricelli deneyi deniz seviyesinden daha yüksek bir dağda yapılırsa cam borudaki cıva yüksekliği nasıl değişir?',
          options: ['Artar', 'Azalır', 'Değişmez', 'Önce artar sonra azalır'],
          correctIndex: 1,
          explanation: 'Yükseklere çıkıldıkça atmosfer tabakası inceldiği için açık hava basıncı azalır, cıva seviyesi 76 cm’nin altına iner.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_bas_1',
          level: 'kavrama',
          question: 'Katılar kuvveti mi yoksa basıncı mı aynen iletir? Bir çivi örneğiyle açıklayınız.',
          solution: 'Katılar uygulanan kuvveti aynen iletir, basıncı ise yüzey alanına göre değiştirir. Çivinin başına çekiçle vurulduğunda kuvvet sivri uca aynen iletilir; uçtaki yüzey alanı çok küçük olduğundan basınç büyük ölçüde artar.',
        },
        {
          id: 'bl_bas_2',
          level: 'analiz',
          question: 'Aynı yükseklikte su ve zeytinyağı bulunan iki özdeş kabın tabanındaki basınçları yoğunluk ilişkisine göre karşılaştırınız.',
          solution: 'Suyun yoğunluğu (1 g/cm³) zeytinyağının yoğunluğundan (~0,9 g/cm³) büyüktür. Derinlikler eşit olduğundan P = h·d·g gereği su bulunan kabın taban basıncı daha büyüktür.',
        },
        {
          id: 'bl_bas_3',
          level: 'sentez',
          question: 'Yumuşak kumda yürürken batmamak için ayakkabı tabanı nasıl tasarlanmalıdır? Bilimsel gerekçesiyle önerinizi yazınız.',
          solution: 'Taban alanı genişletilerek (ör. kar paleti benzeri) vücut ağırlığının daha geniş alana yayılması sağlanır. P = G / S formülüne göre S arttıkça basınç azalır ve kuma batma önlenir.',
        },
        {
          id: 'bl_bas_4',
          level: 'degerlendirme',
          question: 'Bir öğrenci "Geniş bir kapta daha fazla su olduğu için aynı yükseklikteki dar kaba göre taban basıncı daha fazladır" demiştir. Bu ifadeyi değerlendiriniz.',
          solution: 'İfade yanlıştır. Sıvı basıncı toplam su kütlesine değil, yalnızca sıvının derinliğine ve yoğunluğuna bağlıdır. Yükseklikler aynıysa iki kabın tabanındaki sıvı basınçları eşittir.',
        },
      ],
    },
  },
  {
    match: (t, s) => (s.includes('fen') || s.includes('biyoloji')) && (t.includes('dna') || t.includes('genetik') || t.includes('hucre') || t.includes('canli')),
    pack: {
      summary:
        'Canlıların temel yapı ve görev birimi hücredir. Kalıtsal özelliklerimiz çekirdekte yer alan kromozomlar üzerindeki DNA molekülünde saklanır. DNA çift zincirli sarmal yapıdadır ve temel yapı birimi nükleotittir (Fosfat + Deoksiriboz Şekeri + Organik Baz). Hücre bölünmesi öncesinde DNA kendini eşleyerek kalıtsal bilginin yeni hücrelere aktarılmasını sağlar.',
      keyConcepts: [
        { term: 'Kromozom > DNA > Gen > Nükleotit', definition: 'Karmaşıktan basite kalıtsal yapıların sıralaması (KeDiGeNi şifresiyle akılda tutulabilir).' },
        { term: 'Baz Eşleşmesi', definition: 'DNA’da Adenin (A) karşısına Timin (T), Guanin (G) karşısına Sitozin (S/C) gelir.' },
        { term: 'DNA’nın Kendini Eşlemesi', definition: 'Fermuar gibi açılan iki zincirin karşısına sitoplazmadan gelen serbest nükleotitler yerleşerek iki özdeş DNA oluşur.' },
        { term: 'Mutasyon ve Modifikasyon', definition: 'Mutasyon gen yapısındaki kalıcı değişimdir (üreme hücrelerinde kalıtsaldır); modifikasyon ise çevre etkisiyle gen işleyişindeki geçici değişimdir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: DNA Zincir Eşlemesi',
          problem: 'Bir DNA molekülünün tek zincirindeki baz dizilimi A - T - G - C - A - G ise karşı zincir nasıl olur?',
          solution: 'A↔T ve G↔C kuralına göre karşı zincir: T - A - C - G - T - C biçiminde oluşur.',
        },
        {
          title: 'Örnek 2: Nükleotit Sayısı Hesabı',
          problem: 'Toplam 1200 nükleotitten oluşan bir DNA molekülünde 250 Adenin varsa Guanin sayısı kaçtır?',
          solution: 'A = T = 250 → A + T = 500.\nG + C = 1200 - 500 = 700.\nG = C olduğundan Guanin sayısı = 700 / 2 = 350’dir.',
        },
      ],
      watchOuts: [
        'Bir DNA molekülünde Fosfat sayısı = Şeker sayısı = Toplam Nükleotit sayısıdır.',
        'Tek zincirdeki kopukluk onarılabilir, ancak karşılıklı iki zincirde aynı bölgedeki eksiklik onarılamaz.',
        'Kromozom sayısı canlının gelişmişlik düzeyini göstermez (ör. eğrelti otunda 500, insanda 46 kromozom vardır).',
      ],
      studyMinutes: 35,
      mcqTest: [
        {
          id: 'cur_dna_1',
          question: 'Kalıtsal yapıların büyükten küçüğe doğru sıralaması hangisidir?',
          options: [
            'Nükleotit > Gen > DNA > Kromozom',
            'Kromozom > DNA > Gen > Nükleotit',
            'DNA > Kromozom > Gen > Nükleotit',
            'Kromozom > Gen > DNA > Nükleotit',
          ],
          correctIndex: 1,
          explanation: 'En büyük yapı kromozom, ardından DNA, gen ve en küçük yapı birimi nükleotittir (KeDiGeNi).',
        },
        {
          id: 'cur_dna_2',
          question: 'Bir DNA molekülünde aşağıdakilerden hangisi daima eşittir?',
          options: ['Adenin = Guanin', 'Timin = Sitozin', 'Fosfat = Deoksiriboz şekeri', 'Adenin = Toplam nükleotit'],
          correctIndex: 2,
          explanation: 'Her nükleotitte 1 fosfat ve 1 deoksiriboz şekeri bulunduğundan sayıları daima eşittir.',
        },
        {
          id: 'cur_dna_3',
          question: 'Spor yapan bir kişinin kaslarının gelişmesi hangi kavrama örnektir?',
          options: ['Mutasyon', 'Modifikasyon', 'Doğal seçilim', 'Biyoteknoloji'],
          correctIndex: 1,
          explanation: 'Çevre etkisiyle gen işleyişinde ortaya çıkan ve kalıtsal olmayan değişimler modifikasyondur.',
        },
        {
          id: 'cur_dna_4',
          question: 'Toplam 800 nükleotitli bir DNA’da 150 Timin bulunuyorsa Sitozin sayısı kaçtır?',
          options: ['150', '200', '250', '300'],
          correctIndex: 2,
          explanation: 'A = T = 150 (toplam 300). G + C = 800 - 300 = 500 → C = 250’dir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_dna_1',
          level: 'kavrama',
          question: 'DNA’nın görev birimi ile yapı birimi arasındaki farkı açıklayınız.',
          solution: 'DNA’nın yapı birimi nükleotit, belirli bir kalıtsal özelliği (ör. göz rengi) kodlayan görev birimi ise gendir.',
        },
        {
          id: 'bl_dna_2',
          level: 'analiz',
          question: 'Mutasyon ile modifikasyon arasındaki üç temel farkı karşılaştırınız.',
          solution: '1. Mutasyon gen yapısını, modifikasyon gen işleyişini değiştirir. 2. Üreme hücresindeki mutasyon kalıtsaldır, modifikasyon kalıtsal değildir. 3. Modifikasyon etken ortadan kalkınca eski hâline dönebilir.',
        },
        {
          id: 'bl_dna_3',
          level: 'sentez',
          question: 'Çöl tilkisi ile kutup tilkisinin kulak büyüklüğü ve kürk rengi farklarını adaptasyon kavramıyla açıklayan kısa bir biyolojik rapor yazınız.',
          solution: 'Çöl tilkisinin geniş kulakları ısı kaybını artırarak sıcakta serinlemesini sağlar; kum rengi kürkü kamuflaj sunar. Kutup tilkisinin küçük kulakları ısı kaybını azaltır; beyaz kürkü karda gizlenmesini kolaylaştırır.',
        },
        {
          id: 'bl_dna_4',
          level: 'degerlendirme',
          question: '"Eğrelti otunun 500 kromozomu olduğu için insandan (46 kromozom) daha gelişmiştir" yargısını bilimsel kanıtlarla değerlendiriniz.',
          solution: 'Yargı yanlıştır. Kromozom sayısı canlıların gelişmişlik düzeyini veya vücut büyüklüğünü belirlemez; önemli olan gen içeriği ve organizasyon düzeyidir.',
        },
      ],
    },
  },
  // ================= İNKILAP TARİHİ / TARİH / SOSYAL =================
  {
    match: (t, s) => (s.includes('inkilap') || s.includes('tarih') || s.includes('sosyal')) && (t.includes('kahraman') || t.includes('milli_uyanis') || t.includes('istiklal') || t.includes('ataturk')),
    pack: {
      summary:
        'Millî Mücadele ve Türkiye Cumhuriyeti’nin kuruluş süreci; Osmanlı Devleti’nin 20. yüzyıl başındaki siyasi ve ekonomik bunalımlarından başlayarak Mustafa Kemal’in Samsun’a çıkışı, genelgeler, kongreler, TBMM’nin açılışı, Kurtuluş Savaşı cepheleri ve çağdaşlaşma inkılaplarını kapsar.',
      keyConcepts: [
        { term: 'Amasya Genelgesi (1919)', definition: 'Millî Mücadele’nin amacı, gerekçesi ve yöntemi ilk kez ilan edilmiştir: "Milletin bağımsızlığını yine milletin azim ve kararı kurtaracaktır."' },
        { term: 'Erzurum ve Sivas Kongreleri', definition: 'Manda ve himaye kesin olarak reddedilmiş, tüm cemiyetler Anadolu ve Rumeli Müdafaa-i Hukuk Cemiyeti adı altında birleştirilmiştir.' },
        { term: 'Misak-ı Millî', definition: 'Son Osmanlı Mebusan Meclisi’nde kabul edilen millî sınırlarımızı ve tam bağımsızlık ilkelerini belirleyen temel belgedir.' },
        { term: 'Lozan Barış Antlaşması (1923)', definition: 'Yeni Türk Devleti’nin bağımsızlığının uluslararası alanda resmen tanındığı temel barış antlaşmasıdır.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Millî Egemenlik İşareti Analizi',
          problem: 'Amasya Genelgesi’ndeki "Milletin bağımsızlığını yine milletin azim ve kararı kurtaracaktır" maddesi hangi iki kavramı birlikte vurgular?',
          solution: '"Milletin bağımsızlığı" tam bağımsızlık amacını; "milletin azim ve kararı" ise yönetim gücünün millete geçeceğini yani millî egemenlik yöntemini vurgular.',
        },
        {
          title: 'Örnek 2: Cepheler ve Antlaşmalar Eşleştirmesi',
          problem: 'Doğu, Güney ve Batı cephelerinin hangi antlaşmalarla kapandığını özetleyiniz.',
          solution: 'Doğu Cephesi → Gümrü Antlaşması (Ermenistan), Güney Cephesi → Ankara Antlaşması (Fransa), Batı Cephesi → Mudanya Ateşkes Antlaşması ve Lozan Barış Antlaşması.',
        },
      ],
      watchOuts: [
        'Millî bağımsızlık (dış müdahaleden kurtulma) ile millî egemenlik (halkın kendi kendini yönetmesi) kavramlarını karıştırmayın.',
        'Erzurum Kongresi toplanış bakımından bölgesel, aldığı kararlar bakımından ulusaldır; Sivas Kongresi her iki yönden de ulusaldır.',
        'Kütahya-Eskişehir savaşları sırasında Maarif Kongresi’nin toplanması eğitime verilen önemin en güçlü göstergesidir.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: 'cur_tar_1',
          question: 'Millî Mücadele’nin amacı, gerekçesi ve yöntemi ilk kez hangi belgede açıklanmıştır?',
          options: ['Havza Genelgesi', 'Amasya Genelgesi', 'Erzurum Kongresi', 'Amasya Görüşmeleri'],
          correctIndex: 1,
          explanation: 'Amasya Genelgesi, Millî Mücadele’nin programını (amaç, gerekçe, yöntem) ortaya koyan ilk belgedir.',
        },
        {
          id: 'cur_tar_2',
          question: 'Tüm yararlı cemiyetlerin tek çatı altında birleştirilmesi hangi kongrede kararlaştırılmıştır?',
          options: ['Erzurum Kongresi', 'Balıkesir Kongresi', 'Sivas Kongresi', 'Alaşehir Kongresi'],
          correctIndex: 2,
          explanation: 'Sivas Kongresi’nde tüm millî cemiyetler tek merkezden yönetilmek üzere birleştirilmiştir.',
        },
        {
          id: 'cur_tar_3',
          question: 'TBMM’nin uluslararası alanda imzaladığı ilk siyasi antlaşma hangisidir?',
          options: ['Gümrü Antlaşması', 'Moskova Antlaşması', 'Ankara Antlaşması', 'Kars Antlaşması'],
          correctIndex: 0,
          explanation: 'Doğu Cephesi’ndeki başarı sonucunda Ermenistan ile imzalanan Gümrü Antlaşması TBMM’nin ilk diplomatik başarısıdır.',
        },
        {
          id: 'cur_tar_4',
          question: 'Sakarya Meydan Muharebesi öncesinde ordunun ihtiyaçlarını karşılamak amacıyla çıkarılan emirler hangisidir?',
          options: ['Hıyanet-i Vataniye', 'Tekâlif-i Millîye Emirleri', 'Teşkilat-ı Esasiye', 'Takrir-i Sükûn'],
          correctIndex: 1,
          explanation: 'Başkomutan Mustafa Kemal tarafından yayımlanan Tekâlif-i Millîye Emirleri topyekûn seferberlik ve dayanışma örneğidir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_tar_1',
          level: 'kavrama',
          question: 'Millî bağımsızlık ile millî egemenlik kavramları arasındaki farkı açıklayınız.',
          solution: 'Millî bağımsızlık bir devletin dış güçlere bağlı olmadan özgür yaşamasıdır; millî egemenlik ise devlet yönetiminde son sözün millete (seçilmiş meclise) ait olmasıdır.',
        },
        {
          id: 'bl_tar_2',
          level: 'analiz',
          question: 'Savaş devam ederken 1921’de Maarif Kongresi’nin toplanması hangi liderlik vizyonunu yansıtır?',
          solution: 'Askerî zaferin tek başına yeterli olmadığını, gerçek bağımsızlığın cehaletle mücadele ve çağdaş eğitimle kalıcı hâle geleceğini gösteren ileri görüşlü bir devlet vizyonunu yansıtır.',
        },
        {
          id: 'bl_tar_3',
          level: 'sentez',
          question: 'Tekâlif-i Millîye Emirleri’ndeki toplumsal dayanışma ruhunu günümüz afet veya kriz durumlarındaki millî birlik anlayışıyla ilişkilendiren kısa bir metin yazınız.',
          solution: 'Tekâlif-i Millîye’de halk elindeki gıda, giyim ve araç imkânlarını vatan savunması için gönüllü olarak paylaşmıştır. Benzer şekilde günümüzde de afet dönemlerinde yürütülen dayanışma kampanyaları ortak sorumluluk bilincinin devamıdır.',
        },
        {
          id: 'bl_tar_4',
          level: 'degerlendirme',
          question: 'Erzurum Kongresi’nde manda ve himayenin reddedilmesi kararının Türkiye’nin sonraki siyasi geleceğine etkisini değerlendiriniz.',
          solution: 'Manda ve himayenin reddi, başka bir devletin güdümüne girmeden "Ya istiklal ya ölüm" ilkesiyle tam bağımsız Türkiye Cumhuriyeti’nin kurulmasının önünü açmıştır.',
        },
      ],
    },
  },
  // ================= DİN KÜLTÜRÜ =================
  {
    match: (t, s) => s.includes('din') && (t.includes('kader') || t.includes('zekat') || t.includes('allah') || t.includes('namaz') || t.includes('ramazan') || t.includes('melek')),
    pack: {
      summary:
        'Din Kültürü ve Ahlak Bilgisi konularında iman esasları, ibadetlerin bireysel ve toplumsal faydaları, Kur’an ayetleri ve Hz. Muhammed’in (s.a.v.) örnek ahlakı bütüncül bir bakışla ele alınır. İslam’da akıl, irade, sorumluluk, paylaşma ve güzel ahlak temel ilkelerdir.',
      keyConcepts: [
        { term: 'Kader ve Kaza', definition: 'Kader, Allah’ın evrendeki her şeyi bir ölçü ve düzen içinde planlaması; kaza ise zamanı geldiğinde bu planın gerçekleşmesidir.' },
        { term: 'Evrensel Yasalar', definition: 'Fiziksel (madde ve enerji), Biyolojik (canlılar) ve Toplumsal (adalet, kul hakkı, dayanışma) yasalar olmak üzere üçe ayrılır.' },
        { term: 'İrade ve Tevekkül', definition: 'İnsan cüzî iradesiyle seçimlerinden sorumludur. Tevekkül, gerekli tüm tedbirleri aldıktan sonra sonucu Allah’a bırakmaktır.' },
        { term: 'İnfak, Zekât ve Sadaka', definition: 'Zekât dinen zengin sayılan Müslümanların yılda bir kez malının belirli oranını ihtiyaç sahiplerine vermesidir; toplumsal dayanışmayı güçlendirir.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Doğru Tevekkül Anlayışı',
          problem: 'Bir çiftçinin tarlasını sürüp tohum ektikten, sulayıp bakımını yaptıktan sonra bereketli ürün için dua etmesi hangi kavrama örnektir?',
          solution: 'Üzerine düşen tüm sorumlulukları ve tedbirleri yerine getirip sonucu Allah’a emanet ettiği için doğru tevekkül anlayışına örnektir.',
        },
        {
          title: 'Örnek 2: Evrensel Yasa Ayırt Etme',
          problem: '"Suyun 100 °C’de kaynaması", "Bitkilerin fotosentez yapması" ve "Adaletin olduğu toplumların huzurlu olması" olaylarını yasalara göre eşleştiriniz.',
          solution: 'Kaynama → Fiziksel Yasa, Fotosentez → Biyolojik Yasa, Adalet ve huzur → Toplumsal Yasa.',
        },
      ],
      watchOuts: [
        'Tevekkül asla tembellik veya tedbirsizlik değildir; önce çalışmak ve önlem almak şarttır.',
        'Zekât anne, baba, dede, nine, çocuk ve torunlara verilmez; kardeş, amca, teyze, komşu gibi ihtiyaç sahiplerine verilebilir.',
        'Sadaka-i cariye (okul, çeşme, faydalı ilim) kişinin vefatından sonra da sevap kazandırmaya devam eden kalıcı hayırdır.',
      ],
      studyMinutes: 25,
      mcqTest: [
        {
          id: 'cur_din_1',
          question: 'Aşağıdakilerden hangisi biyolojik yasalar kapsamında değerlendirilir?',
          options: [
            'Gezegenlerin yörüngesinde dönmesi',
            'İnsanların solunum ve sindirim sistemlerine sahip olması',
            'Gelir adaletsizliğinin göçe yol açması',
            'Isınan metallerin genleşmesi',
          ],
          correctIndex: 1,
          explanation: 'Canlıların doğumu, gelişimi, solunumu ve üremesiyle ilgili kurallar biyolojik yasalardır.',
        },
        {
          id: 'cur_din_2',
          question: 'Doğru tevekkül anlayışını en iyi özetleyen davranış hangisidir?',
          options: [
            'Sınava hiç çalışmadan sadece dua etmek',
            'Tedbir almadan "kaderimde ne varsa o olur" demek',
            'Planlı biçimde çalışıp çaba gösterdikten sonra Allah’a güvenmek',
            'Başarısızlıkta sorumluluğu başkalarına yüklemek',
          ],
          correctIndex: 2,
          explanation: 'İslam’da tevekkül, emek ve tedbirden sonra Allah’a dayanıp güvenmektir.',
        },
        {
          id: 'cur_din_3',
          question: 'Aşağıdakilerden hangisi sadaka-i cariye örneğidir?',
          options: [
            'Bir kişiye gülümsemek',
            'Topluma faydalı bir kütüphane veya çeşme yaptırmak',
            'Yoldaki taşı kenara çekmek',
            'Bir defalık iftar vermek',
          ],
          correctIndex: 1,
          explanation: 'Kalıcı ve sürekliliği olan hayır eserleri (okul, çeşme, hastane, faydalı ilim) sadaka-i cariyedir.',
        },
        {
          id: 'cur_din_4',
          question: 'Zekât ibadetinin toplumsal hayata en belirgin katkısı hangisidir?',
          options: [
            'Zengin ile yoksul arasında sevgi, dayanışma ve gelir dengesini güçlendirmesi',
            'Sadece bireysel olarak uygulanması',
            'Yalnızca ramazan ayında verilmesi',
            'Sadece akrabalara verilebilmesi',
          ],
          correctIndex: 0,
          explanation: 'Zekât, toplumdaki ekonomik uçurumu azaltır ve sosyal dayanışmayı pekiştirir.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_din_1',
          level: 'kavrama',
          question: 'Külli irade ile cüzî irade kavramlarını insanın sorumluluğu açısından açıklayınız.',
          solution: 'Külli irade Allah’ın sınırsız iradesidir (doğacağımız yer, göz rengimiz). Cüzî irade ise insana verilen sınırlı seçme özgürlüğüdür; insan yalnızca kendi seçebildiği davranışlarından sorumludur.',
        },
        {
          id: 'bl_din_2',
          level: 'analiz',
          question: 'Zekât ile sadaka ibadetlerini farz olma durumu, miktar ve zaman şartları bakımından karşılaştırınız.',
          solution: 'Zekât zenginlere farzdır, belirli nisap/oranı (genellikle 1/40) ve yıllık süresi vardır. Sadaka ise sünnettir, her zaman, herkes tarafından ve maddi-manevi her iyilikle yapılabilir.',
        },
        {
          id: 'bl_din_3',
          level: 'sentez',
          question: 'Okulunuzda paylaşma ve yardımlaşma bilincini artırmak için sadaka kültürüne uygun bir sosyal sorumluluk projesi tasarlayınız.',
          solution: 'Örnek: "Askıda Kitap ve Kırtasiye" köşesi kurularak kullanılmayan temiz kitapların ve malzemelerin ihtiyaç sahibi öğrencilere gizlilik ve nezaket içinde ulaştırılması planlanabilir.',
        },
        {
          id: 'bl_din_4',
          level: 'degerlendirme',
          question: '"Kader mahkûmuyum, elimden bir şey gelmez" sözünü İslam’ın irade ve sorumluluk anlayışı çerçevesinde değerlendiriniz.',
          solution: 'Bu söz İslam’ın kader anlayışıyla bağdaşmaz. İslam, insana akıl ve seçim özgürlüğü (cüzî irade) verildiğini ve yapılan tercihlerin sorumluluğunun bireye ait olduğunu vurgular.',
        },
      ],
    },
  },
  // ================= İNGİLİZCE =================
  {
    match: (t, s) => s.includes('ingilizce'),
    pack: {
      summary:
        'İngilizce ünitelerinde temel amaç; konuya özgü anahtar kelimeleri (vocabulary) bağlam içinde tanımak, günlük diyalog kalıplarını (functional language) akıcı kullanmak ve kısa okuma parçalarında ayrıntı/ana fikir çıkarımı yapabilmektir.',
      keyConcepts: [
        { term: 'Wh- Question Words', definition: 'What (Ne), Where (Nerede), When (Ne zaman), Who (Kim), Why (Neden), How often (Ne sıklıkla).' },
        { term: 'Accepting & Refusing', definition: 'Kabul: Sure / Of course / That sounds great! • Reddetme (Mazeretli): I’d love to, but I’m busy / Sorry, I can’t.' },
        { term: 'Frequency Adverbs', definition: 'Always (%100), Usually (%80), Often (%60), Sometimes (%40), Rarely (%20), Never (%0).' },
        { term: 'Connectors (Bağlaçlar)', definition: 'and (ve), but (fakat), because (çünkü), so (bu yüzden) — cümle içi mantık bağını kurar.' },
      ],
      examples: [
        {
          title: 'Örnek 1: Davet ve Mazeret Diyaloğu',
          problem: 'A: "Would you like to join our study group on Saturday?" — Kabul ve mazeretli ret cevapları yazınız.',
          solution: 'Kabul: "Sure, that sounds awesome! What time shall we meet?"\nMazeretli Ret: "I’d love to, but I have to visit my grandparents on Saturday."',
        },
        {
          title: 'Örnek 2: Bağlaç Seçimi',
          problem: '"I want to improve my English, ___ I read short stories every day." boşluğuna uygun bağlacı bulunuz.',
          solution: 'İkinci cümle ilk cümlenin sonucu olduğu için "so" (bu yüzden) bağlacı gelir.',
        },
      ],
      watchOuts: [
        'Soru kökündeki "NOT" veya "EXCEPT" ifadelerine özellikle dikkat edin; olumsuz seçenek aranır.',
        'Diyalog tamamlama sorularında boşluktan HEM önceki HEM sonraki cümleyi mutlaka birlikte okuyun.',
        'Simple Present Tense’te he/she/it özneleriyle olumlu cümlede fiile -s/-es/-ies takısı gelir, soru/olumsuzda "does/doesn’t" kullanılır ve fiil yalın kalır.',
      ],
      studyMinutes: 25,
      mcqTest: [
        {
          id: 'cur_eng_1',
          question: 'Ali: "Would you like to come to my birthday party?" — Mert: "____. I have an important exam tomorrow."',
          options: [
            'Sure, I’ll be there!',
            'I’d love to, but I can’t.',
            'That sounds great!',
            'Of course, see you soon!',
          ],
          correctIndex: 1,
          explanation: 'İkinci cümlede mazeret ("önemli bir sınavım var") verildiği için nazikçe reddetme kalıbı seçilmelidir.',
        },
        {
          id: 'cur_eng_2',
          question: 'Which question asks about the frequency of an activity?',
          options: [
            'Where do you live?',
            'How often do you read books?',
            'What time does school start?',
            'Who is your best friend?',
          ],
          correctIndex: 1,
          explanation: '"How often" (Ne sıklıkla) bir eylemin yapılma sıklığını sorar.',
        },
        {
          id: 'cur_eng_3',
          question: 'Choose the correct sentence:',
          options: [
            'She don’t like playing chess.',
            'He plays football every weekend.',
            'They goes to the library on Mondays.',
            'Does you enjoy science lessons?',
          ],
          correctIndex: 1,
          explanation: 'Üçüncü tekil şahıs (He) ile olumlu cümlede fiil "-s" takısı alır: "He plays".',
        },
        {
          id: 'cur_eng_4',
          question: '"I stayed at home ____ it was raining heavily." Which connector fits best?',
          options: ['but', 'so', 'because', 'or'],
          correctIndex: 2,
          explanation: 'Evde kalmanın sebebi yağmur yağması olduğu için "because" (çünkü) kullanılmalıdır.',
        },
      ],
      bloomQuestions: [
        {
          id: 'bl_eng_1',
          level: 'kavrama',
          question: 'İngilizcede bir daveti nazikçe reddederken mazeret (excuse) belirtmenin neden önemli olduğunu bir örnekle açıklayınız.',
          solution: 'Doğrudan "No" demek kaba anlaşılabilir. "I’m sorry, I can’t because I must help my parents" gibi bir mazeret eklemek iletişimi nazik ve saygılı kılar.',
        },
        {
          id: 'bl_eng_2',
          level: 'analiz',
          question: '"because" ve "so" bağlaçlarının cümledeki neden-sonuç sıralamasını nasıl değiştirdiğini iki eşdeğer cümleyle karşılaştırınız.',
          solution: '"I was tired, so I went to bed early." (Önce neden, sonra sonuç). "I went to bed early because I was tired." (Önce sonuç, sonra neden).',
        },
        {
          id: 'bl_eng_3',
          level: 'sentez',
          question: 'İki arkadaş arasında hafta sonu planı yapan, en az 4 cümlelik (davet, soru, kabul ve saat belirleme içeren) kısa bir İngilizce diyalog yazınız.',
          solution: 'A: Shall we go to the book fair on Sunday?\nB: That sounds awesome! What time shall we meet?\nA: Let’s meet at 2 p.m. in front of the library.\nB: Great, see you there!',
        },
        {
          id: 'bl_eng_4',
          level: 'degerlendirme',
          question: '"Does she likes swimming?" cümlesindeki dil bilgisi hatasını belirleyip doğru hâlini yazınız.',
          solution: 'Soru cümlesinde yardımcı fiil "Does" zaten tekil şahıs çekimini üstlendiği için ana fiil yalın olmalıdır. Doğrusu: "Does she like swimming?"',
        },
      ],
    },
  },
];

type Discipline = 'math' | 'turkish' | 'science' | 'social' | 'religion' | 'english' | 'general';

function detectDiscipline(subject: string): Discipline {
  const s = normalizeTopicKey(subject);
  if (s.includes('mat') || s.includes('geometri') || s.includes('problem') || s.includes('sayisal')) return 'math';
  if (s.includes('turkce') || s.includes('edebiyat') || s.includes('sozel')) return 'turkish';
  if (s.includes('fen') || s.includes('fizik') || s.includes('kimya') || s.includes('biyoloji')) return 'science';
  if (s.includes('tarih') || s.includes('inkilap') || s.includes('sosyal') || s.includes('cografya') || s.includes('vatandaslik') || s.includes('mevzuat')) return 'social';
  if (s.includes('din') || s.includes('felsefe')) return 'religion';
  if (s.includes('ingilizce')) return 'english';
  return 'general';
}

function buildStructuredTopicPack(
  category: string,
  subject: string,
  topicName: string
): PusulaTopicStudyPack {
  const discipline = detectDiscipline(subject);
  const slug = makeTopicContentKey(category, subject, topicName);

  if (discipline === 'math') {
    return {
      summary: `${category} ${subject} müfredatında "${topicName}" konusu; temel tanımların, sembolik gösterimlerin ve çok adımlı problem çözme stratejilerinin sistemli biçimde kavranmasını hedefler. Bu konuda başarılı olmak için önce temel kural ve özellikleri örnekler üzerinden pekiştirmek, ardından günlük yaşam ve yeni nesil grafik/tablo sorularında modelleme becerisi kazanmak gerekir.`,
      keyConcepts: [
        { term: 'Temel Tanım & Gösterim', definition: `"${topicName}" konusundaki sembol, birim ve formüllerin doğru okunması işlem hatalarını önler.` },
        { term: 'Verilen – İstenen Analizi', definition: 'Problem metnindeki sayısal veriler ve koşullar listelenerek bilinmeyen ifade matematiksel modele dönüştürülür.' },
        { term: 'Özel Durumlar ve Sınırlar', definition: 'Sıfır, negatif değer, tanımsızlık veya tam sayı şartı gibi kısıtlamalar çözüm kümesini doğrudan belirler.' },
        { term: 'Sağlama (Doğrulama) Adımı', definition: 'Bulunan sonucun sorunun başındaki koşullara yerleştirilip mantıksal tutarlılığının kontrol edilmesidir.' },
      ],
      examples: [
        {
          title: `Örnek 1: ${topicName} — Temel Uygulama`,
          problem: `${topicName} kapsamında bir problemde verilen değerler adım adım düzenlenirken hangi sistematik sıra izlenmelidir?`,
          solution: `1. Adım: Verilen nicelikleri ve birimleri netleştir.\n2. Adım: "${topicName}" konusunun temel bağıntısını/kuralını yaz.\n3. Adım: İşlem önceliğine dikkat ederek sonucu hesapla ve sorunun istediği birime çevir.`,
        },
        {
          title: `Örnek 2: ${topicName} — Yeni Nesil Modelleme`,
          problem: `Görsel veya tablo içeren bir "${topicName}" sorusunda hız ve doğruluk nasıl birlikte sağlanır?`,
          solution: 'Önce soru kökü okunur, ardından tablodaki/şekildeki anahtar veriler işaretlenir. Gereksiz işlem yapmadan sadeleştirme ve orantı ilişkileri kullanılarak sonuca ulaşılır.',
        },
      ],
      watchOuts: [
        `"${topicName}" sorularında birim dönüşümü ve işaret (+/-) kontrolünü her ara adımda mutlaka yapın.`,
        'Soru kökünde "en az", "en fazla", "tam sayı" veya "farklı" gibi kısıtlayıcı kelimelerin altını çizin.',
        'Formülü ezberlemek yerine nereden geldiğini 2-3 temel örnekle kavramak yeni nesil sorularda büyük avantaj sağlar.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: `${slug}_mcq_1`,
          question: `${category} ${subject} — "${topicName}" konusuna çalışırken en verimli öğrenme sırası hangisidir?`,
          options: [
            'Doğrudan en zor deneme sorularını çözmek',
            'Temel kavram ve çözümlü örnekleri kavrayıp basitten zora soru çözmek',
            'Sadece formülleri ezberleyip soru çözmemek',
            'Yanlış yapılan soruların çözümüne bakmadan geçmek',
          ],
          correctIndex: 1,
          explanation: 'Önce kavram ve temel örnekler oturtulmalı, ardından basamaklı soru çözümüyle pekiştirilmelidir.',
        },
        {
          id: `${slug}_mcq_2`,
          question: `"${topicName}" ile ilgili çok adımlı bir problem çözerken bulunan sonucun doğruluğunu garantilemenin en güvenilir yolu nedir?`,
          options: [
            'Sadece ilk adımı tekrar okumak',
            'Bulunan değeri sorunun başındaki koşullara koyarak sağlama yapmak',
            'En büyük sayıyı doğru kabul etmek',
            'Birimleri dikkate almadan işlem yapmak',
          ],
          correctIndex: 1,
          explanation: 'Bulunan sonucun verilen koşulları sağlayıp sağlamadığını test etmek işlem ve yorum hatalarını anında yakalar.',
        },
        {
          id: `${slug}_mcq_3`,
          question: `Yeni nesil "${topicName}" sorularında en sık yapılan hata aşağıdakilerden hangisidir?`,
          options: [
            'Verilenleri düzenli not almak',
            'Soru kökündeki "en az / en fazla / tam sayı" gibi kısıtlamaları gözden kaçırmak',
            'Şekil üzerinde bilinen uzunluk veya değerleri göstermek',
            'Ara adımları kâğıt üzerinde yazarak ilerlemek',
          ],
          correctIndex: 1,
          explanation: 'Kısıtlayıcı ifadeleri kaçırmak doğru işlem yapılsa bile yanlış seçeneğe gidilmesine neden olur.',
        },
        {
          id: `${slug}_mcq_4`,
          question: `"${topicName}" konusunda deneme sınavında hata yapılan bir soru sonrası uygulanması gereken en doğru adım hangisidir?`,
          options: [
            'Soruyu tamamen atlamak',
            'Hatanın kavram eksikliğinden mi işlem hatasından mı kaynaklandığını belirleyip benzer 3 soru çözmek',
            'Konuyu bir daha tekrar etmemek',
            'Sadece doğru şıkkın harfini ezberlemek',
          ],
          correctIndex: 1,
          explanation: 'Hata nedenini teşhis etmek ve benzer örneklerle pekiştirmek kalıcı öğrenme sağlar.',
        },
      ],
      bloomQuestions: [
        {
          id: `${slug}_bl_1`,
          level: 'kavrama',
          question: `"${topicName}" konusunun temel kavramlarını kendi cümlelerinizle özetleyiniz ve bu konunun ${subject} içindeki rolünü açıklayınız.`,
          solution: `"${topicName}" konusundaki temel tanım, sembol ve kurallar eksiksiz belirtilmeli; önceki ünitelerle (ör. sayı işlemleri veya grafik okuma) ilişkisi açıkça ifade edilmelidir.`,
          rubricHint: 'Ana kavramlar doğru tanımlanmış ve 1 somut örnekle desteklenmiş olmalıdır.',
        },
        {
          id: `${slug}_bl_2`,
          level: 'analiz',
          question: `"${topicName}" konusunda rutin (doğrudan işlem) bir soru ile rutin olmayan (yeni nesil) bir soru arasındaki çözüm aşamalarını karşılaştırınız.`,
          solution: 'Rutin sorularda kural doğrudan uygulanır; yeni nesil sorularda ise önce metin/görsel okuma, model kurma, ara ilişki çıkarma ve ardından kuralı uygulama aşamaları gerekir.',
        },
        {
          id: `${slug}_bl_3`,
          level: 'sentez',
          question: `"${topicName}" kazanımını ölçen, günlük yaşamdan (alışveriş, zaman planı, tasarım veya spor) uyarlanmış özgün bir problem kurunuz ve adım adım çözünüz.`,
          solution: 'Problemde en az iki veri ilişkisi bulunmalı, veriler tutarlı olmalı ve çözüm aşamaları birimlerle birlikte eksiksiz yazılmalıdır.',
        },
        {
          id: `${slug}_bl_4`,
          level: 'degerlendirme',
          question: `"${topicName}" konusunda sık karşılaşılan bir kavram yanılgısını veya işlem hatasını örneklendirerek bu hatanın nasıl önlenebileceğini gerekçelendiriniz.`,
          solution: 'Tipik hata (ör. işaret/birim/işlem önceliği/kural genelleme hatası) somut bir işlemle gösterilmeli ve kontrol adımı önerilmelidir.',
        },
      ],
    };
  }

  if (discipline === 'turkish') {
    return {
      summary: `${category} ${subject} dersi "${topicName}" ünitesi; Türkçeyi doğru, etkili ve estetik kullanma, metinleri anlam derinliğiyle yorumlama ve dil kurallarını bağlam içinde uygulama becerilerini geliştirir. Bu başlıkta metin içi ipuçlarını yakalamak, ana ve yardımcı fikirleri ayırt etmek ve örnek cümleler üzerinden kalıcı kavrayış oluşturmak esastır.`,
      keyConcepts: [
        { term: 'Bağlam ve Anlam İlişkisi', definition: `"${topicName}" başlığında sözcük ve ifadeler metnin bütünü içinde değerlendirilmelidir.` },
        { term: 'Ana Düşünce & Tema', definition: 'Metnin merkezindeki duygu/konu (tema) ile yazarın iletmek istediği temel yargı (ana düşünce) net biçimde ayrılır.' },
        { term: 'Dil ve Anlatım Özellikleri', definition: 'Örnekleme, benzetme, karşılaştırma ve tanımlama gibi anlatım yolları metnin etkisini güçlendirir.' },
        { term: 'Yazım & Noktalama Duyarlılığı', definition: 'Doğru imla ve noktalama kullanımı metindeki anlam belirsizliklerini ortadan kaldırır.' },
      ],
      examples: [
        {
          title: `Örnek 1: ${topicName} — Metin İncelemesi`,
          problem: `"${topicName}" temalı bir metni incelerken yazarın bakış açısını ve amacını nasıl belirleriz?`,
          solution: 'Metnin giriş ve sonuç cümlelerindeki anahtar kavramlar belirlenir; tekrar eden düşünceler ve destekleyici örnekler birleştirilerek yazarın temel mesajına ulaşılır.',
        },
        {
          title: `Örnek 2: ${topicName} — Örnek Cümle Çözümlemesi`,
          problem: `Bir cümlede "${topicName}" ile ilgili dil veya anlam özelliği nasıl kanıtlanır?`,
          solution: 'Önce cümlenin yüklemi ve anlam bütünlüğü incelenir, ardından ilgili sözcük/ek/anlatım unsuru metin içi kanıtla eşleştirilir.',
        },
      ],
      watchOuts: [
        'Soru kökündeki olumsuz ifadelere ("çıkarılamaz", "değinilmemiştir", "yoktur") mutlaka dikkat edin.',
        'Kendi kişisel yorumunuzu değil, metnin açıkça ortaya koyduğu kanıtları esas alın.',
        'Uzun metinlerde önce soru kökünü okuyup ne aradığınızı bilerek parçaya dönmek zaman kazandırır.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: `${slug}_mcq_1`,
          question: `"${topicName}" konusunda bir metnin ana düşüncesini bulurken en doğru yaklaşım hangisidir?`,
          options: [
            'Yalnızca metnin ilk kelimesine bakmak',
            'Metnin tamamını kapsayan ve yazarın savunduğu temel mesajı belirlemek',
            'Metinde geçmeyen genel bilgileri seçmek',
            'Sadece en uzun seçeneği işaretlemek',
          ],
          correctIndex: 1,
          explanation: 'Ana düşünce, parçanın bütününü kucaklayan temel yargıdır.',
        },
        {
          id: `${slug}_mcq_2`,
          question: `Bir metinde "${topicName}" ile ilgili ifadelerin anlamı neye göre belirlenir?`,
          options: [
            'Sözcüğün harf sayısına göre',
            'İçinde kullanıldığı cümle ve metnin bağlamına göre',
            'Sadece sözlükteki ilk sıraya göre',
            'Satır sonundaki konumuna göre',
          ],
          correctIndex: 1,
          explanation: 'Sözcükler ve anlatım ögeleri anlamlarını bağlam içinde kazanır.',
        },
        {
          id: `${slug}_mcq_3`,
          question: `"${topicName}" temalı bir yazıda düşüncenin inandırıcılığını artırmak için hangisi kullanılır?`,
          options: [
            'Konudan ilgisiz cümleler eklemek',
            'Örnekleme, karşılaştırma veya tanık gösterme yollarına başvurmak',
            'Noktalama işaretlerini tamamen kaldırmak',
            'Aynı kelimeyi gereksiz yere tekrar etmek',
          ],
          correctIndex: 1,
          explanation: 'Düşünceyi geliştirme yolları metnin ikna gücünü ve açıklığını artırır.',
        },
        {
          id: `${slug}_mcq_4`,
          question: 'Olumsuz soru köküyle ("Aşağıdakilerden hangisine değinilmemiştir?") karşılaşıldığında en etkili yöntem hangisidir?',
          options: [
            'Metni okumadan tahmin etmek',
            'Seçeneklerdeki anahtar sözcükleri belirleyip metinde tek tek eşleştirmek',
            'Yalnızca son cümleyi okumak',
            'İlk gördüğü şıkkı işaretlemek',
          ],
          correctIndex: 1,
          explanation: 'Seçenek–metin eşleştirmesi yardımcı düşünce sorularında hatayı en aza indirir.',
        },
      ],
      bloomQuestions: [
        {
          id: `${slug}_bl_1`,
          level: 'kavrama',
          question: `"${topicName}" başlığının temel amaç ve kazanımlarını kendi ifadelerinizle açıklayınız.`,
          solution: 'Konunun odaklandığı dil/anlam becerileri açıkça belirtilmeli ve günlük iletişimdeki önemi örneklendirilmelidir.',
        },
        {
          id: `${slug}_bl_2`,
          level: 'analiz',
          question: `"${topicName}" konusuyla ilgili bir bilgilendirici metin ile öyküleyici bir metnin dil ve yapı özelliklerini karşılaştırınız.`,
          solution: 'Bilgilendirici metinde nesnel, açık ve öğretici dil ön plandadır; öyküleyici metinde ise olay örgüsü, kişi, yer, zaman ve betimleyici/sanatlı anlatım öne çıkar.',
        },
        {
          id: `${slug}_bl_3`,
          level: 'sentez',
          question: `"${topicName}" temasını yansıtan, giriş-gelişme-sonuç bütünlüğüne sahip 4-5 cümlelik özgün bir paragraf yazınız.`,
          solution: 'Paragraf tutarlı bir konu cümlesiyle başlamalı, en az bir örnek veya karşılaştırma içermeli ve ana düşünceyi toparlayan bir sonuç cümlesiyle bitmelidir.',
        },
        {
          id: `${slug}_bl_4`,
          level: 'degerlendirme',
          question: `Bir metinde anlatım akıcılığını bozan gereksiz sözcük kullanımı ve noktalama eksikliğinin okur üzerindeki etkisini değerlendiriniz.`,
          solution: 'Gereksiz sözcükler duruluğu bozar, noktalama eksiklikleri ise anlam karışıklığına yol açarak yazarın mesajının doğru anlaşılmasını engeller.',
        },
      ],
    };
  }

  if (discipline === 'science') {
    return {
      summary: `${category} ${subject} dersi "${topicName}" konusu; doğadaki olayları bilimsel gözlem, deney ve neden-sonuç ilişkileri çerçevesinde açıklamayı amaçlar. Temel bilimsel kavramlar, değişken analizi (bağımsız, bağımlı, kontrol edilen değişken) ve günlük hayat teknolojileriyle kurulan bağlantılar bu ünitenin merkezindedir.`,
      keyConcepts: [
        { term: 'Bağımsız Değişken', definition: `"${topicName}" deneylerinde araştırmacının bilerek değiştirdiği ve etkisini gözlemlediği etkendir.` },
        { term: 'Bağımlı Değişken', definition: 'Bağımsız değişkene bağlı olarak değişen ve deney sonucunda ölçülen/gözlenen sonuçtur.' },
        { term: 'Kontrol Edilen (Sabit) Değişken', definition: 'Deneyin adil karşılaştırılması için tüm düzeneklerde aynı tutulan özelliklerdir.' },
        { term: 'Günlük Yaşam Uygulaması', definition: `"${topicName}" ilkelerinin doğada, mühendislikte ve günlük araçlarda karşılığı mutlaka ilişkilendirilmelidir.` },
      ],
      examples: [
        {
          title: `Örnek 1: ${topicName} — Kontrollü Deney Tasarımı`,
          problem: `"${topicName}" konusundaki bir etkenin sonuca tesirini test etmek için iki deney düzeneği nasıl kurulmalıdır?`,
          solution: 'İki düzenekte yalnızca etkisi araştırılan tek bir değişken (bağımsız değişken) farklı tutulur; diğer tüm koşullar özdeş (sabit) bırakılır. Böylece gözlenen farkın kesin nedeni belirlenir.',
        },
        {
          title: `Örnek 2: ${topicName} — Grafik ve Veri Yorumlama`,
          problem: `Bir "${topicName}" deneyinden elde edilen tablo/grafik verilerinden bilimsel sonuç nasıl çıkarılır?`,
          solution: 'Önce eksen adları ve birimleri okunur; değişkenler arasında doğru orantı, ters orantı veya sabit kalma eğilimi tespit edilerek hipotez doğrulanır ya da çürütülür.',
        },
      ],
      watchOuts: [
        'Deney sorularında iki düzeneği karşılaştırırken "yalnızca tek bir fark" bulunmasına dikkat edin.',
        'Grafik sorularında yatay (bağımsız) ve dikey (bağımlı) eksen isimlerini mutlaka kontrol edin.',
        'Bilimsel kavramların günlük dildeki kullanımı ile fen bilimlerindeki tanımı arasındaki farklara dikkat edin.',
      ],
      studyMinutes: 30,
      mcqTest: [
        {
          id: `${slug}_mcq_1`,
          question: `"${topicName}" konusunda kontrollü bir deney yaparken aşağıdakilerden hangisi zorunludur?`,
          options: [
            'Tüm değişkenleri aynı anda değiştirmek',
            'Yalnızca araştırılan tek bir değişkeni değiştirip diğerlerini sabit tutmak',
            'Ölçüm yapmadan tahminde bulunmak',
            'Deneyi sadece tek koşulda bırakmak',
          ],
          correctIndex: 1,
          explanation: 'Bilimsel bir deneyde neden-sonuç ilişkisi ancak tek bağımsız değişken değiştirilerek kanıtlanabilir.',
        },
        {
          id: `${slug}_mcq_2`,
          question: `Bir "${topicName}" deneyinde araştırmacının değiştirdiği etkenin yol açtığı ölçülen sonuca ne ad verilir?`,
          options: ['Bağımsız değişken', 'Bağımlı değişken', 'Kontrol edilen değişken', 'Sabit faktör'],
          correctIndex: 1,
          explanation: 'Bağımsız değişkene bağlı olarak ortaya çıkan ve gözlenen/ölçülen büyüklük bağımlı değişkendir.',
        },
        {
          id: `${slug}_mcq_3`,
          question: `"${topicName}" ile ilgili bir grafiği yorumlarken ilk bakılması gereken unsur hangisidir?`,
          options: [
            'Grafiğin rengi',
            'Eksen başlıkları, birimler ve değişim eğilimi',
            'Sadece grafikteki en büyük sayı',
            'Tablonun sayfa konumu',
          ],
          correctIndex: 1,
          explanation: 'Eksen başlıkları ve birimler grafiğin hangi iki büyüklük arasındaki ilişkiyi gösterdiğini belirler.',
        },
        {
          id: `${slug}_mcq_4`,
          question: `Bilimsel bir hipotezin doğruluğu "${topicName}" bağlamında nasıl test edilir?`,
          options: [
            'Kişisel tahminle',
            'Tekrarlanabilir gözlem ve kontrollü deney verileriyle',
            'Yalnızca varsayımla',
            'Ölçüm birimi kullanmadan',
          ],
          correctIndex: 1,
          explanation: 'Bilimsel bilgi deney, gözlem ve ölçülebilir kanıtlara dayanır.',
        },
      ],
      bloomQuestions: [
        {
          id: `${slug}_bl_1`,
          level: 'kavrama',
          question: `"${topicName}" konusundaki temel bilimsel ilkeyi ve günlük yaşamdaki bir örneğini açıklayınız.`,
          solution: 'Konunun ana bilimsel mekanizması net biçimde tanımlanmalı ve öğrencinin çevresinden gözlemleyebileceği somut bir örnekle ilişkilendirilmelidir.',
        },
        {
          id: `${slug}_bl_2`,
          level: 'analiz',
          question: `"${topicName}" ile ilgili bir deney düzeneğinde bağımsız, bağımlı ve kontrol edilen değişkenleri belirleyerek aralarındaki ilişkiyi analiz ediniz.`,
          solution: 'Araştırılan neden (bağımsız), gözlenen etki (bağımlı) ve sabit tutulan koşullar (kontrol) net olarak ayrıştırılmalıdır.',
        },
        {
          id: `${slug}_bl_3`,
          level: 'sentez',
          question: `"${topicName}" prensibini kullanarak günlük hayatta enerji tasarrufu veya yaşam kolaylığı sağlayan basit bir deney/proje fikri tasarlayınız.`,
          solution: 'Projenin amacı, kullanılacak malzemeler, çalışma ilkesi ve beklenen olumlu sonuç tutarlı biçimde açıklanmalıdır.',
        },
        {
          id: `${slug}_bl_4`,
          level: 'degerlendirme',
          question: `İki farklı etkenin aynı anda değiştirildiği bir "${topicName}" deneyinden kesin sonuca ulaşan bir öğrencinin yöntemini bilimsel açıdan değerlendiriniz.`,
          solution: 'Yöntem hatalıdır. İki değişken aynı anda değiştirildiğinde gözlenen sonucun hangi etkenden kaynaklandığı bilinemez; adil karşılaştırma için tek değişken değiştirilmelidir.',
        },
      ],
    };
  }

  // Social / Religion / English / General structured discipline pack
  return {
    summary: `${category} ${subject} dersi "${topicName}" konusu; temel kavramların doğru kavranmasını, olaylar ve ilkeler arasında neden-sonuç bağlarının kurulmasını ve kazanımların güncel hayatla ilişkilendirilmesini hedefler. Konu çalışmasında kronoloji/kavram haritası oluşturmak, anahtar terimleri karşılaştırmak ve örnek olay incelemeleri yapmak kalıcı öğrenme sağlar.`,
    keyConcepts: [
      { term: 'Temel Kavram Çerçevesi', definition: `"${topicName}" ünitesindeki ana terimlerin net tanımları ve birbirleriyle ilişkileri konunun omurgasını oluşturur.` },
      { term: 'Neden – Sonuç Bağlantısı', definition: 'Olayların, kuralların veya toplumsal süreçlerin hangi etkenlerle ortaya çıktığı ve ne gibi sonuçlar doğurduğu birlikte değerlendirilir.' },
      { term: 'Karşılaştırmalı Bakış', definition: 'Benzerlik ve farklılıkları tablo hâlinde görmek yorum ve çıkarım sorularında yüksek doğruluk sağlar.' },
      { term: 'Güncel Hayat İlişkisi', definition: `"${topicName}" kazanımlarının bireysel sorumluluk, toplumsal yaşam ve vatandaşlık bilincindeki karşılığı kavranır.` },
    ],
    examples: [
      {
        title: `Örnek 1: ${topicName} — Kavram ve Kanıt Eşleştirme`,
        problem: `"${topicName}" ile ilgili bir metin veya örnek olay sorusunda doğru çıkarıma nasıl ulaşılır?`,
        solution: 'Metindeki anahtar ifadeler (hak, sorumluluk, değişim, süreklilik, ilke vb.) işaretlenir ve bu ifadelerin doğrudan desteklediği kavram seçilir.',
      },
      {
        title: `Örnek 2: ${topicName} — Neden-Sonuç Haritası`,
        problem: `Konudaki bir gelişmenin hem kısa vadeli hem uzun vadeli etkileri nasıl ayrıştırılır?`,
        solution: 'Gelişmenin hemen ardından ortaya çıkan somut değişim kısa vadeli sonuç; kalıcı kurumsal, kültürel veya toplumsal dönüşüm ise uzun vadeli sonuç olarak sınıflandırılır.',
      },
    ],
    watchOuts: [
      'Soruda verilen metnin veya öncülün dışına taşan "tümü", "her zaman", "yalnızca" gibi kesin yargılara karşı dikkatli olun.',
      `"${topicName}" konusundaki benzer kavramları karıştırmamak için 1-2 kelimelik ayırt edici ipuçları not alın.`,
      'Soru kökündeki "ulaşılabilir / ulaşılamaz" ayrımını mutlaka işaretleyin.',
    ],
    studyMinutes: 25,
    mcqTest: [
      {
        id: `${slug}_mcq_1`,
        question: `"${topicName}" konusuna çalışırken kavramların kalıcı olmasını sağlayan en etkili yöntem hangisidir?`,
        options: [
          'Metni anlamadan ezberlemek',
          'Anahtar kavramları neden-sonuç ilişkisi ve örneklerle özetlemek',
          'Sadece başlıkları okumak',
          'Örnek olay incelemesi yapmamak',
        ],
        correctIndex: 1,
        explanation: 'Kavramları neden-sonuç ve somut örneklerle ilişkilendirmek hem hatırlamayı hem yorum gücünü artırır.',
      },
      {
        id: `${slug}_mcq_2`,
        question: `"${topicName}" ile ilgili öncüllü bir soruda doğru çıkarım yapabilmek için hangi ilke geçerlidir?`,
        options: [
          'Öncülde verilmeyen kesin genellemeler yapmak',
          'Yalnızca verilen bilgi ve kanıtlara dayanarak mantıksal çıkarım yapmak',
          'Sadece en kısa seçeneği seçmek',
          'Kavram tanımlarını göz ardı etmek',
        ],
        correctIndex: 1,
        explanation: 'Öncüllü sorularda verilen metnin desteklediği yargılar seçilmelidir.',
      },
      {
        id: `${slug}_mcq_3`,
        question: `"${topicName}" bağlamında iki farklı durumu karşılaştırırken aşağıdakilerden hangisi analitik düşünmeyi destekler?`,
        options: [
          'Benzerlik ve farklılıkları ölçütlere göre sınıflandırmak',
          'Sadece tek bir yönüne bakmak',
          'Tarih ve bağlamı dikkate almamak',
          'Kanıt olmadan yargıya varmak',
        ],
        correctIndex: 0,
        explanation: 'Belirli ölçütlere göre sınıflandırma yapmak sağlıklı karşılaştırma sağlar.',
      },
      {
        id: `${slug}_mcq_4`,
        question: `"${topicName}" konusundaki kazanımların günlük hayata aktarılması aşağıdakilerden hangisini güçlendirir?`,
        options: [
          'Ezbere dayalı bilgiyi',
          'Bilinçli karar alma, sorumluluk ve yorumlama becerisini',
          'İletişim eksikliğini',
          'Tek yönlü bakış açısını',
        ],
        correctIndex: 1,
        explanation: 'Kazanımların yaşamla ilişkilendirilmesi aktif ve bilinçli öğrenmeyi destekler.',
      },
    ],
    bloomQuestions: [
      {
        id: `${slug}_bl_1`,
        level: 'kavrama',
        question: `"${topicName}" konusunun temel kavramlarını ve ana fikrini kendi cümlelerinizle açıklayınız.`,
        solution: 'Ünitenin ana kavramları eksiksiz biçimde tanımlanmalı ve temel amaç açıkça ifade edilmelidir.',
      },
      {
        id: `${slug}_bl_2`,
        level: 'analiz',
        question: `"${topicName}" konusunda öne çıkan iki temel kavram veya durum arasındaki neden-sonuç ve fark ilişkilerini analiz ediniz.`,
        solution: 'İki unsur arasındaki ortak noktalar, ayırt edici özellikler ve karşılıklı etkiler somut örneklerle ortaya konulmalıdır.',
      },
      {
        id: `${slug}_bl_3`,
        level: 'sentez',
        question: `"${topicName}" kazanımını sınıf veya toplum yaşamında uygulayabileceğimiz özgün bir örnek senaryo veya proje önerisi geliştiriniz.`,
        solution: 'Öneri uygulanabilir, konu ilkeleriyle tutarlı ve somut yararlarını açıklayan biçimde kurgulanmalıdır.',
      },
      {
        id: `${slug}_bl_4`,
        level: 'degerlendirme',
        question: `"${topicName}" konusuyla ilgili tek boyutlu bir yargıyı eleştirel bakış açısıyla inceleyip farklı kanıtlarla yeniden değerlendiriniz.`,
        solution: 'Yargının güçlü ve eksik yönleri gerekçelendirilmeli, çok boyutlu ve kanıta dayalı bir sonuca ulaşılmalıdır.',
      },
    ],
  };
}

/**
 * Always returns a complete, rich, non-empty study + practice question pack
 * for any (category, subject, topicName) combination in PUSULA_ALL_CURRICULUMS.
 */
export function getTopicStudyPack(
  category: string,
  subject: string,
  topicName: string
): PusulaTopicStudyPack {
  const normTopic = normalizeTopicKey(topicName);
  const normSub = normalizeTopicKey(subject);

  for (const entry of CURATED_ENTRIES) {
    if (entry.match(normTopic, normSub)) {
      return entry.pack;
    }
  }

  return buildStructuredTopicPack(category, subject, topicName);
}
