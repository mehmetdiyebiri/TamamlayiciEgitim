import { 
  RahleStudentProfile, 
  RahleDailyEntry, 
  RahleExtraLesson,
  RahleDonusRecord, 
  RahlePageStatus, 
  RahleYuzundenRecord,
  RahleYuzundenDailyReading,
  RahleDenemeDailyRecord,
  RahleDenemeSettings,
  RahleDenemeSimulationResult
} from '../types/rahle';

// Format seconds into "M dk S sn"
export function formatDurationSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.round(totalSeconds % 60);
  if (mins === 0) return `${secs} sn`;
  if (secs === 0) return `${mins} dk`;
  return `${mins} dk ${secs < 10 ? '0' : ''}${secs} sn`;
}

// Calculate speed score (0 - 40 pts)
// Kılavuz: Hazır öğrenci: 90 - 120 saniye (1.5 - 2 dk), Başlangıç: ~8 dakika (480 sn)
export function calculateSpeedPoints(durationSeconds: number): number {
  if (durationSeconds <= 90) return 40;
  if (durationSeconds <= 120) {
    return Math.round(40 - ((durationSeconds - 90) / 30) * 4); // 40 -> 36
  }
  if (durationSeconds <= 180) {
    return Math.round(36 - ((durationSeconds - 120) / 60) * 8); // 36 -> 28
  }
  if (durationSeconds <= 240) {
    return Math.round(28 - ((durationSeconds - 180) / 60) * 6); // 28 -> 22
  }
  if (durationSeconds <= 360) {
    return Math.round(22 - ((durationSeconds - 240) / 120) * 8); // 22 -> 14
  }
  if (durationSeconds <= 480) {
    return Math.round(14 - ((durationSeconds - 360) / 120) * 8); // 14 -> 6
  }
  if (durationSeconds <= 600) {
    return Math.round(6 - ((durationSeconds - 480) / 120) * 6); // 6 -> 0
  }
  return 0;
}

// Full evaluation calculation
export function calculateYuzundenIndex(
  durationSeconds: number,
  mahrecScore: number,
  tecvidScore: number
): {
  indexScore: number;
  speedPoints: number;
  mahrecPoints: number;
  tecvidPoints: number;
  readinessStatus: 'hazir' | 'yakinda' | 'gelismekte' | 'hazir_degil';
  estimatedTimeToReady: string;
  feedback: string;
} {
  const speedPoints = calculateSpeedPoints(durationSeconds);
  const mahrecPoints = Math.round((Math.max(1, Math.min(5, mahrecScore)) / 5) * 30);
  const tecvidPoints = Math.round((Math.max(1, Math.min(5, tecvidScore)) / 5) * 30);
  const indexScore = Math.min(100, Math.max(0, speedPoints + mahrecPoints + tecvidPoints));

  const durFormatted = formatDurationSeconds(durationSeconds);

  let readinessStatus: 'hazir' | 'yakinda' | 'gelismekte' | 'hazir_degil';
  let estimatedTimeToReady: string;
  let feedback: string;

  // Hazır: Endeks >= 85, Süre <= 120 sn (2 dk), Mahreç >= 4, Tecvid >= 4
  if (indexScore >= 85 && durationSeconds <= 120 && mahrecScore >= 4 && tecvidScore >= 4) {
    readinessStatus = 'hazir';
    estimatedTimeToReady = 'Hafızlığa Hemen Başlayabilir (HAZIR)';
    feedback = `Maşallah! Öğrenci Kur'an-ı Kerim'in 1 sayfasını ${durFormatted} gibi mükemmel bir sürede (hedef 90-120 sn barajında) okumaktadır. Mahreç durumu (${mahrecScore}/5) fasih ve tecvid uygulaması (${tecvidScore}/5) son derece başarılıdır. Hafızlığa 1. cüzden başlaması tavsiye edilir.`;
  } else if (indexScore >= 70 && durationSeconds <= 180 && mahrecScore >= 3 && tecvidScore >= 3) {
    readinessStatus = 'yakinda';
    estimatedTimeToReady = 'Yaklaşık 1 - 2 Ay İçinde Hazır Olabilir';
    feedback = `Hafızlığa başlama aşamasına çok yakın! 1 sayfa okuma süresi ${durFormatted} ile 90-120 saniye hedefine yaklaşmaktadır. Mahreç (${mahrecScore}/5) ve tecvid (${tecvidScore}/5) temelleri sağlam. Günde 3-5 sayfa sesli ve tempolu yüzünden tekrar ile 4-8 hafta içinde hafızlığa başlatılabilir.`;
  } else if (indexScore >= 50 && durationSeconds <= 300) {
    readinessStatus = 'gelismekte';
    estimatedTimeToReady = 'Yaklaşık 3 - 4 Ay Hazırlık Süreci Gerekir';
    feedback = `Hazırlık süreci devam ediyor. 1 sayfa okuma süresi ${durFormatted} seviyesindedir. Hafızlık ezber yükünü rahat kaldırabilmesi için yüzünden okuma hızının en az 2 dakikanın altına düşürülmesi ve tecvid reflekslerinin hızlandırılması gereklidir.`;
  } else {
    readinessStatus = 'hazir_degil';
    estimatedTimeToReady = 'Yaklaşık 5 - 6+ Ay Hazırlık Eğitimi Gerekir';
    feedback = `Hafızlığa başlamak için henüz erken. Harf mahreçleri (${mahrecScore}/5), tecvid kaideleri (${tecvidScore}/5) ve okuma akıcılığı (${durFormatted}) üzerinde yoğunlaşılmalıdır. Günlük heceli okumadan seri kelime okumaya geçiş egzersizleri yapılmalıdır.`;
  }

  return {
    indexScore,
    speedPoints,
    mahrecPoints,
    tecvidPoints,
    readinessStatus,
    estimatedTimeToReady,
    feedback
  };
}

// Realistic 4-month preparation progression
export function generateMockYuzundenRecords(studentName?: string): RahleYuzundenRecord[] {
  return [
    {
      id: 'prep_2023_11',
      monthPeriod: '2023-11',
      date: '2023-11-20',
      durationMinutes: 7.5,
      durationSeconds: 450,
      durationMinutesPart: 7,
      durationSecondsPart: 30,
      pageNumber: 1,
      mahrecScore: 2,
      tecvidScore: 2,
      speedPoints: 8,
      mahrecPoints: 12,
      tecvidPoints: 12,
      indexScore: 32,
      readinessStatus: 'hazir_degil',
      estimatedTimeToReady: 'Yaklaşık 5 - 6+ Ay Hazırlık Eğitimi Gerekir',
      feedback: 'Hazırlığa yeni başlandı. Sayfa okuma 7 dk 30 sn sürdü. Harf mahreçleri ve tecvid uygulamaları pekiştirilmeli.',
      teacherNotes: 'İlk ay seviye tespiti yapıldı. Boğaz ve dil harfleri talimi başlatıldı.',
      createdAt: '2023-11-20'
    },
    {
      id: 'prep_2023_12',
      monthPeriod: '2023-12',
      date: '2023-12-22',
      durationMinutes: 4.8,
      durationSeconds: 288,
      durationMinutesPart: 4,
      durationSecondsPart: 48,
      pageNumber: 20,
      mahrecScore: 3,
      tecvidScore: 3,
      speedPoints: 19,
      mahrecPoints: 18,
      tecvidPoints: 18,
      indexScore: 55,
      readinessStatus: 'gelismekte',
      estimatedTimeToReady: 'Yaklaşık 3 - 4 Ay Hazırlık Süreci Gerekir',
      feedback: 'Belirgin bir hızlanma var; süre 4 dk 48 sn seviyesine indi. Medler ve tenvin kuralları kavranıyor.',
      teacherNotes: 'Günde 2 sayfa sesli okuma ödevi verildi. Akıcılık gelişiyor.',
      createdAt: '2023-12-22'
    },
    {
      id: 'prep_2024_01',
      monthPeriod: '2024-01',
      date: '2024-01-25',
      durationMinutes: 2.7,
      durationSeconds: 162,
      durationMinutesPart: 2,
      durationSecondsPart: 42,
      pageNumber: 15,
      mahrecScore: 4,
      tecvidScore: 4,
      speedPoints: 30,
      mahrecPoints: 24,
      tecvidPoints: 24,
      indexScore: 78,
      readinessStatus: 'yakinda',
      estimatedTimeToReady: 'Yaklaşık 1 - 2 Ay İçinde Hazır Olabilir',
      feedback: 'Çok güzel ilerleme. Sayfa süresi 2 dk 42 saniyeye düştü. Mahreçler netleşti, tecvid uygulaması başarılı.',
      teacherNotes: 'Son düzlüğe girildi. 120 saniye barajı için günde 5 sayfa tempolu okuma yapılıyor.',
      createdAt: '2024-01-25'
    },
    {
      id: 'prep_2024_02',
      monthPeriod: '2024-02',
      date: '2024-02-28',
      durationMinutes: 1.75,
      durationSeconds: 105,
      durationMinutesPart: 1,
      durationSecondsPart: 45,
      pageNumber: 10,
      mahrecScore: 5,
      tecvidScore: 5,
      speedPoints: 38,
      mahrecPoints: 30,
      tecvidPoints: 30,
      indexScore: 98,
      readinessStatus: 'hazir',
      estimatedTimeToReady: 'Hafızlığa Hemen Başlayabilir (HAZIR)',
      feedback: 'Mükemmel netice! 1 sayfa okuma süresi 1 dk 45 sn (105 saniye). Mahreç ve tecvid fasih. Hafızlığa başlamaya tam hazır.',
      teacherNotes: 'Hafızlık hocasıyla görüşüldü, 1. cüzden ezber başlangıcı onaylandı.',
      createdAt: '2024-02-28'
    }
  ];
}

// Generate default 30 cuz with 20 pages each
export function createInitialCuzProgress(kacinciDonus: number = 1, kacSayfayla: number = 1): Record<number, Record<number, RahlePageStatus>> {
  const result: Record<number, Record<number, RahlePageStatus>> = {};
  
  for (let cuz = 1; cuz <= 30; cuz++) {
    result[cuz] = {};
    for (let page = 1; page <= 20; page++) {
      // In classical ottoman method, pages are memorized in turns (usually from page 20 downwards or page 1 upwards)
      if (kacinciDonus > 1) {
        if (page > 20 - (kacinciDonus - 1)) {
          result[cuz][page] = 'has';
        } else if (page === 20 - (kacinciDonus - 1)) {
          result[cuz][page] = 'ham';
        } else {
          result[cuz][page] = 'unmemorized';
        }
      } else {
        if (cuz <= 15 && page === 20) {
          result[cuz][page] = 'ham';
        } else {
          result[cuz][page] = 'unmemorized';
        }
      }
    }
  }
  return result;
}

// Generate realistic mock daily entries for the last 60 days
export function generateMockDailyEntries(studentName: string, kacinciDonus: number = 1): Record<string, RahleDailyEntry> {
  const entries: Record<string, RahleDailyEntry> = {};
  const today = new Date();

  for (let i = 50; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const dayOfWeek = d.getDay(); // 0 is Sunday

    if (dayOfWeek === 0) {
      // Pazar
      entries[dateStr] = {
        id: `entry_${dateStr}`,
        date: dateStr,
        status: 'pazar',
        donusNo: kacinciDonus,
        createdAt: dateStr
      };
    } else if (i % 17 === 0) {
      // Tatil
      entries[dateStr] = {
        id: `entry_${dateStr}`,
        date: dateStr,
        status: 'tatil',
        donusNo: kacinciDonus,
        teacherNote: 'Resmi Tatil',
        createdAt: dateStr
      };
    } else if (i % 13 === 0) {
      // İzinli / Hasta
      entries[dateStr] = {
        id: `entry_${dateStr}`,
        date: dateStr,
        status: i % 26 === 0 ? 'hasta' : 'izinli',
        donusNo: kacinciDonus,
        teacherNote: 'Mazeretli devamsızlık',
        createdAt: dateStr
      };
    } else if (i % 19 === 0) {
      // Kaldı
      entries[dateStr] = {
        id: `entry_${dateStr}`,
        date: dateStr,
        status: 'kaldi',
        donusNo: kacinciDonus,
        cuzNo: (50 - i) % 30 + 1,
        pageNo: 20,
        mistakeCount: 4,
        score: 60,
        teacherNote: 'Ezber zayıf, takılma çok oldu. Yarın tekrar verilecek.',
        createdAt: dateStr
      };
    } else {
      // Okudu (Başarılı ders)
      const cuzNo = (50 - i) % 30 + 1;
      entries[dateStr] = {
        id: `entry_${dateStr}`,
        date: dateStr,
        status: 'okudu',
        donusNo: kacinciDonus,
        cuzNo,
        pageNo: 20 - (kacinciDonus - 1),
        pageCount: 1,
        hamCuz: cuzNo,
        hamPage: 20 - (kacinciDonus - 1),
        hasCuzRange: `${Math.max(1, cuzNo - 4)}. - ${cuzNo}. Cüz arası has`,
        mistakeCount: i % 3 === 0 ? 1 : 0,
        score: 85 + (i % 15),
        teacherNote: 'Gayet akıcı okudu, tecvid ve mahreçler güzel.',
        createdAt: dateStr
      };
    }
  }

  return entries;
}

// Generate realistic mock history
export function generateMockDonusHistory(): RahleDonusRecord[] {
  return [
    {
      siraNo: 1,
      startDate: '2023-10-01',
      endDate: '2023-11-15',
      totalDays: 45,
      missedDays: 6,
      activeDays: 39,
      hamCount: 30,
      hasCount: 0,
      pagesPerTurn: 1,
      totalCuz: 30,
      totalPages: 30,
      status: 'tamamlandi',
      note: '1. Dönüş başarıyla tamamlandı (Her cüzün 20. sayfası verildi).'
    },
    {
      siraNo: 2,
      startDate: '2023-11-16',
      endDate: '2023-12-30',
      totalDays: 44,
      missedDays: 5,
      activeDays: 39,
      hamCount: 30,
      hasCount: 30,
      pagesPerTurn: 1,
      totalCuz: 30,
      totalPages: 60,
      status: 'tamamlandi',
      note: '2. Dönüş tamamlandı. Has tekrarları pekiştirildi.'
    },
    {
      siraNo: 3,
      startDate: '2024-01-02',
      endDate: undefined,
      totalDays: 32,
      missedDays: 4,
      activeDays: 28,
      hamCount: 22,
      hasCount: 52,
      pagesPerTurn: 1,
      totalCuz: 22,
      totalPages: 82,
      status: 'devam_ediyor',
      note: '3. Dönüş devam ediyor (18. sayfa veriliyor).'
    }
  ];
}

// Helper to detect entries generated specifically by generateMockDailyEntries
function isGeneratedMockDailyEntry(e?: RahleDailyEntry | null): boolean {
  if (!e) return false;
  // Real entries always have full ISO timestamps (e.g. "2026-12-08T10:15:00.000Z"); mock entries used plain YYYY-MM-DD
  const hasMockDateTimestamp = typeof e.createdAt === 'string' && e.createdAt.length === 10 && e.createdAt === e.date;
  if (!hasMockDateTimestamp) return false;
  return (
    e.teacherNote === 'Gayet akıcı okudu, tecvid ve mahreçler güzel.' ||
    e.teacherNote === 'Ezber zayıf, takılma çok oldu. Yarın tekrar verilecek.' ||
    e.teacherNote === 'Mazeretli devamsızlık' ||
    e.teacherNote === 'Resmi Tatil'
  );
}

// Check if a profile contains sample/mock data
export function hasMockData(profile?: RahleStudentProfile | null): boolean {
  if (!profile) return false;
  const hasMockYuzunden = profile.yuzundenRecords?.some(r => r.id.startsWith('prep_2023_') || r.id.startsWith('prep_2024_'));
  const dailyVals = Object.values(profile.dailyEntries || {});
  const mockDailyCount = dailyVals.filter(isGeneratedMockDailyEntry).length;
  const hasMockDaily = mockDailyCount >= 10;
  const hasMockHistory = (profile.donusHistory || []).length === 3 && profile.donusHistory?.[0]?.startDate === '2023-10-01';
  const hasMockCuzProgress =
    (profile.hamSayisi === 22 && profile.hasSayisi === 60 && (hasMockDaily || hasMockHistory || Boolean(hasMockYuzunden))) ||
    (profile.kacinciDonuste === 3 && hasMockDaily);
  return Boolean(hasMockYuzunden || hasMockCuzProgress || hasMockDaily);
}

// Clean all sample/mock data from a profile so real saved entries are NEVER wiped
export function cleanMockProfile(profile: RahleStudentProfile): RahleStudentProfile {
  const isMock = hasMockData(profile);
  const rawHistory = profile.donusHistory || [];
  const hasMockHistory = rawHistory.length === 3 && rawHistory[0]?.startDate === '2023-10-01';
  
  // Filter out any mock yuzunden records
  const cleanYuzunden = (profile.yuzundenRecords || []).filter(
    r => !r.id.startsWith('prep_2023_') && !r.id.startsWith('prep_2024_01') && !r.id.startsWith('prep_2024_02')
  );

  // Only remove entries that match the exact mock generator signature; keep all real user entries intact
  const rawDaily = profile.dailyEntries || {};
  const mockDailyCount = Object.values(rawDaily).filter(isGeneratedMockDailyEntry).length;
  let cleanDaily = rawDaily;
  if (mockDailyCount >= 10) {
    const filtered: Record<string, RahleDailyEntry> = {};
    Object.entries(rawDaily).forEach(([k, val]) => {
      if (!isGeneratedMockDailyEntry(val)) {
        filtered[k] = val;
      }
    });
    cleanDaily = filtered;
  }

  // If cuzPageProgress was the mock initial progress
  let cleanCuz = profile.cuzPageProgress || {};
  let cleanHam = profile.hamSayisi || 0;
  let cleanHas = profile.hasSayisi || 0;
  let cleanDonus = profile.kacinciDonuste || 1;

  if (isMock && profile.hamSayisi === 22 && profile.hasSayisi === 60 && (mockDailyCount >= 10 || hasMockHistory)) {
    cleanCuz = {};
    cleanHam = 0;
    cleanHas = 0;
    cleanDonus = 1;
  }

  let cleanHistory = rawHistory;
  if (cleanHistory.length === 3 && cleanHistory[0].startDate === '2023-10-01') {
    cleanHistory = [];
  }

  return {
    ...profile,
    kacinciDonuste: cleanDonus,
    hamSayisi: cleanHam,
    hasSayisi: cleanHas,
    dailyEntries: cleanDaily,
    donusHistory: cleanHistory,
    cuzPageProgress: cleanCuz,
    yuzundenRecords: cleanYuzunden,
    notes: profile.notes === 'Kabiliyetli ve disiplinli bir öğrenci. Has derslerine özen gösteriyor.' ? '' : (profile.notes || ''),
    advisorTeacher: profile.advisorTeacher === 'Hafız Hocası' ? '' : (profile.advisorTeacher || '')
  };
}

// Create a default student profile (Clean and fresh - no mock data)
export function createDefaultRahleProfile(studentName: string, className: string = 'Hafızlık Havuzu'): RahleStudentProfile {
  return {
    studentName,
    className,
    hafizlikBaslamaTarihi: '',
    kacSayfaylaGidiyor: 1,
    kacinciDonuste: 1,
    donusBaslamaTarihi: '',
    hamSayisi: 0,
    hasSayisi: 0,
    status: 'devam_ediyor',
    dailyEntries: {},
    donusHistory: [],
    cuzPageProgress: {},
    yuzundenRecords: [],
    denemeCuzuRecords: [],
    advisorTeacher: '',
    targetCompletionDate: '',
    notes: ''
  };
}

// Resolve existing profile key or fallback key for a student so moving between pool and Rahle classes never loses data
export function resolveStudentProfileKey(
  profiles: Record<string, RahleStudentProfile>,
  className: string = 'Hafızlık Havuzu',
  studentName: string = ''
): string {
  const cleanClass = className || 'Hafızlık Havuzu';
  const directKey = `${cleanClass}_${studentName}`;
  if (profiles[directKey]) return directKey;
  const norm = (s: any) => String(s || '').trim().toLowerCase();
  const targetNorm = norm(studentName);
  if (!targetNorm) return directKey;

  const existingKey = Object.keys(profiles).find((k) => {
    const prof = profiles[k];
    return (
      k === studentName ||
      k.endsWith(`_${studentName}`) ||
      k.startsWith(`${studentName}_`) ||
      norm(prof?.studentName) === targetNorm
    );
  });
  return existingKey || directKey;
}

export function findStudentRahleProfile(
  profiles: Record<string, RahleStudentProfile>,
  className: string = 'Hafızlık Havuzu',
  studentName: string = ''
): RahleStudentProfile {
  const cleanClass = className || 'Hafızlık Havuzu';
  const resolvedKey = resolveStudentProfileKey(profiles, cleanClass, studentName);
  const norm = (s: any) => String(s || '').trim().toLowerCase();
  const targetNorm = norm(studentName);

  // Merge dailyEntries, yuzundenRecords, denemeCuzuRecords across any duplicate keys for this student
  let mergedDailyEntries: Record<string, RahleDailyEntry> = {};
  let baseProfile: RahleStudentProfile | null = profiles[resolvedKey] || null;

  if (targetNorm) {
    Object.entries(profiles).forEach(([k, prof]) => {
      if (!prof) return;
      const isMatch =
        k === resolvedKey ||
        k === studentName ||
        k.endsWith(`_${studentName}`) ||
        k.startsWith(`${studentName}_`) ||
        norm(prof.studentName) === targetNorm ||
        norm(prof.className) === targetNorm; // Recover from legacy swapped-arg saves

      if (isMatch) {
        if (!baseProfile) baseProfile = prof;
        if (prof.dailyEntries && Object.keys(prof.dailyEntries).length > 0) {
          mergedDailyEntries = {
            ...mergedDailyEntries,
            ...prof.dailyEntries
          };
        }
      }
    });
  }

  if (baseProfile) {
    return {
      ...baseProfile,
      studentName: studentName || baseProfile.studentName,
      className: cleanClass,
      dailyEntries: {
        ...(baseProfile.dailyEntries || {}),
        ...mergedDailyEntries
      }
    };
  }
  return createDefaultRahleProfile(studentName, cleanClass);
}

export interface HafizlikSyncedStats {
  totalHam: number;
  totalHas: number;
  totalMemorizedPages: number;
  percentage: number;
  remainingPages: number;
  totalLessonsGiven: number;
  totalYuzuneOkudu: number;
  totalKaldi: number;
  totalAbsent: number;
  effectiveDonus: number;
  effectivePagesPerTurn: number;
  completedTurns: number;
  currentTurnLessons: number;
  currentTurnRemainingCuz: number;
  effectiveHafizlikStartDate: string;
  effectiveDonusStartDate: string;
  lastLessonDate: string | null;
  lastLessonCuz: number | null;
  lastLessonPage: number | null;
  averageScore: number;
  totalMistakes: number;
  syncedCuzPageProgress: Record<number, Record<number, RahlePageStatus>>;
}

export interface FlattenedRahleLesson {
  id: string;
  date: string;
  lessonOrder: number; // 1 = ana ders, 2+ = ilave ders
  isExtra: boolean;
  donusNo: number;
  cuzNo: number;
  pageNo: number;
  pageCount: number;
  score?: number;
  scoreLevel?: 'zayif' | 'orta' | 'iyi' | 'pekiyi';
  mistakeCount?: number;
  mistakeNotes?: string;
  teacherNote?: string;
}

// Expand a single RahleDailyEntry ('okudu') into [primaryLesson, ...extraLessons]
export function getDayLessons(entry?: RahleDailyEntry | null): FlattenedRahleLesson[] {
  if (!entry || entry.status !== 'okudu') return [];
  const baseDonus = Math.round(Number(entry.donusNo) || 1);
  const lessons: FlattenedRahleLesson[] = [
    {
      id: entry.id || `entry_${entry.date}`,
      date: entry.date,
      lessonOrder: 1,
      isExtra: false,
      donusNo: baseDonus,
      cuzNo: entry.cuzNo || 1,
      pageNo: entry.pageNo || 20,
      pageCount: entry.pageCount || 1,
      score: entry.score,
      scoreLevel: entry.scoreLevel,
      mistakeCount: entry.mistakeCount,
      mistakeNotes: entry.mistakeNotes,
      teacherNote: entry.teacherNote
    }
  ];

  if (Array.isArray(entry.extraLessons) && entry.extraLessons.length > 0) {
    entry.extraLessons.forEach((extra, idx) => {
      if (!extra) return;
      lessons.push({
        id: extra.id || `extra_${entry.date}_${idx + 2}`,
        date: entry.date,
        lessonOrder: idx + 2,
        isExtra: true,
        donusNo: Math.round(Number(extra.donusNo) || baseDonus),
        cuzNo: extra.cuzNo || entry.cuzNo || 1,
        pageNo: extra.pageNo || entry.pageNo || 20,
        pageCount: extra.pageCount || 1,
        score: extra.score,
        scoreLevel: extra.scoreLevel,
        mistakeCount: extra.mistakeCount,
        mistakeNotes: extra.mistakeNotes,
        teacherNote: extra.teacherNote
      });
    });
  }

  return lessons;
}

// Count total lessons given on a single day (0 if not 'okudu')
export function getDayLessonCount(entry?: RahleDailyEntry | null): number {
  if (!entry || entry.status !== 'okudu') return 0;
  return 1 + (Array.isArray(entry.extraLessons) ? entry.extraLessons.filter(Boolean).length : 0);
}

// Build a synchronized 30 cüz x 20 sayfa map from completed turns and active turn lesson entries
function buildSyncedCuzPageProgress(
  effectiveDonus: number,
  completedTurns: number,
  activeTurnLessons: FlattenedRahleLesson[],
  targetHamCount: number
): Record<number, Record<number, RahlePageStatus>> {
  const result: Record<number, Record<number, RahlePageStatus>> = {};

  for (let cuz = 1; cuz <= 30; cuz++) {
    result[cuz] = {};
    for (let page = 1; page <= 20; page++) {
      // Completed prior turns occupy pages 20 down to (20 - completedTurns + 1)
      if (completedTurns > 0 && page > 20 - completedTurns) {
        result[cuz][page] = 'has';
      } else {
        result[cuz][page] = 'unmemorized';
      }
    }
  }

  if (targetHamCount <= 0 || completedTurns >= 20) {
    return result;
  }

  const currentTurnPage = Math.max(1, Math.min(20, 20 - (effectiveDonus - 1)));
  const markedCuz = new Set<number>();

  // First mark explicitly entered cüz numbers from active turn lessons
  activeTurnLessons.forEach((lesson) => {
    if (markedCuz.size >= targetHamCount) return;
    const c = Number(lesson.cuzNo);
    if (Number.isFinite(c) && c >= 1 && c <= 30 && !markedCuz.has(c)) {
      if (result[c][currentTurnPage] !== 'has') {
        result[c][currentTurnPage] = 'ham';
        markedCuz.add(c);
      }
    }
  });

  // Fill remaining slots sequentially if lessons share a default cüzNo
  if (markedCuz.size < targetHamCount) {
    for (let c = 1; c <= 30 && markedCuz.size < targetHamCount; c++) {
      if (!markedCuz.has(c) && result[c][currentTurnPage] !== 'has') {
        result[c][currentTurnPage] = 'ham';
        markedCuz.add(c);
      }
    }
  }

  return result;
}

// Calculate total memorized pages, Ham/Has counts, turn & pace synchronized directly from dailyEntries (including extraLessons)
export function calculateHafizlikStats(profile: RahleStudentProfile): HafizlikSyncedStats {
  const entries = Object.values(profile.dailyEntries || {});
  const okuduEntries = entries
    .filter((e) => e && e.status === 'okudu')
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const okuduLessons: FlattenedRahleLesson[] = okuduEntries.flatMap((e) => getDayLessons(e));
  const totalLessonsGiven = okuduLessons.length;
  const totalYuzuneOkudu = entries.filter((e) => e && e.status === 'yuzune_okudu').length;
  const totalKaldi = entries.filter((e) => e && e.status === 'kaldi').length;
  const totalAbsent = entries.filter((e) => e && ['gelmedi', 'hasta', 'izinli'].includes(e.status)).length;

  let scoreSum = 0;
  let scoreCount = 0;
  let totalMistakes = 0;
  okuduLessons.forEach((lesson) => {
    if (typeof lesson.score === 'number' && !Number.isNaN(lesson.score)) {
      scoreSum += lesson.score;
      scoreCount++;
    }
    if (typeof lesson.mistakeCount === 'number' && !Number.isNaN(lesson.mistakeCount)) {
      totalMistakes += lesson.mistakeCount;
    }
  });
  const averageScore = scoreCount > 0 ? Math.round(scoreSum / scoreCount) : 0;

  // Determine base turn from profile, lesson entries, and history
  const profileDonus = Math.max(1, Math.min(20, Math.round(Number(profile.kacinciDonuste) || 1)));
  let maxEntryDonus = 1;
  okuduLessons.forEach((lesson) => {
    const d = Math.round(Number(lesson.donusNo) || 0);
    if (d >= 1 && d <= 20 && d > maxEntryDonus) {
      maxEntryDonus = d;
    }
  });

  let maxHistoryDonus = 1;
  (profile.donusHistory || []).forEach((rec) => {
    const s = Math.round(Number(rec.siraNo) || 0);
    if (s >= 1 && s <= 20) {
      const candidate = rec.status === 'tamamlandi' ? Math.min(20, s + 1) : s;
      if (candidate > maxHistoryDonus) maxHistoryDonus = candidate;
    }
  });

  const baseDonus = Math.max(profileDonus, maxEntryDonus, maxHistoryDonus);

  // Identify lessons belonging to the current turn (baseDonus)
  let currentTurnSourceLessons: FlattenedRahleLesson[] = [];
  if (okuduLessons.length > 0) {
    const exactDonusLessons = okuduLessons.filter((l) => Math.round(Number(l.donusNo) || 1) === baseDonus);
    if (exactDonusLessons.length > 0) {
      currentTurnSourceLessons = exactDonusLessons;
    } else if (profile.donusBaslamaTarihi) {
      const postStartLessons = okuduLessons.filter((l) => (l.date || '') >= profile.donusBaslamaTarihi);
      if (postStartLessons.length > 0) {
        currentTurnSourceLessons = postStartLessons;
      } else {
        // Fallback: entries exist before donusBaslamaTarihi under an older donusNo
        const remainder = ((okuduLessons.length - 1) % 30) + 1;
        currentTurnSourceLessons = okuduLessons.slice(-remainder);
      }
    } else {
      const remainder = ((okuduLessons.length - 1) % 30) + 1;
      currentTurnSourceLessons = okuduLessons.slice(-remainder);
    }
  }

  // Handle >30 lesson overflow inside a turn automatically advancing effectiveDonus
  const overflowTurns =
    currentTurnSourceLessons.length > 30
      ? Math.floor((currentTurnSourceLessons.length - 1) / 30)
      : 0;
  const effectiveDonus = Math.min(20, baseDonus + overflowTurns);
  const activeTurnLessons =
    overflowTurns > 0
      ? currentTurnSourceLessons.slice(overflowTurns * 30)
      : currentTurnSourceLessons;

  // Read any explicitly persisted cuzPageProgress as secondary fallback when no lessons exist
  let storedHam = 0;
  let storedHas = 0;
  const cuzProgress = profile.cuzPageProgress || {};
  for (let c = 1; c <= 30; c++) {
    const pages = cuzProgress[c] || {};
    for (let p = 1; p <= 20; p++) {
      if (pages[p] === 'has') storedHas++;
      else if (pages[p] === 'ham') storedHam++;
    }
  }

  const completedTurns = Math.max(0, Math.min(20, effectiveDonus - 1));
  let totalHas = 0;
  let totalHam = 0;

  if (okuduLessons.length > 0) {
    totalHas = Math.min(600, completedTurns * 30);
    const activeCount = Math.min(30, activeTurnLessons.length);
    totalHam = Math.min(Math.max(0, 600 - totalHas), activeCount);
  } else {
    // No daily entries yet: reflect completed turns from profile/history + any stored cuzPageProgress
    totalHas = Math.min(600, Math.max(storedHas, completedTurns * 30));
    totalHam = Math.min(Math.max(0, 600 - totalHas), storedHam);
  }

  const totalMemorizedPages = Math.min(600, totalHam + totalHas);
  const remainingPages = Math.max(0, 600 - totalMemorizedPages);
  const percentage =
    totalMemorizedPages <= 0
      ? 0
      : totalMemorizedPages >= 600
      ? 100
      : Math.max(1, Math.round((totalMemorizedPages / 600) * 100));

  const latestOkudu = okuduLessons.length > 0 ? okuduLessons[okuduLessons.length - 1] : null;
  const firstOkudu = okuduLessons.length > 0 ? okuduLessons[0] : null;
  const firstActiveTurnLesson = activeTurnLessons.length > 0 ? activeTurnLessons[0] : null;

  const profilePagesPerTurn = Math.max(1, Math.min(20, Math.round(Number(profile.kacSayfaylaGidiyor) || 1)));
  const latestEntryPageCount = Math.round(Number(latestOkudu?.pageCount) || 0);
  const effectivePagesPerTurn =
    profilePagesPerTurn > 1
      ? profilePagesPerTurn
      : latestEntryPageCount >= 1 && latestEntryPageCount <= 20
      ? latestEntryPageCount
      : profilePagesPerTurn;

  const effectiveHafizlikStartDate = profile.hafizlikBaslamaTarihi || firstOkudu?.date || '';
  const effectiveDonusStartDate = profile.donusBaslamaTarihi || firstActiveTurnLesson?.date || '';

  const syncedCuzPageProgress = buildSyncedCuzPageProgress(
    effectiveDonus,
    completedTurns,
    activeTurnLessons,
    totalHam
  );

  return {
    totalHam,
    totalHas,
    totalMemorizedPages,
    percentage,
    remainingPages,
    totalLessonsGiven,
    totalYuzuneOkudu,
    totalKaldi,
    totalAbsent,
    effectiveDonus,
    effectivePagesPerTurn,
    completedTurns,
    currentTurnLessons: totalHam,
    currentTurnRemainingCuz: Math.max(0, 30 - totalHam),
    effectiveHafizlikStartDate,
    effectiveDonusStartDate,
    lastLessonDate: latestOkudu?.date || null,
    lastLessonCuz: latestOkudu?.cuzNo ?? null,
    lastLessonPage: latestOkudu?.pageNo ?? null,
    averageScore,
    totalMistakes,
    syncedCuzPageProgress
  };
}

// Synchronize persisted RahleStudentProfile fields from its dailyEntries so all views & Firestore stay consistent
export function syncRahleProfileFromEntries(profile: RahleStudentProfile): RahleStudentProfile {
  const stats = calculateHafizlikStats(profile);
  const isCompleted = stats.totalMemorizedPages >= 600;
  return {
    ...profile,
    kacinciDonuste: stats.effectiveDonus,
    kacSayfaylaGidiyor: stats.effectivePagesPerTurn,
    hamSayisi: stats.totalHam,
    hasSayisi: stats.totalHas,
    hafizlikBaslamaTarihi: profile.hafizlikBaslamaTarihi || stats.effectiveHafizlikStartDate,
    donusBaslamaTarihi: profile.donusBaslamaTarihi || stats.effectiveDonusStartDate,
    cuzPageProgress: stats.syncedCuzPageProgress,
    status: isCompleted ? 'mezun' : profile.status === 'mezun' && !isCompleted ? 'devam_ediyor' : profile.status
  };
}

export interface SyncedDonusHistoryItem extends RahleDonusRecord {
  isAutoDerived?: boolean;
  savedIndex?: number;
}

// Build synchronized Dönüş & Hatim history combining manual records with live dailyEntries
export function buildSyncedDonusHistory(profile: RahleStudentProfile): SyncedDonusHistoryItem[] {
  const stats = calculateHafizlikStats(profile);
  const savedHistory = profile.donusHistory || [];
  const allEntries = Object.values(profile.dailyEntries || {}).sort((a, b) =>
    (a.date || '').localeCompare(b.date || '')
  );

  const savedByTurn = new Map<number, { rec: RahleDonusRecord; index: number }>();
  savedHistory.forEach((rec, index) => {
    savedByTurn.set(rec.siraNo, { rec, index });
  });

  // If no activity at all (1. dönüş, 0 lessons, 0 saved records), return empty array
  if (stats.effectiveDonus === 1 && stats.totalLessonsGiven === 0 && savedHistory.length === 0) {
    return [];
  }

  const maxTurn = Math.max(
    stats.effectiveDonus,
    ...savedHistory.map((r) => r.siraNo || 1)
  );

  const result: SyncedDonusHistoryItem[] = [];

  for (let turn = 1; turn <= maxTurn; turn++) {
    const saved = savedByTurn.get(turn);
    const isCurrentTurn = turn === stats.effectiveDonus;
    const isPastTurn = turn < stats.effectiveDonus;

    const turnEntries = allEntries.filter((e) => Math.round(Number(e.donusNo) || 0) === turn);
    const turnOkuduLessonCount = turnEntries.reduce((sum, e) => sum + getDayLessonCount(e), 0);
    const turnMissed = turnEntries.filter((e) =>
      ['kaldi', 'gelmedi', 'hasta', 'izinli'].includes(e.status)
    );

    if (saved) {
      // Keep manual record, while syncing live current-turn numbers if it's ongoing
      if (isCurrentTurn && saved.rec.status === 'devam_ediyor') {
        const startDate = saved.rec.startDate || stats.effectiveDonusStartDate || '-';
        const activeDays = Math.max(saved.rec.activeDays || 0, stats.currentTurnLessons);
        const missedDays = Math.max(saved.rec.missedDays || 0, turnMissed.length);
        const spanDays =
          startDate && startDate !== '-' && stats.lastLessonDate
            ? Math.max(
                activeDays + missedDays,
                Math.round(
                  (new Date(stats.lastLessonDate).getTime() - new Date(startDate).getTime()) /
                    (1000 * 60 * 60 * 24)
                ) + 1
              )
            : activeDays + missedDays;

        result.push({
          ...saved.rec,
          startDate,
          totalDays: Math.max(1, spanDays),
          activeDays,
          missedDays,
          hamCount: stats.totalHam,
          hasCount: stats.totalHas,
          pagesPerTurn: stats.effectivePagesPerTurn,
          totalCuz: stats.currentTurnLessons,
          totalPages: stats.totalMemorizedPages,
          status: stats.currentTurnLessons >= 30 ? 'tamamlandi' : 'devam_ediyor',
          savedIndex: saved.index,
          isAutoDerived: false
        });
      } else {
        result.push({
          ...saved.rec,
          savedIndex: saved.index,
          isAutoDerived: false
        });
      }
      continue;
    }

    // Auto-derive missing turn row from daily entries and current progress
    if (isPastTurn) {
      const startDate = turnEntries[0]?.date || (turn === 1 ? stats.effectiveHafizlikStartDate : '') || '-';
      const endDate = turnEntries.length > 0 ? turnEntries[turnEntries.length - 1].date : undefined;
      const activeDays = turnOkuduLessonCount > 0 ? turnOkuduLessonCount : 30;
      const missedDays = turnMissed.length;
      const totalDays =
        startDate !== '-' && endDate
          ? Math.max(
              activeDays + missedDays,
              Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1
            )
          : activeDays + missedDays;

      result.push({
        siraNo: turn,
        startDate,
        endDate: endDate || 'Tamamlandı',
        totalDays,
        missedDays,
        activeDays,
        hamCount: 30,
        hasCount: (turn - 1) * 30,
        pagesPerTurn: Math.min(turn, stats.effectivePagesPerTurn),
        totalCuz: 30,
        totalPages: turn * 30,
        status: 'tamamlandi',
        note: `${turn}. Dönüş tamamlandı.`,
        isAutoDerived: true
      });
    } else if (isCurrentTurn) {
      const startDate = stats.effectiveDonusStartDate || turnEntries[0]?.date || '-';
      const activeDays = stats.currentTurnLessons;
      const missedDays = turnMissed.length > 0 ? turnMissed.length : stats.totalAbsent + stats.totalKaldi;
      const endRef = stats.lastLessonDate || new Date().toISOString().split('T')[0];
      const totalDays =
        startDate && startDate !== '-'
          ? Math.max(
              activeDays + missedDays,
              Math.round((new Date(endRef).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1
            )
          : activeDays + missedDays;

      result.push({
        siraNo: turn,
        startDate,
        endDate: stats.currentTurnLessons >= 30 ? stats.lastLessonDate || undefined : undefined,
        totalDays: Math.max(0, totalDays),
        missedDays,
        activeDays,
        hamCount: stats.totalHam,
        hasCount: stats.totalHas,
        pagesPerTurn: stats.effectivePagesPerTurn,
        totalCuz: stats.currentTurnLessons,
        totalPages: stats.totalMemorizedPages,
        status: stats.currentTurnLessons >= 30 ? 'tamamlandi' : 'devam_ediyor',
        note: `${turn}. Dönüş ders girişlerinden otomatik hesaplandı.`,
        isAutoDerived: true
      });
    }
  }

  return result;
}

// HETS Status label and color helper
export function getStatusBadge(status: string) {
  switch (status) {
    case 'okudu':
      return { label: 'Okudu', short: 'Ders', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
    case 'yuzune_okudu':
      return { label: 'Yüzüne Okudu', short: 'YO', bg: 'bg-sky-100 text-sky-800 border-sky-300' };
    case 'kaldi':
      return { label: 'Kaldı', short: 'K', bg: 'bg-rose-100 text-rose-800 border-rose-300' };
    case 'tatil':
      return { label: 'Tatil', short: 'T', bg: 'bg-purple-100 text-purple-800 border-purple-300' };
    case 'izinli':
      return { label: 'İzinli', short: 'İ', bg: 'bg-amber-100 text-amber-800 border-amber-300' };
    case 'hasta':
      return { label: 'Hasta', short: 'H', bg: 'bg-orange-100 text-orange-800 border-orange-300' };
    case 'gelmedi':
      return { label: 'Gelmedi', short: 'G', bg: 'bg-rose-100 text-rose-800 border-rose-300' };
    case 'pazar':
      return { label: 'Pazar', short: 'P', bg: 'bg-gray-100 text-gray-500 border-gray-200' };
    case 'kayitsiz_sure':
      return { label: 'Kayıtsız Süre', short: 'KS', bg: 'bg-gray-100 text-gray-600 border-gray-200' };
    default:
      return { label: 'Girilmedi', short: '-', bg: 'bg-gray-50 text-gray-400 border-gray-200' };
  }
}

// -------------------------------------------------------------
// DENEME CÜZÜ (TRIAL JUZ) EVALUATION & SIMULATION ENGINE
// -------------------------------------------------------------

// Calculate simulation results based on 1-month Deneme Cüzü records
export function calculateDenemeSimulation(
  records: RahleDenemeDailyRecord[],
  customSettings?: Partial<RahleDenemeSettings>
): RahleDenemeSimulationResult {
  const activeRecords = records || [];
  const totalDaysEvaluated = activeRecords.length;

  if (totalDaysEvaluated === 0) {
    return {
      overallPotentialScore: 0,
      potentialLevel: 'destek_gerekli',
      potentialTitle: 'Henüz Değerlendirme Verisi Girilmedi',
      estimatedCompletionMonthsMin: 24,
      estimatedCompletionMonthsMax: 36,
      estimatedCompletionDate: 'Belirsiz',
      recommendedPagesPerTurn: 1,
      recommendedDailyHours: 4,
      dailyEzberAvg: 0,
      hasRetentionAvg: 0,
      avgGalatCount: 0,
      attendanceRate: 0,
      totalDaysEvaluated: 0,
      strengths: [],
      risksAndSuggestions: ['1 aylık Deneme Cüzü takvimine günlük ders değerlendirmelerini girerek simülasyonu başlatın.'],
      verdictSummary: 'Öğrencinin hafızlık potansiyelini ve tahmini bitirme süresini hesaplamak için en az 7-10 günlük deneme cüzü verisi girilmesi önerilir.'
    };
  }

  // 1. Günlük Ezber Ortalaması (0-100)
  const ezberSum = activeRecords.reduce((acc, r) => acc + (r.dailyEzberScore ?? 0), 0);
  const dailyEzberAvg = Math.round(ezberSum / totalDaysEvaluated);

  // 2. Has Hatırlama Ortalaması (0-100)
  const hasSum = activeRecords.reduce((acc, r) => acc + (r.hasRetentionScore ?? 0), 0);
  const hasRetentionAvg = Math.round(hasSum / totalDaysEvaluated);

  // 3. Ortalama Galat (Hata) Sayısı
  const galatSum = activeRecords.reduce((acc, r) => acc + (r.galatCount ?? 0), 0);
  const avgGalatCount = Number((galatSum / totalDaysEvaluated).toFixed(1));
  // Galat puanı: 0 galat -> 100, her galat ~18 puan kırar, minimum 0
  const galatScore = Math.max(0, Math.min(100, Math.round(100 - avgGalatCount * 18)));

  // 4. Ders Devamlılığı (Tam verdi = 100, Eksik = 60, Mazeretli = 40, Kaldı/Gelmedi = 0)
  const attendedScoreSum = activeRecords.reduce((acc, r) => {
    if (r.attendanceStatus === 'verdi') return acc + 100;
    if (r.attendanceStatus === 'eksik') return acc + 60;
    if (r.attendanceStatus === 'izinli') return acc + 40;
    return acc;
  }, 0);
  const attendanceRate = Math.round(attendedScoreSum / totalDaysEvaluated);

  // Genel Hafızlık Potansiyel Skoru (0-100)
  // Ağırlıklar: Günlük Ezber %30, Has Durumu %30, Galat (Telaffuz Hassasiyeti) %20, Devamlılık %20
  const overallPotentialScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        (dailyEzberAvg * 0.30) +
        (hasRetentionAvg * 0.30) +
        (galatScore * 0.20) +
        (attendanceRate * 0.20)
      )
    )
  );

  let potentialLevel: 'ustun' | 'guclu' | 'dengeli' | 'destek_gerekli' | 'hazir_degil';
  let potentialTitle: string;
  let estimatedCompletionMonthsMin: number;
  let estimatedCompletionMonthsMax: number;
  let recommendedPagesPerTurn: number;
  let recommendedDailyHours: number;
  let verdictSummary: string;
  const strengths: string[] = [];
  const risksAndSuggestions: string[] = [];

  // Güçlü yönler analizi
  if (dailyEzberAvg >= 85) strengths.push('Günlük ezber kapasitesi çok yüksek; yeni sayfayı hızlı kavrayıp ezberleyebiliyor.');
  if (hasRetentionAvg >= 85) strengths.push('Has tutma (dünkü dersi hatırlama) refleksi çok kuvvetli; ezber zihnine sağlam yerleşiyor.');
  if (avgGalatCount <= 1.0) strengths.push('Galed (telaffuz hata) sayısı sıfıra yakın; fasih okuma, mahreç ve tecvid disiplini kusursuz.');
  if (attendanceRate >= 90) strengths.push('Ders verme devamlılığı ve disiplini mükemmel; kesintisiz ve firesiz ders veriyor.');
  if (strengths.length === 0) strengths.push('Düzenli rehberlik ve sıkı takip ile gelişim potansiyeli mevcut.');

  // Riskler ve öneriler analizi
  if (hasRetentionAvg < 70) {
    risksAndSuggestions.push('Has (dünkü dersi hatırlama) puanı zayıf seyrediyor. Akşam ezberinden sonra sabah ders vermeden önce en az 2 tam pekiştirme tekrarı yapılmalıdır.');
  }
  if (avgGalatCount >= 2.0) {
    risksAndSuggestions.push(`Sayfa başına ortalama ${avgGalatCount} galed (telaffuz hatası) tespit edildi. Ezbere geçmeden önce hocadan yüzünden talim dinletisi alınmalıdır.`);
  }
  if (attendanceRate < 75) {
    risksAndSuggestions.push('Ders verme devamlılığında aksamalar ve devamsızlıklar var. Hafızlıkta en kritik kural olan "firesiz her gün ders verme" disiplini oturtulmalıdır.');
  }
  if (dailyEzberAvg < 65) {
    risksAndSuggestions.push('Günlük ham ezberi yetiştirmekte zorlanıyor. Günlük çalışma süresi artırılmalı veya sayfa yarım sayfaya bölünerek tempo alıştırılmalıdır.');
  }
  if (risksAndSuggestions.length === 0) {
    risksAndSuggestions.push('Mevcut yüksek temponun korunması ve hafızlık 1. cüzüne güvenle başlanması tavsiye edilir.');
  }

  // Derecelendirme ve Tahmini Süre Projeksiyonu
  if (overallPotentialScore >= 88) {
    potentialLevel = 'ustun';
    potentialTitle = 'Üstün Hafızlık Potansiyeli (Çok Hızlı / Güçlü Hafız)';
    estimatedCompletionMonthsMin = 10;
    estimatedCompletionMonthsMax = 14;
    recommendedPagesPerTurn = 2;
    recommendedDailyHours = 3.5;
    verdictSummary = 'Tebrikler! Öğrenci Deneme Cüzü sürecinde hem günlük ezber kabiliyeti, hem dünkü dersi hatırlama (has) gücü, hem de düşük galat sayısı ile üstün bir başarı sergilemiştir. Hafızlık programına 1. cüzden güvenle başlatılabilir; 2 sayfa usulüne hızla geçiş yapabilir.';
  } else if (overallPotentialScore >= 75) {
    potentialLevel = 'guclu';
    potentialTitle = 'Güçlü / Standart Hızlı Hafızlık Potansiyeli';
    estimatedCompletionMonthsMin = 14;
    estimatedCompletionMonthsMax = 18;
    recommendedPagesPerTurn = 1;
    recommendedDailyHours = 4.0;
    verdictSummary = 'Öğrencinin hafızlık potansiyeli sağlam ve umut verici. Deneme cüzü verileri standart bir tempoda 14-18 ay içerisinde hafızlığını tamamlayabileceğini göstermektedir. 1 sayfa usulüyle başlanıp ilk 5 dönüşten sonra 2 sayfaya yükseltilmesi uygundur.';
  } else if (overallPotentialScore >= 60) {
    potentialLevel = 'dengeli';
    potentialTitle = 'Dengeli / Düzenli Takip Gerektiren Hafızlık Potansiyeli';
    estimatedCompletionMonthsMin = 19;
    estimatedCompletionMonthsMax = 24;
    recommendedPagesPerTurn = 1;
    recommendedDailyHours = 4.5;
    verdictSummary = 'Öğrenci hafızlık yapabilecek kapasitededir ancak ezberin kalıcı olması için Has tekrarlarına ve ders devamlılığına özel ihtimam gösterilmelidir. Yaklaşık 2 yıllık dengeli bir süreç öngörülmektedir.';
  } else if (overallPotentialScore >= 45) {
    potentialLevel = 'destek_gerekli';
    potentialTitle = 'Destek & Takviye Gerektiren Hafızlık Potansiyeli';
    estimatedCompletionMonthsMin = 26;
    estimatedCompletionMonthsMax = 32;
    recommendedPagesPerTurn = 1;
    recommendedDailyHours = 5.0;
    verdictSummary = 'Deneme cüzü sürecinde ezber çıkarma veya dünü hatırlamada zorlanmalar gözlemlenmiştir. Doğrudan ağır hafızlık temposuna girmeden önce 2-3 haftalık ek takviye ve pekiştirme yapılması veya yarım sayfa usulüyle başlanması tavsiye edilir.';
  } else {
    potentialLevel = 'hazir_degil';
    potentialTitle = 'Hafızlığa Henüz Hazır Değil (Hazırlık Tekrarı Tavsiyesi)';
    estimatedCompletionMonthsMin = 34;
    estimatedCompletionMonthsMax = 42;
    recommendedPagesPerTurn = 1;
    recommendedDailyHours = 5.0;
    verdictSummary = 'Öğrencinin mevcut 1 aylık deneme cüzü performansı, tam hafızlık yükünü taşımakta zorlanacağını göstermektedir. Yüzünden okuma akıcılığı, mahreç talimi ve kısa sure ezberleri ile zihinsel hazırlığın bir süre daha sürdürülmesi öğrencinin menfaatinedir.';
  }

  // Tahmini Tamamlama Tarihi (Bugünden itibaren min-max ortalama ay ekle)
  const today = new Date();
  const avgMonths = Math.round((estimatedCompletionMonthsMin + estimatedCompletionMonthsMax) / 2);
  const targetDateObj = new Date(today);
  targetDateObj.setMonth(targetDateObj.getMonth() + avgMonths);
  const estimatedCompletionDate = targetDateObj.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });

  return {
    overallPotentialScore,
    potentialLevel,
    potentialTitle,
    estimatedCompletionMonthsMin,
    estimatedCompletionMonthsMax,
    estimatedCompletionDate,
    recommendedPagesPerTurn,
    recommendedDailyHours,
    dailyEzberAvg,
    hasRetentionAvg,
    avgGalatCount,
    attendanceRate,
    totalDaysEvaluated,
    strengths,
    risksAndSuggestions,
    verdictSummary
  };
}

// Generate realistic 26-day Amme Cüzü trial records for demonstration
export function generateMockDenemeRecords(studentName?: string): RahleDenemeDailyRecord[] {
  const ammeSurahs = [
    { page: 1, surah: 'Nebe Suresi (1-30)', galat: 0, ezber: 95, has: 90, status: 'verdi' },
    { page: 2, surah: 'Nebe (31-40) & Naziat (1-15)', galat: 1, ezber: 90, has: 85, status: 'verdi' },
    { page: 3, surah: 'Naziat Suresi (16-46)', galat: 1, ezber: 88, has: 85, status: 'verdi' },
    { page: 4, surah: 'Abese Suresi (1-42)', galat: 0, ezber: 95, has: 90, status: 'verdi' },
    { page: 5, surah: 'Tekvir Suresi (1-29)', galat: 0, ezber: 92, has: 90, status: 'verdi' },
    { page: 6, surah: 'İnfitar & Mutaffifin (1-17)', galat: 2, ezber: 80, has: 75, status: 'verdi' },
    { page: 7, surah: 'Mutaffifin Suresi (18-36)', galat: 1, ezber: 85, has: 80, status: 'verdi' },
    { page: 8, surah: 'İnşikak Suresi (1-25)', galat: 0, ezber: 95, has: 90, status: 'verdi' },
    { page: 9, surah: 'Büruc Suresi (1-22)', galat: 1, ezber: 90, has: 88, status: 'verdi' },
    { page: 10, surah: 'Tarık & A\'la Suresi', galat: 0, ezber: 95, has: 92, status: 'verdi' },
    { page: 11, surah: 'Gaşiye & Fecr (1-14)', galat: 1, ezber: 88, has: 85, status: 'verdi' },
    { page: 12, surah: 'Fecr Suresi (15-30)', galat: 0, ezber: 92, has: 90, status: 'verdi' },
    { page: 13, surah: 'Beled & Şems Suresi', galat: 0, ezber: 95, has: 95, status: 'verdi' },
    { page: 14, surah: 'Leyl & Duha Suresi', galat: 1, ezber: 90, has: 88, status: 'verdi' },
    { page: 15, surah: 'İnşirah, Tin, Alak', galat: 2, ezber: 82, has: 80, status: 'verdi' },
    { page: 16, surah: 'Kadir, Beyyine Suresi', galat: 1, ezber: 85, has: 82, status: 'verdi' },
    { page: 17, surah: 'Zilzal, Adiyat, Karia', galat: 0, ezber: 95, has: 90, status: 'verdi' },
    { page: 18, surah: 'Tekasür, Asr, Hümeze, Fil', galat: 0, ezber: 95, has: 95, status: 'verdi' },
    { page: 19, surah: 'Kureyş, Maun, Kevser, Kafirun', galat: 0, ezber: 98, has: 95, status: 'verdi' },
    { page: 20, surah: 'Nasr, Tebbet, İhlas, Felak, Nas', galat: 0, ezber: 100, has: 100, status: 'verdi' },
    { page: 21, surah: 'Genel Haslama 1 (Nebe - İnşikak)', galat: 1, ezber: 90, has: 90, status: 'verdi' },
    { page: 22, surah: 'Genel Haslama 2 (Büruc - Nas)', galat: 0, ezber: 95, has: 95, status: 'verdi' },
    { page: 23, surah: 'Tam Cüz Pişirme Tekrarı', galat: 1, ezber: 92, has: 92, status: 'verdi' },
    { page: 24, surah: 'Komisyon Önü Cüz Dinletisi', galat: 0, ezber: 96, has: 95, status: 'verdi' }
  ];

  const now = new Date();
  const records: RahleDenemeDailyRecord[] = [];

  ammeSurahs.forEach((item, index) => {
    const dayDate = new Date(now);
    dayDate.setDate(dayDate.getDate() - (ammeSurahs.length - index));
    const dateStr = dayDate.toISOString().split('T')[0];

    records.push({
      id: `deneme_${index + 1}_${dateStr}`,
      date: dateStr,
      dayNumber: index + 1,
      juzNo: 30,
      pageNo: item.page,
      surahName: item.surah,
      dailyEzberScore: item.ezber,
      dailyEzberStatus: item.ezber >= 90 ? 'tam' : (item.ezber >= 75 ? 'iyi' : 'yarim'),
      hasRetentionScore: item.has,
      hasStatus: item.has >= 90 ? 'cok_kuvvetli' : (item.has >= 80 ? 'iyi' : 'orta'),
      galatCount: item.galat,
      galatSeverity: item.galat === 0 ? 'yok' : (item.galat === 1 ? 'hafif' : 'orta'),
      galatNotes: item.galat === 0 ? 'Hatasız, fasih okuyuş' : (item.galat === 1 ? '1 ufak med/tutma takılması' : '2 lahn hatası, düzeltildi'),
      attendanceStatus: item.status as any,
      teacherNote: `${index + 1}. gün deneme dersi başarıyla dinlendi. Has durumu dengeli.`,
      evaluatedBy: 'Hafızlık Eğiticisi',
      createdAt: dateStr
    });
  });

  return records;
}

export const PAGES_PER_CUZ = 20;
export const CUZ_PER_HATIM = 30;
export const PAGES_PER_HATIM = PAGES_PER_CUZ * CUZ_PER_HATIM; // 600 sayfa = 30 cüz = 1 Hatim

export interface YuzundenHatimStats {
  totalPagesRead: number;
  totalCuzCompleted: number;
  totalCuzDecimal: number;
  autoCompletedHatims: number;
  priorHatims: number;
  completedHatims: number;
  currentHatimNumber: number;
  pagesInCurrentHatim: number;
  completedCuzInCurrentHatim: number;
  currentCuzNumber: number;
  pagesInCurrentCuz: number;
  remainingPagesForNextHatim: number;
  currentHatimPct: number;
  averageDailyPages: number;
  last7DaysPages: number;
  readingDaysCount: number;
  latestReading: RahleYuzundenDailyReading | null;
}

export function calculateYuzundenHatimStats(
  readings: RahleYuzundenDailyReading[] = [],
  priorHatimsRaw: number = 0
): YuzundenHatimStats {
  const priorHatims = Math.max(0, Math.floor(Number(priorHatimsRaw) || 0));
  const validReadings = (readings || [])
    .filter((r) => r && Number(r.pagesRead) > 0)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const totalPagesRead = validReadings.reduce((sum, r) => sum + Math.max(0, Math.round(Number(r.pagesRead) || 0)), 0);
  const autoCompletedHatims = Math.floor(totalPagesRead / PAGES_PER_HATIM);
  const completedHatims = priorHatims + autoCompletedHatims;
  const currentHatimNumber = completedHatims + 1;

  const pagesInCurrentHatim = totalPagesRead % PAGES_PER_HATIM;
  const completedCuzInCurrentHatim = Math.floor(pagesInCurrentHatim / PAGES_PER_CUZ);
  const currentCuzNumber = Math.min(CUZ_PER_HATIM, completedCuzInCurrentHatim + 1);
  const pagesInCurrentCuz = pagesInCurrentHatim % PAGES_PER_CUZ;
  const remainingPagesForNextHatim = PAGES_PER_HATIM - pagesInCurrentHatim;
  const currentHatimPct = Math.round((pagesInCurrentHatim / PAGES_PER_HATIM) * 100);

  const totalCuzCompleted = Math.floor(totalPagesRead / PAGES_PER_CUZ);
  const totalCuzDecimal = Math.round((totalPagesRead / PAGES_PER_CUZ) * 10) / 10;

  // Group by unique calendar day so multiple entries on the same day count as 1 reading day for average
  const byDay = new Map<string, number>();
  validReadings.forEach((r) => {
    const dayKey = r.date || r.id;
    byDay.set(dayKey, (byDay.get(dayKey) || 0) + Math.max(0, Math.round(Number(r.pagesRead) || 0)));
  });
  const readingDaysCount = byDay.size;
  const averageDailyPages = readingDaysCount > 0 ? Math.round((totalPagesRead / readingDaysCount) * 10) / 10 : 0;

  // Last 7 days total
  const now = new Date();
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 6);
  const cutoffIso = `${sevenDaysAgo.getFullYear()}-${String(sevenDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(sevenDaysAgo.getDate()).padStart(2, '0')}`;
  const last7DaysPages = validReadings
    .filter((r) => (r.date || '') >= cutoffIso)
    .reduce((sum, r) => sum + Math.max(0, Math.round(Number(r.pagesRead) || 0)), 0);

  const latestReading = validReadings.length > 0 ? validReadings[validReadings.length - 1] : null;

  return {
    totalPagesRead,
    totalCuzCompleted,
    totalCuzDecimal,
    autoCompletedHatims,
    priorHatims,
    completedHatims,
    currentHatimNumber,
    pagesInCurrentHatim,
    completedCuzInCurrentHatim,
    currentCuzNumber,
    pagesInCurrentCuz,
    remainingPagesForNextHatim,
    currentHatimPct,
    averageDailyPages,
    last7DaysPages,
    readingDaysCount,
    latestReading
  };
}

/**
 * Determines whether a student is still in the Yüzünden / Hazırlık stage
 * (i.e., hafızlık turns have NOT started yet).
 *
 * Returns `false` as soon as any hafızlık progress exists:
 * - Any memorized Ham/Has pages or `okudu` lessons
 * - Turn number > 1 or any `donusHistory` records
 * - Explicit `hafizlikBaslamaTarihi`
 * - `status === 'mezun'`
 * - Any `'ham'` or `'has'` cell in `cuzPageProgress`
 */
export function isStudentInYuzundenStage(
  profile: RahleStudentProfile | null | undefined,
  precomputedStats?: HafizlikSyncedStats
): boolean {
  if (!profile) return true;
  if (profile.status === 'mezun') return false;
  if (profile.hafizlikBaslamaTarihi && profile.hafizlikBaslamaTarihi.trim().length > 0) {
    return false;
  }
  if ((Number(profile.kacinciDonuste) || 1) > 1) return false;
  if (Array.isArray(profile.donusHistory) && profile.donusHistory.length > 0) return false;

  const stats = precomputedStats || calculateHafizlikStats(profile);
  if (
    stats.totalMemorizedPages > 0 ||
    stats.totalHam > 0 ||
    stats.totalHas > 0 ||
    stats.totalLessonsGiven > 0
  ) {
    return false;
  }

  const cuzProgress = profile.cuzPageProgress || {};
  for (let c = 1; c <= 30; c++) {
    const pages = cuzProgress[c];
    if (!pages) continue;
    for (let p = 1; p <= 20; p++) {
      if (pages[p] === 'ham' || pages[p] === 'has') return false;
    }
  }

  return true;
}

export type YuzundenTecvidStatus = 'uyguluyor' | 'gelisiyor' | 'bekliyor';

export interface YuzundenTecvidRuleProgress {
  id: string;
  title: string;
  category: string;
  status: YuzundenTecvidStatus;
  detail: string;
  matchedNote?: string;
}

export interface YuzundenMonthlyDayRecord {
  date: string; // YYYY-MM-DD
  dayNumber: number;
  dayOfWeek: number; // 0: Sun .. 6: Sat
  pagesRead: number;
  trackerPages: number;
  teacherPages: number;
  hasYuzuneLesson: boolean;
  attendanceStatus?: RahleDailyStatus;
  notes: string[];
  teacherNote?: string;
}

export interface YuzundenMonthlyTrackingSummary {
  year: number;
  month: number; // 1-12
  days: YuzundenMonthlyDayRecord[];
  activeDays: YuzundenMonthlyDayRecord[];
  monthTotalPages: number;
  monthActiveDaysCount: number;
  monthAveragePagesPerActiveDay: number;
  monthYuzuneLessonDays: number;
  latestEvaluation: RahleYuzundenRecord | null;
  evaluationsSorted: RahleYuzundenRecord[];
  averageMahrecScore: number;
  averageTecvidScore: number;
  averageDurationSeconds: number;
  tecvidRules: YuzundenTecvidRuleProgress[];
  teacherObservationNotes: Array<{ date: string; source: 'olcum' | 'gunluk'; text: string }>;
}

const TECVID_RULE_DEFINITIONS: Array<{
  id: string;
  title: string;
  category: string;
  minTecvidForMastery: number;
  useMahrec?: boolean;
  useSpeed?: boolean;
  keywords: RegExp;
  masteryHint: string;
  progressHint: string;
}> = [
  {
    id: 'mahrec',
    title: 'Harf Mahreçleri & Sıfatları',
    category: 'Mahreç',
    minTecvidForMastery: 4,
    useMahrec: true,
    keywords: /mahre[cç]|peltek|kal[ıi]n|ince|bo[gğ]az|harf/i,
    masteryHint: 'Harflerin çıkış yerleri ve kalın-ince ayrımı oturmuş durumda.',
    progressHint: 'Peltek, boğaz ve kalın harflerin çıkış yerlerine günlük tekrar önerilir.'
  },
  {
    id: 'med',
    title: 'Med Kuralları (Tabii & Fer’i)',
    category: 'Uzatma',
    minTecvidForMastery: 4,
    keywords: /\bmed\b|medd|uzatma|kasr|elif miktar/i,
    masteryHint: 'Med-i Tabii ve fer’i med süreleri ölçülü şekilde uygulanıyor.',
    progressHint: 'Uzatma sürelerinde (1 elif / 4 elif) denge sağlanması üzerinde çalışılıyor.'
  },
  {
    id: 'sakin_nun',
    title: 'Sakin Nun & Tenvin (İhfa, İzhar, İklab, İdgam)',
    category: 'Tecvid',
    minTecvidForMastery: 4,
    keywords: /ihfa|izhar|iklab|idgam|tenvin|sakin nun/i,
    masteryHint: 'İhfa, izhar, iklab ve idgam geçişleri düzenli uygulanıyor.',
    progressHint: 'Okuyuş sırasında ihfa ve idgam geçişlerini yavaşça fark ederek pekiştir.'
  },
  {
    id: 'gunne',
    title: 'Gunne & Sakin Mim Kuralları',
    category: 'Tecvid',
    minTecvidForMastery: 3.5,
    keywords: /gunne|günne|sakin mim|şedde|sedde|dudak/i,
    masteryHint: 'Şeddeli nun/mim ve gunne tutuşları belirgin biçimde yapılıyor.',
    progressHint: 'Şeddeli nun ve mim harflerinde 1.5 elif tutuşuna dikkat edilmeli.'
  },
  {
    id: 'kalkale',
    title: 'Kalkale & Ra Hükümleri',
    category: 'Tecvid',
    minTecvidForMastery: 4,
    keywords: /kalkale|ra hükm|ra harfi|kutb/i,
    masteryHint: 'Kalkale harflerinde vurgu ve ra harfi kalın/ince kuralları dengeli.',
    progressHint: 'Cezimli kalkale harfleri ve ra harfi geçişlerini dinleyerek tekrar et.'
  },
  {
    id: 'vakif',
    title: 'Vakıf – İbtida & Akıcı Okuma',
    category: 'Akıcılık',
    minTecvidForMastery: 4,
    useSpeed: true,
    keywords: /vak[ıi]f|ibtida|durak|nefes|ak[ıi]c[ıi]|h[ıi]z|secavend/i,
    masteryHint: 'Secavend duraklarına riayet ve akıcı sayfa temposu iyi seviyede.',
    progressHint: 'Nefes kontrolü ve secavend duraklarına uygun akıcılık geliştiriliyor.'
  }
];

export function evaluateYuzundenTecvidRules(
  records: RahleYuzundenRecord[] = [],
  dailyNotes: Array<{ date: string; text: string }> = []
): YuzundenTecvidRuleProgress[] {
  const sortedRecords = [...(records || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const latest = sortedRecords[0] || null;
  const allNotes: string[] = [
    ...sortedRecords.flatMap((r) => [r.teacherNotes || '', r.feedback || '']).filter(Boolean),
    ...dailyNotes.map((n) => n.text).filter(Boolean)
  ];

  return TECVID_RULE_DEFINITIONS.map((def) => {
    const matchedNote = allNotes.find((txt) => def.keywords.test(txt));

    if (!latest) {
      return {
        id: def.id,
        title: def.title,
        category: def.category,
        status: matchedNote ? 'gelisiyor' : 'bekliyor',
        detail: matchedNote
          ? `Hoca gözlemi kaydedildi: ${matchedNote}`
          : 'Hoca mahreç ve tecvid değerlendirmesi eklendiğinde burada güncellenir.',
        matchedNote
      };
    }

    let scoreForRule = Number(latest.tecvidScore) || 0;
    if (def.useMahrec) {
      scoreForRule = Number(latest.mahrecScore) || 0;
    } else if (def.useSpeed) {
      const speedGood = Number(latest.durationSeconds) > 0 && Number(latest.durationSeconds) <= 135;
      scoreForRule = speedGood ? Math.max(scoreForRule, 4) : Math.min(scoreForRule, 3);
    }

    const status: YuzundenTecvidStatus =
      scoreForRule >= def.minTecvidForMastery
        ? 'uyguluyor'
        : scoreForRule >= 2
        ? 'gelisiyor'
        : 'bekliyor';

    return {
      id: def.id,
      title: def.title,
      category: def.category,
      status,
      detail: status === 'uyguluyor' ? def.masteryHint : def.progressHint,
      matchedNote
    };
  });
}

export function buildYuzundenMonthlyTrackingSummary(
  profile: RahleStudentProfile,
  year: number,
  month: number
): YuzundenMonthlyTrackingSummary {
  const safeMonth = Math.max(1, Math.min(12, Math.round(month)));
  const monthPrefix = `${year}-${String(safeMonth).padStart(2, '0')}`;
  const daysInMonth = new Date(year, safeMonth, 0).getDate();

  const readingsByDate = new Map<string, { pages: number; notes: string[] }>();
  (profile.yuzundenDailyReadings || []).forEach((r) => {
    if (!r || !r.date || !r.date.startsWith(monthPrefix)) return;
    const pages = Math.max(0, Math.round(Number(r.pagesRead) || 0));
    const existing = readingsByDate.get(r.date) || { pages: 0, notes: [] };
    existing.pages += pages;
    if (r.note && r.note.trim()) existing.notes.push(r.note.trim());
    readingsByDate.set(r.date, existing);
  });

  const dailyEntries = profile.dailyEntries || {};
  const days: YuzundenMonthlyDayRecord[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${monthPrefix}-${String(d).padStart(2, '0')}`;
    const dayOfWeek = new Date(year, safeMonth - 1, d).getDay();
    const tracker = readingsByDate.get(dateStr);
    const entry = dailyEntries[dateStr];

    const trackerPages = tracker?.pages || 0;
    const hasYuzuneLesson = entry?.status === 'yuzune_okudu';
    const teacherPages = hasYuzuneLesson ? Math.max(0, Math.round(Number(entry?.yuzunePageCount) || 0)) : 0;
    const pagesRead = Math.max(trackerPages, teacherPages);

    const notes: string[] = [...(tracker?.notes || [])];
    const teacherNote = entry?.teacherNote?.trim() || undefined;
    if (teacherNote && !notes.includes(teacherNote)) {
      notes.push(teacherNote);
    }

    days.push({
      date: dateStr,
      dayNumber: d,
      dayOfWeek,
      pagesRead,
      trackerPages,
      teacherPages,
      hasYuzuneLesson,
      attendanceStatus: entry?.status,
      notes,
      teacherNote
    });
  }

  const activeDays = days.filter((day) => day.pagesRead > 0 || day.hasYuzuneLesson);
  const monthTotalPages = days.reduce((sum, day) => sum + day.pagesRead, 0);
  const monthActiveDaysCount = activeDays.length;
  const monthYuzuneLessonDays = days.filter((day) => day.hasYuzuneLesson).length;
  const monthAveragePagesPerActiveDay =
    monthActiveDaysCount > 0 ? Math.round((monthTotalPages / monthActiveDaysCount) * 10) / 10 : 0;

  const evaluationsSorted = [...(profile.yuzundenRecords || [])].sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );
  const latestEvaluation = evaluationsSorted[0] || null;

  const evalCount = evaluationsSorted.length;
  const averageMahrecScore =
    evalCount > 0
      ? Math.round((evaluationsSorted.reduce((s, r) => s + (Number(r.mahrecScore) || 0), 0) / evalCount) * 10) / 10
      : 0;
  const averageTecvidScore =
    evalCount > 0
      ? Math.round((evaluationsSorted.reduce((s, r) => s + (Number(r.tecvidScore) || 0), 0) / evalCount) * 10) / 10
      : 0;
  const averageDurationSeconds =
    evalCount > 0
      ? Math.round(evaluationsSorted.reduce((s, r) => s + (Number(r.durationSeconds) || 0), 0) / evalCount)
      : 0;

  const allDailyYuzuneNotes = Object.values(dailyEntries)
    .filter((e) => e && e.status === 'yuzune_okudu' && e.teacherNote && e.teacherNote.trim())
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map((e) => ({ date: e.date, text: e.teacherNote!.trim() }));

  const tecvidRules = evaluateYuzundenTecvidRules(evaluationsSorted, allDailyYuzuneNotes);

  const teacherObservationNotes: Array<{ date: string; source: 'olcum' | 'gunluk'; text: string }> = [
    ...evaluationsSorted
      .filter((r) => (r.teacherNotes && r.teacherNotes.trim()) || (r.feedback && r.feedback.trim()))
      .map((r) => ({
        date: r.date,
        source: 'olcum' as const,
        text: (r.teacherNotes && r.teacherNotes.trim()) || r.feedback
      })),
    ...allDailyYuzuneNotes.map((n) => ({
      date: n.date,
      source: 'gunluk' as const,
      text: n.text
    }))
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return {
    year,
    month: safeMonth,
    days,
    activeDays,
    monthTotalPages,
    monthActiveDaysCount,
    monthAveragePagesPerActiveDay,
    monthYuzuneLessonDays,
    latestEvaluation,
    evaluationsSorted,
    averageMahrecScore,
    averageTecvidScore,
    averageDurationSeconds,
    tecvidRules,
    teacherObservationNotes
  };
}


