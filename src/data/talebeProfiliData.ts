// ============================================================================
// ARİF — 8 HAFTALIK "TALEBE RUHUNU İNŞA" (TALEBE PROFİLİ) VERİ & HESAPLAMA MOTORU
// ============================================================================

export type TalebeTaskId =
  | 'G1' | 'G2' | 'G3' | 'G4'
  | 'G5' | 'G6' | 'G7' | 'G8'
  | 'G9' | 'G10' | 'G11' | 'G12'
  | 'G13' | 'G14' | 'G15';

export type TalebeScaleScore = 1 | 2 | 3;

export type TalebeDimensionId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6';

export type TalebeLevelId = 'halis' | 'gelismekte' | 'baslangic' | 'yok';

export interface TalebeTaskDef {
  id: TalebeTaskId;
  moduleId: 1 | 2 | 3 | 4;
  dimensionId: TalebeDimensionId;
  weekLabel: string;
  title: string;
  shortLabel: string;
}

export interface TalebeModuleDef {
  id: 1 | 2 | 3 | 4;
  title: string;
  weeksLabel: string;
  description: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  headerBg: string;
  taskIds: TalebeTaskId[];
}

export interface TalebeDimensionDef {
  id: TalebeDimensionId;
  title: string;
  shortTitle: string;
  weight: number; // 0.20, 0.15, ...
  weightPercent: number;
  taskIds: TalebeTaskId[];
}

export interface TalebeLevelInfo {
  id: TalebeLevelId;
  label: string;
  shortLabel: string;
  rangeText: string;
  actionTitle: string;
  actionDescription: string;
  badgeClass: string;
  surfaceClass: string;
  textClass: string;
  dotClass: string;
}

export interface TalebeStudentRecord {
  studentKey: string;
  studentName: string;
  className: string;
  studentId?: string;
  teacherTaskScores: Partial<Record<TalebeTaskId, TalebeScaleScore>>;
  parentScore?: number | null; // 1.00 - 3.00
  parentNote?: string;
  parentUpdatedBy?: string;
  parentUpdatedAt?: string;
  teacherNote?: string;
  teacherUpdatedBy?: string;
  teacherUpdatedAt?: string;
  studentTaskScores: Partial<Record<TalebeTaskId, TalebeScaleScore>>;
  studentSelfScore?: number | null; // 1.00 - 3.00 (derived from studentTaskScores or explicit)
  studentNote?: string;
  studentUpdatedAt?: string;
}

export interface TalebeCalculatedMetrics {
  dimensions: Record<TalebeDimensionId, number | null>;
  teacherAvg: number | null;
  teacherRatedCount: number;
  parentScoreRaw: number | null;
  parentScoreEffective: number | null;
  parentUsedFallback: boolean;
  studentScoreRaw: number | null;
  studentScoreEffective: number | null;
  studentUsedFallback: boolean;
  studentRatedCount: number;
  weightedScore: number | null;
  level: TalebeLevelInfo;
}

export const TALEBE_SCALE_META: Record<
  TalebeScaleScore,
  {
    score: TalebeScaleScore;
    label: string;
    shortLabel: string;
    colorName: string;
    badgeClass: string;
    cellClass: string;
    activeBtnClass: string;
  }
> = {
  1: {
    score: 1,
    label: 'Başlangıç',
    shortLabel: '1 · Başlangıç',
    colorName: 'Kırmızı',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    cellClass: 'bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200',
    activeBtnClass: 'bg-rose-600 text-white border-rose-600 shadow-xs'
  },
  2: {
    score: 2,
    label: 'Gelişmekte',
    shortLabel: '2 · Gelişmekte',
    colorName: 'Sarı',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    cellClass: 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200',
    activeBtnClass: 'bg-amber-500 text-white border-amber-500 shadow-xs'
  },
  3: {
    score: 3,
    label: 'Halis Talebe',
    shortLabel: '3 · Halis Talebe',
    colorName: 'Yeşil',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cellClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
  }
};

export const TALEBE_MODULES: TalebeModuleDef[] = [
  {
    id: 1,
    title: 'Modül 1: Cesaret, Sorgulama & Odaklanma',
    weeksLabel: '1–2. Hafta',
    description: 'Soru sorma cesareti, derse ön hazırlık, kendi öğrenme stilini tanıma ve derste aktif odaklanma.',
    accentBg: 'bg-blue-50',
    accentText: 'text-blue-800',
    accentBorder: 'border-blue-200',
    headerBg: 'bg-blue-50/80 text-blue-900',
    taskIds: ['G1', 'G2', 'G3', 'G4']
  },
  {
    id: 2,
    title: 'Modül 2: Kütüphane Kurdu Maratonu',
    weeksLabel: '3–4. Hafta',
    description: 'Kütüphane çalışma kültürü, merak odaklı araştırma, kitap paylaşımı ve soru bankası disiplini.',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-800',
    accentBorder: 'border-indigo-200',
    headerBg: 'bg-indigo-50/80 text-indigo-900',
    taskIds: ['G5', 'G6', 'G7', 'G8']
  },
  {
    id: 3,
    title: 'Modül 3: Öz-Düzenleme ve Yılmazlık',
    weeksLabel: '5–6. Hafta',
    description: 'Gerçekçi planlama, program revizyonu, eleştiri karşısında yılmazlık ve zor konuları parçalama becerisi.',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-900',
    accentBorder: 'border-sky-200',
    headerBg: 'bg-sky-50/80 text-sky-900',
    taskIds: ['G9', 'G10', 'G11', 'G12']
  },
  {
    id: 4,
    title: 'Modül 4: Akran Öğrenmesi ve Motivasyon',
    weeksLabel: '7–8. Hafta',
    description: 'Öğrendiğini akranlarına aktarma, grup çalışmasıyla alışkanlık pekiştirme ve yüksek öz-yeterlilik.',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-900',
    accentBorder: 'border-emerald-200',
    headerBg: 'bg-emerald-50/80 text-emerald-900',
    taskIds: ['G13', 'G14', 'G15']
  }
];

export const TALEBE_TASKS: TalebeTaskDef[] = [
  // Modül 1
  {
    id: 'G1',
    moduleId: 1,
    dimensionId: 'B1',
    weekLabel: 'H1',
    title: 'Sınıfta soru sorar, öğrenemediği konuları açıkça belirtir.',
    shortLabel: 'Soru Sorma'
  },
  {
    id: 'G2',
    moduleId: 1,
    dimensionId: 'B1',
    weekLabel: 'H1',
    title: 'Derse hazırlıklı gelir.',
    shortLabel: 'Derse Hazırlık'
  },
  {
    id: 'G3',
    moduleId: 1,
    dimensionId: 'B2',
    weekLabel: 'H2',
    title: 'Öğrenme stilini bilir ve geliştirmeye çalışır.',
    shortLabel: 'Öğrenme Stili'
  },
  {
    id: 'G4',
    moduleId: 1,
    dimensionId: 'B2',
    weekLabel: 'H2',
    title: 'Dersi derste dinleme konusunda odaklanmayı artırır.',
    shortLabel: 'Derste Odaklanma'
  },
  // Modül 2
  {
    id: 'G5',
    moduleId: 2,
    dimensionId: 'B3',
    weekLabel: 'H3-4',
    title: 'Kütüphanede tek başına veya grup olarak çalışır, kitaplardan yararlanır ve araştırma yapar.',
    shortLabel: 'Kütüphane Çalışması'
  },
  {
    id: 'G6',
    moduleId: 2,
    dimensionId: 'B3',
    weekLabel: 'H3',
    title: 'İlgi duyduğu veya merak ettiği alanlarda kendiliğinden araştırma yapar.',
    shortLabel: 'Merak Araştırması'
  },
  {
    id: 'G7',
    moduleId: 2,
    dimensionId: 'B3',
    weekLabel: 'H4',
    title: 'Okuduğu kitabı anlatır, soru sorar ve akranlarına bilgi verir.',
    shortLabel: 'Kitap Paylaşımı'
  },
  {
    id: 'G8',
    moduleId: 2,
    dimensionId: 'B4',
    weekLabel: 'H4',
    title: 'Soru bankalarından derslerle ilgili soru çözer, yapamadığı soruları öğretmenlerine getirir.',
    shortLabel: 'Soru Çözümü & Takip'
  },
  // Modül 3
  {
    id: 'G9',
    moduleId: 3,
    dimensionId: 'B5',
    weekLabel: 'H5',
    title: 'Çalışma programı yapar ve uyamadığı yerleri açıkça belirtir.',
    shortLabel: 'Program Yapma'
  },
  {
    id: 'G10',
    moduleId: 3,
    dimensionId: 'B5',
    weekLabel: 'H5',
    title: 'Programını revize edip sürekli daha verimli bir düzene ilerler.',
    shortLabel: 'Program Revizyonu'
  },
  {
    id: 'G11',
    moduleId: 3,
    dimensionId: 'B5',
    weekLabel: 'H6',
    title: 'Eleştiriye hemen kırılmaz, çabuk vazgeçmeden yeniden uğraşır.',
    shortLabel: 'Yılmazlık'
  },
  {
    id: 'G12',
    moduleId: 3,
    dimensionId: 'B5',
    weekLabel: 'H6',
    title: 'Zorlandığı konuyu küçük parçalara ayırıp öğrenebildiği olumlu yerlere odaklanır.',
    shortLabel: 'Parçalara Ayırma'
  },
  // Modül 4
  {
    id: 'G13',
    moduleId: 4,
    dimensionId: 'B6',
    weekLabel: 'H7',
    title: 'Akran öğrenmesi yapar, öğrendiklerini arkadaşlarına anlatır.',
    shortLabel: 'Akran Öğrenmesi'
  },
  {
    id: 'G14',
    moduleId: 4,
    dimensionId: 'B6',
    weekLabel: 'H7',
    title: 'Kütüphane ve soru çözümü alışkanlığını grup çalışmasıyla pekiştirir.',
    shortLabel: 'Grup Alışkanlığı'
  },
  {
    id: 'G15',
    moduleId: 4,
    dimensionId: 'B6',
    weekLabel: 'H8',
    title: 'Öğrenebileceği konusunda yüksek motivasyon elde eder.',
    shortLabel: 'Yüksek Motivasyon'
  }
];

export const TALEBE_DIMENSIONS: TalebeDimensionDef[] = [
  {
    id: 'B1',
    title: 'Cesaret & Hazırlık',
    shortTitle: 'B1 (G1–G2)',
    weight: 0.2,
    weightPercent: 20,
    taskIds: ['G1', 'G2']
  },
  {
    id: 'B2',
    title: 'Öğrenme Stili & Odaklanma',
    shortTitle: 'B2 (G3–G4)',
    weight: 0.15,
    weightPercent: 15,
    taskIds: ['G3', 'G4']
  },
  {
    id: 'B3',
    title: 'Kütüphane & Araştırma',
    shortTitle: 'B3 (G5–G7)',
    weight: 0.2,
    weightPercent: 20,
    taskIds: ['G5', 'G6', 'G7']
  },
  {
    id: 'B4',
    title: 'Soru Çözümü & Öğretmen Takibi',
    shortTitle: 'B4 (G8)',
    weight: 0.15,
    weightPercent: 15,
    taskIds: ['G8']
  },
  {
    id: 'B5',
    title: 'Öz-Düzenleme & Yılmazlık',
    shortTitle: 'B5 (G9–G12)',
    weight: 0.2,
    weightPercent: 20,
    taskIds: ['G9', 'G10', 'G11', 'G12']
  },
  {
    id: 'B6',
    title: 'Akran Öğrenmesi & Motivasyon',
    shortTitle: 'B6 (G13–G15)',
    weight: 0.1,
    weightPercent: 10,
    taskIds: ['G13', 'G14', 'G15']
  }
];

export const TALEBE_LEVELS: Record<TalebeLevelId, TalebeLevelInfo> = {
  halis: {
    id: 'halis',
    label: 'Halis Talebe Profili',
    shortLabel: 'Halis Talebe',
    rangeText: '2,50 – 3,00',
    actionTitle: 'Akran liderliği ve kütüphane mentörlüğü',
    actionDescription:
      'Öğrenciye sınıf içi akran rehberliği, kütüphane çalışma grubu liderliği ve kitap sunum sorumluluğu verilebilir.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    surfaceClass: 'bg-emerald-50/70 border-emerald-200',
    textClass: 'text-emerald-800',
    dotClass: 'bg-emerald-500'
  },
  gelismekte: {
    id: 'gelismekte',
    label: 'Gelişmekte Olan Talebe',
    shortLabel: 'Gelişmekte',
    rangeText: '1,75 – 2,49',
    actionTitle: 'Haftalık program revizyonu ve soru takibi',
    actionDescription:
      'Haftalık çalışma programını birlikte gözden geçirin, yapamadığı soruları öğretmenine getirme rutinini (G8) düzenli takip edin.',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    surfaceClass: 'bg-amber-50/70 border-amber-200',
    textClass: 'text-amber-900',
    dotClass: 'bg-amber-500'
  },
  baslangic: {
    id: 'baslangic',
    label: 'Başlangıç / Destek Aşaması',
    shortLabel: 'Başlangıç / Destek',
    rangeText: '1,00 – 1,74',
    actionTitle: 'Mikro hedefler (G12 ve G8) ve birebir koçluk',
    actionDescription:
      'Zorlandığı konuları küçük parçalara ayırma (G12) ve haftalık küçük soru çözüm hedefleriyle (G8) birebir koçluk desteği başlatın.',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    surfaceClass: 'bg-rose-50/70 border-rose-200',
    textClass: 'text-rose-800',
    dotClass: 'bg-rose-500'
  },
  yok: {
    id: 'yok',
    label: 'Değerlendirilmedi',
    shortLabel: 'Bekliyor',
    rangeText: '—',
    actionTitle: 'İlk gözlem girişini tamamlayın',
    actionDescription: 'G1–G15 görevleri işaretlendikçe 6 boyut ve 360° Talebe Puanı otomatik hesaplanır.',
    badgeClass: 'bg-gray-50 text-gray-600 border-gray-200',
    surfaceClass: 'bg-gray-50 border-gray-200',
    textClass: 'text-gray-600',
    dotClass: 'bg-gray-400'
  }
};

export interface TalebeCalculationOptions {
  dimensionWeights?: Partial<Record<TalebeDimensionId, number>>;
  stakeholderWeights?: {
    teacher: number;
    parent: number;
    student: number;
  };
  thresholds?: {
    halisMin: number;
    gelismekteMin: number;
  };
}

export function resolveTalebeTasks(
  overrides?: Partial<Record<TalebeTaskId, { weekLabel?: string; title?: string; shortLabel?: string }>>
): TalebeTaskDef[] {
  if (!overrides) return TALEBE_TASKS;
  return TALEBE_TASKS.map((t) => {
    const ov = overrides[t.id];
    if (!ov) return t;
    return {
      ...t,
      weekLabel: ov.weekLabel?.trim() || t.weekLabel,
      title: ov.title?.trim() || t.title,
      shortLabel: ov.shortLabel?.trim() || t.shortLabel
    };
  });
}

export function resolveTalebeDimensions(
  customWeights?: Partial<Record<TalebeDimensionId, number>>
): TalebeDimensionDef[] {
  if (!customWeights) return TALEBE_DIMENSIONS;
  const rawPercents = TALEBE_DIMENSIONS.map((d) => {
    const w = Number(customWeights[d.id]);
    return Number.isFinite(w) && w >= 0 ? w : d.weightPercent;
  });
  const total = rawPercents.reduce((s, v) => s + v, 0);
  if (total <= 0) return TALEBE_DIMENSIONS;
  return TALEBE_DIMENSIONS.map((d, idx) => {
    const pct = rawPercents[idx];
    return {
      ...d,
      weightPercent: Math.round(pct),
      weight: pct / total
    };
  });
}

export function resolveTalebeLevels(thresholds?: {
  halisMin: number;
  gelismekteMin: number;
}): Record<TalebeLevelId, TalebeLevelInfo> {
  const halisMin =
    thresholds && Number.isFinite(thresholds.halisMin) && thresholds.halisMin <= 3 && thresholds.halisMin > 1
      ? round2(thresholds.halisMin)
      : 2.5;
  const gelismekteMin =
    thresholds &&
    Number.isFinite(thresholds.gelismekteMin) &&
    thresholds.gelismekteMin >= 1 &&
    thresholds.gelismekteMin < halisMin
      ? round2(thresholds.gelismekteMin)
      : 1.75;

  const gelismekteMax = round2(Math.max(gelismekteMin, halisMin - 0.01));
  const baslangicMax = round2(Math.max(1, gelismekteMin - 0.01));

  return {
    ...TALEBE_LEVELS,
    halis: {
      ...TALEBE_LEVELS.halis,
      rangeText: `${formatTrScore(halisMin)} – 3,00`
    },
    gelismekte: {
      ...TALEBE_LEVELS.gelismekte,
      rangeText: `${formatTrScore(gelismekteMin)} – ${formatTrScore(gelismekteMax)}`
    },
    baslangic: {
      ...TALEBE_LEVELS.baslangic,
      rangeText: `1,00 – ${formatTrScore(baslangicMax)}`
    }
  };
}

export function getTalebeLevelByScore(
  score: number | null,
  thresholds?: { halisMin: number; gelismekteMin: number }
): TalebeLevelInfo {
  const levels = thresholds ? resolveTalebeLevels(thresholds) : TALEBE_LEVELS;
  if (score === null || Number.isNaN(score)) return levels.yok;
  const halisMin =
    thresholds && Number.isFinite(thresholds.halisMin) && thresholds.halisMin <= 3 && thresholds.halisMin > 1
      ? thresholds.halisMin
      : 2.5;
  const gelismekteMin =
    thresholds &&
    Number.isFinite(thresholds.gelismekteMin) &&
    thresholds.gelismekteMin >= 1 &&
    thresholds.gelismekteMin < halisMin
      ? thresholds.gelismekteMin
      : 1.75;
  if (score >= halisMin) return levels.halis;
  if (score >= gelismekteMin) return levels.gelismekte;
  return levels.baslangic;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatTrScore(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return val.toFixed(2).replace('.', ',');
}

/**
 * Computes weighted 6-dimension average (B1..B6) from any G1..G15 task score map.
 * Default weights: B1*0.20 + B2*0.15 + B3*0.20 + B4*0.15 + B5*0.20 + B6*0.10.
 * When partially scored during intermediate weeks, normalizes over active dimension weights
 * so the average stays accurately scaled on [1.00, 3.00].
 */
export function computeDimensionSummary(
  scoresMap: Partial<Record<TalebeTaskId, TalebeScaleScore>> | undefined,
  customDimensionWeights?: Partial<Record<TalebeDimensionId, number>>
): {
  dimensions: Record<TalebeDimensionId, number | null>;
  weightedAvg: number | null;
  ratedCount: number;
} {
  const safeMap = scoresMap || {};
  const dims = resolveTalebeDimensions(customDimensionWeights);
  const dimensions: Record<TalebeDimensionId, number | null> = {
    B1: null,
    B2: null,
    B3: null,
    B4: null,
    B5: null,
    B6: null
  };

  let ratedCount = 0;
  let weightedSum = 0;
  let activeWeight = 0;

  dims.forEach((dim) => {
    const vals: number[] = [];
    dim.taskIds.forEach((tid) => {
      const v = safeMap[tid];
      if (v === 1 || v === 2 || v === 3) {
        vals.push(v);
        ratedCount += 1;
      }
    });
    if (vals.length > 0) {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      dimensions[dim.id] = round2(avg);
      weightedSum += avg * dim.weight;
      activeWeight += dim.weight;
    }
  });

  const weightedAvg = activeWeight > 0 ? round2(weightedSum / activeWeight) : null;
  return { dimensions, weightedAvg, ratedCount };
}

/**
 * Full 360° stakeholder calculation:
 *   Default Öğretmen Ortalaması = B1×0,20 + B2×0,15 + B3×0,20 + B4×0,15 + B5×0,20 + B6×0,10
 *   Default Ağırlıklı Talebe Puanı = (Öğretmen Ort. × 0,50) + (Veli Puanı × 0,30) + (Öğrenci Öz Değerlendirme × 0,20)
 *   Missing Veli or Öğrenci score falls back to Öğretmen Ortalaması.
 */
export function calculateTalebeMetrics(
  record: Partial<TalebeStudentRecord> | undefined | null,
  options?: TalebeCalculationOptions
): TalebeCalculatedMetrics {
  const teacherSummary = computeDimensionSummary(record?.teacherTaskScores, options?.dimensionWeights);
  const studentSummary = computeDimensionSummary(record?.studentTaskScores, options?.dimensionWeights);

  const teacherAvg = teacherSummary.weightedAvg;
  const rawParent =
    typeof record?.parentScore === 'number' && record.parentScore >= 1 && record.parentScore <= 3
      ? round2(record.parentScore)
      : null;

  const rawStudent =
    studentSummary.weightedAvg !== null
      ? studentSummary.weightedAvg
      : typeof record?.studentSelfScore === 'number' &&
        record.studentSelfScore >= 1 &&
        record.studentSelfScore <= 3
      ? round2(record.studentSelfScore)
      : null;

  const parentUsedFallback = rawParent === null && teacherAvg !== null;
  const studentUsedFallback = rawStudent === null && teacherAvg !== null;

  const parentScoreEffective = rawParent !== null ? rawParent : teacherAvg;
  const studentScoreEffective = rawStudent !== null ? rawStudent : teacherAvg;

  let wTeacher = 0.5;
  let wParent = 0.3;
  let wStudent = 0.2;
  if (options?.stakeholderWeights) {
    const tw = Number(options.stakeholderWeights.teacher);
    const pw = Number(options.stakeholderWeights.parent);
    const sw = Number(options.stakeholderWeights.student);
    const totalW = tw + pw + sw;
    if (Number.isFinite(totalW) && totalW > 0 && tw >= 0 && pw >= 0 && sw >= 0) {
      wTeacher = tw / totalW;
      wParent = pw / totalW;
      wStudent = sw / totalW;
    }
  }

  let weightedScore: number | null = null;
  if (teacherAvg !== null) {
    const p = parentScoreEffective ?? teacherAvg;
    const s = studentScoreEffective ?? teacherAvg;
    weightedScore = round2(teacherAvg * wTeacher + p * wParent + s * wStudent);
  }

  return {
    dimensions: teacherSummary.dimensions,
    teacherAvg,
    teacherRatedCount: teacherSummary.ratedCount,
    parentScoreRaw: rawParent,
    parentScoreEffective,
    parentUsedFallback,
    studentScoreRaw: rawStudent,
    studentScoreEffective,
    studentUsedFallback,
    studentRatedCount: studentSummary.ratedCount,
    weightedScore,
    level: getTalebeLevelByScore(weightedScore, options?.thresholds)
  };
}
