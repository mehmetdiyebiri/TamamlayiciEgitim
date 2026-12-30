export type DataAvailabilityStatus =
  | 'measured'
  | 'not_measured'
  | 'not_applicable'
  | 'pending_data';

export type AnnualReportStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'revision_requested';

export type AnnualReportFieldKey =
  | 'mevcutDurum'
  | 'gecenYillaKarsilastirma'
  | 'yapilanCalismalar'
  | 'eldeEdilenSonuc'
  | 'karsilasilanSorunlar'
  | 'sorununMuhtemelNedeni'
  | 'gelisimIhtiyaci'
  | 'gelecekYilOnerisi';

export type AnnualReportSectionId =
  | 'sec_1_genel_durum'
  | 'sec_2_akademik'
  | 'sec_3_ogretmen_zumre'
  | 'sec_4_sosyal_kulturel'
  | 'sec_5_rehberlik'
  | 'sec_6_veli_katilim'
  | 'sec_7_fiziksel_mali'
  | 'sec_8_gzft_swot'
  | 'sec_9_kurul_kararlari'
  | 'sec_10_sorun_cozum';

export interface StructuredReportField {
  value: string;
  status: DataAvailabilityStatus;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AnnualReportSectionData {
  sectionId: AnnualReportSectionId;
  fields: Record<AnnualReportFieldKey, StructuredReportField>;
  sectionNote?: string;
  lastUpdatedBy?: string;
  lastUpdatedAt?: string;
}

export interface SchoolSpecificField {
  id: string;
  label: string;
  category: string;
  value: string;
  status: DataAvailabilityStatus;
  note?: string;
}

export type LocalGoalStatus = 'planned' | 'in_progress' | 'achieved' | 'partially_achieved';

export interface LocalDevelopmentGoal {
  id: string;
  title: string;
  indicator: string;
  baseline: string;
  baselineStatus: DataAvailabilityStatus;
  target: string;
  relatedSectionId: AnnualReportSectionId;
  responsible: string;
  status: LocalGoalStatus;
}

export interface AnnualReportVersionSnapshot {
  version: number;
  savedAt: string;
  savedBy: string;
  status: AnnualReportStatus;
  summaryNote: string;
  completedFieldCount: number;
  totalFieldCount: number;
  sectionsSnapshot?: Record<AnnualReportSectionId, AnnualReportSectionData>;
  localGoalsSnapshot?: LocalDevelopmentGoal[];
  schoolSpecificFieldsSnapshot?: SchoolSpecificField[];
}

export interface AnnualSchoolReportDoc {
  academicYear: string;
  schoolId: string;
  schoolName: string;
  schoolType: string;
  status: AnnualReportStatus;
  version: number;
  lockedForArchive?: boolean;
  sections: Record<AnnualReportSectionId, AnnualReportSectionData>;
  schoolSpecificFields: SchoolSpecificField[];
  localGoals: LocalDevelopmentGoal[];
  versionHistory: AnnualReportVersionSnapshot[];
  approvalNote?: string;
  submittedAt?: string;
  submittedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
}

export interface OkulGelisimMetaDoc {
  savedReportYears: string[];
  savedWorkPlanYears: string[];
  savedTeacherReportYears: string[];
  defaultSchoolType?: string;
  updatedAt: string;
  updatedBy?: string;
}

export type WorkProgramTaskStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'delayed'
  | 'cancelled';

export interface WorkProgramTask {
  id: string;
  month: string;
  dateRange: string;
  title: string;
  description?: string;
  relatedSectionId: AnnualReportSectionId;
  linkedGoalId?: string;
  responsibleTeacherId: string;
  responsibleTeacherName: string;
  coResponsibleNames?: string;
  status: WorkProgramTaskStatus;
  priority: 'normal' | 'high';
  completedAt?: string;
  completionNote?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface AnnualWorkProgramDoc {
  academicYear: string;
  schoolId: string;
  tasks: WorkProgramTask[];
  updatedAt: string;
  updatedBy: string;
}

export type TeacherReportType = 'bireysel' | 'zumre';
export type TeacherReportStatus = 'draft' | 'submitted' | 'approved' | 'revision_requested';

export type TeacherReportSectionKey =
  | 'mufredatGerceklesme'
  | 'akademikAnaliz'
  | 'ogrenciDestekTelafi'
  | 'sosyalProjeKatki'
  | 'veliIsBirligi'
  | 'sorunlarCozumler'
  | 'gelecekYilOnerileri';

export interface TeacherAnnualReport {
  id: string;
  academicYear: string;
  reportType: TeacherReportType;
  teacherId: string;
  teacherName: string;
  branch: string;
  classesTaught: string;
  status: TeacherReportStatus;
  sections: Record<TeacherReportSectionKey, StructuredReportField>;
  adminReviewNote?: string;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAnnualReportsDoc {
  academicYear: string;
  schoolId: string;
  reports: Record<string, TeacherAnnualReport>;
  updatedAt: string;
  updatedBy: string;
}

export interface ReportValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  code: 'missing_value' | 'zero_placeholder' | 'pending_data' | 'logic_gap' | 'goal_count';
  sectionId?: AnnualReportSectionId;
  fieldKey?: AnnualReportFieldKey;
  title: string;
  message: string;
}

export interface TeacherWorkloadStat {
  teacherKey: string;
  teacherName: string;
  branch?: string;
  total: number;
  completed: number;
  inProgress: number;
  planned: number;
  delayed: number;
  loadLevel: 'overloaded' | 'balanced' | 'underloaded';
  deltaFromMean: number;
}

export interface ReportProgramGapItem {
  sectionId: AnnualReportSectionId;
  sectionNumber: number;
  sectionTitle: string;
  taskCount: number;
  completedTaskCount: number;
  hasImprovementNeedInReport: boolean;
  gapReason: 'no_tasks' | 'unaddressed_need';
}

export interface WorkProgramBalanceAnalysis {
  totalTasks: number;
  completedTasks: number;
  unassignedTasks: WorkProgramTask[];
  meanTasksPerTeacher: number;
  teacherStats: TeacherWorkloadStat[];
  overloadedTeachers: TeacherWorkloadStat[];
  underloadedTeachers: TeacherWorkloadStat[];
  sectionGaps: ReportProgramGapItem[];
  unlinkedGoals: LocalDevelopmentGoal[];
}

export const MAX_LOCAL_DEVELOPMENT_GOALS = 5;
export const RECOMMENDED_MIN_LOCAL_GOALS = 3;

export const DATA_STATUS_META: Record<
  DataAvailabilityStatus,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  measured: {
    label: 'Ölçüldü / Veri Var',
    shortLabel: 'Veri Var',
    description: 'Doğrulanmış gözlem veya ölçüm verisi mevcut.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  not_measured: {
    label: 'Ölçülmedi',
    shortLabel: 'Ölçülmedi',
    description: 'Bu yıl için ölçüm yapılmadı (0 yazılmaz).',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  not_applicable: {
    label: 'Uygulanamaz',
    shortLabel: 'Uygulanamaz',
    description: 'Okul türü veya kapsam gereği geçerli değil.',
    badgeClass: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  },
  pending_data: {
    label: 'Veri Bekleniyor',
    shortLabel: 'Veri Bekleniyor',
    description: 'İlgili birimden/zümreden veri girişi bekleniyor.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export const ANNUAL_REPORT_STATUS_META: Record<
  AnnualReportStatus,
  { label: string; className: string }
> = {
  draft: { label: 'Taslak', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  pending_approval: { label: 'Onay Bekliyor', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  approved: { label: 'Onaylandı (Sürüm Korumalı)', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  revision_requested: { label: 'Revizyon İstendi', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const WORK_TASK_STATUS_META: Record<
  WorkProgramTaskStatus,
  { label: string; className: string }
> = {
  planned: { label: 'Planlandı', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  in_progress: { label: 'Devam Ediyor', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  completed: { label: 'Tamamlandı', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  delayed: { label: 'Gecikti', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  cancelled: { label: 'İptal / Ertelendi', className: 'bg-zinc-100 text-zinc-500 border-zinc-200' },
};

export const TEACHER_REPORT_STATUS_META: Record<
  TeacherReportStatus,
  { label: string; className: string }
> = {
  draft: { label: 'Taslak', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  submitted: { label: 'Yönetime Gönderildi', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  approved: { label: 'Onaylandı', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  revision_requested: { label: 'Revizyon İstendi', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const ACADEMIC_MONTHS = [
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
] as const;

export interface AnnualReportFieldDef {
  key: AnnualReportFieldKey;
  order: number;
  label: string;
  guideQuestion: string;
  placeholder: string;
}

export const ANNUAL_REPORT_8_FIELDS: AnnualReportFieldDef[] = [
  {
    key: 'mevcutDurum',
    order: 1,
    label: 'Mevcut durum',
    guideQuestion: 'Bu yılın sonunda somut verilerle okulun bulunduğu nokta nedir?',
    placeholder: 'Örn: Toplam şube, öğrenci, öğretmen sayıları veya ölçülen somut göstergeler...',
  },
  {
    key: 'gecenYillaKarsilastirma',
    order: 2,
    label: 'Geçen yılla karşılaştırma',
    guideQuestion: 'Bir önceki eğitim-öğretim yılına göre artış, azalış veya eğilim nasıldır?',
    placeholder: 'Önceki yıl verisiyle karşılaştırmalı değişimi belirtin (ilk yılsa "Ölçülmedi" seçebilirsiniz)...',
  },
  {
    key: 'yapilanCalismalar',
    order: 3,
    label: 'Yapılan çalışmalar',
    guideQuestion: 'Yıl boyunca planlanan ve gerçekleştirilen temel faaliyetler nelerdir?',
    placeholder: 'Uygulanan projeler, toplantılar, iyileştirme adımları ve tarihleri...',
  },
  {
    key: 'eldeEdilenSonuc',
    order: 4,
    label: 'Elde edilen sonuç',
    guideQuestion: 'Yapılan çalışmaların ölçülebilir veya gözlenebilir çıktıları neler oldu?',
    placeholder: 'Başarı oranı, katılım düzeyi, somut kazanımlar veya gözlenen davranış değişimi...',
  },
  {
    key: 'karsilasilanSorunlar',
    order: 5,
    label: 'Karşılaşılan sorunlar',
    guideQuestion: 'Süreç boyunca hangi aksaklıklar, engeller veya eksiklikler yaşandı?',
    placeholder: 'Uygulamada zorlanılan noktalar, kaynak/zaman kısıtları veya katılım sorunları...',
  },
  {
    key: 'sorununMuhtemelNedeni',
    order: 6,
    label: 'Sorunun muhtemel nedeni',
    guideQuestion: 'Yaşanan sorunların kök nedenleri (planlama, iletişim, altyapı vb.) nelerdir?',
    placeholder: 'Belirtiler yerine kök neden analizi (takvim çakışması, ön hazırlık eksikliği vb.)...',
  },
  {
    key: 'gelisimIhtiyaci',
    order: 7,
    label: 'Gelişim ihtiyacı',
    guideQuestion: 'Kurumun bir üst seviyeye geçmesi için hangi alanlar güçlendirilmelidir?',
    placeholder: 'Hizmet içi eğitim, materyal, koordinasyon veya süreç standardizasyonu ihtiyaçları...',
  },
  {
    key: 'gelecekYilOnerisi',
    order: 8,
    label: 'Gelecek yıl önerisi',
    guideQuestion: 'Yeni eğitim-öğretim yılı çalışma programına hangi somut adımlar eklenmelidir?',
    placeholder: 'Eylül başı çalışma programına alınacak uygulanabilir eylem önerileri...',
  },
];

export interface AnnualReportSectionDef {
  id: AnnualReportSectionId;
  number: number;
  title: string;
  shortTitle: string;
  ownerHint: string;
  guidanceTips: string[];
}

export const ANNUAL_REPORT_10_SECTIONS: AnnualReportSectionDef[] = [
  {
    id: 'sec_1_genel_durum',
    number: 1,
    title: 'Okulun genel durumu ve öğrenci profili',
    shortTitle: 'Genel Durum & Profil',
    ownerHint: 'Okul Müdürü / Müdür Yardımcısı',
    guidanceTips: [
      'Şube sayısı, sınıf mevcutları, nakil gelen/giden hareketliliği ve devam-devamsızlık özetini belirtin.',
      'Özel eğitim (BEP), taşımalı, burslu veya hafızlık/proje grubu öğrenci dağılımını ekleyin.',
    ],
  },
  {
    id: 'sec_2_akademik',
    number: 2,
    title: 'Akademik başarı ve gelişim verileri',
    shortTitle: 'Akademik Başarı',
    ownerHint: 'İdare / Ölçme-Değerlendirme',
    guidanceTips: [
      'Sınıf düzeylerine göre yıl sonu başarı, deneme sınavı eğilimi, okuma-anlama ve LGS/YKS sonuçlarını özetleyin.',
      'Ölçüm yapılmayan ders/düzey için kesinlikle 0 yazmayın; "Ölçülmedi" veya "Veri Bekleniyor" seçin.',
    ],
  },
  {
    id: 'sec_3_ogretmen_zumre',
    number: 3,
    title: 'Öğretmen ve zümre raporları',
    shortTitle: 'Öğretmen & Zümre',
    ownerHint: 'Zümre Başkanları / Müdür Yrd.',
    guidanceTips: [
      'Branş bazlı müfredat yetişme durumu, ortak sınav değerlendirmeleri ve zümre içi iş birliğini özetleyin.',
      'Öğretmen / Zümre Raporları sekmesindeki onaylı raporları tek tıkla bu başlığa özetleyebilirsiniz.',
    ],
  },
  {
    id: 'sec_4_sosyal_kulturel',
    number: 4,
    title: 'Sosyal/kültürel/sportif faaliyetler',
    shortTitle: 'Sosyal & Sportif',
    ownerHint: 'Kulüp Danışmanları',
    guidanceTips: [
      'Sosyal kulüp etkinlikleri, yarışmalar, geziler, değerler eğitimi faaliyetleri ve öğrenci katılım oranlarını yazın.',
      'Derece veya ürün ortaya çıkan faaliyetleri gelecek yıl kurumsal hafızaya aktarılacak şekilde kaydedin.',
    ],
  },
  {
    id: 'sec_5_rehberlik',
    number: 5,
    title: 'Rehberlik ve öğrenci gelişimi',
    shortTitle: 'Rehberlik & Gelişim',
    ownerHint: 'PDR / Rehberlik Servisi',
    guidanceTips: [
      'Bireysel/grup görüşmeleri, risk haritası takibi, BEP uygulamaları ve değer/davranış gelişimini özetleyin.',
      'Gizlilik gereği öğrenci adı yazmadan toplu eğilim ve müdahale sonuçlarını paylaşın.',
    ],
  },
  {
    id: 'sec_6_veli_katilim',
    number: 6,
    title: 'Veli katılımı ve memnuniyet',
    shortTitle: 'Veli Katılımı',
    ownerHint: 'Şube Rehber Öğretmenleri',
    guidanceTips: [
      'Veli toplantısı katılım oranları, bireysel veli görüşmeleri, okul-aile birliği çalışmaları ve anket geri bildirimlerini aktarın.',
      'Memnuniyet anketi uygulanmadıysa 0 yerine "Ölçülmedi" olarak işaretleyin.',
    ],
  },
  {
    id: 'sec_7_fiziksel_mali',
    number: 7,
    title: 'Fiziksel imkânlar ve mali durum',
    shortTitle: 'Fiziksel & Mali',
    ownerHint: 'Okul Müdürü / OAB',
    guidanceTips: [
      'Derslik, kütüphane, laboratuvar, spor alanı, bilişim altyapısı bakım/onarım durumu ve bütçe önceliklerini belirtin.',
      'Gelecek yıl acil yatırım veya donanım ihtiyacını öncelik sırasıyla yazın.',
    ],
  },
  {
    id: 'sec_8_gzft_swot',
    number: 8,
    title: 'GZFT (SWOT) analizleri',
    shortTitle: 'GZFT (SWOT)',
    ownerHint: 'Okul Gelişim Ekibi',
    guidanceTips: [
      'Mevcut durum alanında Güçlü ve Zayıf yönleri; sorunlar/öneriler alanlarında Fırsatlar ve Tehditleri somutlaştırın.',
      'Öğretmenler kurulu ve veli geri bildirimlerinden çıkan ortak tespitleri yansıtın.',
    ],
  },
  {
    id: 'sec_9_kurul_kararlari',
    number: 9,
    title: 'Kurul kararları ve uygulama sonuçları',
    shortTitle: 'Kurul Kararları',
    ownerHint: 'İdare / Kurul Yazmanı',
    guidanceTips: [
      'Öğretmenler Kurulu, Şube Öğretmenler Kurulu (ŞÖK) ve Zümre kararlarının yıl içi uygulanma durumunu özetleyin.',
      'Uygulanamayan kararların nedenlerini ve yeni yıla devreden aksiyonları netleştirin.',
    ],
  },
  {
    id: 'sec_10_sorun_cozum',
    number: 10,
    title: 'Karşılaşılan sorunlar ve çözüm deneyimleri',
    shortTitle: 'Sorun & Çözüm Hafızası',
    ownerHint: 'Tüm Yönetim & Kurullar',
    guidanceTips: [
      'Yıl içinde işe yarayan pratik çözümleri, kriz yönetimi deneyimlerini ve "tekrar yapılmamalı / mutlaka sürdürülmeli" derslerini kaydedin.',
      'Bu bölüm yeni yöneticiler ve yeni gelen öğretmenler için kurumsal hafızanın çekirdeğidir.',
    ],
  },
];

export interface TeacherReportSectionDef {
  key: TeacherReportSectionKey;
  order: number;
  label: string;
  guideHint: string;
  placeholder: string;
}

export const TEACHER_REPORT_SECTIONS: TeacherReportSectionDef[] = [
  {
    key: 'mufredatGerceklesme',
    order: 1,
    label: 'Öğretim Programı ve Müfredat Gerçekleşme Durumu',
    guideHint: 'Yıllık planın kazanım bazlı tamamlanma düzeyi, ek çalışma veya hızlandırma yapılan konular.',
    placeholder: 'Kazanımların tamamlanma durumu, planlanan-gerçekleşen uyumu...',
  },
  {
    key: 'akademikAnaliz',
    order: 2,
    label: 'Akademik Başarı, Ölçme-Değerlendirme ve Zümre Analizi',
    guideHint: 'Ortak sınavlar, sınıf bazlı gelişim eğilimi, zorlanılan kazanımlar (ölçüm yoksa "Ölçülmedi" seçin).',
    placeholder: 'Sınıfların kazanım bazlı başarı özeti ve ölçme değerlendirme gözlemleri...',
  },
  {
    key: 'ogrenciDestekTelafi',
    order: 3,
    label: 'Öğrenci Gelişimi, Destekleme ve Telafi Çalışmaları',
    guideHint: 'DYK, bireysel destek, BEP uyarlamaları, ödev/okuma takibi ve elde edilen ilerleme.',
    placeholder: 'Destek ihtiyacı olan öğrenciler için yürütülen çalışmalar ve sonuçları...',
  },
  {
    key: 'sosyalProjeKatki',
    order: 4,
    label: 'Sosyal, Kültürel, Sportif Faaliyetler ve Proje Katkıları',
    guideHint: 'Kulüp, yarışma, değerler eğitimi, sergi, okul içi/dışı etkinliklere katkılar.',
    placeholder: 'Yürütülen kulüp, yarışma, etkinlik ve projeler...',
  },
  {
    key: 'veliIsBirligi',
    order: 5,
    label: 'Veli İletişimi ve İş Birliği',
    guideHint: 'Veli toplantıları, bireysel görüşmeler, ev-okul koordinasyonunda gözlenen güçlü/zayıf yönler.',
    placeholder: 'Veli katılımı, iletişim kanalları ve ortak çözümler...',
  },
  {
    key: 'sorunlarCozumler',
    order: 6,
    label: 'Karşılaşılan Sorunlar, Muhtemel Nedenler ve Çözüm Deneyimleri',
    guideHint: 'Ders/zümre süreçlerinde yaşanan güçlükler, kök nedenleri ve denenen çözüm yolları.',
    placeholder: 'Yaşanan sorun, muhtemel nedeni ve uygulanan çözüm deneyimi...',
  },
  {
    key: 'gelecekYilOnerileri',
    order: 7,
    label: 'Gelecek Eğitim-Öğretim Yılı İçin Öneriler',
    guideHint: 'Materyal, zümre takvimi, ortak sınav, okul çalışma programı için somut teklifler.',
    placeholder: 'Yeni eğitim-öğretim yılı Eylül çalışma planına önerilen adımlar...',
  },
];

export const SCHOOL_TYPE_PRESET_FIELDS: Record<
  string,
  Array<{ label: string; category: string }>
> = {
  'İmam Hatip Ortaokulu': [
    { label: 'Proje / Hafızlık Sınıfı Öğrenci ve Tamamlama Durumu', category: 'İHO Özgün Alanı' },
    { label: "Kur'an-ı Kerim ve Meslek Dersleri Uygulama Yeterliliği", category: 'İHO Özgün Alanı' },
    { label: 'Değerler Eğitimi & Ramazan/Kandil Programları Katılımı', category: 'İHO Özgün Alanı' },
  ],
  'İmam Hatip Lisesi': [
    { label: 'Mesleki Uygulama (Hitabet, İmamlık, Müezzinlik) Verileri', category: 'İHL Özgün Alanı' },
    { label: 'YKS / Alan Yeterlilik ve Hafızlık Destek Durumu', category: 'İHL Özgün Alanı' },
    { label: 'Ulusal / Uluslararası Proje & Dil Programı Çıktıları', category: 'İHL Özgün Alanı' },
  ],
  'Ortaokul': [
    { label: 'LGS Hazırlık, Deneme Takibi ve Liselere Yerleşme Profili', category: 'Ortaokul Özgün Alanı' },
    { label: 'Okuma Kültürü ve Temel Matematik Beceri Gelişimi', category: 'Ortaokul Özgün Alanı' },
  ],
  'İlkokul': [
    { label: '1. Sınıf Okuma-Yazma Kazanım ve Akıcılık Takibi', category: 'İlkokul Özgün Alanı' },
    { label: 'Oyun Temelli Öğrenme ve Temel Yaşam Becerileri', category: 'İlkokul Özgün Alanı' },
  ],
  'Lise': [
    { label: 'YKS / Yükseköğretime Yerleşme ve Alan Seçim Analizi', category: 'Lise Özgün Alanı' },
    { label: 'TÜBİTAK / TEKNOFEST / Bilimsel Proje Katılımı', category: 'Lise Özgün Alanı' },
  ],
  'Özel Eğitim': [
    { label: 'BEP Hazırlama, Güncelleme ve Hedef Gerçekleşme Oranı', category: 'Özel Eğitim Alanı' },
    { label: 'Bireysel Destek Odası ve Aile Eğitim Programları', category: 'Özel Eğitim Alanı' },
  ],
  "Kur'an Kursu": [
    { label: 'Hafızlık Dönüş Hızı, Haslama ve İcazet İstatistikleri', category: 'Kurs Özgün Alanı' },
    { label: 'Mezun Hafız Takip ve Ezber Kardeşliği Süreçleri', category: 'Kurs Özgün Alanı' },
  ],
};

export const SEPTEMBER_STARTER_WORK_PLAN_TEMPLATES: Array<{
  month: string;
  dateRange: string;
  title: string;
  relatedSectionId: AnnualReportSectionId;
  priority: 'normal' | 'high';
}> = [
  {
    month: 'Eylül',
    dateRange: '1–12 Eylül',
    title: 'Sene Başı Öğretmenler Kurulu ve Zümre Planlamalarının Tamamlanması',
    relatedSectionId: 'sec_9_kurul_kararlari',
    priority: 'high',
  },
  {
    month: 'Eylül',
    dateRange: '15–26 Eylül',
    title: 'Sınıf Mevcutları, Öğrenci Profili ve BEP İhtiyaç Taramasının Güncellenmesi',
    relatedSectionId: 'sec_1_genel_durum',
    priority: 'high',
  },
  {
    month: 'Ekim',
    dateRange: '1–15 Ekim',
    title: '1. Dönem Veli Toplantılarının Yapılması ve Veli İletişim Ağının Kurulması',
    relatedSectionId: 'sec_6_veli_katilim',
    priority: 'high',
  },
  {
    month: 'Ekim',
    dateRange: '15–31 Ekim',
    title: 'Sosyal Kulüp Seçimleri ve Yıllık Etkinlik Takviminin İlanı',
    relatedSectionId: 'sec_4_sosyal_kulturel',
    priority: 'normal',
  },
  {
    month: 'Kasım',
    dateRange: '1–15 Kasım',
    title: '1. Dönem Ortak Sınav ve Akademik Başarı Ara Değerlendirme Analizi',
    relatedSectionId: 'sec_2_akademik',
    priority: 'high',
  },
  {
    month: 'Aralık',
    dateRange: '1–20 Aralık',
    title: 'Rehberlik Risk Haritası, Devamsızlık ve Öğrenci Gelişim Görüşmeleri',
    relatedSectionId: 'sec_5_rehberlik',
    priority: 'high',
  },
  {
    month: 'Ocak',
    dateRange: '10–25 Ocak',
    title: '1. Dönem Zümre Değerlendirme Raporlarının Toplanması ve İncelenmesi',
    relatedSectionId: 'sec_3_ogretmen_zumre',
    priority: 'normal',
  },
  {
    month: 'Şubat',
    dateRange: '10–28 Şubat',
    title: 'Fiziksel İmkânlar, Kütüphane/Atölye Bakım ve 2. Dönem İhtiyaç Tespiti',
    relatedSectionId: 'sec_7_fiziksel_mali',
    priority: 'normal',
  },
  {
    month: 'Nisan',
    dateRange: '15–30 Nisan',
    title: 'Okul Geneli GZFT (SWOT) Çalıştayı ve Paydaş Geri Bildirim Taraması',
    relatedSectionId: 'sec_8_gzft_swot',
    priority: 'normal',
  },
  {
    month: 'Haziran',
    dateRange: '10–26 Haziran',
    title: 'Yıl Sonu Öğretmen/Zümre Raporları ve Sorun-Çözüm Kurumsal Hafıza Kapanışı',
    relatedSectionId: 'sec_10_sorun_cozum',
    priority: 'high',
  },
];
