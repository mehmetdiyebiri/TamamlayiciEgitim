import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ShieldAlert,
  Upload,
  Trash2,
  Save,
  Megaphone,
  Pin,
  Plus,
  Users,
  UserCheck,
  Sliders,
  SlidersHorizontal,
  RotateCcw,
  FileSpreadsheet,
  Printer,
  CheckCircle2,
  Search,
  Crown,
  Star,
  Moon,
  AlertTriangle,
  Sparkles,
  Layers,
  X
} from 'lucide-react';
import { WeeklyRiskIcon, LeagueBadgeIcon } from '../ui/StatusIndicators';
import { RahleStudentProfile } from '../../types/rahle';
import { calculateHafizlikStats } from '../../utils/rahleData';
import {
  evaluateHaslamaWarning,
  getActiveTurnDurationAnalysis,
  getWeekLessonCount
} from '../../utils/rahleAnalytics';
import {
  evaluateStudentMonthlyLeague,
  TURKISH_MONTH_NAMES
} from '../../utils/rahleMotivation';
import {
  compressCourseLogoFile,
  DEFAULT_LEAGUE_THRESHOLDS,
  DEFAULT_RISK_PARAMS,
  exportRahleCourseSummaryExcel,
  RahleAnnouncement,
  RahleAnnouncementAudience,
  RahleAnnouncementTone,
  RahleCourseConfig,
  RahleCourseSummaryStudentRow,
  RahleTeacherGroup
} from '../../utils/rahleCourseConfigService';
import { RahleIcon } from './RahleIcon';
import { RahleContentSettings } from '../admin/RahleContentSettings';
import type { RahleContentSettings as RahleContentSettingsType } from '../../utils/rahleContentSettingsService';

export type RahleManagerSection = 'identity' | 'groups' | 'parameters' | 'content_settings' | 'reports';

interface RahleCourseManagerPanelProps {
  courseConfig: RahleCourseConfig;
  onSaveCourseConfig: (next: RahleCourseConfig) => Promise<void>;
  students: RahleCourseSummaryStudentRow[];
  classes: Record<string, string[]>;
  users: any[];
  currentUserName: string;
  initialSection?: RahleManagerSection;
  activeStudentCount: number;
  teacherCount: number;
  activeTeacherCount: number;
  dailyCompletionPct: number;
  groupStats: Array<{
    groupName: string;
    teacherName: string;
    studentCount: number;
    avgMemorizedPct: number;
    avgWeeklyLessons: number;
    highRiskCount: number;
  }>;
  onSyncGroupTeacherToProfiles?: (studentNames: string[], teacherName: string) => Promise<void>;
  activeSchoolId?: string;
  contentSettings?: Partial<RahleContentSettingsType> | null;
  onContentSettingsSaved?: (saved: RahleContentSettingsType) => void;
  showToast?: (msg: string, type?: string) => void;
}

const TONE_OPTIONS: Array<{
  id: RahleAnnouncementTone;
  label: string;
  badgeClass: string;
  dotClass: string;
}> = [
  { id: 'amber', label: 'Kehribar', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-500' },
  { id: 'teal', label: 'Turkuaz', badgeClass: 'bg-teal-50 text-teal-900 border-teal-200', dotClass: 'bg-teal-500' },
  { id: 'emerald', label: 'Zümrüt', badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200', dotClass: 'bg-emerald-500' },
  { id: 'rose', label: 'Acil / Uyarı', badgeClass: 'bg-rose-50 text-rose-900 border-rose-200', dotClass: 'bg-rose-500' }
];

const AUDIENCE_LABELS: Record<RahleAnnouncementAudience, string> = {
  all: 'Tüm Kurs',
  students: 'Öğrenciler',
  teachers: 'Öğreticiler'
};

export const RahleCourseManagerPanel: React.FC<RahleCourseManagerPanelProps> = ({
  courseConfig,
  onSaveCourseConfig,
  students,
  classes,
  users = [],
  currentUserName,
  initialSection = 'identity',
  activeStudentCount,
  teacherCount,
  activeTeacherCount,
  dailyCompletionPct,
  groupStats,
  onSyncGroupTeacherToProfiles,
  activeSchoolId,
  contentSettings,
  onContentSettingsSaved,
  showToast
}) => {
  const [section, setSection] = useState<RahleManagerSection>(initialSection);
  const [saving, setSaving] = useState(false);

  // Sync section if caller switches deep link (e.g., Kurs Profili vs Öğreticiler tile)
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  // 1. Course Identity state
  const [courseName, setCourseName] = useState(courseConfig.courseName);
  const [courseSubtitle, setCourseSubtitle] = useState(courseConfig.courseSubtitle);
  const [courseLogoDataUrl, setCourseLogoDataUrl] = useState(courseConfig.courseLogoDataUrl);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Announcements form state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTone, setAnnTone] = useState<RahleAnnouncementTone>('amber');
  const [annAudience, setAnnAudience] = useState<RahleAnnouncementAudience>('all');
  const [annPinned, setAnnPinned] = useState(false);

  // 2. Hafızlık Groups & Teacher-Student Matching state
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupTeacherName, setGroupTeacherName] = useState('');
  const [groupNote, setGroupNote] = useState('');
  const [groupSelectedStudents, setGroupSelectedStudents] = useState<string[]>([]);
  const [groupStudentSearch, setGroupStudentSearch] = useState('');

  // 3. League & Risk Parameters state
  const [yildizMin, setYildizMin] = useState(courseConfig.leagueThresholds.yildizMin);
  const [bedirMin, setBedirMin] = useState(courseConfig.leagueThresholds.bedirMin);
  const [highRiskMax, setHighRiskMax] = useState(courseConfig.riskParams.highRiskMaxLessons);
  const [medRiskMax, setMedRiskMax] = useState(courseConfig.riskParams.mediumRiskMaxLessons);
  const [goodMax, setGoodMax] = useState(courseConfig.riskParams.goodMaxLessons);
  const [turnIdealDays, setTurnIdealDays] = useState(courseConfig.riskParams.turnIdealDays);
  const [turnRiskDays, setTurnRiskDays] = useState(courseConfig.riskParams.turnRiskDays);
  const [haslamaTurns, setHaslamaTurns] = useState(courseConfig.riskParams.haslamaWeakTurnsThreshold);

  // Report export loading
  const [exportingExcel, setExportingExcel] = useState(false);

  // Keep form synced when Firestore config updates externally
  useEffect(() => {
    setCourseName(courseConfig.courseName);
    setCourseSubtitle(courseConfig.courseSubtitle);
    setCourseLogoDataUrl(courseConfig.courseLogoDataUrl);
    setYildizMin(courseConfig.leagueThresholds.yildizMin);
    setBedirMin(courseConfig.leagueThresholds.bedirMin);
    setHighRiskMax(courseConfig.riskParams.highRiskMaxLessons);
    setMedRiskMax(courseConfig.riskParams.mediumRiskMaxLessons);
    setGoodMax(courseConfig.riskParams.goodMaxLessons);
    setTurnIdealDays(courseConfig.riskParams.turnIdealDays);
    setTurnRiskDays(courseConfig.riskParams.turnRiskDays);
    setHaslamaTurns(courseConfig.riskParams.haslamaWeakTurnsThreshold);
  }, [courseConfig]);

  // Available teachers list from school users
  const staffTeachers = useMemo(() => {
    const names = new Set<string>();
    (users || []).forEach((u) => {
      const r = String(u?.role || '').toLowerCase();
      if (r && r !== 'student' && r !== 'öğrenci' && r !== 'parent' && r !== 'veli') {
        const display = String(u?.name || u?.username || '').trim();
        if (display) names.add(display);
      }
    });
    // Also add teachers referenced in existing profiles
    students.forEach((s) => {
      const adv = String(s.profile.advisorTeacher || '').trim();
      if (adv) names.add(adv);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [users, students]);

  const allStudentNames = useMemo(() => {
    return students.map((s) => s.studentName).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [students]);

  const filteredPoolStudents = useMemo(() => {
    const q = groupStudentSearch.trim().toLocaleLowerCase('tr');
    if (!q) return allStudentNames;
    return allStudentNames.filter((n) => n.toLocaleLowerCase('tr').includes(q));
  }, [allStudentNames, groupStudentSearch]);

  // Report computations
  const reportSummary = useMemo(() => {
    const now = new Date();
    const monthLabel = `${TURKISH_MONTH_NAMES[now.getMonth()] || ''} ${now.getFullYear()}`;
    let hilal = 0;
    let yildiz = 0;
    let bedir = 0;
    let highRisk = 0;
    let haslama = 0;
    let pctSum = 0;

    const rows = students.map((item) => {
      const st = calculateHafizlikStats(item.profile);
      const weekly = getWeekLessonCount(item.profile, undefined, courseConfig.riskParams);
      const dur = getActiveTurnDurationAnalysis(item.profile, courseConfig.riskParams);
      const hasl = evaluateHaslamaWarning(item.profile, courseConfig.riskParams);
      const league = evaluateStudentMonthlyLeague(
        item.profile,
        now.getFullYear(),
        now.getMonth() + 1,
        courseConfig.leagueThresholds
      );

      if (league.league.id === 'bedir') bedir++;
      else if (league.league.id === 'yildiz') yildiz++;
      else hilal++;

      if (weekly.status.level === 'yuksek_risk') highRisk++;
      if (hasl.shouldHaslama) haslama++;
      pctSum += st.percentage;

      return {
        ...item,
        stats: st,
        weekly,
        dur,
        haslama: hasl,
        league
      };
    });

    const avgPct = students.length > 0 ? Math.round(pctSum / students.length) : 0;
    const studentActivityPct = students.length > 0 ? Math.round((activeStudentCount / students.length) * 100) : 0;
    const teacherActivityPct = teacherCount > 0 ? Math.round((activeTeacherCount / teacherCount) * 100) : 0;

    return {
      monthLabel,
      hilal,
      yildiz,
      bedir,
      highRisk,
      haslama,
      avgPct,
      studentActivityPct,
      teacherActivityPct,
      rows
    };
  }, [students, courseConfig, activeStudentCount, teacherCount, activeTeacherCount]);

  // Handlers
  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressCourseLogoFile(file, 180);
      setCourseLogoDataUrl(compressed);
      showToast?.('Kurs logosu yüklendi. Kaydet butonuna basarak kalıcı hale getirebilirsiniz.', 'info');
    } catch (err: any) {
      showToast?.(err?.message || 'Logo yüklenemedi.', 'error');
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveCourseConfig({
        ...courseConfig,
        courseName: courseName.trim() || 'Rahle Hafızlık Kursu',
        courseSubtitle: courseSubtitle.trim() || 'Hafızlık Ezber ve Kur’an Eğitim Takip Paneli',
        courseLogoDataUrl
      });
      showToast?.('Kurs kimliği ve logosu tüm Rahle ekranları için kaydedildi.', 'success');
    } catch {
      showToast?.('Kurs kimliği kaydedilirken hata oluştu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) {
      showToast?.('Lütfen duyuru başlığı ve içeriği girin.', 'error');
      return;
    }
    setSaving(true);
    try {
      const newItem: RahleAnnouncement = {
        id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: annTitle.trim(),
        message: annMessage.trim(),
        tone: annTone,
        audience: annAudience,
        pinned: annPinned,
        createdAt: new Date().toISOString(),
        createdBy: currentUserName || 'Yönetici'
      };
      await onSaveCourseConfig({
        ...courseConfig,
        announcements: [newItem, ...(courseConfig.announcements || [])]
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnPinned(false);
      showToast?.('Duyuru yayınlandı.', 'success');
    } catch {
      showToast?.('Duyuru kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePinAnnouncement = async (id: string) => {
    const next = (courseConfig.announcements || []).map((a) =>
      a.id === id ? { ...a, pinned: !a.pinned } : a
    );
    await onSaveCourseConfig({ ...courseConfig, announcements: next });
  };

  const handleDeleteAnnouncement = async (id: string) => {
    const next = (courseConfig.announcements || []).filter((a) => a.id !== id);
    await onSaveCourseConfig({ ...courseConfig, announcements: next });
    showToast?.('Duyuru kaldırıldı.', 'info');
  };

  const resetGroupForm = () => {
    setEditingGroupId(null);
    setGroupName('');
    setGroupTeacherName('');
    setGroupNote('');
    setGroupSelectedStudents([]);
    setGroupStudentSearch('');
  };

  const handleEditGroup = (group: RahleTeacherGroup) => {
    setEditingGroupId(group.id);
    setGroupName(group.name);
    setGroupTeacherName(group.teacherName);
    setGroupNote(group.note || '');
    setGroupSelectedStudents([...(group.studentNames || [])]);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) {
      showToast?.('Lütfen bir hafızlık grup adı girin.', 'error');
      return;
    }
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const targetTeacher = groupTeacherName.trim();
      const existing = courseConfig.teacherGroups || [];
      let nextGroups: RahleTeacherGroup[];

      if (editingGroupId) {
        nextGroups = existing.map((g) =>
          g.id === editingGroupId
            ? {
                ...g,
                name: groupName.trim(),
                teacherName: targetTeacher,
                studentNames: groupSelectedStudents,
                note: groupNote.trim(),
                updatedAt: nowIso
              }
            : g
        );
      } else {
        const newGroup: RahleTeacherGroup = {
          id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: groupName.trim(),
          teacherName: targetTeacher,
          studentNames: groupSelectedStudents,
          note: groupNote.trim(),
          updatedAt: nowIso
        };
        nextGroups = [...existing, newGroup];
      }

      await onSaveCourseConfig({ ...courseConfig, teacherGroups: nextGroups });

      if (targetTeacher && groupSelectedStudents.length > 0 && onSyncGroupTeacherToProfiles) {
        await onSyncGroupTeacherToProfiles(groupSelectedStudents, targetTeacher);
      }

      showToast?.(
        editingGroupId ? 'Hafızlık grubu ve eşleştirmeler güncellendi.' : 'Yeni hafızlık grubu oluşturuldu.',
        'success'
      );
      resetGroupForm();
    } catch {
      showToast?.('Grup kaydedilirken hata oluştu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGroup = async (id: string) => {
    const next = (courseConfig.teacherGroups || []).filter((g) => g.id !== id);
    await onSaveCourseConfig({ ...courseConfig, teacherGroups: next });
    if (editingGroupId === id) resetGroupForm();
    showToast?.('Hafızlık grubu silindi.', 'info');
  };

  const handleImportExistingClassesAsGroups = async () => {
    const existingNames = new Set((courseConfig.teacherGroups || []).map((g) => g.name.toLocaleLowerCase('tr')));
    const additions: RahleTeacherGroup[] = [];
    Object.entries(classes || {}).forEach(([clsName, members]) => {
      if (clsName === 'Hafızlık Havuzu') return;
      if (!existingNames.has(clsName.toLocaleLowerCase('tr')) && Array.isArray(members) && members.length > 0) {
        additions.push({
          id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: clsName,
          teacherName: '',
          studentNames: members,
          note: 'Mevcut şubeden aktarıldı',
          updatedAt: new Date().toISOString()
        });
      }
    });
    if (additions.length === 0) {
      showToast?.('Aktarılacak yeni şube grubu bulunamadı.', 'info');
      return;
    }
    setSaving(true);
    try {
      await onSaveCourseConfig({
        ...courseConfig,
        teacherGroups: [...(courseConfig.teacherGroups || []), ...additions]
      });
      showToast?.(`${additions.length} grup mevcut sınıflardan aktarıldı.`, 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveParameters = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveCourseConfig({
        ...courseConfig,
        leagueThresholds: {
          yildizMin,
          bedirMin: Math.max(yildizMin + 10, bedirMin)
        },
        riskParams: {
          highRiskMaxLessons: highRiskMax,
          mediumRiskMaxLessons: Math.max(highRiskMax + 1, medRiskMax),
          goodMaxLessons: Math.max(Math.max(highRiskMax + 1, medRiskMax) + 1, goodMax),
          turnIdealDays,
          turnRiskDays: Math.max(turnIdealDays + 5, turnRiskDays),
          haslamaWeakTurnsThreshold: haslamaTurns
        }
      });
      showToast?.('Lig eşikleri ve risk parametreleri güncellendi.', 'success');
    } catch {
      showToast?.('Parametreler kaydedilemedi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaultParameters = async () => {
    setYildizMin(DEFAULT_LEAGUE_THRESHOLDS.yildizMin);
    setBedirMin(DEFAULT_LEAGUE_THRESHOLDS.bedirMin);
    setHighRiskMax(DEFAULT_RISK_PARAMS.highRiskMaxLessons);
    setMedRiskMax(DEFAULT_RISK_PARAMS.mediumRiskMaxLessons);
    setGoodMax(DEFAULT_RISK_PARAMS.goodMaxLessons);
    setTurnIdealDays(DEFAULT_RISK_PARAMS.turnIdealDays);
    setTurnRiskDays(DEFAULT_RISK_PARAMS.turnRiskDays);
    setHaslamaTurns(DEFAULT_RISK_PARAMS.haslamaWeakTurnsThreshold);
    setSaving(true);
    try {
      await onSaveCourseConfig({
        ...courseConfig,
        leagueThresholds: { ...DEFAULT_LEAGUE_THRESHOLDS },
        riskParams: { ...DEFAULT_RISK_PARAMS }
      });
      showToast?.('Parametreler varsayılan değerlere döndürüldü.', 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await exportRahleCourseSummaryExcel({
        courseConfig,
        students,
        teacherCount,
        activeTeacherCount,
        activeStudentCount,
        dailyCompletionPct,
        groupStats
      });
      showToast?.('Kurs geneli Excel özet raporu indirildi.', 'success');
    } catch (err) {
      console.error('Excel dışa aktarım hatası:', err);
      showToast?.('Excel raporu oluşturulurken hata oluştu.', 'error');
    } finally {
      setExportingExcel(false);
    }
  };

  const toggleStudentInGroup = (stuName: string) => {
    setGroupSelectedStudents((prev) =>
      prev.includes(stuName) ? prev.filter((s) => s !== stuName) : [...prev, stuName]
    );
  };

  const subTabs: Array<{ id: RahleManagerSection; label: string; icon: React.ReactNode }> = [
    { id: 'identity', label: 'Kimlik & Duyurular', icon: <Building2 size={15} /> },
    { id: 'groups', label: 'Gruplar & Öğreticiler', icon: <Users size={15} /> },
    { id: 'parameters', label: 'Lig & Risk Kuralları', icon: <Sliders size={15} /> },
    { id: 'content_settings', label: 'İçerik Havuzu & Takip Eşikleri', icon: <SlidersHorizontal size={15} /> },
    { id: 'reports', label: 'Kurs Geneli Rapor', icon: <FileSpreadsheet size={15} /> }
  ];

  return (
    <div className="space-y-5">
      {/* Manager Header & Sub-Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0 overflow-hidden">
              {courseConfig.courseLogoDataUrl ? (
                <img
                  src={courseConfig.courseLogoDataUrl}
                  alt={courseConfig.courseName}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <RahleIcon className="w-7 h-7 text-amber-700" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                Rahle Yönetici Bölümü
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 truncate">
                {courseConfig.courseName}
              </h2>
              <p className="text-xs text-slate-500 font-medium truncate">
                Kurs kimliği, hafızlık grupları, duyurular, lig eşikleri ve kurum raporları
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <FileSpreadsheet size={15} />
              <span>{exportingExcel ? 'Hazırlanıyor...' : 'Excel Özet'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('reports');
                setTimeout(() => window.print(), 120);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer size={15} />
              <span>PDF / Yazdır</span>
            </button>
          </div>
        </div>

        {/* Clean Segmented Sub-tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3.5">
          {subTabs.map((t) => {
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/70'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: KURUM KİMLİĞİ & DUYURULAR */}
      {section === 'identity' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 print:hidden">
          {/* Course Identity & Logo Card */}
          <form
            onSubmit={handleSaveIdentity}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">Kurs Logosu ve Kurum Adı</h3>
                <p className="text-xs text-slate-500">
                  Tüm Rahle ekranlarında, sol kimlik kartında ve PDF çıktılarında görünür.
                </p>
              </div>
              <Building2 size={18} className="text-amber-600 shrink-0" />
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                {courseLogoDataUrl ? (
                  <img
                    src={courseLogoDataUrl}
                    alt="Kurs Logosu"
                    className="w-full h-full object-contain p-1.5"
                  />
                ) : (
                  <RahleIcon className="w-10 h-10 text-amber-600" />
                )}
              </div>
              <div className="space-y-2 flex-1 min-w-0">
                <div className="text-xs font-bold text-slate-800">Kurs Logosu (PNG / JPG / WebP)</div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Logo otomatik olarak optimize edilir ve kurumunuzun Firestore kaydında saklanır.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Upload size={13} />
                    <span>Logo Yükle</span>
                  </button>
                  {courseLogoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setCourseLogoDataUrl('')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Kaldır</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kurs / Kurum Adı *</label>
                <input
                  type="text"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Örn: Fatih Sultan Mehmet Kur’an Kursu"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kısa Slogan / Alt Başlık</label>
                <input
                  type="text"
                  value={courseSubtitle}
                  onChange={(e) => setCourseSubtitle(e.target.value)}
                  placeholder="Örn: Hafızlık Ezber ve Kur’an Eğitim Takip Paneli"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save size={15} />
                <span>{saving ? 'Kaydediliyor...' : 'Kimlik Bilgilerini Kaydet'}</span>
              </button>
            </div>
          </form>

          {/* Announcements Manager Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">Kurs Duyuruları</h3>
                <p className="text-xs text-slate-500">
                  Sağ canlı akış sütununda hem hocalara hem öğrencilere anlık gösterilir.
                </p>
              </div>
              <Megaphone size={18} className="text-teal-600 shrink-0" />
            </div>

            <form onSubmit={handleAddAnnouncement} className="space-y-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Duyuru başlığı (Örn: Cuma Günü Hatim Programı)"
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-teal-500"
              />
              <textarea
                rows={2}
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Duyuru açıklaması..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 outline-none focus:border-teal-500 resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as RahleAnnouncementAudience)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 outline-none"
                  >
                    <option value="all">Hedef: Tüm Kurs</option>
                    <option value="students">Hedef: Öğrenciler</option>
                    <option value="teachers">Hedef: Öğreticiler</option>
                  </select>

                  <div className="flex items-center gap-1">
                    {TONE_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setAnnTone(t.id)}
                        title={t.label}
                        className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                          annTone === t.id ? 'border-slate-900 scale-105' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <span className={`w-4 h-4 rounded-full ${t.dotClass}`} />
                      </button>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    <span>Sabitle</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Plus size={14} />
                  <span>Yayınla</span>
                </button>
              </div>
            </form>

            {/* Existing Announcements */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(courseConfig.announcements || []).length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 font-medium border border-dashed border-slate-200 rounded-xl">
                  Henüz aktif duyuru yok. Yukarıdan ilk duyurunuzu ekleyebilirsiniz.
                </div>
              ) : (
                courseConfig.announcements.map((a) => {
                  const toneMeta = TONE_OPTIONS.find((t) => t.id === a.tone) || TONE_OPTIONS[0];
                  return (
                    <div
                      key={a.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${toneMeta.badgeClass}`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {a.pinned && <Pin size={12} className="shrink-0" />}
                          <span className="text-xs font-black truncate">{a.title}</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/70 border border-current/15">
                            {AUDIENCE_LABELS[a.audience] || 'Tüm Kurs'}
                          </span>
                        </div>
                        <p className="text-xs opacity-90 leading-snug">{a.message}</p>
                        <div className="text-[10px] opacity-70 font-semibold tabular-nums">
                          {new Date(a.createdAt).toLocaleDateString('tr-TR')} • {a.createdBy}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePinAnnouncement(a.id)}
                          title={a.pinned ? 'Sabitlemeyi kaldır' : 'Üste sabitle'}
                          className={`p-1.5 rounded-lg hover:bg-white/60 transition-colors cursor-pointer ${
                            a.pinned ? 'text-amber-700' : 'opacity-60'
                          }`}
                        >
                          <Pin size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(a.id)}
                          title="Duyuruyu sil"
                          className="p-1.5 rounded-lg hover:bg-white/60 text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: HAFIZLIK GRUPLARI & ÖĞRETİCİ–ÖĞRENCİ EŞLEŞTİRME */}
      {section === 'groups' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 print:hidden">
          {/* Group Editor Form */}
          <form
            onSubmit={handleSaveGroup}
            className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  {editingGroupId ? 'Hafızlık Grubunu Düzenle' : 'Yeni Hafızlık Grubu & Öğretici Eşleştir'}
                </h3>
                <p className="text-xs text-slate-500">
                  Gruba öğretici ve öğrenci atadığınızda öğrencilerin danışman hocası otomatik güncellenir.
                </p>
              </div>
              {editingGroupId && (
                <button
                  type="button"
                  onClick={resetGroupForm}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  title="İptal"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Grup / Sınıf Adı *</label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Örn: 1. Grup (Haslama), 6-A Hafızlık"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Sorumlu Hafızlık Öğreticisi</label>
                <input
                  type="text"
                  list="rahle-staff-teachers-list"
                  value={groupTeacherName}
                  onChange={(e) => setGroupTeacherName(e.target.value)}
                  placeholder="Öğretici seçin veya adını yazın..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
                />
                <datalist id="rahle-staff-teachers-list">
                  {staffTeachers.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Grup Notu (Opsiyonel)</label>
                <input
                  type="text"
                  value={groupNote}
                  onChange={(e) => setGroupNote(e.target.value)}
                  placeholder="Örn: Sabah grubu, 2 sayfa usulü"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Grup Öğrencileri ({groupSelectedStudents.length} seçili)
                  </label>
                  {groupSelectedStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setGroupSelectedStudents([])}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Seçimi Temizle
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={groupStudentSearch}
                    onChange={(e) => setGroupStudentSearch(e.target.value)}
                    placeholder="Öğrenci ara..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium outline-none focus:border-teal-500"
                  />
                </div>

                <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                  {filteredPoolStudents.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      Hafızlık havuzunda eşleşen öğrenci bulunamadı.
                    </div>
                  ) : (
                    filteredPoolStudents.map((stuName) => {
                      const checked = groupSelectedStudents.includes(stuName);
                      return (
                        <label
                          key={stuName}
                          className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${
                            checked ? 'bg-amber-50/70 text-amber-950 font-bold' : 'hover:bg-white text-slate-700 font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleStudentInGroup(stuName)}
                              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                            />
                            <span className="truncate">{stuName}</span>
                          </span>
                          {checked && <CheckCircle2 size={14} className="text-amber-600 shrink-0" />}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              {editingGroupId && (
                <button
                  type="button"
                  onClick={resetGroupForm}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Vazgeç
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save size={14} />
                <span>{editingGroupId ? 'Grubu Güncelle' : 'Grubu Kaydet'}</span>
              </button>
            </div>
          </form>

          {/* Existing Groups List */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Tanımlı Hafızlık Grupları ({(courseConfig.teacherGroups || []).length})
                </h3>
                <p className="text-xs text-slate-500">
                  Öğretici aktifliği ve grup bazlı grafikler bu eşleştirmelerden beslenir.
                </p>
              </div>
              <button
                type="button"
                onClick={handleImportExistingClassesAsGroups}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <Layers size={13} />
                <span>Mevcut Şubeleri Aktar</span>
              </button>
            </div>

            {(courseConfig.teacherGroups || []).length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-2xl">
                <Users size={28} className="mx-auto text-slate-300" />
                <div className="text-xs font-bold text-slate-600">Henüz öğretici-grup eşleştirmesi yapılmadı</div>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                  Soldaki formdan yeni bir hafızlık grubu oluşturabilir veya mevcut şubeleri tek tıkla aktarabilirsiniz.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {courseConfig.teacherGroups.map((g) => (
                  <div
                    key={g.id}
                    className={`p-4 rounded-xl border transition-all space-y-3 ${
                      editingGroupId === g.id
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-200/80 bg-slate-50/40 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 truncate">{g.name}</div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-teal-700 mt-0.5">
                          <UserCheck size={13} />
                          <span className="truncate">{g.teacherName || 'Öğretici atanmadı'}</span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-black tabular-nums shrink-0">
                        {g.studentNames.length} öğrenci
                      </span>
                    </div>

                    {g.note && <p className="text-[11px] text-slate-500">{g.note}</p>}

                    {g.studentNames.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {g.studentNames.slice(0, 6).map((sn) => (
                          <span
                            key={sn}
                            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                          >
                            {sn}
                          </span>
                        ))}
                        {g.studentNames.length > 6 && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 tabular-nums">
                            +{g.studentNames.length - 6}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditGroup(g)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-amber-400 text-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(g.id)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer"
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: AYLIK LİG EŞİKLERİ & RİSK PARAMETRELERİ */}
      {section === 'parameters' && (
        <form onSubmit={handleSaveParameters} className="space-y-5 print:hidden">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Monthly League Thresholds */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Aylık Lig Puan Eşikleri</h3>
                  <p className="text-xs text-slate-500">
                    Hilal, Yıldız ve Bedir liglerinin geçiş puanlarını kurumunuza göre ayarlayın.
                  </p>
                </div>
                <Crown size={18} className="text-amber-600 shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-indigo-800 mb-1">
                    Yıldız Ligi Alt Sınırı (Puan)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={200}
                    value={yildizMin}
                    onChange={(e) => setYildizMin(Math.max(10, Number(e.target.value) || 45))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-black text-slate-900 tabular-nums outline-none focus:border-indigo-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Hilal Ligi: 0 – {Math.max(0, yildizMin - 1)} puan
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-800 mb-1">
                    Bedir Ligi Alt Sınırı (Puan)
                  </label>
                  <input
                    type="number"
                    min={yildizMin + 10}
                    max={400}
                    value={bedirMin}
                    onChange={(e) => setBedirMin(Math.max(yildizMin + 10, Number(e.target.value) || 85))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-black text-slate-900 tabular-nums outline-none focus:border-amber-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Yıldız Ligi: {yildizMin} – {Math.max(yildizMin, bedirMin - 1)} puan
                  </p>
                </div>
              </div>

              {/* Live Preview Strip */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-center space-y-1">
                  <Moon size={16} className="mx-auto text-sky-700" />
                  <div className="text-xs font-black text-sky-950">Hilal</div>
                  <div className="text-[11px] font-bold text-sky-700 tabular-nums">0–{Math.max(0, yildizMin - 1)}p</div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-center space-y-1">
                  <Star size={16} className="mx-auto text-indigo-700" />
                  <div className="text-xs font-black text-indigo-950">Yıldız</div>
                  <div className="text-[11px] font-bold text-indigo-700 tabular-nums">
                    {yildizMin}–{Math.max(yildizMin, bedirMin - 1)}p
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-center space-y-1">
                  <Crown size={16} className="mx-auto text-amber-700" />
                  <div className="text-xs font-black text-amber-950">Bedir</div>
                  <div className="text-[11px] font-bold text-amber-800 tabular-nums">{bedirMin}+p</div>
                </div>
              </div>
            </div>

            {/* Academic Early-Warning & Risk Parameters */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Erken Uyarı &amp; Risk Parametreleri</h3>
                  <p className="text-xs text-slate-500">
                    Haftalık ders risk renkleri, dönüş hatim süresi ve haslama kuralları.
                  </p>
                </div>
                <AlertTriangle size={18} className="text-rose-600 shrink-0" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-rose-700 mb-1">Yüksek Risk (≤ Ders)</label>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={highRiskMax}
                    onChange={(e) => setHighRiskMax(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 text-sm font-black text-rose-900 tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-amber-800 mb-1">Orta Risk (≤ Ders)</label>
                  <input
                    type="number"
                    min={highRiskMax + 1}
                    max={12}
                    value={medRiskMax}
                    onChange={(e) => setMedRiskMax(Math.max(highRiskMax + 1, Number(e.target.value) || 4))}
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/40 text-sm font-black text-amber-900 tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-700 mb-1">İyi Üst Sınır (≤ Ders)</label>
                  <input
                    type="number"
                    min={medRiskMax + 1}
                    max={18}
                    value={goodMax}
                    onChange={(e) => setGoodMax(Math.max(medRiskMax + 1, Number(e.target.value) || 6))}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 text-sm font-black text-emerald-900 tabular-nums outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">İdeal Dönüş (Gün)</label>
                  <input
                    type="number"
                    min={15}
                    max={120}
                    value={turnIdealDays}
                    onChange={(e) => setTurnIdealDays(Math.max(15, Number(e.target.value) || 45))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-black text-slate-900 tabular-nums outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Riskli Dönüş (&gt; Gün)</label>
                  <input
                    type="number"
                    min={turnIdealDays + 5}
                    max={180}
                    value={turnRiskDays}
                    onChange={(e) => setTurnRiskDays(Math.max(turnIdealDays + 5, Number(e.target.value) || 60))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-black text-slate-900 tabular-nums outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Haslama Kuralı (Dönüş)</label>
                  <input
                    type="number"
                    min={2}
                    max={6}
                    value={haslamaTurns}
                    onChange={(e) => setHaslamaTurns(Math.max(2, Number(e.target.value) || 3))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-black text-slate-900 tabular-nums outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/80 p-4">
            <button
              type="button"
              onClick={handleResetDefaultParameters}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Varsayılanlara Sıfırla</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save size={15} />
              <span>{saving ? 'Kaydediliyor...' : 'Kuralları ve Eşikleri Kaydet'}</span>
            </button>
          </div>
        </form>
      )}

      {/* SECTION 4: KURS GENELİ PDF / EXCEL ÖZET RAPORU */}
      {section === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-6 shadow-2xs print:border-0 print:shadow-none print:p-0">
          {/* Institutional Printable Header with Uploaded Course Logo & Course Name */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b-2 border-amber-500/30">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center overflow-hidden shrink-0">
                {courseConfig.courseLogoDataUrl ? (
                  <img
                    src={courseConfig.courseLogoDataUrl}
                    alt={courseConfig.courseName}
                    className="w-full h-full object-contain p-1.5"
                  />
                ) : (
                  <RahleIcon className="w-9 h-9 text-amber-700" />
                )}
              </div>
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-teal-700">
                  RAHLE • KURS GENELİ ÖZET RAPORU
                </div>
                <h2 className="text-xl font-black text-slate-900">{courseConfig.courseName}</h2>
                <p className="text-xs text-slate-500 font-medium">{courseConfig.courseSubtitle}</p>
              </div>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-500 tabular-nums space-y-0.5">
              <div className="font-bold text-slate-800">{reportSummary.monthLabel}</div>
              <div>Tarih: {new Date().toLocaleDateString('tr-TR')}</div>
              <div>Toplam {students.length} Hafızlık Öğrencisi</div>
            </div>
          </div>

          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Öğrenci Aktifliği</div>
              <div className="text-2xl font-black text-teal-700 tabular-nums mt-1">
                %{reportSummary.studentActivityPct}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {activeStudentCount} / {students.length} öğrenci aktif
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Öğretici Aktifliği</div>
              <div className="text-2xl font-black text-amber-700 tabular-nums mt-1">
                %{reportSummary.teacherActivityPct}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {activeTeacherCount} / {teacherCount} öğretici aktif
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Ortalama Ezber</div>
              <div className="text-2xl font-black text-emerald-700 tabular-nums mt-1">
                %{reportSummary.avgPct}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                Günlük tamamlama: %{dailyCompletionPct}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Erken Uyarılar</div>
              <div className="text-2xl font-black text-rose-700 tabular-nums mt-1">
                {reportSummary.highRisk}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                Yüksek Risk • {reportSummary.haslama} Haslama
              </div>
            </div>
          </div>

          {/* League Breakdown */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown size={18} className="text-amber-700" />
                <div>
                  <div className="text-xs font-black text-amber-950">Bedir Ligi</div>
                  <div className="text-[10px] font-bold text-amber-700 tabular-nums">
                    ≥ {courseConfig.leagueThresholds.bedirMin} Puan
                  </div>
                </div>
              </div>
              <span className="text-xl font-black text-amber-900 tabular-nums">{reportSummary.bedir}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star size={18} className="text-indigo-700" />
                <div>
                  <div className="text-xs font-black text-indigo-950">Yıldız Ligi</div>
                  <div className="text-[10px] font-bold text-indigo-700 tabular-nums">
                    {courseConfig.leagueThresholds.yildizMin}–{courseConfig.leagueThresholds.bedirMin - 1} Puan
                  </div>
                </div>
              </div>
              <span className="text-xl font-black text-indigo-900 tabular-nums">{reportSummary.yildiz}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon size={18} className="text-sky-700" />
                <div>
                  <div className="text-xs font-black text-sky-950">Hilal Ligi</div>
                  <div className="text-[10px] font-bold text-sky-700 tabular-nums">
                    0–{courseConfig.leagueThresholds.yildizMin - 1} Puan
                  </div>
                </div>
              </div>
              <span className="text-xl font-black text-sky-900 tabular-nums">{reportSummary.hilal}</span>
            </div>
          </div>

          {/* Group Breakdown Table */}
          {groupStats.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                Grup &amp; Sınıf Performans Özeti
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Grup / Sınıf</th>
                      <th className="py-2.5 px-3">Öğretici</th>
                      <th className="py-2.5 px-3 text-right">Öğrenci</th>
                      <th className="py-2.5 px-3 text-right">Ort. Ezber</th>
                      <th className="py-2.5 px-3 text-right">Haftalık Ort. Ders</th>
                      <th className="py-2.5 px-3 text-right">Yüksek Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {groupStats.map((g) => (
                      <tr key={g.groupName} className="hover:bg-slate-50/60">
                        <td className="py-2 px-3 font-bold text-slate-900">{g.groupName}</td>
                        <td className="py-2 px-3 text-slate-600">{g.teacherName || '-'}</td>
                        <td className="py-2 px-3 text-right font-bold tabular-nums">{g.studentCount}</td>
                        <td className="py-2 px-3 text-right font-bold text-teal-700 tabular-nums">%{g.avgMemorizedPct}</td>
                        <td className="py-2 px-3 text-right font-bold tabular-nums">{g.avgWeeklyLessons}</td>
                        <td className="py-2 px-3 text-right font-bold tabular-nums">
                          {g.highRiskCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">
                              <ShieldAlert size={10} aria-hidden="true" />
                              <span>{g.highRiskCount} risk</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Student Summary Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
              Kurs Öğrenci Takip Listesi ({reportSummary.rows.length})
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Öğrenci</th>
                    <th className="py-2.5 px-3">Grup</th>
                    <th className="py-2.5 px-3">Dönüş</th>
                    <th className="py-2.5 px-3 text-right">Ezber</th>
                    <th className="py-2.5 px-3 text-right">Haftalık</th>
                    <th className="py-2.5 px-3">Aylık Lig</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportSummary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        Kayıtlı öğrenci bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    reportSummary.rows.map((r) => (
                      <tr key={`${r.className}_${r.studentName}`} className="hover:bg-slate-50/60">
                        <td className="py-2 px-3 font-bold text-slate-900">{r.studentName}</td>
                        <td className="py-2 px-3 text-slate-600">{r.className}</td>
                        <td className="py-2 px-3 text-slate-700 tabular-nums">
                          {r.stats.effectiveDonus}. Dönüş ({r.stats.effectivePagesPerTurn}s)
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900 tabular-nums">
                          %{r.stats.percentage}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${r.weekly.status.badgeClass}`}>
                            <WeeklyRiskIcon level={r.weekly.status.level} size={10} />
                            <span>{r.weekly.lessonCount} • {r.weekly.status.label}</span>
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums ${r.league.league.badgeClass}`}>
                            <LeagueBadgeIcon leagueId={r.league.league.id} size={10} />
                            <span>{r.league.league.shortName} ({r.league.monthlyPoints}p)</span>
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: İÇERİK HAVUZU & TAKİP EŞİKLERİ */}
      {section === 'content_settings' && (
        <div className="print:hidden">
          <RahleContentSettings
            activeSchoolId={activeSchoolId || courseConfig.schoolId}
            currentUserName={currentUserName}
            initialSettings={contentSettings}
            onSettingsSaved={onContentSettingsSaved}
            showToast={showToast}
          />
        </div>
      )}
    </div>
  );
};
