import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { RahleStudentProfile } from '../types/rahle';
import { calculateHafizlikStats } from './rahleData';
import {
  evaluateHaslamaWarning,
  getActiveTurnDurationAnalysis,
  getWeekLessonCount,
  RahleRiskThresholdParams
} from './rahleAnalytics';
import {
  evaluateStudentMonthlyLeague,
  getStudentMotivationProfile,
  RAHLE_LEAGUE_THRESHOLDS,
  TURKISH_MONTH_NAMES
} from './rahleMotivation';

export type RahleAnnouncementTone = 'amber' | 'teal' | 'emerald' | 'rose';
export type RahleAnnouncementAudience = 'all' | 'students' | 'teachers';

export interface RahleAnnouncement {
  id: string;
  title: string;
  message: string;
  tone: RahleAnnouncementTone;
  audience: RahleAnnouncementAudience;
  pinned?: boolean;
  createdAt: string;
  createdBy: string;
}

export interface RahleTeacherGroup {
  id: string;
  name: string;
  teacherName: string;
  teacherId?: string;
  studentNames: string[];
  note?: string;
  updatedAt: string;
}

export interface RahleLeagueThresholdConfig {
  yildizMin: number;
  bedirMin: number;
}

export interface RahleRiskParamsConfig extends RahleRiskThresholdParams {
  highRiskMaxLessons: number;
  mediumRiskMaxLessons: number;
  goodMaxLessons: number;
  turnIdealDays: number;
  turnRiskDays: number;
  haslamaWeakTurnsThreshold: number;
}

export interface RahleCourseConfig {
  schoolId: string;
  courseName: string;
  courseSubtitle: string;
  courseLogoDataUrl: string;
  announcements: RahleAnnouncement[];
  teacherGroups: RahleTeacherGroup[];
  leagueThresholds: RahleLeagueThresholdConfig;
  riskParams: RahleRiskParamsConfig;
  updatedAt: string;
  updatedBy?: string;
}

export const DEFAULT_LEAGUE_THRESHOLDS: RahleLeagueThresholdConfig = {
  yildizMin: RAHLE_LEAGUE_THRESHOLDS.YILDIZ_MIN,
  bedirMin: RAHLE_LEAGUE_THRESHOLDS.BEDIR_MIN
};

export const DEFAULT_RISK_PARAMS: RahleRiskParamsConfig = {
  highRiskMaxLessons: 2,
  mediumRiskMaxLessons: 4,
  goodMaxLessons: 6,
  turnIdealDays: 45,
  turnRiskDays: 60,
  haslamaWeakTurnsThreshold: 3
};

export function createDefaultRahleCourseConfig(
  schoolId: string,
  fallbackCourseName?: string
): RahleCourseConfig {
  return {
    schoolId: schoolId || 'default',
    courseName: (fallbackCourseName || '').trim() || 'Rahle Hafızlık Kursu',
    courseSubtitle: 'Hafızlık Ezber ve Kur’an Eğitim Takip Paneli',
    courseLogoDataUrl: '',
    announcements: [],
    teacherGroups: [],
    leagueThresholds: { ...DEFAULT_LEAGUE_THRESHOLDS },
    riskParams: { ...DEFAULT_RISK_PARAMS },
    updatedAt: new Date().toISOString()
  };
}

export function normalizeRahleCourseConfig(
  raw: Partial<RahleCourseConfig> | null | undefined,
  schoolId: string,
  fallbackCourseName?: string
): RahleCourseConfig {
  const base = createDefaultRahleCourseConfig(schoolId, fallbackCourseName);
  if (!raw || typeof raw !== 'object') return base;

  const yildizMin = Math.max(
    10,
    Math.min(200, Math.round(Number(raw.leagueThresholds?.yildizMin ?? base.leagueThresholds.yildizMin) || 45))
  );
  const bedirMin = Math.max(
    yildizMin + 10,
    Math.min(400, Math.round(Number(raw.leagueThresholds?.bedirMin ?? base.leagueThresholds.bedirMin) || 85))
  );

  const highRiskMaxLessons = Math.max(
    0,
    Math.min(10, Math.round(Number(raw.riskParams?.highRiskMaxLessons ?? base.riskParams.highRiskMaxLessons)))
  );
  const mediumRiskMaxLessons = Math.max(
    highRiskMaxLessons + 1,
    Math.min(14, Math.round(Number(raw.riskParams?.mediumRiskMaxLessons ?? base.riskParams.mediumRiskMaxLessons)))
  );
  const goodMaxLessons = Math.max(
    mediumRiskMaxLessons + 1,
    Math.min(21, Math.round(Number(raw.riskParams?.goodMaxLessons ?? base.riskParams.goodMaxLessons)))
  );
  const turnIdealDays = Math.max(
    15,
    Math.min(120, Math.round(Number(raw.riskParams?.turnIdealDays ?? base.riskParams.turnIdealDays) || 45))
  );
  const turnRiskDays = Math.max(
    turnIdealDays + 5,
    Math.min(180, Math.round(Number(raw.riskParams?.turnRiskDays ?? base.riskParams.turnRiskDays) || 60))
  );
  const haslamaWeakTurnsThreshold = Math.max(
    2,
    Math.min(6, Math.round(Number(raw.riskParams?.haslamaWeakTurnsThreshold ?? base.riskParams.haslamaWeakTurnsThreshold) || 3))
  );

  return {
    schoolId: schoolId || 'default',
    courseName: typeof raw.courseName === 'string' && raw.courseName.trim() ? raw.courseName.trim() : base.courseName,
    courseSubtitle:
      typeof raw.courseSubtitle === 'string' && raw.courseSubtitle.trim()
        ? raw.courseSubtitle.trim()
        : base.courseSubtitle,
    courseLogoDataUrl: typeof raw.courseLogoDataUrl === 'string' ? raw.courseLogoDataUrl : '',
    announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
    teacherGroups: Array.isArray(raw.teacherGroups) ? raw.teacherGroups : [],
    leagueThresholds: { yildizMin, bedirMin },
    riskParams: {
      highRiskMaxLessons,
      mediumRiskMaxLessons,
      goodMaxLessons,
      turnIdealDays,
      turnRiskDays,
      haslamaWeakTurnsThreshold
    },
    updatedAt: raw.updatedAt || base.updatedAt,
    updatedBy: raw.updatedBy
  };
}

const getLocalKey = (schoolId: string) => `rahle_course_config_${schoolId || 'default'}`;

export function loadCachedRahleCourseConfig(
  schoolId: string,
  fallbackCourseName?: string
): RahleCourseConfig {
  try {
    const stored = localStorage.getItem(getLocalKey(schoolId));
    if (stored) {
      return normalizeRahleCourseConfig(JSON.parse(stored), schoolId, fallbackCourseName);
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultRahleCourseConfig(schoolId, fallbackCourseName);
}

export function subscribeRahleCourseConfig(
  schoolId: string,
  fallbackCourseName: string | undefined,
  onUpdate: (config: RahleCourseConfig) => void
): () => void {
  const key = schoolId || 'default';
  const ref = doc(db, 'rahle_course_config', key);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const normalized = normalizeRahleCourseConfig(
          snap.data() as Partial<RahleCourseConfig>,
          key,
          fallbackCourseName
        );
        try {
          localStorage.setItem(getLocalKey(key), JSON.stringify(normalized));
        } catch {
          // ignore quota error
        }
        onUpdate(normalized);
      } else {
        onUpdate(loadCachedRahleCourseConfig(key, fallbackCourseName));
      }
    },
    (err) => {
      console.warn('Rahle kurs ayarları Firestore dinleme hatası:', err);
    }
  );
}

export async function saveRahleCourseConfig(
  schoolId: string,
  config: RahleCourseConfig,
  updatedBy?: string
): Promise<RahleCourseConfig> {
  const key = schoolId || 'default';
  const payload = normalizeRahleCourseConfig(
    {
      ...config,
      schoolId: key,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy || config.updatedBy || 'Yönetici'
    },
    key,
    config.courseName
  );

  try {
    localStorage.setItem(getLocalKey(key), JSON.stringify(payload));
  } catch {
    // ignore quota error
  }

  const sanitized = JSON.parse(JSON.stringify(payload));
  await setDoc(doc(db, 'rahle_course_config', key), sanitized, { merge: true });
  return payload;
}

/**
 * Resizes and compresses a logo image file client-side to <= 180x180 PNG/WebP data URL
 * so it remains sharp in headers/PDFs while keeping the Firestore document compact.
 */
export function compressCourseLogoFile(file: File, maxSize = 180): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Lütfen geçerli bir görsel dosyası (PNG, JPG, WebP) seçin.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Görsel yüklenemedi.'));
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas başlatılamadı.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Prefer PNG to keep transparency for logos; fallback to JPEG if too large
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 90_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export interface RahleCourseSummaryStudentRow {
  studentName: string;
  className: string;
  teacherName: string;
  profile: RahleStudentProfile;
}

export async function exportRahleCourseSummaryExcel(params: {
  courseConfig: RahleCourseConfig;
  students: RahleCourseSummaryStudentRow[];
  teacherCount: number;
  activeTeacherCount: number;
  activeStudentCount: number;
  dailyCompletionPct: number;
  groupStats: Array<{
    groupName: string;
    teacherName: string;
    studentCount: number;
    avgMemorizedPct: number;
    avgWeeklyLessons: number;
    highRiskCount: number;
  }>;
}): Promise<void> {
  const XLSX = await import('xlsx');
  const {
    courseConfig,
    students,
    teacherCount,
    activeTeacherCount,
    activeStudentCount,
    dailyCompletionPct,
    groupStats
  } = params;

  const now = new Date();
  const monthName = `${TURKISH_MONTH_NAMES[now.getMonth()] || ''} ${now.getFullYear()}`;
  const dateStr = now.toLocaleDateString('tr-TR');

  let hilalCount = 0;
  let yildizCount = 0;
  let bedirCount = 0;
  let highRiskCount = 0;
  let haslamaCount = 0;
  let totalPctSum = 0;

  const studentRows = students.map((item, idx) => {
    const st = calculateHafizlikStats(item.profile);
    const weekly = getWeekLessonCount(item.profile, undefined, courseConfig.riskParams);
    const dur = getActiveTurnDurationAnalysis(item.profile, courseConfig.riskParams);
    const haslama = evaluateHaslamaWarning(item.profile, courseConfig.riskParams);
    const motiv = getStudentMotivationProfile(item.profile);
    const league = evaluateStudentMonthlyLeague(
      item.profile,
      now.getFullYear(),
      now.getMonth() + 1,
      courseConfig.leagueThresholds
    );

    if (league.league.id === 'bedir') bedirCount++;
    else if (league.league.id === 'yildiz') yildizCount++;
    else hilalCount++;

    if (weekly.status.level === 'yuksek_risk') highRiskCount++;
    if (haslama.shouldHaslama) haslamaCount++;
    totalPctSum += st.percentage;

    return {
      'Sıra': idx + 1,
      'Öğrenci Adı Soyadı': item.studentName,
      'Grup / Sınıf': item.className,
      'Hafızlık Öğreticisi': item.teacherName || item.profile.advisorTeacher || '-',
      'Dönüş': `${st.effectiveDonus}. Dönüş`,
      'Sayfa Usulü': st.effectivePagesPerTurn,
      'Ezberlenen Sayfa': st.totalMemorizedPages,
      'Ezber (%)': st.percentage,
      'Ham': st.totalHam,
      'Has': st.totalHas,
      'Haftalık Ders': weekly.lessonCount,
      'Haftalık Durum': weekly.status.label,
      'Dönüş Süresi (Gün)': dur.days,
      'Dönüş Kuralı': dur.rule.shortLabel,
      'Haslama Uyarısı': haslama.shouldHaslama ? 'Evet' : 'Hayır',
      'Motivasyon Ünvanı': motiv.tier.title,
      [`${monthName} Ligi`]: league.league.name,
      [`${monthName} Puanı`]: league.monthlyPoints
    };
  });

  const avgPct = students.length > 0 ? Math.round(totalPctSum / students.length) : 0;
  const studentActivityPct = students.length > 0 ? Math.round((activeStudentCount / students.length) * 100) : 0;
  const teacherActivityPct = teacherCount > 0 ? Math.round((activeTeacherCount / teacherCount) * 100) : 0;

  const summarySheetRows = [
    ['KURUM / KURS ADI', courseConfig.courseName],
    ['ALT BAŞLIK', courseConfig.courseSubtitle],
    ['RAPOR TARİHİ', dateStr],
    ['RAPOR DÖNEMİ', monthName],
    ['', ''],
    ['GENEL GÖSTERGELER', 'DEĞER'],
    ['Toplam Hafızlık Öğrencisi', students.length],
    ['Aktif Öğrenci Oranı (%)', `%${studentActivityPct} (${activeStudentCount}/${students.length})`],
    ['Aktif Öğretici Oranı (%)', `%${teacherActivityPct} (${activeTeacherCount}/${teacherCount})`],
    ['Günlük Ders Tamamlama Oranı (%)', `%${dailyCompletionPct}`],
    ['Kurs Ortalama Ezber İlerlemesi (%)', `%${avgPct}`],
    ['Haftalık Yüksek Riskli Öğrenci', highRiskCount],
    ['Haslama Uyarısı Alan Öğrenci', haslamaCount],
    ['', ''],
    ['AYLIK LİG DAĞILIMI', 'ÖĞRENCİ SAYISI'],
    [`Bedir Ligi (≥ ${courseConfig.leagueThresholds.bedirMin}p)`, bedirCount],
    [`Yıldız Ligi (${courseConfig.leagueThresholds.yildizMin}–${courseConfig.leagueThresholds.bedirMin - 1}p)`, yildizCount],
    [`Hilal Ligi (0–${courseConfig.leagueThresholds.yildizMin - 1}p)`, hilalCount]
  ];

  const groupSheetRows = groupStats.map((g, idx) => ({
    'Sıra': idx + 1,
    'Hafızlık Grubu / Sınıf': g.groupName,
    'Sorumlu Öğretici': g.teacherName || '-',
    'Öğrenci Sayısı': g.studentCount,
    'Ortalama Ezber (%)': g.avgMemorizedPct,
    'Haftalık Ort. Ders': g.avgWeeklyLessons,
    'Yüksek Riskli Öğrenci': g.highRiskCount
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summarySheetRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Kurs Özeti');

  const wsGroups = XLSX.utils.json_to_sheet(
    groupSheetRows.length > 0
      ? groupSheetRows
      : [{ 'Bilgi': 'Henüz tanımlı grup bulunmuyor.' }]
  );
  wsGroups['!cols'] = [{ wch: 8 }, { wch: 24 }, { wch: 24 }, { wch: 15 }, { wch: 18 }, { wch: 18 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsGroups, 'Grup & Öğreticiler');

  const wsStudents = XLSX.utils.json_to_sheet(
    studentRows.length > 0
      ? studentRows
      : [{ 'Bilgi': 'Henüz öğrenci kaydı bulunmuyor.' }]
  );
  wsStudents['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 18 },
    { wch: 20 },
    { wch: 11 },
    { wch: 12 },
    { wch: 15 },
    { wch: 10 },
    { wch: 8 },
    { wch: 8 },
    { wch: 13 },
    { wch: 14 },
    { wch: 16 },
    { wch: 13 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 }
  ];
  XLSX.utils.book_append_sheet(wb, wsStudents, 'Öğrenci Detayları');

  const safeCourseSlug = courseConfig.courseName
    .toLowerCase()
    .replace(/[^a-z0-9ğüşöçıİĞÜŞÖÇ]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const fileDate = now.toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${safeCourseSlug || 'rahle_kurs'}_ozet_raporu_${fileDate}.xlsx`);
}
