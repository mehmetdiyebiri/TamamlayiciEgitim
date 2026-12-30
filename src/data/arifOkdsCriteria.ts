export type OkdsAreaKey = 'A' | 'B' | 'C' | 'D' | 'E';

export type OkdsCriterionCode =
  | 'A1'
  | 'A2'
  | 'A3'
  | 'A4'
  | 'A5'
  | 'A6'
  | 'A7'
  | 'B1'
  | 'B2'
  | 'B3'
  | 'B4'
  | 'B5'
  | 'B6'
  | 'B7'
  | 'C1'
  | 'C2'
  | 'C3'
  | 'C4'
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'E1'
  | 'E2'
  | 'E3'
  | 'E4';

export type OkdsLevel = 0 | 1 | 2 | 3 | 4;

export type OkdsEvidenceStatus = 'verified' | 'missing' | 'contradictory';
export type OkdsSupportNeed = 'yes' | 'no';
export type OkdsCommissionDecision = 'approved' | 'revision' | 'review';
export type OkdsEvaluationStatus = 'draft' | 'under_review' | 'finalized' | 'appealed';

export type OkdsSpecialFlagType = 'safety_corrective_action' | 'data_security_incident';

export interface OkdsLevelDef {
  level: OkdsLevel;
  label: string;
  shortLabel: string;
  percent: number;
  description: string;
}

export const OKDS_LEVEL_RUBRIC: OkdsLevelDef[] = [
  {
    level: 0,
    label: 'Karşılanmıyor',
    shortLabel: '0 · Karşılanmıyor',
    percent: 0,
    description: 'Kriter kapsamında düzenli uygulama, kayıt veya doğrulanabilir kanıt bulunmuyor.',
  },
  {
    level: 1,
    label: 'Başlangıç',
    shortLabel: '1 · Başlangıç',
    percent: 25,
    description: 'İlk adımlar veya münferit uygulamalar mevcut; planlama ve süreklilik henüz oturmamış.',
  },
  {
    level: 2,
    label: 'Temel',
    shortLabel: '2 · Temel',
    percent: 50,
    description: 'Temel gereklilikler karşılanıyor ancak düzenli izleme ve okul geneli yaygınlık sınırlı.',
  },
  {
    level: 3,
    label: 'Düzenli / Kurumsallaşmış',
    shortLabel: '3 · Kurumsallaşmış',
    percent: 75,
    description: 'Uygulamalar planlı, kayıtlı ve okul genelinde sürdürülebilir biçimde yürütülüyor.',
  },
  {
    level: 4,
    label: 'Sistematik / Ölçülüyor ve İyileştiriliyor',
    shortLabel: '4 · Sistematik',
    percent: 100,
    description: 'Süreç veriye dayalı olarak düzenli ölçülüyor, değerlendiriliyor ve sürekli iyileştiriliyor.',
  },
];

export const OKDS_EVIDENCE_STATUS_META: Record<
  OkdsEvidenceStatus,
  { label: string; textClass: string }
> = {
  verified: { label: 'Doğrulandı', textClass: 'text-emerald-700' },
  missing: { label: 'Eksik', textClass: 'text-amber-700' },
  contradictory: { label: 'Çelişkili', textClass: 'text-rose-700' },
};

export const OKDS_DECISION_META: Record<
  OkdsCommissionDecision,
  { label: string; textClass: string }
> = {
  approved: { label: 'Onay', textClass: 'text-emerald-700' },
  revision: { label: 'Düzeltme', textClass: 'text-amber-700' },
  review: { label: 'İnceleme', textClass: 'text-rose-700' },
};

export const OKDS_EVALUATION_STATUS_META: Record<
  OkdsEvaluationStatus,
  { label: string; textClass: string }
> = {
  draft: { label: 'Taslak Değerlendirme', textClass: 'text-slate-700' },
  under_review: { label: 'Komisyon İncelemesinde', textClass: 'text-amber-700' },
  finalized: { label: 'Kesinleştirildi', textClass: 'text-emerald-700' },
  appealed: { label: 'İtiraz / Düzeltme Sürecinde', textClass: 'text-rose-700' },
};

// ---------------- 10-Step Official Verification Workflow ----------------

export type OkdsWorkflowStage =
  | 'school_draft'
  | 'school_approved'
  | 'district_review'
  | 'district_revision_requested'
  | 'district_approved'
  | 'provincial_verified'
  | 'regional_audit';

export type OkdsWorkflowRole =
  | 'okul_yonetimi'
  | 'ilce_komisyonu'
  | 'il_komisyonu'
  | 'bolge_koordinatoru';

export interface OkdsWorkflowStageMeta {
  stage: OkdsWorkflowStage;
  order: number;
  label: string;
  shortLabel: string;
  responsibleRole: OkdsWorkflowRole;
  responsibleRoleLabel: string;
  legacyStatus: OkdsEvaluationStatus;
  textClass: string;
  description: string;
}

export const OKDS_WORKFLOW_STAGES: Record<OkdsWorkflowStage, OkdsWorkflowStageMeta> = {
  school_draft: {
    stage: 'school_draft',
    order: 1,
    label: 'Okul Taslağı',
    shortLabel: 'Okul Taslağı',
    responsibleRole: 'okul_yonetimi',
    responsibleRoleLabel: 'Okul Yönetimi',
    legacyStatus: 'draft',
    textClass: 'text-slate-700',
    description: 'Okul yönetimi öz değerlendirme beyanlarını girer ve kanıt belgelerini ekler.',
  },
  school_approved: {
    stage: 'school_approved',
    order: 2,
    label: 'Okul Onayladı',
    shortLabel: 'Okul Onayladı',
    responsibleRole: 'okul_yonetimi',
    responsibleRoleLabel: 'Okul Yönetimi',
    legacyStatus: 'under_review',
    textClass: 'text-sky-700',
    description: 'Okul müdürlüğü dosya bütünlüğünü onaylayarak İlçe Değerlendirme Komisyonuna sevk eder.',
  },
  district_review: {
    stage: 'district_review',
    order: 3,
    label: 'İlçe Komisyonu İncelemede',
    shortLabel: 'İlçe İncelemede',
    responsibleRole: 'ilce_komisyonu',
    responsibleRoleLabel: 'İlçe Değerlendirme Komisyonu',
    legacyStatus: 'under_review',
    textClass: 'text-blue-700',
    description: 'İlçe komisyonu ARİF verileri ve kanıtları inceleyerek 0–4 düzeylerini ve 7 zorunlu kontrolü uygular.',
  },
  district_revision_requested: {
    stage: 'district_revision_requested',
    order: 4,
    label: 'İlçe Düzeltme İstedi',
    shortLabel: 'Düzeltme İstedi',
    responsibleRole: 'ilce_komisyonu',
    responsibleRoleLabel: 'İlçe Değerlendirme Komisyonu',
    legacyStatus: 'appealed',
    textClass: 'text-amber-700',
    description: 'Eksik kanıt, beyan çelişkisi veya itiraz nedeniyle dosya ek belge/düzeltme için açılmıştır.',
  },
  district_approved: {
    stage: 'district_approved',
    order: 5,
    label: 'İlçe Onayladı',
    shortLabel: 'İlçe Onayladı',
    responsibleRole: 'ilce_komisyonu',
    responsibleRoleLabel: 'İlçe Değerlendirme Komisyonu',
    legacyStatus: 'finalized',
    textClass: 'text-emerald-700',
    description: '7 zorunlu kontrol tamamlandı; ilçe komisyonu gerekçeli kararını kesinleştirdi ve 3 kademeli strateji üretildi.',
  },
  provincial_verified: {
    stage: 'provincial_verified',
    order: 6,
    label: 'İl Komisyonu Doğruladı',
    shortLabel: 'İl Doğruladı',
    responsibleRole: 'il_komisyonu',
    responsibleRoleLabel: 'İl Değerlendirme Komisyonu',
    legacyStatus: 'finalized',
    textClass: 'text-indigo-700',
    description: 'İl komisyonu ilçe kararını, kanıt tutarlılığını ve il desteği taleplerini doğruladı.',
  },
  regional_audit: {
    stage: 'regional_audit',
    order: 7,
    label: 'Bölge/Bakanlık Denetimi',
    shortLabel: 'Bölge/Bakanlık',
    responsibleRole: 'bolge_koordinatoru',
    responsibleRoleLabel: 'Bölge Koordinatörü / Bakanlık',
    legacyStatus: 'finalized',
    textClass: 'text-violet-700',
    description: 'Üst denetim, sürüm kalibrasyon kontrolü ve resmi kurumsal arşivleme tamamlandı.',
  },
};

export const OKDS_WORKFLOW_ROLE_LABELS: Record<OkdsWorkflowRole, string> = {
  okul_yonetimi: 'Okul Yönetimi',
  ilce_komisyonu: 'İlçe Değerlendirme Komisyonu',
  il_komisyonu: 'İl Değerlendirme Komisyonu',
  bolge_koordinatoru: 'Bölge Koordinatörü / Bakanlık Denetimi',
};

export interface OkdsVerificationStepDef {
  stepNumber: number;
  title: string;
  actorRole: OkdsWorkflowRole;
  stage: OkdsWorkflowStage;
  summary: string;
}

/** 10 Adımlı Resmi ARİF-OKDS Doğrulama Akışı */
export const OKDS_10_STEP_VERIFICATION_FLOW: OkdsVerificationStepDef[] = [
  {
    stepNumber: 1,
    title: 'Okul Öz Değerlendirme Beyanı',
    actorRole: 'okul_yonetimi',
    stage: 'school_draft',
    summary: '22 kurumsal kriter ve 4 güçlük koşulu için okul öz beyanlarının hazırlanması.',
  },
  {
    stepNumber: 2,
    title: 'ARİF Otomatik Veri & Kanıt Derleme',
    actorRole: 'okul_yonetimi',
    stage: 'school_draft',
    summary: 'Canlı ARİF/ALİM/PUSULA/RAHLE verilerinin çekilmesi ve resmi kanıt dokümanlarının eklenmesi.',
  },
  {
    stepNumber: 3,
    title: 'Okul Onayı ve İlçeye Sevk',
    actorRole: 'okul_yonetimi',
    stage: 'school_approved',
    summary: 'Okul müdürlüğünün dosya tamlığını onaylayarak ilçe komisyonuna iletmesi.',
  },
  {
    stepNumber: 4,
    title: 'İlçe Komisyonu Dosya Kabul & Kanıt İnceleme',
    actorRole: 'ilce_komisyonu',
    stage: 'district_review',
    summary: 'Komisyonun tüm kanıtları inceleyip doğrulandı/eksik/çelişkili durumunu işaretlemesi.',
  },
  {
    stepNumber: 5,
    title: '0–4 Düzey Puanlama & Ayrı 60 Puanlık Güçlük Profili',
    actorRole: 'ilce_komisyonu',
    stage: 'district_review',
    summary: 'A–D (400 puan) ve ayrı E (60 puan) değerlendirmeleri ile B7/D4 özel olay kontrolleri.',
  },
  {
    stepNumber: 6,
    title: '7 Zorunlu Kontrol & Sapma Denetimi',
    actorRole: 'ilce_komisyonu',
    stage: 'district_review',
    summary: 'Kanıt inceleme zorunluluğu, 0/4 istisnai gerekçe ve ±2 düzey yıllık sapma denetimi.',
  },
  {
    stepNumber: 7,
    title: 'İlçe Komisyonu Kararı (Onay / Düzeltme)',
    actorRole: 'ilce_komisyonu',
    stage: 'district_approved',
    summary: 'Eksik varsa düzeltme talebi, eksiksizse gerekçeli ilçe komisyonu onayı.',
  },
  {
    stepNumber: 8,
    title: '3 Kademeli Otomatik Strateji Çıktısı',
    actorRole: 'ilce_komisyonu',
    stage: 'district_approved',
    summary: 'Okul Gelişim Önerisi, İlçe Destek Önerisi ve İl Desteği Taleplerinin otomatik üretimi.',
  },
  {
    stepNumber: 9,
    title: 'İl Komisyonu Doğrulaması',
    actorRole: 'il_komisyonu',
    stage: 'provincial_verified',
    summary: 'İl komisyonunun doğrulama dosyasını ve il desteği taleplerini inceleyip onaylaması.',
  },
  {
    stepNumber: 10,
    title: 'Bölge Koordinatörü / Bakanlık Denetimi',
    actorRole: 'bolge_koordinatoru',
    stage: 'regional_audit',
    summary: 'Üst denetim, sürüm bütünlüğü doğrulaması ve 15 bölümlü resmi sonucun arşivlenmesi.',
  },
];

export interface OkdsWorkflowHistoryEntry {
  id: string;
  timestamp: string;
  fromStage: OkdsWorkflowStage;
  toStage: OkdsWorkflowStage;
  stepNumber: number;
  actorName: string;
  actorRole: OkdsWorkflowRole;
  actorRoleLabel: string;
  criteriaVersionId: string;
  criteriaVersionLabel: string;
  reviewedCriteriaCount: number;
  totalCriteriaCount: number;
  reviewedEvidenceDocCount: number;
  rationale: string;
  appealOrRevisionNote?: string;
  coreTotalSnapshot: number;
  supportTotalSnapshot: number;
}

export type OkdsStrategyTier = 'school_development' | 'district_support' | 'provincial_support';

export interface OkdsStrategyActionItem {
  id: string;
  tier: OkdsStrategyTier;
  title: string;
  criterionCodes: OkdsCriterionCode[];
  affectedSchoolNames: string[];
  priority: 'yuksek' | 'orta' | 'izleme';
  problem: string;
  evidence: string;
  expectedOutcome: string;
  resourceNeed: string;
  responsible: string;
  monitoringDate: string;
  autoGenerated: boolean;
}

export interface OkdsThreeTierStrategyOutput {
  generatedAt: string;
  schoolDevelopmentProposals: OkdsStrategyActionItem[];
  districtSupportProposals: OkdsStrategyActionItem[];
  provincialSupportRequests: OkdsStrategyActionItem[];
}


export interface OkdsAreaDef {
  key: OkdsAreaKey;
  title: string;
  shortTitle: string;
  defaultMaxPoints: number;
  criterionCount: number;
  /** True strictly for Area E (60-point School Difficulty Support Profile — NEVER added to 400-point core total). */
  isSupportProfile: boolean;
  description: string;
  accentHex: string;
}

export const OKDS_AREAS: OkdsAreaDef[] = [
  {
    key: 'A',
    title: 'A. Kurumsal Yönetim ve İşleyiş',
    shortTitle: 'A · Kurumsal Yönetim',
    defaultMaxPoints: 105,
    criterionCount: 7,
    isSupportProfile: false,
    description: 'Stratejik planlama, kurullar, veri temelli yönetim, kaynaklar, paydaş katılımı ve kurumsal hafıza (7 kriter × 15 puan).',
    accentHex: '#2563eb',
  },
  {
    key: 'B',
    title: 'B. Eğitim Ortamı ve Akademik Gelişim',
    shortTitle: 'B · Eğitim & Akademik',
    defaultMaxPoints: 175,
    criterionCount: 7,
    isSupportProfile: false,
    description: 'Fiziksel ortam, öğretim planları, gelişim takibi, öğrenme desteği, okuma kültürü, rehberlik ve güvenli okul ortamı (7 kriter × 25 puan).',
    accentHex: '#0d9488',
  },
  {
    key: 'C',
    title: 'C. Sosyal, Kültürel, Sanatsal ve Sportif Gelişim',
    shortTitle: 'C · Sosyal & Kültürel',
    defaultMaxPoints: 80,
    criterionCount: 4,
    isSupportProfile: false,
    description: 'Sosyal-kültürel erişim, sanatsal ve sportif faaliyetler ile proje ve toplumsal katkı çalışmaları (4 kriter × 20 puan).',
    accentHex: '#d97706',
  },
  {
    key: 'D',
    title: 'D. Teknoloji ve Dijital Eğitim',
    shortTitle: 'D · Teknoloji & Dijital',
    defaultMaxPoints: 40,
    criterionCount: 4,
    isSupportProfile: false,
    description: 'Dijital yönetim düzeni, eğitimde teknoloji kullanımı, altyapı sürekliliği ve veri güvenliği (4 kriter × 10 puan).',
    accentHex: '#4f46e5',
  },
  {
    key: 'E',
    title: 'E. Okulun Güçlük Koşulları (Ayrı 60 Puanlık Destek Profili)',
    shortTitle: 'E · Güçlük Profili (Ayrı 60)',
    defaultMaxPoints: 60,
    criterionCount: 4,
    isSupportProfile: true,
    description: 'Okulun yapısal ve çevresel güçlüklerini ölçen ayrı destek profili (4 koşul × 15 puan). 400 puanlık kurumsal değerlendirme puanına ASLA eklenmez.',
    accentHex: '#be123c',
  },
];

export interface OkdsCriterionDef {
  code: OkdsCriterionCode;
  area: OkdsAreaKey;
  order: number;
  title: string;
  defaultMaxPoints: number;
  isSupportProfile: boolean;
  evaluationFocus: string;
  evidenceExamples: string[];
  specialRuleNote?: string;
  specialFlagType?: OkdsSpecialFlagType;
}

export const OKDS_CRITERIA: OkdsCriterionDef[] = [
  // A. Kurumsal Yönetim ve İşleyiş (7 × 15 = 105 puan)
  {
    code: 'A1',
    area: 'A',
    order: 1,
    title: 'Stratejik Planlama ve Hedef Yönetimi',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'Yıllık okul hedeflerinin ölçülebilir göstergelerle planlanması, izlenmesi ve yıllık çalışma programıyla uyumu.',
    evidenceExamples: ['Yıllık Çalışma Programı', 'Yerel Gelişim Hedefleri (3–5 hedef)', 'Stratejik Eylem Planları'],
  },
  {
    code: 'A2',
    area: 'A',
    order: 2,
    title: 'Kurul ve Komisyonların İşleyişi',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'Öğretmenler kurulu, zümreler ve okul komisyonlarının düzenli toplanması, kararların uygulanması ve takibi.',
    evidenceExamples: ['Kurul Karar Tutanakları', 'Zümre Yıllık Raporları', 'Görev Dağılım Çizelgesi'],
  },
  {
    code: 'A3',
    area: 'A',
    order: 3,
    title: 'Veri Temelli Yönetim',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'Kararların ve iyileştirme adımlarının güncel, düzenli ve doğrulanabilir kurumsal verilere dayandırılması.',
    evidenceExamples: ['ARİF Modül Veri Doluluk Oranı', 'Dönemsel Analiz Raporları', 'Eksik/Tutarsız Veri Kontrolleri'],
  },
  {
    code: 'A4',
    area: 'A',
    order: 4,
    title: 'Kaynakların Planlanması ve Verimli Kullanımı',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'İnsan kaynağı görev dağılım dengesi, fiziki alanlar ve okul bütçesinin şeffaf ve ihtiyaç odaklı kullanımı.',
    evidenceExamples: ['Öğretmen Görev Yükü Dengesi', 'Fiziksel İmkân ve Mali Durum Bölümü', 'OAB / Bütçe Planı'],
  },
  {
    code: 'A5',
    area: 'A',
    order: 5,
    title: 'Veli ve Paydaş Katılımı',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'Veli toplantıları, bireysel görüşmeler, veli bilgilendirme akışı ve yerel paydaş iş birliklerinin düzenli yürütülmesi.',
    evidenceExamples: ['Veli Katılım Kayıtları', 'Veli Bilgilendirme Karneleri', 'Paydaş İş Birliği Protokolleri'],
  },
  {
    code: 'A6',
    area: 'A',
    order: 6,
    title: 'Kurumsal Hafıza ve Raporlama',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'Yıllık okul raporunun 10 standart başlıkta zamanında hazırlanması, önceki yıllarla karşılaştırılması ve arşivlenmesi.',
    evidenceExamples: ['Onaylı Yıllık Okul Raporu', 'Sürüm Geçmişi Kayıtları', 'Çok Yıllı 7 Gösterge Arşivi'],
  },
  {
    code: 'A7',
    area: 'A',
    order: 7,
    title: 'Kurumsal İyileştirme ve Sorun Çözme',
    defaultMaxPoints: 15,
    isSupportProfile: false,
    evaluationFocus: 'Tekrarlayan kurumsal sorunların kök nedenlerinin belirlenmesi, çözüm adımlarının uygulanması ve sonuçların izlenmesi.',
    evidenceExamples: ['Tekrarlayan Sorun Çözüm Kayıtları', 'İzleme ve Değerlendirme Günlükleri', 'Düzeltici Eylem Takibi'],
  },

  // B. Eğitim Ortamı ve Akademik Gelişim (7 × 25 = 175 puan)
  {
    code: 'B1',
    area: 'B',
    order: 8,
    title: 'Fiziksel Eğitim Ortamlarının Uygunluğu',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'Derslik, laboratuvar, atölye ve ortak öğrenme alanlarının eğitime elverişliliği, tertip-düzeni ve aktif kullanımı.',
    evidenceExamples: ['Sınıf/Atölye Kullanım Çizelgeleri', 'Fiziksel Ortam Denetim Formu', 'Bakım-Onarım Kayıtları'],
  },
  {
    code: 'B2',
    area: 'B',
    order: 9,
    title: 'Öğretim Planlarının Uygulanması',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'Yıllık müfredat ve zümre öğretim planlarının zamanında, bütünlüklü ve ölçme-değerlendirme uyumuyla uygulanması.',
    evidenceExamples: ['Müfredat Gerçekleşme Raporları', 'Ortak Yazılı Sınav Kayıtları', 'Zümre Uygulama Tutanakları'],
  },
  {
    code: 'B3',
    area: 'B',
    order: 10,
    title: 'Akademik Gelişimin İzlenmesi',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'Öğrencilerin dönem içi akademik ilerleyişinin ham sınav puanı sıralaması yerine bireysel/şube gelişim takibiyle izlenmesi.',
    evidenceExamples: ['PUSULA Gelişim Grafikleri', 'Yazılı Kazanım Takip Raporları', 'Dönemler Arası İlerleme Analizleri'],
    specialRuleNote: 'Ham sınav ortalaması değil, öğrencilerin ve şubelerin akademik gelişim takibi esas alınır.',
  },
  {
    code: 'B4',
    area: 'B',
    order: 11,
    title: 'Öğrenme Eksiklerine Yönelik Destek',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'Kazanım eksikliklerinin tespiti, telafi/DYK/etüt çalışmaları, ödev geri bildirimi ve bireyselleştirilmiş akademik destek.',
    evidenceExamples: ['Eksik Kazanım Telafi Planları', 'ALİM M.I.T / Okuryazarlık Destek Kayıtları', 'Ödev & Geri Bildirim Oranları'],
  },
  {
    code: 'B5',
    area: 'B',
    order: 12,
    title: 'Kütüphane ve Okuma Kültürü',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'Okul/sınıf kütüphanelerinin aktif kullanımı, düzenli okuma saatleri, makale/edebiyat ve okuma hızı çalışmaları.',
    evidenceExamples: ['Öğrenci Başı Kitap Kayıtları', 'ALİM Hızlı Okuma / Makale / Edebiyat Verileri', 'Kütüphane Ödünç İstatistikleri'],
  },
  {
    code: 'B6',
    area: 'B',
    order: 13,
    title: 'Rehberlik ve Kapsayıcı Eğitim',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'Rehberlik hizmetleri, devamsızlık erken uyarı sistemi, BEP/kaynaştırma süreçleri ve değerler/davranış desteği.',
    evidenceExamples: ['BEP Hedef Gerçekleşme Oranları', 'Rehberlik Anket/Görüşme Kayıtları', 'ARİF Değerler & Davranış Takibi'],
  },
  {
    code: 'B7',
    area: 'B',
    order: 14,
    title: 'Güvenli, Sağlıklı ve Erişilebilir Okul Ortamı',
    defaultMaxPoints: 25,
    isSupportProfile: false,
    evaluationFocus: 'İSG, yangın/deprem tahliye hazırlığı, hijyen, okul giriş-çıkış güvenliği ve engelsiz erişilebilirlik standartları.',
    evidenceExamples: ['İSG Risk Değerlendirme Raporu', 'Acil Durum Tatbikat Tutanakları', 'Hijyen ve Erişilebilirlik Kontrol Listesi'],
    specialRuleNote: 'Kritik güvenlik eksikliği yüksek puanla telafi edilemez; tespit edildiğinde otomatik "Acil Düzeltici Faaliyet Kaydı" açılır.',
    specialFlagType: 'safety_corrective_action',
  },

  // C. Sosyal, Kültürel, Sanatsal ve Sportif Gelişim (4 × 20 = 80 puan)
  {
    code: 'C1',
    area: 'C',
    order: 15,
    title: 'Sosyal ve Kültürel Faaliyetlere Erişim',
    defaultMaxPoints: 20,
    isSupportProfile: false,
    evaluationFocus: 'Öğrenci kulüpleri, geziler, söyleşiler, belirli gün-hafta etkinlikleri ve tüm öğrencilerin kapsayıcı erişimi.',
    evidenceExamples: ['Sosyal Kulüp Katılım Listeleri', 'Yıllık Etkinlik Takvimi', 'Kültürel Faaliyet Raporları'],
  },
  {
    code: 'C2',
    area: 'C',
    order: 16,
    title: 'Sanatsal Faaliyetler',
    defaultMaxPoints: 20,
    isSupportProfile: false,
    evaluationFocus: 'Müzik, görsel sanatlar, tiyatro, edebiyat/şiir ve el sanatları çalışmalarının planlı biçimde desteklenmesi.',
    evidenceExamples: ['Sergi / Dinleti / Tiyatro Kayıtları', 'ARİF Portfolyo Yetenek Takibi', 'Sanat Atölyesi Faaliyetleri'],
  },
  {
    code: 'C3',
    area: 'C',
    order: 17,
    title: 'Sportif Faaliyetler',
    defaultMaxPoints: 20,
    isSupportProfile: false,
    evaluationFocus: 'Okul içi turnuvalar, düzenli fiziksel aktivite programları ve lisanslı/okul sporları katılımı.',
    evidenceExamples: ['Okul Sporları Katılım Belgeleri', 'Turnuva / Fiziksel Etkinlik Kayıtları', 'Spor Alanı Kullanım Planı'],
  },
  {
    code: 'C4',
    area: 'C',
    order: 18,
    title: 'Proje, Toplumsal Katkı ve Öğrenci Katılımı',
    defaultMaxPoints: 20,
    isSupportProfile: false,
    evaluationFocus: 'TÜBİTAK, TEKNOFEST, eTwinning, sosyal sorumluluk projeleri ve öğrenci görüş/öneri mekanizmaları.',
    evidenceExamples: ['Proje Başvuru ve Sergi Belgeleri', 'Toplumsal Katkı Etkinlikleri', 'Öğrenci Fikir / Katılım Kayıtları'],
  },

  // D. Teknoloji ve Dijital Eğitim (4 × 10 = 40 puan)
  {
    code: 'D1',
    area: 'D',
    order: 19,
    title: 'Dijital Yönetim ve Kayıt Düzeni',
    defaultMaxPoints: 10,
    isSupportProfile: false,
    evaluationFocus: 'ARİF, e-Okul ve kurumsal dijital kayıtların güncel, eksiksiz ve düzenli biçimde tutulması.',
    evidenceExamples: ['ARİF Son Veri Giriş Güncelliği', 'Dijital Arşiv ve Raporlama Düzeni', 'Resmi Sistem Uyum Kayıtları'],
  },
  {
    code: 'D2',
    area: 'D',
    order: 20,
    title: 'Eğitimde Teknoloji Kullanımı',
    defaultMaxPoints: 10,
    isSupportProfile: false,
    evaluationFocus: 'Etkileşimli tahta, dijital içerik, ölçme-değerlendirme ve öğrenme platformlarının pedagojik amaçlı etkin kullanımı.',
    evidenceExamples: ['Dijital Platform Aktif Kullanım Verileri', 'Eğitim Teknolojisi Uygulama Örnekleri', 'Zümre Dijital Materyal Paylaşımları'],
  },
  {
    code: 'D3',
    area: 'D',
    order: 21,
    title: 'Teknolojik Altyapı ve Süreklilik',
    defaultMaxPoints: 10,
    isSupportProfile: false,
    evaluationFocus: 'İnternet erişimi, akıllı tahta, bilgisayar/yazıcı donanımı bakım-onarım ve kesintisiz çalışma sürekliliği.',
    evidenceExamples: ['Donanım Envanter ve Bakım Kaydı', 'Arıza Müdahale Süreleri', 'Altyapı İhtiyaç Bildirimleri'],
  },
  {
    code: 'D4',
    area: 'D',
    order: 22,
    title: 'Veri Güvenliği ve Dijital Yetkinlik',
    defaultMaxPoints: 10,
    isSupportProfile: false,
    evaluationFocus: 'KVKK uyumu, rol bazlı erişim güvenliği, kişisel verilerin korunması ve personel/öğrenci dijital güvenlik farkındalığı.',
    evidenceExamples: ['KVKK Aydınlatma ve Erişim Kontrolleri', 'Dijital Güvenlik Bilgilendirme Çalışmaları', 'Yetki/Şifre Güvenliği Denetimi'],
    specialRuleNote: 'Kişisel veri ihlali tespiti ayrı "Güvenlik Olayı Kaydı" açtırır ve üst makama bildirilir.',
    specialFlagType: 'data_security_incident',
  },

  // E. Okulun Güçlük Koşulları — Ayrı 60 Puanlık Destek Profili (4 × 15 = 60 puan, 400 puana EKLENMEZ!)
  {
    code: 'E1',
    area: 'E',
    order: 23,
    title: 'Öğretmen ve Personel Sürekliliği',
    defaultMaxPoints: 15,
    isSupportProfile: true,
    evaluationFocus: 'Ücretli/geçici görevlendirme oranı, yıl içi öğretmen sirkülasyonu, norm açığı ve yardımcı personel eksikliği düzeyi.',
    evidenceExamples: ['Norm Kadro ve Görevlendirme Çizelgesi', 'Yıllık Personel Değişim Oranı', 'İdareci/Rehber Öğretmen Durumu'],
    specialRuleNote: 'Destek profilidir; yüksek düzey daha fazla ilçe desteği ihtiyacını gösterir. 400 puanlık başarı puanına eklenmez.',
  },
  {
    code: 'E2',
    area: 'E',
    order: 24,
    title: 'Fiziksel Kapasite ve Altyapı Kısıtları',
    defaultMaxPoints: 15,
    isSupportProfile: true,
    evaluationFocus: 'İkili öğretim, kalabalık sınıf mevcutları, bina yaşı, bahçe/spor alanı veya laboratuvar/atölye kısıtları.',
    evidenceExamples: ['Ortalama Sınıf Mevcudu', 'Bina ve Mekân Kısıt Raporu', 'Fiziksel Yatırım İhtiyaç Listesi'],
    specialRuleNote: 'Destek profilidir; 400 puanlık kurumsal değerlendirme puanına eklenmez.',
  },
  {
    code: 'E3',
    area: 'E',
    order: 25,
    title: 'Öğrencilerin Eğitime Erişim Koşulları',
    defaultMaxPoints: 15,
    isSupportProfile: true,
    evaluationFocus: 'Taşımalı eğitim oranı, kırsal/ulaşım güçlüğü, mevsimlik hareketlilik ve dijital/internet erişim kısıtları.',
    evidenceExamples: ['Taşımalı Öğrenci Oranı', 'Ulaşım ve Devam Güçlüğü Kayıtları', 'Evde Dijital Erişim Anketi'],
    specialRuleNote: 'Destek profilidir; 400 puanlık kurumsal değerlendirme puanına eklenmez.',
  },
  {
    code: 'E4',
    area: 'E',
    order: 26,
    title: 'Sosyoekonomik ve Çevresel Güçlükler',
    defaultMaxPoints: 15,
    isSupportProfile: true,
    evaluationFocus: 'Sosyoekonomik destek ihtiyacı, dil/uyum gereksinimi, aile eğitim desteği kısıtları ve çevresel risk etmenleri.',
    evidenceExamples: ['Sosyoekonomik Destek İhtiyaç Özeti', 'Rehberlik Çevresel Risk Analizi', 'Veli Eğitim/Erişim Profili'],
    specialRuleNote: 'Destek profilidir; 400 puanlık kurumsal değerlendirme puanına eklenmez.',
  },
];

export const CORE_CRITERIA_MAX_TOTAL = 400; // A(105) + B(175) + C(80) + D(40)
export const SUPPORT_PROFILE_MAX_TOTAL = 60; // E(60) — strictly separate!

export interface OkdsCriteriaVersion {
  versionId: string;
  versionLabel: string;
  createdAt: string;
  createdBy: string;
  changeSummary: string;
  weights: Record<OkdsCriterionCode, number>;
  coreMaxTotal: number;
  supportMaxTotal: number;
  isActive: boolean;
}

export const buildDefaultWeightsMap = (): Record<OkdsCriterionCode, number> => {
  const map = {} as Record<OkdsCriterionCode, number>;
  OKDS_CRITERIA.forEach((c) => {
    map[c.code] = c.defaultMaxPoints;
  });
  return map;
};

export const DEFAULT_OKDS_CRITERIA_VERSION: OkdsCriteriaVersion = {
  versionId: 'okds_v1_0',
  versionLabel: 'v1.0 (Standart 400 + 60)',
  createdAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'ARİF-OKDS Standart Şablon',
  changeSummary: '4 ana alan (22 kriter, 400 puan) + ayrı 60 puanlık güçlük destek profili (4 koşul)',
  weights: buildDefaultWeightsMap(),
  coreMaxTotal: CORE_CRITERIA_MAX_TOTAL,
  supportMaxTotal: SUPPORT_PROFILE_MAX_TOTAL,
  isActive: true,
};

export interface OkdsEvidenceDoc {
  id: string;
  title: string;
  refUrl?: string;
  addedAt: string;
}

export interface OkdsDecisionHistoryEntry {
  id: string;
  changedAt: string;
  changedBy: string;
  changeType: 'revision' | 'appeal' | 'update';
  previousLevel: OkdsLevel | null;
  previousScore: number | null;
  previousDecision: OkdsCommissionDecision;
  previousRationale: string;
  newLevel: OkdsLevel | null;
  newDecision: OkdsCommissionDecision;
  reason: string;
}

export interface OkdsAiSuggestionBox {
  suggestedLevel: OkdsLevel | null;
  rationale: string;
  suggestedAction: string;
  generatedAt: string;
}

export interface OkdsCriterionEvaluation {
  criterionCode: OkdsCriterionCode;
  schoolStatement: string;
  autoArifDataSummary: string;
  evidenceDocs: OkdsEvidenceDoc[];
  evidenceReviewed: boolean;
  previousYearLevel: OkdsLevel | null;
  previousYearScore: number | null;
  commissionLevel: OkdsLevel | null;
  computedScore: number | null;
  evidenceStatus: OkdsEvidenceStatus;
  commissionRationale: string;
  developmentNeed: string;
  recommendedAction: string;
  supportNeeded: OkdsSupportNeed;
  decision: OkdsCommissionDecision;
  /** B7 special rule: critical safety deficiency opens Acil Düzeltici Faaliyet Kaydı */
  criticalSafetyDeficiency?: boolean;
  /** D4 special rule: personal data breach opens Güvenlik Olayı Kaydı */
  personalDataBreachFlag?: boolean;
  /** Strictly separate advisory box — NEVER mixed into commission rationale or score */
  aiSuggestion?: OkdsAiSuggestionBox | null;
  /** Preserved immutable history on revision/appeal — prior decisions are NEVER deleted */
  history: OkdsDecisionHistoryEntry[];
}

export interface OkdsSpecialRecord {
  id: string;
  type: OkdsSpecialFlagType;
  criterionCode: 'B7' | 'D4';
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'closed';
  createdAt: string;
  createdBy: string;
  dueDate?: string;
  resolutionNote?: string;
}

export interface OkdsEvaluationAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  actionType: 'finalized' | 'appeal_opened' | 'revision_saved';
  note: string;
  previousCoreTotal: number;
  previousSupportTotal: number;
  previousStatus: OkdsEvaluationStatus;
}

export interface OkdsScoreTotals {
  areaA: number;
  areaAMax: number;
  areaB: number;
  areaBMax: number;
  areaC: number;
  areaCMax: number;
  areaD: number;
  areaDMax: number;
  /** Strictly A + B + C + D (400 scale). NEVER includes E! */
  coreTotal: number;
  coreMax: number;
  coreEvaluatedCount: number;
  coreTotalCount: number;
  /** Strictly E (60 scale). Separate Support Profile! */
  supportTotal: number;
  supportMax: number;
  supportEvaluatedCount: number;
  supportTotalCount: number;
}

export interface OkdsSchoolEvaluationDoc {
  id: string;
  schoolId: string;
  schoolName: string;
  districtId: string;
  districtName: string;
  academicYear: string;
  /** Control #5: Bound permanently to criteria version & weight snapshot used during evaluation */
  criteriaVersionId: string;
  criteriaVersionLabel: string;
  weightsSnapshot: Record<OkdsCriterionCode, number>;
  status: OkdsEvaluationStatus;
  /** Official 10-step verification state machine stage */
  workflowStage?: OkdsWorkflowStage;
  /** Immutable audit trail across Okul -> İlçe -> İl -> Bölge/Bakanlık stages */
  workflowHistory?: OkdsWorkflowHistoryEntry[];
  commissionMembers: string;
  commissionDecisionDate?: string;
  commissionReasonedDecision?: string;
  provincialVerificationNote?: string;
  regionalAuditNote?: string;
  /** 3-tier automatic strategy output (Okul Gelişim / İlçe Destek / İl Desteği Talebi) */
  strategyOutputs?: OkdsThreeTierStrategyOutput | null;
  criteria: Record<OkdsCriterionCode, OkdsCriterionEvaluation>;
  specialRecords: OkdsSpecialRecord[];
  appealAndRevisionHistory: OkdsEvaluationAuditEntry[];
  totals: OkdsScoreTotals;
  finalizedAt?: string;
  finalizedBy?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface OkdsControlIssue {
  id: string;
  controlNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  severity: 'blocking' | 'warning';
  criterionCode?: OkdsCriterionCode;
  code:
    | 'unreviewed_evidence'
    | 'missing_level'
    | 'evidence_contradiction'
    | 'exceptional_score_rationale'
    | 'large_yoy_deviation'
    | 'safety_corrective_action_required'
    | 'data_security_incident_required';
  message: string;
}
