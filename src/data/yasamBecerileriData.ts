// ============================================================================
// ARİF — 5–8. SINIF YAŞAM BECERİLERİ VE AİLE DESTEK MODÜLÜ
// Kaynak Uyarlama: MEB Ortaokul Yaşam Becerileri Etkinlik Kitabı (2024)
// Not: Yüzdelik başarı puanı, tanı veya öğrenci sıralaması kesinlikle üretilmez.
// ============================================================================

export type YasamCategoryId =
  | 'aile_hayatim'
  | 'kisisel_bakim'
  | 'iletisim_sosyal'
  | 'surdurulebilir_yasam'
  | 'yaraticilik_girisimcilik';

export type YasamEvaluatorRole = 'parent' | 'advisor';

export type ObservationStatusId =
  | 'bagimsiz'
  | 'hatirlatmayla'
  | 'birlikte'
  | 'henuz_yapamiyor'
  | 'gozlemlemedim';

export type StudentDailyCheckStatus = 'yaptim' | 'destekle_yaptim' | 'yapamadim';

export type TaskRecommendationType =
  | 'surdurme'
  | 'kisa_tekrar'
  | 'rehberli'
  | 'kucuk_adim_baslangic'
  | 'once_gozlem';

export interface YasamCategoryDef {
  id: YasamCategoryId;
  title: string;
  shortTitle: string;
  description: string;
  evaluatorRole: YasamEvaluatorRole;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  dotClass: string;
}

export interface YasamCompetencyDef {
  id: string;
  categoryId: YasamCategoryId;
  orderNo: number;
  title: string;
  summary: string;
  durationMinutes: string; // "5–10 dk" or "10–15 dk"
  safetyNote?: string; // Mandatory for knife/stove/iron/electricity/chemicals/online sharing
  safetyCategory?: 'mutfak_ocak_bicak' | 'utu_elektrik' | 'kimyasal_hijyen' | 'cevrimici_guvenlik' | 'kesici_alet';
  microSteps: {
    surdurme: string[];
    kisa_tekrar: string[];
    rehberli: string[];
    kucuk_adim_baslangic: string[];
    once_gozlem: string[];
  };
}

export interface ObservationHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  status: ObservationStatusId;
  parentNote?: string;
  studentView?: string;
  recordedBy?: string;
  recordedByRole?: YasamEvaluatorRole;
  recordedAt: string;
}

export interface CompetencyObservationRecord {
  competencyId: string;
  currentStatus: ObservationStatusId;
  observationDate: string; // YYYY-MM-DD
  parentNote: string;
  studentView: string;
  history: ObservationHistoryEntry[];
  updatedAt: string;
}

export interface YasamActiveGoal {
  id: string;
  competencyId: string;
  categoryId: YasamCategoryId;
  competencyTitle: string;
  sourceStatus: ObservationStatusId;
  recommendationType: TaskRecommendationType;
  recommendationLabel: string;
  taskTitle: string;
  durationMinutes: string;
  steps: string[];
  safetyNote?: string;
  assignedDate: string; // YYYY-MM-DD
  reviewReminderDate: string; // YYYY-MM-DD (+7 days)
  assignedByRole?: YasamEvaluatorRole;
  parentNote?: string;
  parentApprovedAt?: string;
  parentApprovalNote?: string;
  completedAt?: string;
  status: 'active' | 'completed';
}

export interface StudentDailyCheckIn {
  date: string; // YYYY-MM-DD
  status: StudentDailyCheckStatus;
  feedback?: string;
  updatedAt: string;
}

export interface YasamStudentRecord {
  studentKey: string;
  studentName: string;
  className: string;
  studentId?: string;
  observations: Record<string, CompetencyObservationRecord>;
  activeGoals: YasamActiveGoal[]; // Strictly max 3 active goals
  completedGoals: YasamActiveGoal[];
  /** Stored separately from activeGoals so student daily check-ins never conflict with parent/teacher edits */
  studentCheckIns: Record<string, Record<string, StudentDailyCheckIn>>; // goalId -> YYYY-MM-DD -> check-in
  updatedAt?: string;
}

export const MAX_ACTIVE_YASAM_GOALS = 3;

export const YASAM_CATEGORY_EVALUATOR_ROLE: Record<YasamCategoryId, YasamEvaluatorRole> = {
  aile_hayatim: 'parent',
  kisisel_bakim: 'parent',
  iletisim_sosyal: 'advisor',
  surdurulebilir_yasam: 'advisor',
  yaraticilik_girisimcilik: 'advisor'
};

export const YASAM_CATEGORIES: YasamCategoryDef[] = [
  {
    id: 'aile_hayatim',
    title: 'Aile Hayatım',
    shortTitle: 'Aile Hayatım (6)',
    description: 'Ev içi düzen, zaman planlama, aile iş bölümü, okul eşyası ve kaynak/harcama bilinci.',
    evaluatorRole: 'parent',
    accentBg: 'bg-blue-50',
    accentText: 'text-blue-900',
    accentBorder: 'border-blue-200',
    dotClass: 'bg-blue-600'
  },
  {
    id: 'kisisel_bakim',
    title: 'Kişisel Bakım ve Hijyen',
    shortTitle: 'Kişisel Bakım (6)',
    description: 'Günlük öz bakım rutinleri, el ve diş hijyeni, eşya koruma ve düzenli uyku hazırlığı.',
    evaluatorRole: 'parent',
    accentBg: 'bg-teal-50',
    accentText: 'text-teal-900',
    accentBorder: 'border-teal-200',
    dotClass: 'bg-teal-600'
  },
  {
    id: 'iletisim_sosyal',
    title: 'İletişim ve Sosyal Beceriler',
    shortTitle: 'İletişim & Sosyal (6)',
    description: 'Aktif dinleme, sağlıklı ifade, çatışma çözümü, empati, güvenli dijital iletişim ve hedef takibi.',
    evaluatorRole: 'advisor',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-900',
    accentBorder: 'border-indigo-200',
    dotClass: 'bg-indigo-600'
  },
  {
    id: 'surdurulebilir_yasam',
    title: 'Sürdürülebilir Yaşam',
    shortTitle: 'Sürdürülebilir Yaşam (5)',
    description: 'Atık ayrıştırma, su tasarrufu, gıda israfını azaltma, doğa gözlemi ve bilinçli tüketim.',
    evaluatorRole: 'advisor',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-900',
    accentBorder: 'border-emerald-200',
    dotClass: 'bg-emerald-600'
  },
  {
    id: 'yaraticilik_girisimcilik',
    title: 'Yaratıcılık ve Girişimcilik',
    shortTitle: 'Yaratıcılık & Girişimcilik (5)',
    description: 'Alternatif çözüm üretme, proje planlama, iş birliği, bütçe düşünme ve fikir sunma.',
    evaluatorRole: 'advisor',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-900',
    accentBorder: 'border-amber-200',
    dotClass: 'bg-amber-600'
  }
];

export const OBSERVATION_STATUS_META: Record<
  ObservationStatusId,
  {
    id: ObservationStatusId;
    label: string;
    shortLabel: string;
    helperText: string;
    recommendationType: TaskRecommendationType;
    recommendationLabel: string;
    recommendationSummary: string;
    badgeClass: string;
    activeBtnClass: string;
  }
> = {
  bagimsiz: {
    id: 'bagimsiz',
    label: 'Bağımsız yapıyor',
    shortLabel: 'Bağımsız',
    helperText: 'Hatırlatma gerekmeden kendi başına sürdürüyor.',
    recommendationType: 'surdurme',
    recommendationLabel: 'Sürdürme Önerisi',
    recommendationSummary: 'Kazanılmış olumlu rutini zorlamadan haftalık kısa hatırlatıcılarla koruma.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
  },
  hatirlatmayla: {
    id: 'hatirlatmayla',
    label: 'Hatırlatmayla yapıyor',
    shortLabel: 'Hatırlatmayla',
    helperText: 'Küçük bir sözlü veya görsel ipucuyla uyguluyor.',
    recommendationType: 'kisa_tekrar',
    recommendationLabel: 'Kısa Tekrar Görevi',
    recommendationSummary: '5–10 dakikalık düzenli hatırlatıcı ve kendi kendini kontrol rutini oluşturma.',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
    activeBtnClass: 'bg-sky-600 text-white border-sky-600 shadow-xs'
  },
  birlikte: {
    id: 'birlikte',
    label: 'Birlikte yapabiliyor',
    shortLabel: 'Birlikte',
    helperText: 'Yetişkin eşliğinde ve rehberliğiyle başarıyla uyguluyor.',
    recommendationType: 'rehberli',
    recommendationLabel: 'Rehberli Görev',
    recommendationSummary: 'Yetişkinle birlikte başlayıp son adımı öğrencinin tamamladığı 10–15 dakikalık pratik.',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    activeBtnClass: 'bg-amber-500 text-white border-amber-500 shadow-xs'
  },
  henuz_yapamiyor: {
    id: 'henuz_yapamiyor',
    label: 'Henüz yapamıyor',
    shortLabel: 'Henüz Başlamadı',
    helperText: 'Bu beceri henüz kazanım sürecinin başında; küçük adımlarla desteklenebilir.',
    recommendationType: 'kucuk_adim_baslangic',
    recommendationLabel: 'Küçük Adımlı Başlangıç Görevi',
    recommendationSummary: 'Tek ve çok kolay bir ilk mikro adıma bölünmüş, baskısız 5–10 dakikalık başlangıç.',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    activeBtnClass: 'bg-rose-600 text-white border-rose-600 shadow-xs'
  },
  gozlemlemedim: {
    id: 'gozlemlemedim',
    label: 'Gözlemlemedim',
    shortLabel: 'Gözlemlemedim',
    helperText: 'Gözlemlemedim eksiklik sayılmaz; önce günlük doğal akışta gözlem yapılması önerilir.',
    recommendationType: 'once_gozlem',
    recommendationLabel: 'Önce Gözlem Önerisi',
    recommendationSummary: 'Müdahale etmeden 5–10 dakikalık doğal gözlem yapıp öğrencinin mevcut yaklaşımını tanıma.',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    activeBtnClass: 'bg-slate-700 text-white border-slate-700 shadow-xs'
  }
};

export const STUDENT_DAILY_STATUS_META: Record<
  StudentDailyCheckStatus,
  {
    id: StudentDailyCheckStatus;
    label: string;
    shortLabel: string;
    badgeClass: string;
    activeBtnClass: string;
  }
> = {
  yaptim: {
    id: 'yaptim',
    label: 'Yaptım',
    shortLabel: 'Yaptım',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
  },
  destekle_yaptim: {
    id: 'destekle_yaptim',
    label: 'Destekle yaptım',
    shortLabel: 'Destekle',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    activeBtnClass: 'bg-amber-500 text-white border-amber-500 shadow-xs'
  },
  yapamadim: {
    id: 'yapamadim',
    label: 'Yapamadım',
    shortLabel: 'Yapamadım',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    activeBtnClass: 'bg-slate-700 text-white border-slate-700 shadow-xs'
  }
};

const makeSteps = (
  baseAction: string,
  smallFirstStep: string,
  guidedStep: string,
  observeCue: string
) => ({
  surdurme: [
    `Bugün ${baseAction} alışkanlığını kendi başına sürdür (5–10 dk).`,
    'Tamamladığında günlük çizelgende "Yaptım" olarak işaretle.'
  ],
  kisa_tekrar: [
    `Kendine sabit bir saat belirle ve ${baseAction} adımını kısa bir tekrarla uygula (5–10 dk).`,
    'Hatırlatıcı not veya masaüstü ipucu kullanarak yarın da tekrar et.'
  ],
  rehberli: [
    `Bir yetişkinle birlikte ${guidedStep} (10–15 dk).`,
    'Son adımı kendi başına tamamlayıp nasıl hissettiğini paylaş.'
  ],
  kucuk_adim_baslangic: [
    `Büyük hedef yerine sadece şu ilk adımla başla: ${smallFirstStep} (5–10 dk).`,
    'Zorlandığın yerde destek iste; önemli olan denemek ve devam etmektir.'
  ],
  once_gozlem: [
    `Bu hafta müdahale etmeden şu durumu gözlemle: ${observeCue} (5–10 dk).`,
    'Gözlem sonrası öğrenciyle sohbet edip uygun gözlem durumunu güncelle.'
  ]
});

export const YASAM_COMPETENCIES: YasamCompetencyDef[] = [
  // ================= 1. AİLE HAYATIM (6) =================
  {
    id: 'ah_1',
    categoryId: 'aile_hayatim',
    orderNo: 1,
    title: 'Yaşam alanını düzenler',
    summary: 'Çalışma masası, yatak ve ortak alanlarda kendi eşyalarını düzenli tutar.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'çalışma masanı ve yatağını 5 dakikada toplama',
      'yalnızca çalışma masasının üzerindeki kitap ve kalemleri yerine koy',
      'odandaki bir rafı veya çekmeceyi 10 dakikada birlikte düzenleyin',
      'öğrencinin oda veya çalışma masası kullanım alışkanlığını doğal akışında izleyin'
    )
  },
  {
    id: 'ah_2',
    categoryId: 'aile_hayatim',
    orderNo: 2,
    title: 'Zamanını planlar',
    summary: 'Ders, dinlenme, oyun ve aile zamanı arasında günlük basit bir plan yapar.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'akşamdan ertesi günün 3 temel zaman dilimini belirleme',
      'bugün sadece ödev ve dinlenme saatini bir kâğıda 2 satırla yaz',
      'haftalık basit bir akşam akışı (ders-mola-uyku) çizelgesini birlikte hazırlayın',
      'öğrencinin okul sonrası zamanı nasıl değerlendirdiğini yargılamadan gözlemleyin'
    )
  },
  {
    id: 'ah_3',
    categoryId: 'aile_hayatim',
    orderNo: 3,
    title: 'Aile iş bölümüne katılır',
    summary: 'Yaşına uygun ev içi sorumlulukları (sofra kurma, toplama vb.) paylaşır.',
    durationMinutes: '10–15 dk',
    safetyCategory: 'mutfak_ocak_bicak',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi Zorunlu): Bıçak, sıcak ocak/fırın, ütü veya elektrikli ev aletleri içeren hiçbir ev işini öğrenci tek başına yapmamalıdır; bu adımlar mutlaka yetişkin gözetiminde yürütülmelidir.',
    microSteps: makeSteps(
      'ailece belirlenen sofra hazırlama veya toplama görevini yerine getirme',
      'akşam sofrasına sadece peçete ve bardakları yerleştirerek başla',
      'yetişkin gözetiminde güvenli bir mutfak hazırlık veya ev düzenleme görevini paylaşın',
      'öğrencinin ev içi ortak işlere gönüllü katılım anlarını gözlemleyin'
    )
  },
  {
    id: 'ah_4',
    categoryId: 'aile_hayatim',
    orderNo: 4,
    title: 'Okul eşyalarını düzenler',
    summary: 'Ders programına göre çantasını akşamdan hazırlar, araç gereçlerini korur.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'ertesi günün ders programına bakıp çantanı akşamdan hazırlama',
      'yalnızca yarınki ilk 2 dersin defter ve kitaplarını çantana yerleştir',
      'ders programı ile çanta kontrol listesini 10 dakikada birlikte gözden geçirin',
      'öğrencinin okul çantasını ve kalemliğini hazırlama düzenini izleyin'
    )
  },
  {
    id: 'ah_5',
    categoryId: 'aile_hayatim',
    orderNo: 5,
    title: 'Kaynakları tasarruflu kullanır',
    summary: 'Gereksiz yanan ışıkları kapatır, elektrik, kâğıt ve ev kaynaklarını özenle kullanır.',
    durationMinutes: '5–10 dk',
    safetyCategory: 'utu_elektrik',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi Zorunlu): Elektrik prizi, kablo, ıslak elle düğmeye dokunma veya fiş çekme içeren durumlarda mutlaka yetişkin gözetimi ve elektrik güvenliği kurallarına uyulmalıdır.',
    microSteps: makeSteps(
      'odadan çıkarken ışıkları kapatma ve defter kâğıtlarını verimli kullanma',
      'bugün odandan her çıktığında yalnızca ışık anahtarını kontrol et',
      'evde enerji tasarrufu yapılabilecek 3 noktayı yetişkin eşliğinde belirleyin',
      'öğrencinin elektrik, ışık ve kırtasiye kullanım alışkanlıklarını gözlemleyin'
    )
  },
  {
    id: 'ah_6',
    categoryId: 'aile_hayatim',
    orderNo: 6,
    title: 'Harcama planı yapar',
    summary: 'İhtiyaç ve istek ayrımı yaparak harçlığını küçük hedeflere göre dengeler.',
    durationMinutes: '10–15 dk',
    microSteps: makeSteps(
      'haftalık harçlığında ihtiyaç ve birikim ayrımı yapma',
      'bu hafta almak istediğin 1 şeyi "ihtiyaç mı, istek mi?" diye not et',
      'haftalık küçük bir harçlık-birikim tablosunu birlikte oluşturun',
      'öğrencinin alışveriş veya harçlık kullanımında karar verme biçimini gözlemleyin'
    )
  },

  // ================= 2. KİŞİSEL BAKIM VE HİJYEN (6) =================
  {
    id: 'kb_1',
    categoryId: 'kisisel_bakim',
    orderNo: 7,
    title: 'Günlük bakım rutinini sürdürür',
    summary: 'Sabah-akşam yüz yıkama, saç tarama ve temiz kıyafet seçimi rutinini korur.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'sabah ve akşam temel bakım rutinini sırayla tamamlama',
      'sabah uyandığında sadece yüz yıkama ve saç tarama adımını aksatmadan yap',
      'banyo/lavabo için 3 maddelik kısa bir sabah rutin kartını birlikte hazırlayın',
      'öğrencinin sabah hazırlık sırasındaki bakım adımlarını gözlemleyin'
    )
  },
  {
    id: 'kb_2',
    categoryId: 'kisisel_bakim',
    orderNo: 8,
    title: 'El temizliğini uygular',
    summary: 'Dışarıdan gelince, yemek öncesi-sonrası ellerini sabunla en az 20 saniye yıkar.',
    durationMinutes: '5 dk',
    safetyCategory: 'kimyasal_hijyen',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi): Temizlik maddeleri, çamaşır suyu veya yoğun kimyasal dezenfektanlar öğrenci erişiminde kullanılmamalı; yalnızca güvenli sabun ve su tercih edilmelidir.',
    microSteps: makeSteps(
      'eve girişte ve yemek öncesi ellerini sabunla 20 saniye yıkama',
      'bugün akşam yemeğinden önce ellerini 20’ye kadar sayarak sabunla yıka',
      'doğru el yıkama adımlarını (parmak araları ve bilekler) birlikte uygulayın',
      'öğrencinin eve dönüşte ve yemek öncesinde el yıkama alışkanlığını gözlemleyin'
    )
  },
  {
    id: 'kb_3',
    categoryId: 'kisisel_bakim',
    orderNo: 9,
    title: 'Diş bakımını sürdürür',
    summary: 'Sabah ve yatmadan önce dişlerini düzenli ve doğru teknikle fırçalar.',
    durationMinutes: '5 dk',
    microSteps: makeSteps(
      'sabah ve gece yatmadan önce 2 dakika diş fırçalama',
      'bugün sadece gece yatmadan önce 2 dakikalık zamanlayıcı ile dişlerini fırçala',
      'akşam fırçalama saatini ailece ortak bir rutine bağlayın',
      'öğrencinin akşam yatmadan önceki diş fırçalama düzenini gözlemleyin'
    )
  },
  {
    id: 'kb_4',
    categoryId: 'kisisel_bakim',
    orderNo: 10,
    title: 'Kişisel eşyalarını korur',
    summary: 'Kıyafet, ayakkabı, gözlük veya kişisel eşyalarını temiz ve yerli yerinde tutar.',
    durationMinutes: '5–10 dk',
    safetyCategory: 'utu_elektrik',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi Zorunlu): Kıyafet bakımı kapsamında ütü, çamaşır makinesi veya deterjan/kimyasal leke çıkarıcı kullanımında mutlaka yetişkin gözetimi gereklidir.',
    microSteps: makeSteps(
      'okuldan gelince kıyafetlerini asma ve ayakkabılarını yerine koyma',
      'eve girdiğinde sadece okul kıyafetini katlayıp veya asıp yerine kaldır',
      'haftalık kıyafet hazırlama ve kirli sepeti ayrımını birlikte yapın',
      'öğrencinin kişisel eşyalarını okul dönüşü nasıl yerleştirdiğini gözlemleyin'
    )
  },
  {
    id: 'kb_5',
    categoryId: 'kisisel_bakim',
    orderNo: 11,
    title: 'Uyku hazırlığı yapar',
    summary: 'Uyku saatinden önce ekranı bırakır, sakinleşerek zamanında uyumaya hazırlanır.',
    durationMinutes: '10–15 dk',
    microSteps: makeSteps(
      'yatmadan 30 dakika önce ekranı kapatıp uyku hazırlığına geçme',
      'bugün yatmadan önce telefon/tableti odanın dışına veya belirlenen yere bırak',
      'uyku öncesi 10 dakikalık sakin kitap okuma/sohbet rutinini birlikte kurun',
      'öğrencinin akşam uyku saatine geçiş sürecini doğal akışında gözlemleyin'
    )
  },
  {
    id: 'kb_6',
    categoryId: 'kisisel_bakim',
    orderNo: 12,
    title: 'Öz bakımını takip eder',
    summary: 'Tırnak, banyo, su içme ve mevsimine uygun giyinme ihtiyacını fark eder.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'günlük su tüketimini ve hava durumuna uygun giyinmeyi kontrol etme',
      'sabah evden çıkmadan önce hava durumuna bakıp uygun kıyafetini seç',
      'haftalık öz bakım hatırlatma listesini (banyo, tırnak, su) birlikte oluşturun',
      'öğrencinin kendi fiziksel ihtiyaçlarını fark etme durumunu gözlemleyin'
    )
  },

  // ================= 3. İLETİŞİM VE SOSYAL BECERİLER (6) =================
  {
    id: 'is_1',
    categoryId: 'iletisim_sosyal',
    orderNo: 13,
    title: 'Aktif dinler',
    summary: 'Konuşan kişinin sözünü kesmeden göz teması kurarak dinler.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'aile sohbetinde karşındakinin sözünü kesmeden sonuna kadar dinleme',
      'bugün bir aile üyesini dinlerken sadece sözünü bitirmesini bekle ve başınla onayla',
      'akşam 10 dakikalık "sırayla gününü anlatma" sohbetini birlikte yapın',
      'öğrencinin aile veya arkadaş sohbetlerinde dinleme tutumunu gözlemleyin'
    )
  },
  {
    id: 'is_2',
    categoryId: 'iletisim_sosyal',
    orderNo: 14,
    title: 'Kendini ifade eder',
    summary: 'Duygu, düşünce ve ihtiyaçlarını "ben dili" kullanarak sakin ve açık anlatır.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'duygu ve isteğini "Ben ... hissediyorum, çünkü ..." cümlesiyle ifade etme',
      'bugün gün içinde hissettiğin tek bir duyguyu bir cümleyle paylaş',
      'bir örnek olay üzerinden "ben dili" cümlesi kurma pratiğini birlikte yapın',
      'öğrencinin istek veya rahatsızlıklarını nasıl dile getirdiğini gözlemleyin'
    )
  },
  {
    id: 'is_3',
    categoryId: 'iletisim_sosyal',
    orderNo: 15,
    title: 'Çatışmayı konuşarak çözer',
    summary: 'Anlaşmazlık anında öfkeyi yönetir, karşı tarafı dinleyip ortak çözüm arar.',
    durationMinutes: '10–15 dk',
    microSteps: makeSteps(
      'anlaşmazlık anında önce derin nefes alıp sakinleşerek çözüm önerme',
      'gerildiğin bir anda konuşmadan önce 5 saniye durup nefes al',
      'yaşanan küçük bir anlaşmazlıkta "ikimiz için de uygun çözüm ne olabilir?" sorusunu birlikte konuşun',
      'öğrencinin kardeş veya arkadaş anlaşmazlıklarında verdiği ilk tepkiyi gözlemleyin'
    )
  },
  {
    id: 'is_4',
    categoryId: 'iletisim_sosyal',
    orderNo: 16,
    title: 'Empati kurar',
    summary: 'Başkalarının bakış açısını ve duygularını anlamaya çalışır.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'gün içinde bir yakınanın ne hissetmiş olabileceğini düşünüp halini sorma',
      'bugün bir aile üyesine "Bugün günün nasıl geçti?" diye sor ve cevabını dinle',
      'okunan bir hikâye veya izlenen bir olayda karakterlerin duygularını birlikte konuşun',
      'öğrencinin başkalarının duygularını fark etme anlarını gözlemleyin'
    )
  },
  {
    id: 'is_5',
    categoryId: 'iletisim_sosyal',
    orderNo: 17,
    title: 'Dijital iletişimde dikkatli davranır',
    summary: 'Çevrimiçi ortamlarda nazik dil kullanır, kişisel bilgilerini ve gizliliğini korur.',
    durationMinutes: '10–15 dk',
    safetyCategory: 'cevrimici_guvenlik',
    safetyNote:
      'Güvenlik Notu (Çevrimiçi Paylaşım & Yetişkin Gözetimi): Kişisel bilgi, konum, okul adı veya fotoğraf paylaşımı yapılmamalı; dijital mesajlaşma ve platform kullanımı mutlaka yetişkin rehberliği ve gözetiminde olmalıdır.',
    microSteps: makeSteps(
      'mesaj yazarken saygılı dil kullanma ve kişisel bilgi paylaşmama kuralını uygulama',
      'herhangi bir mesaj göndermeden önce "Bunu yüz yüze söyler miydim?" diye 5 saniye düşün',
      'ailece güvenli internet ve gizlilik kurallarını (şifre, paylaşım sınırı) 10 dakikada gözden geçirin',
      'öğrencinin dijital iletişim ve ekran kullanım alışkanlıklarını rehberlikle gözlemleyin'
    )
  },
  {
    id: 'is_6',
    categoryId: 'iletisim_sosyal',
    orderNo: 18,
    title: 'Hedef koyar ve izler',
    summary: 'Kısa vadeli ulaşılabilir bir hedef seçer ve haftalık ilerleyişini takip eder.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'haftalık küçük hedefini yazıp her akşam 1 dakikalık kontrol yapma',
      'bu hafta için ulaşılabilir tek bir küçük hedefi bir cümleyle yaz',
      'hafta ortasında hedefinde nelerin iyi gittiğini 5 dakika birlikte değerlendirin',
      'öğrencinin kendi belirlediği bir uğraşı ne kadar süre takip ettiğini gözlemleyin'
    )
  },

  // ================= 4. SÜRDÜRÜLEBİLİR YAŞAM (5) =================
  {
    id: 'sy_1',
    categoryId: 'surdurulebilir_yasam',
    orderNo: 19,
    title: 'Atıkları ayrıştırır',
    summary: 'Kâğıt, plastik ve geri dönüştürülebilir atıkları ayrı toplamaya özen gösterir.',
    durationMinutes: '5–10 dk',
    safetyCategory: 'kesici_alet',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi): Kırık cam, keskin metal konserve kapağı, atık pil veya kimyasal temizlik ambalajları öğrenci tarafından tek başına tutulmamalı; yetişkin gözetiminde ayrıştırılmalıdır.',
    microSteps: makeSteps(
      'evde kâğıt ve plastik ambalajları ayrı kutuda toplama',
      'bugün sadece kullandığın kâğıt atıkları ayrı bir poşet/kutuda topla',
      'evde güvenli bir geri dönüşüm köşesini (kâğıt-plastik) birlikte düzenleyin',
      'öğrencinin evde atık ve geri dönüşüm konusundaki farkındalığını gözlemleyin'
    )
  },
  {
    id: 'sy_2',
    categoryId: 'surdurulebilir_yasam',
    orderNo: 20,
    title: 'Su tasarrufuna dikkat eder',
    summary: 'Diş fırçalarken ve el yıkarken musluğu gereksiz açık bırakmaz.',
    durationMinutes: '5 dk',
    microSteps: makeSteps(
      'el yıkama ve diş fırçalama sırasında musluğu kapalı tutma',
      'bugün dişini fırçalarken köpükleme aşamasında musluğu kapat',
      'evde su tasarrufu yapılabilecek 2 günlük alışkanlığı birlikte belirleyin',
      'öğrencinin lavabo ve banyo kullanımında su farkındalığını gözlemleyin'
    )
  },
  {
    id: 'sy_3',
    categoryId: 'surdurulebilir_yasam',
    orderNo: 21,
    title: 'Gıda israfını azaltır',
    summary: 'Tabağına yiyebileceği kadar yemek alır, artan yiyeceklerin değerlendirilmesine katkı sunar.',
    durationMinutes: '5–10 dk',
    safetyCategory: 'mutfak_ocak_bicak',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi Zorunlu): Mutfakta bıçak, rende, sıcak ocak/tencere veya fırın kullanımı gerektiren yiyecek hazırlama adımları mutlaka yetişkin gözetiminde yapılmalıdır.',
    microSteps: makeSteps(
      'tabağına yiyebileceğin kadar yemek alma ve beslenme çantanı bitirme',
      'bugün akşam yemeğinde önce az porsiyon alıp bitirince ekleme yap',
      'bayat ekmek veya artan gıdayı değerlendirme fikrini yetişkin gözetiminde mutfakta uygulayın',
      'öğrencinin yemek porsiyonu seçimi ve gıda özenini gözlemleyin'
    )
  },
  {
    id: 'sy_4',
    categoryId: 'surdurulebilir_yasam',
    orderNo: 22,
    title: 'Doğayı gözlemler',
    summary: 'Bitki, mevsim değişimi, hava durumu ve çevresindeki canlıları merakla gözlemler.',
    durationMinutes: '10–15 dk',
    microSteps: makeSteps(
      'evdeki bir bitkiyi sulama veya pencereden/bahçeden doğayı 10 dk gözlemleme',
      'bugün yürürken veya pencereden gördüğün 1 ağaç ya da kuşu 3 dakika dikkatle incele',
      'kısa bir aile yürüyüşünde mevsimin 3 işaretini birlikte keşfedin',
      'öğrencinin doğaya, bitkilere ve canlılara gösterdiği ilgiyi gözlemleyin'
    )
  },
  {
    id: 'sy_5',
    categoryId: 'surdurulebilir_yasam',
    orderNo: 23,
    title: 'Tüketimi sorgular',
    summary: 'Yeni bir ürün almadan önce gerçekten gerekli olup olmadığını ve kalıcılığını düşünür.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'alışveriş öncesi "Gerçekten ihtiyacım var mı?" sorusunu sorma',
      'bugün reklamda görüp beğendiğin 1 ürün için 24 saat bekleme kuralı uygula',
      'market alışveriş listesini ihtiyaç önceliğine göre birlikte hazırlayın',
      'öğrencinin alışveriş isteklerini değerlendirme biçimini gözlemleyin'
    )
  },

  // ================= 5. YARATICILIK VE GİRİŞİMCİLİK (5) =================
  {
    id: 'yg_1',
    categoryId: 'yaraticilik_girisimcilik',
    orderNo: 24,
    title: 'Farklı çözüm üretir',
    summary: 'Karşılaştığı günlük bir soruna tek yol yerine en az iki farklı çözüm önerir.',
    durationMinutes: '5–10 dk',
    microSteps: makeSteps(
      'günlük bir sorun çıktığında en az 2 alternatif çözüm fikri üretme',
      'bugün karşılaştığın küçük bir aksaklık için "Başka nasıl çözebilirim?" diye 2 fikir yaz',
      'evde düzen veya zamanla ilgili bir konuya ailece 3 farklı çözüm üretin',
      'öğrencinin bir zorlukla karşılaştığında alternatif arama alışkanlığını gözlemleyin'
    )
  },
  {
    id: 'yg_2',
    categoryId: 'yaraticilik_girisimcilik',
    orderNo: 25,
    title: 'Proje planlar',
    summary: 'Küçük bir etkinlik veya ödev projesini başlangıç, malzeme ve adım sırasıyla planlar.',
    durationMinutes: '10–15 dk',
    safetyCategory: 'kesici_alet',
    safetyNote:
      'Güvenlik Notu (Yetişkin Gözetimi Zorunlu): Maket bıçağı, makas, sıcak silikon tabancası, elektrik devresi veya kesici/delici el aleti kullanılan proje adımları mutlaka yetişkin gözetiminde yapılmalıdır.',
    microSteps: makeSteps(
      'bir ödev veya hobi çalışmasını 3 kısa adıma bölerek planlama',
      'seçtiğin küçük bir fikir için sadece gerekli 3 malzemeyi listele',
      'hafta sonu yapılacak mini bir ev/okul projesinin planını 15 dakikada birlikte çizin',
      'öğrencinin bir çalışmaya başlarken planlama yapma alışkanlığını gözlemleyin'
    )
  },
  {
    id: 'yg_3',
    categoryId: 'yaraticilik_girisimcilik',
    orderNo: 26,
    title: 'İş birliği yapar',
    summary: 'Grup veya aile çalışmalarında görev paylaşır, ortak hedefe katkı sağlar.',
    durationMinutes: '10–15 dk',
    microSteps: makeSteps(
      'aile veya arkadaş grubunda görev paylaşımı yaparak ortak işi tamamlama',
      'bugün bir ortak çalışmada kendi üzerine düşen tek bir bölümü gönüllü üstlen',
      'evde küçük bir ortak etkinliği (oyun, yemek masası, kitaplık) görev bölüşerek tamamlayın',
      'öğrencinin grup içinde görev paylaşma ve yardımlaşma davranışını gözlemleyin'
    )
  },
  {
    id: 'yg_4',
    categoryId: 'yaraticilik_girisimcilik',
    orderNo: 27,
    title: 'Bütçe düşünür',
    summary: 'Bir etkinlik veya alım için basit maliyet hesabı yapar ve kaynakları karşılaştırır.',
    durationMinutes: '10–15 dk',
    microSteps: makeSteps(
      'küçük bir etkinlik veya ihtiyaç için tahmini maliyet listesi çıkarma',
      'bir kırtasiye veya atıştırmalık alımında iki seçeneğin fiyatını karşılaştır',
      'haftalık küçük bir ev veya hobi bütçesi örneğini 10 dakikada birlikte inceleyin',
      'öğrencinin fiyat, maliyet ve kaynak karşılaştırma farkındalığını gözlemleyin'
    )
  },
  {
    id: 'yg_5',
    categoryId: 'yaraticilik_girisimcilik',
    orderNo: 28,
    title: 'Fikrini sunar',
    summary: 'Hazırladığı düşünce veya çalışmayı anlaşılır ve özgüvenli biçimde paylaşır.',
    durationMinutes: '5–10 dk',
    safetyCategory: 'cevrimici_guvenlik',
    safetyNote:
      'Güvenlik Notu (Çevrimiçi Paylaşım & Yetişkin Gözetimi): Öğrencinin hazırladığı sunum, video veya görseller çevrimiçi platformlarda paylaşılmadan önce mutlaka yetişkin onayı alınmalı ve kişisel bilgiler gizli tutulmalıdır.',
    microSteps: makeSteps(
      'sevdiğin bir konuyu veya çalışmanı 2 dakikada aileye anlaşılır biçimde sunma',
      'bugün öğrendiğin ilginç bir bilgiyi 3 cümleyle akşam sofrasında anlat',
      'kısa bir sunum veya kitap tanıtımı provasını 10 dakikada birlikte yapın',
      'öğrencinin fikrini topluluk veya aile önünde paylaşma rahatlığını gözlemleyin'
    )
  }
];

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(baseIso: string, days: number): string {
  const parts = baseIso.split('-').map(Number);
  const d =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatShortTrDate(iso?: string): string {
  if (!iso) return '—';
  try {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return iso;
  }
}

/**
 * Checks whether the competency has earned the "Pekiştirildi" badge:
 * Last 2 recorded observations are both "bagimsiz" ("Bağımsız yapıyor").
 */
export function isCompetencyPekistirildi(obs?: CompetencyObservationRecord): boolean {
  if (!obs || !Array.isArray(obs.history) || obs.history.length < 2) return false;
  const lastTwo = obs.history.slice(-2);
  return lastTwo[0].status === 'bagimsiz' && lastTwo[1].status === 'bagimsiz';
}

export function getYasamCategoryEvaluatorRole(categoryId: YasamCategoryId): YasamEvaluatorRole {
  return YASAM_CATEGORY_EVALUATOR_ROLE[categoryId] || 'advisor';
}

export function getYasamCompetencyEvaluatorRole(
  competencyId: string,
  customCompetencies?: Array<{ id: string; categoryId: YasamCategoryId }>
): YasamEvaluatorRole {
  const builtin = YASAM_COMPETENCIES.find((c) => c.id === competencyId);
  if (builtin) return getYasamCategoryEvaluatorRole(builtin.categoryId);
  const custom = (customCompetencies || []).find((c) => c.id === competencyId);
  if (custom) return getYasamCategoryEvaluatorRole(custom.categoryId);
  if (competencyId.startsWith('ah_') || competencyId.startsWith('kb_')) return 'parent';
  return 'advisor';
}

export function canRoleEvaluateYasamCategory(
  role: YasamEvaluatorRole,
  categoryId: YasamCategoryId
): boolean {
  return getYasamCategoryEvaluatorRole(categoryId) === role;
}

export function getYasamEvaluatorRoleLabel(role: YasamEvaluatorRole): string {
  return role === 'parent'
    ? 'Veli Değerlendirmesi'
    : 'Şube Rehber Öğretmeni Değerlendirmesi';
}

export function getYasamGoalSourceRole(
  goal: Pick<YasamActiveGoal, 'categoryId' | 'assignedByRole'>
): YasamEvaluatorRole {
  if (goal.assignedByRole === 'parent' || goal.assignedByRole === 'advisor') {
    return goal.assignedByRole;
  }
  return getYasamCategoryEvaluatorRole(goal.categoryId);
}

export function getYasamGoalSourceLabel(
  goal: Pick<YasamActiveGoal, 'categoryId' | 'assignedByRole'>
): string {
  return getYasamGoalSourceRole(goal) === 'parent'
    ? 'Veli Görevi'
    : 'Şube Rehber Öğretmeni Görevi';
}

/**
 * Merges incoming observation edits strictly scoped to `editorRole` so Parent saves
 * can never overwrite Class Advisor categories and Class Advisor saves can never overwrite Parent categories.
 */
export function mergeYasamObservationsByRole(
  existingObservations: Record<string, CompetencyObservationRecord> | undefined,
  incomingObservations: Record<string, CompetencyObservationRecord> | undefined,
  editorRole: YasamEvaluatorRole,
  customCompetencies?: Array<{ id: string; categoryId: YasamCategoryId }>
): Record<string, CompetencyObservationRecord> {
  const merged: Record<string, CompetencyObservationRecord> = {
    ...(existingObservations || {})
  };
  Object.entries(incomingObservations || {}).forEach(([compId, obs]) => {
    const ownerRole = getYasamCompetencyEvaluatorRole(compId, customCompetencies);
    if (ownerRole === editorRole) {
      merged[compId] = obs;
    } else if (!merged[compId]) {
      // Preserve untouched record if existing cache didn't have it yet
      merged[compId] = obs;
    }
  });
  return merged;
}

/**
 * Generates an automatic 5–15 min micro-task from a competency and its observation status.
 * Includes 7-day re-observation reminder and mandatory safety note when applicable.
 */
export function generateMicroGoalFromObservation(
  competency: YasamCompetencyDef,
  status: ObservationStatusId,
  assignedDate: string = getTodayIsoDate(),
  parentNote?: string,
  reviewReminderDays: number = 7
): YasamActiveGoal {
  const statusMeta = OBSERVATION_STATUS_META[status];
  const recType = statusMeta.recommendationType;
  const steps = competency.microSteps[recType] || competency.microSteps.kisa_tekrar;
  const safeDays = Number.isFinite(reviewReminderDays) && reviewReminderDays >= 1 ? Math.round(reviewReminderDays) : 7;

  const titlePrefixMap: Record<TaskRecommendationType, string> = {
    surdurme: 'Sürdürme Rutini',
    kisa_tekrar: 'Kısa Tekrar',
    rehberli: 'Birlikte Uygulama',
    kucuk_adim_baslangic: 'İlk Küçük Adım',
    once_gozlem: 'Doğal Gözlem'
  };

  return {
    id: `goal_${competency.id}_${Date.now()}`,
    competencyId: competency.id,
    categoryId: competency.categoryId,
    competencyTitle: competency.title,
    sourceStatus: status,
    recommendationType: recType,
    recommendationLabel: statusMeta.recommendationLabel,
    taskTitle: `${titlePrefixMap[recType]}: ${competency.title}`,
    durationMinutes: competency.durationMinutes,
    steps,
    safetyNote: competency.safetyNote,
    assignedDate,
    reviewReminderDate: addDaysIsoDate(assignedDate, safeDays),
    assignedByRole: getYasamCategoryEvaluatorRole(competency.categoryId),
    parentNote: parentNote?.trim() || '',
    status: 'active'
  };
}

export function isReviewReminderDue(reviewReminderDate: string, todayIso: string = getTodayIsoDate()): boolean {
  if (!reviewReminderDate) return false;
  return todayIso >= reviewReminderDate;
}

export function getLast7DaysList(): { dateStr: string; dayShort: string; dayNum: string; isToday: boolean }[] {
  const today = getTodayIsoDate();
  const names = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const list: { dateStr: string; dayShort: string; dayNum: string; isToday: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const ds = `${y}-${m}-${day}`;
    list.push({
      dateStr: ds,
      dayShort: names[d.getDay()],
      dayNum: day,
      isToday: ds === today
    });
  }
  return list;
}
