import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Mic,
  Palette,
  Save,
  Search,
  Sparkles,
  TableProperties,
  UserCheck,
  Users,
} from 'lucide-react';
import { extractStudentNoAndName, formatClassLabel, isSameStudent, normStudentIdentityStr } from '../../lib/utils';
import { SaveStatusBadge, FormSaveStatus } from '../ui/SaveStatusBadge';
import { ExcelExportButton, PrintButton } from '../ui/ActionExportButton';
import {
  AnyVeriGirisDoc,
  BELGE_OPTIONS,
  BeceriDoc,
  BeceriStudentRow,
  BelgeIlgiDoc,
  BelgeIlgiStudentRow,
  BelgeType,
  HaftalikOkumaDoc,
  HaftalikOkumaStudentRow,
  OgretmenGorusStudentRow,
  OgretmenGorusleriDoc,
  OkumaKonusmaDoc,
  OkumaKonusmaStudentRow,
  RehberlikAnketDoc,
  RehberlikAnketFieldKey,
  RehberlikAnketStudentRow,
  SKILL_FIELDS,
  SkillCellEntry,
  SkillFieldKey,
  TEMIZ_SINIF_CRITERIA,
  TEMIZ_SINIF_WEEKDAYS,
  TUTUM_CRITERIA,
  TeacherAttribution,
  TemizSinifDoc,
  TemizSinifScores,
  TutumDoc,
  TutumStudentRow,
  VeriGirisTabId,
  WeekdayKey,
  computeBelgeStats,
  computeTemizSinifBranchDayTotal,
  computeTemizSinifBranchWeeklyTotal,
  enrichVeriGirisDocWithStudentIds,
  exportBeceriExcel,
  exportBelgeIlgiExcel,
  exportHaftalikOkumaExcel,
  exportOgretmenGorusleriExcel,
  exportOkumaKonusmaExcel,
  exportRehberlikAnketExcel,
  exportTemizSinifExcel,
  exportTutumExcel,
  formatDateTimeTr,
  formatSkillCellDisplay,
  formatWeekRangeTr,
  getDefaultReadingWeeks,
  getMondayOfDate,
  getStudentRowKey,
  getVeriGirisDocId,
  loadLocalVeriGirisDoc,
  mergeContributorsList,
  resolveTeacherMeta,
  saveVeriGirisDoc,
  shiftWeekIso,
  subscribeVeriGirisDoc,
  syncOkumaKonusmaFromModules,
  syncRehberlikFromGuidanceForms,
} from '../../utils/veriGirisService';
import {
  HaftalikOkumaTableView,
  OgretmenGorusleriTableView,
  OkumaKonusmaTableView,
  RehberlikAnketTableView,
} from './VeriGirisExtraTables';

interface VeriGirisPanelProps {
  state: any;
  actions: any;
}

const SUB_TABS: {
  id: VeriGirisTabId;
  label: string;
  badge?: string;
  description: string;
  icon: React.FC<{ size?: number; className?: string }>;
}[] = [
  {
    id: 'temiz_sinif',
    label: '1. Temiz Sınıf',
    badge: '1–3',
    description: 'Şubeler × haftanın günleri (P–C) temizlik ve düzen rubriği',
    icon: Sparkles,
  },
  {
    id: 'beceri',
    label: '2. Beceri ve Yetenekler',
    description: 'Müzik, resim, spor, el becerisi gözlem notu ve 1–5 düzey kaydı',
    icon: Palette,
  },
  {
    id: 'tutum',
    label: '3. Ders İçi Tutum',
    badge: '1–5',
    description: '8 tutum kriteri (1–5) ve not girişi yapan öğretmen kaydı',
    icon: ClipboardCheck,
  },
  {
    id: 'belge_ilgi',
    label: '4. Belge ve İlgi',
    description: '1. ve 2. dönem Takdir/Teşekkür oranları ile ilgi alanları',
    icon: Award,
  },
  {
    id: 'okuma_konusma',
    label: '5. Okuma ve Konuşma',
    description: '1 dakikadaki hız, anlama oranı ve konuşma analizi (Hızlı Okuma / Portfolyo eşitlemeli)',
    icon: Mic,
  },
  {
    id: 'ogretmen_gorusleri',
    label: '6. Öğretmen Görüşleri',
    description: 'Sınıf katılımı, sosyal gelişim, öğrenme stili ve pedagojik öneriler',
    icon: FileText,
  },
  {
    id: 'rehberlik_anket',
    label: '7. Rehberlik Anketleri',
    description: '7 rehberlik envanterinin sınıf özet tablosu (otomatik çekim veya manuel giriş)',
    icon: Brain,
  },
  {
    id: 'haftalik_okuma',
    label: '8. Haftalık Okuma',
    description: 'Dinamik haftalık sayfa takibi, G/hedef altı uyarısı ve sınıf genel okuma ortalaması',
    icon: BookOpen,
  },
];

const createEmptySkillEntry = (): SkillCellEntry => ({ note: '', level: null });

const createEmptyBeceriRow = (studentName: string): BeceriStudentRow => ({
  studentName,
  muzik: createEmptySkillEntry(),
  resim: createEmptySkillEntry(),
  spor: createEmptySkillEntry(),
  elBecerisi: createEmptySkillEntry(),
  gorus: '',
});

const createEmptyTutumRow = (studentName: string): TutumStudentRow => ({
  studentName,
  scores: {},
});

const createEmptyBelgeRow = (studentName: string): BelgeIlgiStudentRow => ({
  studentName,
  term1: '',
  term2: '',
  ilgiAlani1: '',
  ilgiAlani2: '',
});

const getRubric3Classes = (val?: 1 | 2 | 3) => {
  if (val === 1) return 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100';
  if (val === 2) return 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100';
  if (val === 3) return 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
  return 'bg-white text-gray-300 border-gray-200/80 hover:border-blue-300 hover:text-blue-500';
};

const getRubric5SelectClasses = (val?: number | null) => {
  if (!val) return 'bg-white border-gray-200 text-gray-400';
  if (val <= 2) return 'bg-rose-50 border-rose-200 text-rose-700 font-bold';
  if (val === 3) return 'bg-amber-50 border-amber-200 text-amber-800 font-bold';
  return 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold';
};

const getBelgeSelectClasses = (val: BelgeType) => {
  if (val === 'Takdir') return 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold';
  if (val === 'Teşekkür') return 'bg-blue-50 border-blue-300 text-blue-800 font-bold';
  return 'bg-white border-gray-200 text-gray-500';
};

export const VeriGirisPanel: React.FC<VeriGirisPanelProps> = ({ state, actions }) => {
  const activeSchoolId: string = state?.activeSchoolId || 'default';
  const schoolName: string = state?.schoolName || state?.schoolSettings?.name || 'ARİF Okul Yönetimi';
  const isReadOnlyArchive = Boolean(
    state?.viewingAcademicYear &&
      state?.activeAcademicYear &&
      state.viewingAcademicYear !== state.activeAcademicYear
  );

  const teacherMeta = useMemo(
    () => resolveTeacherMeta(state?.currentUser, state?.users),
    [state?.currentUser, state?.users]
  );

  // Resolve classes map (supporting archive view)
  const classesMap: Record<string, string[]> = useMemo(() => {
    if (
      state?.viewingAcademicYear &&
      state?.viewingAcademicYear !== state?.activeAcademicYear &&
      state?.academicArchives?.[state.viewingAcademicYear]?.classes
    ) {
      return state.academicArchives[state.viewingAcademicYear].classes || {};
    }
    return state?.classes || {};
  }, [
    state?.classes,
    state?.viewingAcademicYear,
    state?.activeAcademicYear,
    state?.academicArchives,
  ]);

  // Ordered school branches (excluding Nakil Gidenler)
  const orderedClassNames = useMemo(() => {
    const rawKeys = Object.keys(classesMap).filter((k) => {
      if (!Array.isArray(classesMap[k])) return false;
      const norm = normStudentIdentityStr(k);
      return Boolean(norm) && norm !== 'nakilgidenler';
    });
    const order: string[] = Array.isArray(state?.classOrder) ? state.classOrder : [];
    return [...rawKeys].sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return formatClassLabel(a).localeCompare(formatClassLabel(b), 'tr', { numeric: true });
    });
  }, [classesMap, state?.classOrder]);

  // School-customized Veri Giriş Merkezi settings (safe fallback to built-in defaults)
  const vgSettings = state?.arifModuleSettings?.veriGiris;
  const activeTemizSinifCriteria = useMemo(
    () =>
      vgSettings?.temizSinifCriteria && vgSettings.temizSinifCriteria.length > 0
        ? vgSettings.temizSinifCriteria
        : TEMIZ_SINIF_CRITERIA,
    [vgSettings?.temizSinifCriteria]
  );
  const temizSinifRubric = useMemo(
    () => ({
      1: vgSettings?.temizSinifRubric?.[1] || 'Geliştirilmeli',
      2: vgSettings?.temizSinifRubric?.[2] || 'Orta / İyi',
      3: vgSettings?.temizSinifRubric?.[3] || 'Çok İyi / Tam Puan',
    }),
    [vgSettings?.temizSinifRubric]
  );
  const activeSkillFields = useMemo(
    () =>
      vgSettings?.skillFields && vgSettings.skillFields.length > 0
        ? vgSettings.skillFields
        : SKILL_FIELDS,
    [vgSettings?.skillFields]
  );
  const activeTutumCriteria = useMemo(
    () =>
      vgSettings?.tutumCriteria && vgSettings.tutumCriteria.length > 0
        ? vgSettings.tutumCriteria
        : TUTUM_CRITERIA,
    [vgSettings?.tutumCriteria]
  );
  const tutumRubric = useMemo(
    () => ({
      1: vgSettings?.tutumRubric?.[1] || 'Çok Zayıf',
      2: vgSettings?.tutumRubric?.[2] || 'Zayıf',
      3: vgSettings?.tutumRubric?.[3] || 'Orta',
      4: vgSettings?.tutumRubric?.[4] || 'İyi',
      5: vgSettings?.tutumRubric?.[5] || 'Çok İyi',
    }),
    [vgSettings?.tutumRubric]
  );
  const interestOptions: string[] = useMemo(
    () => (Array.isArray(vgSettings?.interestOptions) ? vgSettings.interestOptions : []),
    [vgSettings?.interestOptions]
  );
  const defaultWeeklyTargetPages: number =
    typeof vgSettings?.weeklyTargetPages === 'number' && vgSettings.weeklyTargetPages > 0
      ? vgSettings.weeklyTargetPages
      : 50;

  // Sub-tab, week, class, and filter states
  const [activeSubTab, setActiveSubTab] = useState<VeriGirisTabId>('temiz_sinif');
  const [weekKey, setWeekKey] = useState<string>(() => getMondayOfDate());
  const [selectedClassKey, setSelectedClassKey] = useState<string>(() => {
    if (state?.selectedClass && classesMap[state.selectedClass]) {
      return state.selectedClass;
    }
    return orderedClassNames[0] || '';
  });
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [studentSearch, setStudentSearch] = useState<string>('');

  // Keep selectedClassKey valid when classes load
  useEffect(() => {
    if (orderedClassNames.length === 0) return;
    if (!selectedClassKey || !classesMap[selectedClassKey]) {
      const preferred =
        state?.selectedClass && classesMap[state.selectedClass]
          ? state.selectedClass
          : orderedClassNames[0];
      setSelectedClassKey(preferred);
    }
  }, [orderedClassNames, selectedClassKey, classesMap, state?.selectedClass]);

  // Available grade prefixes for Table 1 optional filter
  const availableGrades = useMemo(() => {
    const set = new Set<string>();
    orderedClassNames.forEach((cls) => {
      const m = formatClassLabel(cls).match(/^(\d+)/);
      if (m) set.add(m[1]);
    });
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [orderedClassNames]);

  const visibleTemizSinifBranches = useMemo(() => {
    if (gradeFilter === 'ALL') return orderedClassNames;
    return orderedClassNames.filter((cls) =>
      formatClassLabel(cls).startsWith(`${gradeFilter}`)
    );
  }, [orderedClassNames, gradeFilter]);

  // Active class student list
  const classStudents = useMemo(() => {
    const list = selectedClassKey && Array.isArray(classesMap[selectedClassKey])
      ? classesMap[selectedClassKey]
      : [];
    return list.filter((s) => String(s || '').trim().length > 0);
  }, [classesMap, selectedClassKey]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return classStudents;
    return classStudents.filter((s) => s.toLocaleLowerCase('tr-TR').includes(q));
  }, [classStudents, studentSearch]);

  // Document states for the 4 tables
  const [temizSinifDoc, setTemizSinifDoc] = useState<TemizSinifDoc>(() => ({
    tableType: 'temiz_sinif',
    weekKey: getMondayOfDate(),
    scores: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [beceriDoc, setBeceriDoc] = useState<BeceriDoc>(() => ({
    tableType: 'beceri',
    className: '',
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [tutumDoc, setTutumDoc] = useState<TutumDoc>(() => ({
    tableType: 'tutum',
    className: '',
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
    contributors: [],
  }));

  const [belgeIlgiDoc, setBelgeIlgiDoc] = useState<BelgeIlgiDoc>(() => ({
    tableType: 'belge_ilgi',
    className: '',
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [okumaKonusmaDoc, setOkumaKonusmaDoc] = useState<OkumaKonusmaDoc>(() => ({
    tableType: 'okuma_konusma',
    className: '',
    measurementDate: '',
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [ogretmenGorusleriDoc, setOgretmenGorusleriDoc] = useState<OgretmenGorusleriDoc>(() => ({
    tableType: 'ogretmen_gorusleri',
    className: '',
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [rehberlikAnketDoc, setRehberlikAnketDoc] = useState<RehberlikAnketDoc>(() => ({
    tableType: 'rehberlik_anket',
    className: '',
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [haftalikOkumaDoc, setHaftalikOkumaDoc] = useState<HaftalikOkumaDoc>(() => ({
    tableType: 'haftalik_okuma',
    className: '',
    weeklyTargetPages: defaultWeeklyTargetPages,
    weeks: getDefaultReadingWeeks(),
    rows: {},
    updatedAt: '',
    updatedByName: '',
    updatedByBranch: '',
  }));

  const [isSyncingOkuma, setIsSyncingOkuma] = useState(false);

  // Save state & debounced persistence refs
  const [saveStatus, setSaveStatus] = useState<FormSaveStatus>('saved');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{ docId: string; payload: AnyVeriGirisDoc } | null>(null);
  const isDirtyRef = useRef<boolean>(false);

  const activeDocId = useMemo(() => {
    if (activeSubTab === 'temiz_sinif') {
      return getVeriGirisDocId('temiz_sinif', weekKey);
    }
    if (!selectedClassKey) return '';
    return getVeriGirisDocId(activeSubTab, selectedClassKey);
  }, [activeSubTab, weekKey, selectedClassKey]);

  const flushPendingSave = useCallback(
    async (silent = false) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const pending = pendingSaveRef.current;
      if (!pending || isReadOnlyArchive) return;

      pendingSaveRef.current = null;
      setSaveStatus('saving');
      try {
        const enriched = enrichVeriGirisDocWithStudentIds(pending.payload, state?.users);
        await saveVeriGirisDoc(activeSchoolId, pending.docId, enriched);
        isDirtyRef.current = false;
        setSaveStatus('saved');
        actions?.setHasUnsavedChanges?.(false);
        if (!silent) {
          actions?.showToast?.('Veriler başarıyla kaydedildi.', 'success');
        }
      } catch (err) {
        console.error('Veri Giriş kaydetme hatası:', err);
        pendingSaveRef.current = pending;
        isDirtyRef.current = true;
        setSaveStatus('error');
        if (!silent) {
          actions?.showToast?.('Kaydetme sırasında hata oluştu. Tekrar deneyin.', 'error');
        }
      }
    },
    [activeSchoolId, actions, isReadOnlyArchive, state?.users]
  );

  const scheduleSave = useCallback(
    (docId: string, payload: AnyVeriGirisDoc) => {
      if (!docId || isReadOnlyArchive) return;
      pendingSaveRef.current = { docId, payload };
      isDirtyRef.current = true;
      setSaveStatus('unsaved');
      actions?.setHasUnsavedChanges?.(true);

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => {
        void flushPendingSave(true);
      }, 1200);
    },
    [flushPendingSave, actions, isReadOnlyArchive]
  );

  // Flush before switching document or unmounting
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      if (pendingSaveRef.current && !isReadOnlyArchive) {
        const { docId, payload } = pendingSaveRef.current;
        pendingSaveRef.current = null;
        const enriched = enrichVeriGirisDocWithStudentIds(payload, state?.users);
        void saveVeriGirisDoc(activeSchoolId, docId, enriched);
      }
      actions?.setHasUnsavedChanges?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to active single document in Firestore (with local fallback)
  useEffect(() => {
    if (!activeDocId) return;

    // Reset dirty flag for newly opened doc (any previous pending save is flushed on switch handlers)
    isDirtyRef.current = false;
    setSaveStatus('saved');

    const hydrateDoc = (remote: AnyVeriGirisDoc | null) => {
      if (isDirtyRef.current) return; // Don't clobber active local edits
      if (activeSubTab === 'temiz_sinif') {
        const d = remote as TemizSinifDoc | null;
        setTemizSinifDoc({
          tableType: 'temiz_sinif',
          weekKey,
          scores: d?.scores || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      } else if (activeSubTab === 'beceri') {
        const d = remote as BeceriDoc | null;
        setBeceriDoc({
          tableType: 'beceri',
          className: selectedClassKey,
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      } else if (activeSubTab === 'tutum') {
        const d = remote as TutumDoc | null;
        setTutumDoc({
          tableType: 'tutum',
          className: selectedClassKey,
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
          contributors: Array.isArray(d?.contributors) ? d.contributors : [],
        });
      } else if (activeSubTab === 'belge_ilgi') {
        const d = remote as BelgeIlgiDoc | null;
        setBelgeIlgiDoc({
          tableType: 'belge_ilgi',
          className: selectedClassKey,
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      } else if (activeSubTab === 'okuma_konusma') {
        const d = remote as OkumaKonusmaDoc | null;
        setOkumaKonusmaDoc({
          tableType: 'okuma_konusma',
          className: selectedClassKey,
          measurementDate: d?.measurementDate || '',
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      } else if (activeSubTab === 'ogretmen_gorusleri') {
        const d = remote as OgretmenGorusleriDoc | null;
        setOgretmenGorusleriDoc({
          tableType: 'ogretmen_gorusleri',
          className: selectedClassKey,
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      } else if (activeSubTab === 'rehberlik_anket') {
        const d = remote as RehberlikAnketDoc | null;
        setRehberlikAnketDoc({
          tableType: 'rehberlik_anket',
          className: selectedClassKey,
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      } else if (activeSubTab === 'haftalik_okuma') {
        const d = remote as HaftalikOkumaDoc | null;
        setHaftalikOkumaDoc({
          tableType: 'haftalik_okuma',
          className: selectedClassKey,
          weeklyTargetPages:
            typeof d?.weeklyTargetPages === 'number' && d.weeklyTargetPages > 0
              ? d.weeklyTargetPages
              : defaultWeeklyTargetPages,
          weeks:
            Array.isArray(d?.weeks) && d.weeks.length > 0
              ? d.weeks
              : getDefaultReadingWeeks(),
          rows: d?.rows || {},
          updatedAt: d?.updatedAt || '',
          updatedByName: d?.updatedByName || '',
          updatedByBranch: d?.updatedByBranch || '',
        });
      }
    };

    // Instant local paint before Firestore snapshot arrives
    const localCached = loadLocalVeriGirisDoc<AnyVeriGirisDoc>(activeSchoolId, activeDocId);
    hydrateDoc(localCached);

    const unsub = subscribeVeriGirisDoc<AnyVeriGirisDoc>(
      activeSchoolId,
      activeDocId,
      (remoteData) => {
        hydrateDoc(remoteData);
      }
    );

    return () => unsub();
  }, [activeSchoolId, activeDocId, activeSubTab, weekKey, selectedClassKey]);

  // Safe context switchers that flush pending edits first
  const handleSwitchSubTab = async (nextTab: VeriGirisTabId) => {
    if (nextTab === activeSubTab) return;
    await flushPendingSave(true);
    setActiveSubTab(nextTab);
  };

  const handleSwitchClass = async (nextClass: string) => {
    if (nextClass === selectedClassKey) return;
    await flushPendingSave(true);
    setSelectedClassKey(nextClass);
    actions?.setSelectedClass?.(nextClass);
  };

  const handleSwitchWeek = async (nextWeekMonday: string) => {
    if (nextWeekMonday === weekKey) return;
    await flushPendingSave(true);
    setWeekKey(nextWeekMonday);
  };

  // ============================================================
  // HANDLERS: TABLO 1 (TEMİZ SINIF 1–3)
  // ============================================================
  const updateTemizSinifCell = (
    criterionId: string,
    classKey: string,
    dayKey: WeekdayKey,
    nextVal: 1 | 2 | 3 | null
  ) => {
    if (isReadOnlyArchive) return;
    const nowIso = new Date().toISOString();
    setTemizSinifDoc((prev) => {
      const prevCrit = prev.scores[criterionId] || {};
      const prevBranch = prevCrit[classKey] || {};
      const nextBranch = { ...prevBranch };
      if (nextVal === null) {
        delete nextBranch[dayKey];
      } else {
        nextBranch[dayKey] = nextVal;
      }
      const nextScores: TemizSinifScores = {
        ...prev.scores,
        [criterionId]: {
          ...prevCrit,
          [classKey]: nextBranch,
        },
      };
      const updated: TemizSinifDoc = {
        ...prev,
        weekKey,
        scores: nextScores,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('temiz_sinif', weekKey), updated);
      return updated;
    });
  };

  const cycleTemizSinifCell = (
    criterionId: string,
    classKey: string,
    dayKey: WeekdayKey
  ) => {
    const current = temizSinifDoc.scores?.[criterionId]?.[classKey]?.[dayKey];
    const nextVal: 1 | 2 | 3 | null =
      current === undefined ? 1 : current === 1 ? 2 : current === 2 ? 3 : null;
    updateTemizSinifCell(criterionId, classKey, dayKey, nextVal);
  };

  // ============================================================
  // HANDLERS: TABLO 2 (BECERİ ALANLARI VE YETENEKLER)
  // ============================================================
  const updateBeceriSkill = (
    rawStudentName: string,
    field: SkillFieldKey,
    patch: Partial<SkillCellEntry>
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setBeceriDoc((prev) => {
      const existing = prev.rows[key] || createEmptyBeceriRow(rawStudentName);
      const currentCell = existing[field] || createEmptySkillEntry();
      const nextRow: BeceriStudentRow = {
        ...existing,
        studentName: rawStudentName,
        [field]: {
          ...currentCell,
          ...patch,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: BeceriDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('beceri', selectedClassKey), updated);
      return updated;
    });
  };

  const updateBeceriGorus = (rawStudentName: string, gorus: string) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setBeceriDoc((prev) => {
      const existing = prev.rows[key] || createEmptyBeceriRow(rawStudentName);
      const nextRow: BeceriStudentRow = {
        ...existing,
        studentName: rawStudentName,
        gorus,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: BeceriDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('beceri', selectedClassKey), updated);
      return updated;
    });
  };

  // ============================================================
  // HANDLERS: TABLO 3 (DERS İÇİ TUTUM 1–5 + NOT GİRİŞİ YAPAN)
  // ============================================================
  const updateTutumScore = (
    rawStudentName: string,
    criterionId: string,
    rawValue: string
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    const parsed = Number(rawValue);
    const scoreVal =
      parsed >= 1 && parsed <= 5 ? (parsed as 1 | 2 | 3 | 4 | 5) : null;

    setTutumDoc((prev) => {
      const existing = prev.rows[key] || createEmptyTutumRow(rawStudentName);
      const nextScores = { ...(existing.scores || {}) };
      if (scoreVal === null) {
        delete nextScores[criterionId];
      } else {
        nextScores[criterionId] = scoreVal;
      }

      const latestAttr: TeacherAttribution = {
        name: teacherMeta.name,
        branch: teacherMeta.branch,
        updatedAt: nowIso,
      };

      const nextRow: TutumStudentRow = {
        ...existing,
        studentName: rawStudentName,
        scores: nextScores,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };

      const updated: TutumDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
        contributors: mergeContributorsList(prev.contributors, latestAttr),
      };
      scheduleSave(getVeriGirisDocId('tutum', selectedClassKey), updated);
      return updated;
    });
  };

  // ============================================================
  // HANDLERS: TABLO 4 (BELGE VE İLGİ TABLOSU)
  // ============================================================
  const updateBelgeIlgiField = (
    rawStudentName: string,
    patch: Partial<Pick<BelgeIlgiStudentRow, 'term1' | 'term2' | 'ilgiAlani1' | 'ilgiAlani2'>>
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setBelgeIlgiDoc((prev) => {
      const existing = prev.rows[key] || createEmptyBelgeRow(rawStudentName);
      const nextRow: BelgeIlgiStudentRow = {
        ...existing,
        studentName: rawStudentName,
        ...patch,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: BelgeIlgiDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('belge_ilgi', selectedClassKey), updated);
      return updated;
    });
  };

  // ============================================================
  // HANDLERS: TABLO 5 (OKUMA HIZI VE KONUŞMA ANALİZ)
  // ============================================================
  const updateOkumaMeasurementDate = (measurementDate: string) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const nowIso = new Date().toISOString();
    setOkumaKonusmaDoc((prev) => {
      const updated: OkumaKonusmaDoc = {
        ...prev,
        className: selectedClassKey,
        measurementDate,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('okuma_konusma', selectedClassKey), updated);
      return updated;
    });
  };

  const updateOkumaRow = (
    rawStudentName: string,
    patch: Partial<
      Pick<
        OkumaKonusmaStudentRow,
        | 'wpm1Min'
        | 'comprehensionPct'
        | 'speechDurationSec'
        | 'totalWords'
        | 'uniqueWords'
        | 'sentenceFluency'
        | 'meaningIntegrity'
      >
    >
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setOkumaKonusmaDoc((prev) => {
      const existing: OkumaKonusmaStudentRow = prev.rows[key] || {
        studentName: rawStudentName,
        wpm1Min: '',
        comprehensionPct: '',
        speechDurationSec: '',
        totalWords: '',
        uniqueWords: '',
        sentenceFluency: '',
        meaningIntegrity: '',
      };
      const nextRow: OkumaKonusmaStudentRow = {
        ...existing,
        studentName: rawStudentName,
        ...patch,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: OkumaKonusmaDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('okuma_konusma', selectedClassKey), updated);
      return updated;
    });
  };

  const handleSyncOkumaKonusma = async (overwrite: boolean) => {
    if (isReadOnlyArchive || !selectedClassKey || isSyncingOkuma) return;
    setIsSyncingOkuma(true);
    try {
      const res = await syncOkumaKonusmaFromModules({
        schoolId: activeSchoolId,
        students: classStudents,
        existingRows: okumaKonusmaDoc.rows,
        schoolPortfolios: state?.schoolPortfolios || [],
        overwriteExisting: overwrite,
        teacherMeta,
      });

      if (res.syncedCount === 0) {
        actions?.showToast?.(
          'Bu şube için eşleştirilecek yeni Hızlı Okuma veya Portfolyo konuşma verisi bulunamadı.',
          'info'
        );
        return;
      }

      const nowIso = new Date().toISOString();
      const updated: OkumaKonusmaDoc = {
        ...okumaKonusmaDoc,
        className: selectedClassKey,
        rows: res.mergedRows,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      setOkumaKonusmaDoc(updated);
      scheduleSave(getVeriGirisDocId('okuma_konusma', selectedClassKey), updated);
      actions?.showToast?.(
        `${res.syncedCount} öğrenci güncellendi (Hızlı Okuma: ${res.speedCount}, Konuşma: ${res.speechCount}).`,
        'success'
      );
    } catch (err) {
      console.error('Okuma/konuşma senkronizasyon hatası:', err);
      actions?.showToast?.('Veri senkronizasyonu sırasında hata oluştu.', 'error');
    } finally {
      setIsSyncingOkuma(false);
    }
  };

  // ============================================================
  // HANDLERS: TABLO 6 (ÖĞRETMEN GÖRÜŞLERİ)
  // ============================================================
  const updateOgretmenGorusRow = (
    rawStudentName: string,
    patch: Partial<
      Pick<
        OgretmenGorusStudentRow,
        | 'ilgiAlani'
        | 'basariliDers'
        | 'sinifKatilim'
        | 'sosyalGelisim'
        | 'ogrenmeStili'
        | 'gelisebilirAlani'
        | 'ozguGucluk'
        | 'onerilenEtkinlik'
        | 'onerilenYontem'
      >
    >
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setOgretmenGorusleriDoc((prev) => {
      const existing: OgretmenGorusStudentRow = prev.rows[key] || {
        studentName: rawStudentName,
        ilgiAlani: '',
        basariliDers: '',
        sinifKatilim: '',
        sosyalGelisim: '',
        ogrenmeStili: '',
        gelisebilirAlani: '',
        ozguGucluk: '',
        onerilenEtkinlik: '',
        onerilenYontem: '',
      };
      const nextRow: OgretmenGorusStudentRow = {
        ...existing,
        studentName: rawStudentName,
        ...patch,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: OgretmenGorusleriDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('ogretmen_gorusleri', selectedClassKey), updated);
      return updated;
    });
  };

  // ============================================================
  // HANDLERS: TABLO 7 (REHBERLİK ANKET SONUÇLARI)
  // ============================================================
  const availableGuidanceCountForClass = useMemo(() => {
    const forms: any[] = Array.isArray(state?.guidanceForms) ? state.guidanceForms : [];
    if (forms.length === 0 || classStudents.length === 0) return 0;
    return forms.filter(
      (r: any) =>
        r &&
        r.role !== 'other' &&
        !String(r.studentId || '').startsWith('public_user_') &&
        classStudents.some((s) => isSameStudent(r.studentName || r.fullName || '', s))
    ).length;
  }, [state?.guidanceForms, classStudents]);

  const updateRehberlikAnketField = (
    rawStudentName: string,
    field: RehberlikAnketFieldKey,
    value: string
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setRehberlikAnketDoc((prev) => {
      const existing: RehberlikAnketStudentRow = prev.rows[key] || {
        studentName: rawStudentName,
        akademikBenlik: '',
        benlikTasarim: '',
        burdonDikkat: '',
        calismaDavranisi: '',
        cokluZeka: '',
        ogrenmeStili: '',
        sinavKaygisi: '',
      };
      const nextRow: RehberlikAnketStudentRow = {
        ...existing,
        studentName: rawStudentName,
        [field]: value,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: RehberlikAnketDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('rehberlik_anket', selectedClassKey), updated);
      return updated;
    });
  };

  const handleSyncRehberlikAnket = (overwrite: boolean) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const forms: any[] = Array.isArray(state?.guidanceForms) ? state.guidanceForms : [];
    const res = syncRehberlikFromGuidanceForms({
      students: classStudents,
      existingRows: rehberlikAnketDoc.rows,
      guidanceForms: forms,
      overwriteExisting: overwrite,
      teacherMeta,
    });

    if (res.syncedCells === 0) {
      actions?.showToast?.(
        'Bu şube için aktarılabilecek yeni Rehberlik anket sonucu bulunamadı.',
        'info'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const updated: RehberlikAnketDoc = {
      ...rehberlikAnketDoc,
      className: selectedClassKey,
      rows: res.mergedRows,
      updatedAt: nowIso,
      updatedByName: teacherMeta.name,
      updatedByBranch: teacherMeta.branch,
    };
    setRehberlikAnketDoc(updated);
    scheduleSave(getVeriGirisDocId('rehberlik_anket', selectedClassKey), updated);
    actions?.showToast?.(
      `${res.syncedStudents} öğrencinin ${res.syncedCells} anket sonucu otomatik dolduruldu.`,
      'success'
    );
  };

  // ============================================================
  // HANDLERS: TABLO 8 (HAFTALIK OKUMA TAKİP ÇİZELGESİ)
  // ============================================================
  const updateHaftalikTargetPages = (weeklyTargetPages: number) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const nowIso = new Date().toISOString();
    setHaftalikOkumaDoc((prev) => {
      const updated: HaftalikOkumaDoc = {
        ...prev,
        className: selectedClassKey,
        weeklyTargetPages,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('haftalik_okuma', selectedClassKey), updated);
      return updated;
    });
  };

  const addHaftalikReadingWeek = (weekLabel: string) => {
    if (isReadOnlyArchive || !selectedClassKey || !weekLabel.trim()) return;
    const cleanLabel = weekLabel.trim();
    if (haftalikOkumaDoc.weeks.includes(cleanLabel)) {
      actions?.showToast?.(`"${cleanLabel}" tarihi zaten tabloda mevcut.`, 'info');
      return;
    }
    const nowIso = new Date().toISOString();
    setHaftalikOkumaDoc((prev) => {
      const updated: HaftalikOkumaDoc = {
        ...prev,
        className: selectedClassKey,
        weeks: [...prev.weeks, cleanLabel],
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('haftalik_okuma', selectedClassKey), updated);
      return updated;
    });
  };

  const removeHaftalikReadingWeek = (weekLabel: string) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const nowIso = new Date().toISOString();
    setHaftalikOkumaDoc((prev) => {
      if (prev.weeks.length <= 1) return prev;
      const nextWeeks = prev.weeks.filter((w) => w !== weekLabel);
      const nextRows: Record<string, HaftalikOkumaStudentRow> = {};
      Object.entries(prev.rows || {}).forEach(([k, row]) => {
        const nextEntries = { ...(row.entries || {}) };
        delete nextEntries[weekLabel];
        nextRows[k] = { ...row, entries: nextEntries };
      });
      const updated: HaftalikOkumaDoc = {
        ...prev,
        className: selectedClassKey,
        weeks: nextWeeks,
        rows: nextRows,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('haftalik_okuma', selectedClassKey), updated);
      return updated;
    });
  };

  const updateHaftalikReadingCell = (
    rawStudentName: string,
    weekLabel: string,
    value: string
  ) => {
    if (isReadOnlyArchive || !selectedClassKey) return;
    const key = getStudentRowKey(rawStudentName);
    const nowIso = new Date().toISOString();
    setHaftalikOkumaDoc((prev) => {
      const existing: HaftalikOkumaStudentRow = prev.rows[key] || {
        studentName: rawStudentName,
        entries: {},
      };
      const nextEntries = { ...(existing.entries || {}) };
      if (!value.trim()) {
        delete nextEntries[weekLabel];
      } else {
        nextEntries[weekLabel] = value;
      }
      const nextRow: HaftalikOkumaStudentRow = {
        ...existing,
        studentName: rawStudentName,
        entries: nextEntries,
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      const updated: HaftalikOkumaDoc = {
        ...prev,
        className: selectedClassKey,
        rows: {
          ...prev.rows,
          [key]: nextRow,
        },
        updatedAt: nowIso,
        updatedByName: teacherMeta.name,
        updatedByBranch: teacherMeta.branch,
      };
      scheduleSave(getVeriGirisDocId('haftalik_okuma', selectedClassKey), updated);
      return updated;
    });
  };

  // ============================================================
  // EXPORT & PRINT
  // ============================================================
  const handleManualSave = async () => {
    if (isReadOnlyArchive) return;
    if (pendingSaveRef.current) {
      await flushPendingSave(false);
      return;
    }
    // Even if already saved, persist current active doc cleanly on explicit click
    if (!activeDocId) return;
    const nowIso = new Date().toISOString();
    let payload: AnyVeriGirisDoc;
    if (activeSubTab === 'temiz_sinif') {
      payload = {
        ...temizSinifDoc,
        weekKey,
        updatedAt: temizSinifDoc.updatedAt || nowIso,
        updatedByName: temizSinifDoc.updatedByName || teacherMeta.name,
        updatedByBranch: temizSinifDoc.updatedByBranch || teacherMeta.branch,
      };
    } else if (activeSubTab === 'beceri') {
      payload = {
        ...beceriDoc,
        className: selectedClassKey,
        updatedAt: beceriDoc.updatedAt || nowIso,
        updatedByName: beceriDoc.updatedByName || teacherMeta.name,
        updatedByBranch: beceriDoc.updatedByBranch || teacherMeta.branch,
      };
    } else if (activeSubTab === 'tutum') {
      payload = {
        ...tutumDoc,
        className: selectedClassKey,
        updatedAt: tutumDoc.updatedAt || nowIso,
        updatedByName: tutumDoc.updatedByName || teacherMeta.name,
        updatedByBranch: tutumDoc.updatedByBranch || teacherMeta.branch,
      };
    } else if (activeSubTab === 'belge_ilgi') {
      payload = {
        ...belgeIlgiDoc,
        className: selectedClassKey,
        updatedAt: belgeIlgiDoc.updatedAt || nowIso,
        updatedByName: belgeIlgiDoc.updatedByName || teacherMeta.name,
        updatedByBranch: belgeIlgiDoc.updatedByBranch || teacherMeta.branch,
      };
    } else if (activeSubTab === 'okuma_konusma') {
      payload = {
        ...okumaKonusmaDoc,
        className: selectedClassKey,
        updatedAt: okumaKonusmaDoc.updatedAt || nowIso,
        updatedByName: okumaKonusmaDoc.updatedByName || teacherMeta.name,
        updatedByBranch: okumaKonusmaDoc.updatedByBranch || teacherMeta.branch,
      };
    } else if (activeSubTab === 'ogretmen_gorusleri') {
      payload = {
        ...ogretmenGorusleriDoc,
        className: selectedClassKey,
        updatedAt: ogretmenGorusleriDoc.updatedAt || nowIso,
        updatedByName: ogretmenGorusleriDoc.updatedByName || teacherMeta.name,
        updatedByBranch: ogretmenGorusleriDoc.updatedByBranch || teacherMeta.branch,
      };
    } else if (activeSubTab === 'rehberlik_anket') {
      payload = {
        ...rehberlikAnketDoc,
        className: selectedClassKey,
        updatedAt: rehberlikAnketDoc.updatedAt || nowIso,
        updatedByName: rehberlikAnketDoc.updatedByName || teacherMeta.name,
        updatedByBranch: rehberlikAnketDoc.updatedByBranch || teacherMeta.branch,
      };
    } else {
      payload = {
        ...haftalikOkumaDoc,
        className: selectedClassKey,
        updatedAt: haftalikOkumaDoc.updatedAt || nowIso,
        updatedByName: haftalikOkumaDoc.updatedByName || teacherMeta.name,
        updatedByBranch: haftalikOkumaDoc.updatedByBranch || teacherMeta.branch,
      };
    }
    pendingSaveRef.current = { docId: activeDocId, payload };
    await flushPendingSave(false);
  };

  const handleExportExcel = async () => {
    try {
      if (activeSubTab === 'temiz_sinif') {
        await exportTemizSinifExcel({
          schoolName,
          weekKey,
          branchKeys: visibleTemizSinifBranches,
          scores: temizSinifDoc.scores,
        });
      } else if (activeSubTab === 'beceri') {
        await exportBeceriExcel({
          schoolName,
          className: selectedClassKey,
          students: classStudents,
          rows: beceriDoc.rows,
        });
      } else if (activeSubTab === 'tutum') {
        await exportTutumExcel({
          schoolName,
          className: selectedClassKey,
          students: classStudents,
          rows: tutumDoc.rows,
          docMeta: {
            updatedByName: tutumDoc.updatedByName,
            updatedByBranch: tutumDoc.updatedByBranch,
            updatedAt: tutumDoc.updatedAt,
          },
        });
      } else if (activeSubTab === 'belge_ilgi') {
        await exportBelgeIlgiExcel({
          schoolName,
          className: selectedClassKey,
          students: classStudents,
          rows: belgeIlgiDoc.rows,
        });
      } else if (activeSubTab === 'okuma_konusma') {
        await exportOkumaKonusmaExcel({
          schoolName,
          className: selectedClassKey,
          measurementDate: okumaKonusmaDoc.measurementDate,
          students: classStudents,
          rows: okumaKonusmaDoc.rows,
        });
      } else if (activeSubTab === 'ogretmen_gorusleri') {
        await exportOgretmenGorusleriExcel({
          schoolName,
          className: selectedClassKey,
          students: classStudents,
          rows: ogretmenGorusleriDoc.rows,
        });
      } else if (activeSubTab === 'rehberlik_anket') {
        await exportRehberlikAnketExcel({
          schoolName,
          className: selectedClassKey,
          students: classStudents,
          rows: rehberlikAnketDoc.rows,
        });
      } else {
        await exportHaftalikOkumaExcel({
          schoolName,
          className: selectedClassKey,
          weeklyTargetPages: haftalikOkumaDoc.weeklyTargetPages,
          weeks: haftalikOkumaDoc.weeks,
          students: classStudents,
          rows: haftalikOkumaDoc.rows,
        });
      }
      actions?.showToast?.('Excel dosyası indirildi.', 'success');
    } catch (err) {
      console.error('Excel export error:', err);
      actions?.showToast?.('Excel dışa aktarımı sırasında hata oluştu.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Computed stats for Tab 1 & Tab 4 & Tab 3 contributors
  const temizSinifBranchSummary = useMemo(() => {
    const items = visibleTemizSinifBranches.map((clsKey) => ({
      clsKey,
      label: formatClassLabel(clsKey),
      total: computeTemizSinifBranchWeeklyTotal(temizSinifDoc.scores, clsKey),
    }));
    const maxScore = items.reduce((mx, it) => (it.total > mx ? it.total : mx), 0);
    return { items, maxScore };
  }, [visibleTemizSinifBranches, temizSinifDoc.scores]);

  const belgeTerm1Stats = useMemo(
    () => computeBelgeStats(classStudents, belgeIlgiDoc.rows, 'term1'),
    [classStudents, belgeIlgiDoc.rows]
  );

  const belgeTerm2Stats = useMemo(
    () => computeBelgeStats(classStudents, belgeIlgiDoc.rows, 'term2'),
    [classStudents, belgeIlgiDoc.rows]
  );

  const tutumContributors = useMemo(() => {
    const map = new Map<string, TeacherAttribution>();
    if (Array.isArray(tutumDoc.contributors)) {
      tutumDoc.contributors.forEach((c) => {
        if (c?.name) {
          const k = `${c.name.toLocaleLowerCase('tr-TR')}__${(c.branch || '').toLocaleLowerCase('tr-TR')}`;
          if (!map.has(k)) map.set(k, c);
        }
      });
    }
    Object.values(tutumDoc.rows || {}).forEach((row) => {
      if (row?.updatedByName) {
        const k = `${row.updatedByName.toLocaleLowerCase('tr-TR')}__${(row.updatedByBranch || '').toLocaleLowerCase('tr-TR')}`;
        const existing = map.get(k);
        if (!existing || (row.updatedAt && row.updatedAt > existing.updatedAt)) {
          map.set(k, {
            name: row.updatedByName,
            branch: row.updatedByBranch || 'Branş Belirtilmedi',
            updatedAt: row.updatedAt || '',
          });
        }
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
  }, [tutumDoc.contributors, tutumDoc.rows]);

  const activeTabMeta = SUB_TABS.find((t) => t.id === activeSubTab) || SUB_TABS[0];

  return (
    <div className="space-y-5 pb-10">
      {/* Print-Only Formal Header */}
      <div className="hidden print:block border-b-2 border-gray-800 pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-lg font-extrabold text-gray-900">
              {schoolName} — {activeTabMeta.label}
            </h1>
            <p className="text-xs text-gray-600 mt-0.5">
              {activeSubTab === 'temiz_sinif'
                ? `Hafta: ${formatWeekRangeTr(weekKey)} (${weekKey})`
                : activeSubTab === 'okuma_konusma'
                ? `Şube: ${formatClassLabel(selectedClassKey)} • Öğrenci: ${classStudents.length} • Ölçüm Tarihi: ${okumaKonusmaDoc.measurementDate || '—'}`
                : activeSubTab === 'haftalik_okuma'
                ? `Şube: ${formatClassLabel(selectedClassKey)} • Öğrenci: ${classStudents.length} • Haftalık Hedef: ${haftalikOkumaDoc.weeklyTargetPages} sayfa`
                : `Şube: ${formatClassLabel(selectedClassKey)} • Öğrenci Sayısı: ${classStudents.length}`}
            </p>
          </div>
          <div className="text-right text-xs text-gray-600">
            <div>Yazdırma: {formatDateTimeTr(new Date().toISOString())}</div>
            <div>
              {teacherMeta.name} ({teacherMeta.branch})
            </div>
          </div>
        </div>
      </div>

      {/* Main Header Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden print:hidden">
        <div className="px-5 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <TableProperties size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 tracking-tight">
                  Veri Giriş Bölümü
                </h2>
                <SaveStatusBadge status={saveStatus} />
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                {activeTabMeta.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!isReadOnlyArchive && (
              <button
                type="button"
                onClick={handleManualSave}
                disabled={saveStatus === 'saving'}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-60"
              >
                <Save size={15} />
                <span>Kaydet</span>
              </button>
            )}
            <ExcelExportButton
              onClick={handleExportExcel}
              disabled={
                activeSubTab === 'temiz_sinif'
                  ? visibleTemizSinifBranches.length === 0
                  : classStudents.length === 0
              }
            />
            <PrintButton onClick={handlePrint} />
          </div>
        </div>

        {/* 4 Sub-Tab Selector Bar */}
        <div className="px-4 sm:px-6 bg-gray-50/70 flex items-center gap-2 overflow-x-auto py-2.5 border-b border-gray-100">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200/80 hover:text-blue-700 hover:border-blue-200 hover:bg-blue-50/40'
                }`}
              >
                <Icon size={15} className={isActive ? 'text-white' : 'text-gray-400'} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Archive Read-Only Banner */}
        {isReadOnlyArchive && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
            <span>
              Arşiv yılı ({state?.viewingAcademicYear}) görüntüleniyor. Bu görünümde yalnızca inceleme ve Excel/yazdırma yapılabilir.
            </span>
          </div>
        )}

        {/* Contextual Controls Bar */}
        <div className="px-5 py-3.5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
          {activeSubTab === 'temiz_sinif' ? (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mr-1 flex items-center gap-1.5">
                  <Calendar size={14} className="text-blue-600" />
                  Hafta:
                </span>
                <button
                  type="button"
                  onClick={() => handleSwitchWeek(shiftWeekIso(weekKey, -1))}
                  className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 cursor-pointer"
                  title="Önceki Hafta"
                >
                  <ChevronLeft size={16} />
                </button>
                <input
                  type="date"
                  value={weekKey}
                  onChange={(e) => {
                    if (e.target.value) {
                      void handleSwitchWeek(getMondayOfDate(e.target.value));
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => handleSwitchWeek(shiftWeekIso(weekKey, 1))}
                  className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 cursor-pointer"
                  title="Sonraki Hafta"
                >
                  <ChevronRight size={16} />
                </button>
                <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1.5 rounded-lg">
                  {formatWeekRangeTr(weekKey)}
                </span>
                <button
                  type="button"
                  onClick={() => handleSwitchWeek(getMondayOfDate())}
                  className="text-xs font-semibold text-gray-500 hover:text-blue-700 underline cursor-pointer ml-1"
                >
                  Bu Hafta
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {availableGrades.length > 1 && (
                  <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setGradeFilter('ALL')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        gradeFilter === 'ALL'
                          ? 'bg-white text-blue-700 shadow-2xs'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      Tümü ({orderedClassNames.length})
                    </button>
                    {availableGrades.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGradeFilter(g)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                          gradeFilter === g
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        {g}. Sınıf
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                  <span className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                    1: Zayıf
                  </span>
                  <span className="px-2 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                    2: Orta
                  </span>
                  <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                    3: İyi
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5 flex-wrap">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Users size={14} className="text-blue-600" />
                  Şube Seçimi:
                </label>
                <select
                  value={selectedClassKey}
                  onChange={(e) => void handleSwitchClass(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  {orderedClassNames.length === 0 ? (
                    <option value="">Şube bulunamadı</option>
                  ) : (
                    orderedClassNames.map((cls) => (
                      <option key={cls} value={cls}>
                        {formatClassLabel(cls)} ({classesMap[cls]?.length || 0} öğrenci)
                      </option>
                    ))
                  )}
                </select>

                <div className="hidden xl:flex items-center gap-1 flex-wrap">
                  {orderedClassNames.slice(0, 10).map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => void handleSwitchClass(cls)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        selectedClassKey === cls
                          ? 'bg-blue-50 text-blue-700 border-blue-300'
                          : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-800'
                      }`}
                    >
                      {formatClassLabel(cls)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Search
                    size={14}
                    className="text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Öğrenci ara..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 w-44 sm:w-56"
                  />
                </div>
                <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2.5 py-1.5 rounded-lg whitespace-nowrap">
                  {filteredStudents.length} / {classStudents.length} Öğrenci
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* TABLO 1: TEMİZ SINIF TABLOSU (RUBRİK 1–3)                     */}
      {/* ============================================================ */}
      {activeSubTab === 'temiz_sinif' && (
        <div className="space-y-4">
          {visibleTemizSinifBranches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500 text-sm">
              Okulda tanımlı şube bulunamadı. Yönetim Panelinden şube ekleyebilirsiniz.
            </div>
          ) : (
            <>
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                <div className="px-4 py-2.5 bg-blue-50/50 border-b border-gray-100 flex items-center justify-between flex-wrap gap-2 text-xs text-gray-600 print:hidden">
                  <span>
                    Hücrelere tıklayarak <strong>1 → 2 → 3</strong> arasında puan verin veya hücre odaktayken klavyeden{' '}
                    <strong>1, 2, 3</strong> (silmek için <strong>0 / Sil</strong>) tuşlarını kullanın.
                  </span>
                  {temizSinifDoc.updatedAt && (
                    <span className="text-[11px] font-semibold text-gray-500">
                      Son güncelleme: {formatDateTimeTr(temizSinifDoc.updatedAt)} ({temizSinifDoc.updatedByName})
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto max-h-[68vh] print:max-h-none print:overflow-visible">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      {/* Row 1: Branch names */}
                      <tr>
                        <th
                          rowSpan={2}
                          className="sticky left-0 top-0 z-30 bg-gray-100 border-b-2 border-r-2 border-gray-200 px-4 py-3 text-left font-extrabold text-gray-800 min-w-[240px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]"
                        >
                          Temizlik ve Düzen Kriterleri
                          <div className="text-[10px] font-semibold text-gray-500 mt-0.5">
                            1: {temizSinifRubric[1]} · 2: {temizSinifRubric[2]} · 3: {temizSinifRubric[3]}
                          </div>
                        </th>
                        {visibleTemizSinifBranches.map((clsKey, idx) => (
                          <th
                            key={clsKey}
                            colSpan={5}
                            className={`sticky top-0 z-20 border-b border-r-2 border-gray-200 px-2 py-2 text-center font-extrabold text-gray-900 ${
                              idx % 2 === 0 ? 'bg-blue-50/80' : 'bg-slate-100/90'
                            }`}
                          >
                            {formatClassLabel(clsKey)}
                          </th>
                        ))}
                      </tr>
                      {/* Row 2: Weekdays P S Ç P C */}
                      <tr>
                        {visibleTemizSinifBranches.map((clsKey, idx) =>
                          TEMIZ_SINIF_WEEKDAYS.map((wd, wIdx) => (
                            <th
                              key={`${clsKey}_${wd.key}`}
                              title={`${formatClassLabel(clsKey)} - ${wd.label}`}
                              className={`sticky top-[33px] z-20 border-b-2 border-gray-200 px-1 py-1.5 text-center font-bold text-[11px] text-gray-600 min-w-[34px] ${
                                wIdx === 4 ? 'border-r-2 border-r-gray-200' : 'border-r border-r-gray-100'
                              } ${idx % 2 === 0 ? 'bg-blue-50/50' : 'bg-slate-50'}`}
                            >
                              {wd.short}
                            </th>
                          ))
                        )}
                      </tr>
                    </thead>

                    <tbody>
                      {activeTemizSinifCriteria.map((crit, rowIdx) => {
                        const isLastCrit = Boolean(crit.isFooterCriterion);
                        return (
                          <tr
                            key={crit.id}
                            className={`${
                              isLastCrit
                                ? 'bg-blue-50/35 border-t-2 border-t-blue-200'
                                : rowIdx % 2 === 0
                                ? 'bg-white'
                                : 'bg-gray-50/40'
                            } hover:bg-blue-50/20 transition-colors`}
                          >
                            <td
                              className={`sticky left-0 z-10 border-b border-r-2 border-gray-200 px-4 py-2 font-bold text-gray-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)] ${
                                isLastCrit
                                  ? 'bg-blue-50 text-blue-900'
                                  : rowIdx % 2 === 0
                                  ? 'bg-white'
                                  : 'bg-gray-50'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-extrabold text-gray-400 tabular-nums w-4">
                                  {rowIdx + 1}.
                                </span>
                                <span>{crit.label}</span>
                              </div>
                            </td>

                            {visibleTemizSinifBranches.map((clsKey) =>
                              TEMIZ_SINIF_WEEKDAYS.map((wd, wIdx) => {
                                const val = temizSinifDoc.scores?.[crit.id]?.[clsKey]?.[wd.key];
                                const valLabel =
                                  val === 1 || val === 2 || val === 3
                                    ? `${val} (${temizSinifRubric[val]})`
                                    : 'Girilmedi';
                                return (
                                  <td
                                    key={`${crit.id}_${clsKey}_${wd.key}`}
                                    className={`border-b border-gray-100 p-1 text-center ${
                                      wIdx === 4 ? 'border-r-2 border-r-gray-200' : 'border-r border-r-gray-100'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      disabled={isReadOnlyArchive}
                                      onClick={() => cycleTemizSinifCell(crit.id, clsKey, wd.key)}
                                      onKeyDown={(e) => {
                                        if (isReadOnlyArchive) return;
                                        if (e.key === '1' || e.key === '2' || e.key === '3') {
                                          e.preventDefault();
                                          updateTemizSinifCell(
                                            crit.id,
                                            clsKey,
                                            wd.key,
                                            Number(e.key) as 1 | 2 | 3
                                          );
                                        } else if (
                                          e.key === '0' ||
                                          e.key === 'Backspace' ||
                                          e.key === 'Delete'
                                        ) {
                                          e.preventDefault();
                                          updateTemizSinifCell(crit.id, clsKey, wd.key, null);
                                        }
                                      }}
                                      title={`${formatClassLabel(clsKey)} • ${wd.label} • ${crit.label} — ${valLabel}`}
                                      className={`w-7 h-7 rounded-lg border text-xs font-extrabold tabular-nums transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:cursor-default ${getRubric3Classes(
                                        val
                                      )}`}
                                    >
                                      {val ?? '·'}
                                    </button>
                                  </td>
                                );
                              })
                            )}
                          </tr>
                        );
                      })}
                    </tbody>

                    <tfoot>
                      {/* Daily Subtotal Row */}
                      <tr className="bg-gray-50 border-t-2 border-gray-200">
                        <td className="sticky left-0 z-10 bg-gray-100 border-b border-r-2 border-gray-200 px-4 py-2 font-bold text-gray-700">
                          Günlük Toplam (Maks. 27)
                        </td>
                        {visibleTemizSinifBranches.map((clsKey) =>
                          TEMIZ_SINIF_WEEKDAYS.map((wd, wIdx) => {
                            const daySum = computeTemizSinifBranchDayTotal(
                              temizSinifDoc.scores,
                              clsKey,
                              wd.key
                            );
                            return (
                              <td
                                key={`daytotal_${clsKey}_${wd.key}`}
                                className={`border-b border-gray-200 px-1 py-2 text-center font-bold tabular-nums text-[11px] ${
                                  daySum > 0 ? 'text-gray-800' : 'text-gray-300'
                                } ${
                                  wIdx === 4 ? 'border-r-2 border-r-gray-200' : 'border-r border-r-gray-100'
                                }`}
                              >
                                {daySum > 0 ? daySum : '—'}
                              </td>
                            );
                          })
                        )}
                      </tr>

                      {/* Weekly Total Score Per Branch Row */}
                      <tr className="bg-blue-50/70">
                        <td className="sticky left-0 z-10 bg-blue-100/80 border-r-2 border-blue-200 px-4 py-3 font-extrabold text-blue-900">
                          Haftalık Toplam Puan
                        </td>
                        {visibleTemizSinifBranches.map((clsKey) => {
                          const weeklySum = computeTemizSinifBranchWeeklyTotal(
                            temizSinifDoc.scores,
                            clsKey
                          );
                          const isTop =
                            temizSinifBranchSummary.maxScore > 0 &&
                            weeklySum === temizSinifBranchSummary.maxScore;
                          return (
                            <td
                              key={`weektotal_${clsKey}`}
                              colSpan={5}
                              className={`border-r-2 border-gray-200 px-2 py-3 text-center tabular-nums ${
                                isTop ? 'bg-emerald-50/90' : ''
                              }`}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <span
                                  className={`text-sm font-extrabold ${
                                    isTop
                                      ? 'text-emerald-700'
                                      : weeklySum > 0
                                      ? 'text-blue-900'
                                      : 'text-gray-400'
                                  }`}
                                >
                                  {weeklySum}
                                </span>
                                <span className="text-[10px] font-semibold text-gray-500">
                                  / 135
                                </span>
                                {isTop && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-extrabold uppercase">
                                    1.
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Compact Branch Weekly Summary Strip */}
              <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                    Şube Bazlı Haftalık Puan Özeti ({formatWeekRangeTr(weekKey)})
                  </h3>
                  <span className="text-[11px] font-semibold text-gray-400">
                    9 Kriter × 5 Gün × 3 Puan = 135 Maksimum
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                  {temizSinifBranchSummary.items.map((item) => {
                    const isTop =
                      temizSinifBranchSummary.maxScore > 0 &&
                      item.total === temizSinifBranchSummary.maxScore;
                    const pct = Math.round((item.total / 135) * 100);
                    return (
                      <div
                        key={item.clsKey}
                        className={`rounded-xl border px-3 py-2 flex flex-col justify-between ${
                          isTop
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-gray-50/70 border-gray-200/80'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-gray-800">{item.label}</span>
                          {isTop && (
                            <span className="text-[10px] font-extrabold text-emerald-700">
                              Lider
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between tabular-nums">
                          <span
                            className={`text-base font-extrabold ${
                              isTop ? 'text-emerald-700' : 'text-blue-700'
                            }`}
                          >
                            {item.total}
                          </span>
                          <span className="text-[10px] font-semibold text-gray-500">%{pct}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TABLO 2: BECERİ ALANLARI VE YETENEKLER TABLOSU               */}
      {/* ============================================================ */}
      {activeSubTab === 'beceri' && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
          {classStudents.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm">
              Seçili şubede kayıtlı öğrenci bulunmuyor.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[68vh] print:max-h-none print:overflow-visible">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-700 w-[68px] min-w-[68px]">
                      No
                    </th>
                    <th className="sticky left-[68px] top-0 z-30 bg-gray-100 border-b-2 border-r-2 border-gray-200 px-3.5 py-3 text-left font-extrabold text-gray-800 min-w-[190px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                      Adı Soyadı
                    </th>
                    {activeSkillFields.map((field) => (
                      <th
                        key={field.key}
                        className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-800 min-w-[215px]"
                      >
                        <div>{field.label}</div>
                        <div className="text-[10px] font-medium text-gray-500">
                          Not + Opsiyonel Düzey (1–5)
                        </div>
                      </th>
                    ))}
                    <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-gray-200 px-3 py-3 text-left font-extrabold text-gray-800 min-w-[230px]">
                      Görüş
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((rawName, idx) => {
                    const { no, name } = extractStudentNoAndName(rawName);
                    const rowKey = getStudentRowKey(rawName);
                    const row = beceriDoc.rows[rowKey] || createEmptyBeceriRow(rawName);
                    const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40';
                    const stickyBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50';

                    return (
                      <tr key={rowKey} className={`${rowBg} hover:bg-blue-50/25 transition-colors`}>
                        <td
                          className={`sticky left-0 z-10 ${stickyBg} border-b border-r border-gray-200 px-3 py-2 font-bold text-gray-500 tabular-nums`}
                        >
                          {no || idx + 1}
                        </td>
                        <td
                          className={`sticky left-[68px] z-10 ${stickyBg} border-b border-r-2 border-gray-200 px-3.5 py-2 font-bold text-gray-900 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]`}
                        >
                          {name || rawName}
                        </td>

                        {activeSkillFields.map((field) => {
                          const cell = row[field.key] || createEmptySkillEntry();
                          return (
                            <td
                              key={field.key}
                              className="border-b border-r border-gray-200/80 px-2 py-1.5 align-top"
                            >
                              <div className="flex items-center gap-1.5 print:hidden">
                                <input
                                  type="text"
                                  disabled={isReadOnlyArchive}
                                  value={cell.note || ''}
                                  onChange={(e) =>
                                    updateBeceriSkill(rawName, field.key, {
                                      note: e.target.value,
                                    })
                                  }
                                  placeholder={field.placeholder}
                                  className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-50"
                                />
                                <select
                                  disabled={isReadOnlyArchive}
                                  value={cell.level ?? ''}
                                  onChange={(e) => {
                                    const v = e.target.value ? Number(e.target.value) : null;
                                    updateBeceriSkill(rawName, field.key, {
                                      level: v as 1 | 2 | 3 | 4 | 5 | null,
                                    });
                                  }}
                                  title={`${field.label} düzey puanı (1–5)`}
                                  className={`w-[54px] shrink-0 px-1 py-1.5 rounded-lg border text-xs text-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${getRubric5SelectClasses(
                                    cell.level
                                  )}`}
                                >
                                  <option value="">—</option>
                                  <option value="1">1</option>
                                  <option value="2">2</option>
                                  <option value="3">3</option>
                                  <option value="4">4</option>
                                  <option value="5">5</option>
                                </select>
                              </div>
                              {/* Clean text output when printing */}
                              <div className="hidden print:block text-gray-800 py-0.5">
                                {formatSkillCellDisplay(cell) || '—'}
                              </div>
                            </td>
                          );
                        })}

                        <td className="border-b border-gray-200/80 px-2 py-1.5 align-top">
                          <input
                            type="text"
                            disabled={isReadOnlyArchive}
                            value={row.gorus || ''}
                            onChange={(e) => updateBeceriGorus(rawName, e.target.value)}
                            placeholder="Genel öğretmen görüşü..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-50 print:hidden"
                          />
                          <div className="hidden print:block text-gray-800 py-0.5">
                            {row.gorus || '—'}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TABLO 3: DERS İÇİ TUTUM TABLOSU (RUBRİK 1–5) + NOT GİRİŞİ    */}
      {/* ============================================================ */}
      {activeSubTab === 'tutum' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
            {classStudents.length === 0 ? (
              <div className="p-10 text-center text-gray-500 text-sm">
                Seçili şubede kayıtlı öğrenci bulunmuyor.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[64vh] print:max-h-none print:overflow-visible">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-700 w-[64px] min-w-[64px]">
                        No
                      </th>
                      <th className="sticky left-[64px] top-0 z-30 bg-gray-100 border-b-2 border-r-2 border-gray-200 px-3.5 py-3 text-left font-extrabold text-gray-800 min-w-[185px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                        Adı Soyadı
                      </th>
                      {activeTutumCriteria.map((crit) => (
                        <th
                          key={crit.id}
                          title={crit.label}
                          className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2 py-2.5 text-center font-extrabold text-gray-800 min-w-[104px] leading-tight"
                        >
                          {crit.label}
                        </th>
                      ))}
                      <th className="sticky top-0 z-20 bg-blue-50 border-b-2 border-r border-gray-200 px-2.5 py-2.5 text-center font-extrabold text-blue-900 min-w-[64px]">
                        Ort.
                      </th>
                      <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-gray-200 px-3 py-2.5 text-left font-extrabold text-gray-700 min-w-[185px]">
                        Not Girişi Yapan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((rawName, idx) => {
                      const { no, name } = extractStudentNoAndName(rawName);
                      const rowKey = getStudentRowKey(rawName);
                      const row = tutumDoc.rows[rowKey] || createEmptyTutumRow(rawName);
                      const numericVals = activeTutumCriteria.map((c) => row.scores?.[c.id]).filter(
                        (v): v is 1 | 2 | 3 | 4 | 5 => typeof v === 'number'
                      );
                      const rowAvg =
                        numericVals.length > 0
                          ? (
                              numericVals.reduce((a, b) => a + b, 0) / numericVals.length
                            ).toFixed(2)
                          : '—';
                      const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40';
                      const stickyBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50';

                      return (
                        <tr
                          key={rowKey}
                          className={`${rowBg} hover:bg-blue-50/25 transition-colors`}
                        >
                          <td
                            className={`sticky left-0 z-10 ${stickyBg} border-b border-r border-gray-200 px-3 py-2 font-bold text-gray-500 tabular-nums`}
                          >
                            {no || idx + 1}
                          </td>
                          <td
                            className={`sticky left-[64px] z-10 ${stickyBg} border-b border-r-2 border-gray-200 px-3.5 py-2 font-bold text-gray-900 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]`}
                          >
                            {name || rawName}
                          </td>

                          {activeTutumCriteria.map((crit) => {
                            const val = row.scores?.[crit.id];
                            return (
                              <td
                                key={crit.id}
                                className="border-b border-r border-gray-200/80 px-1.5 py-1.5 text-center"
                              >
                                <select
                                  disabled={isReadOnlyArchive}
                                  value={val ?? ''}
                                  onChange={(e) =>
                                    updateTutumScore(rawName, crit.id, e.target.value)
                                  }
                                  aria-label={`${name || rawName} - ${crit.label}`}
                                  title={`${crit.label}: 1=${tutumRubric[1]}, 2=${tutumRubric[2]}, 3=${tutumRubric[3]}, 4=${tutumRubric[4]}, 5=${tutumRubric[5]}`}
                                  className={`w-14 px-1.5 py-1.5 rounded-lg border text-xs text-center tabular-nums cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 print:hidden ${getRubric5SelectClasses(
                                    val
                                  )}`}
                                >
                                  <option value="">—</option>
                                  <option value="1" title={tutumRubric[1]}>1 - {tutumRubric[1]}</option>
                                  <option value="2" title={tutumRubric[2]}>2 - {tutumRubric[2]}</option>
                                  <option value="3" title={tutumRubric[3]}>3 - {tutumRubric[3]}</option>
                                  <option value="4" title={tutumRubric[4]}>4 - {tutumRubric[4]}</option>
                                  <option value="5" title={tutumRubric[5]}>5 - {tutumRubric[5]}</option>
                                </select>
                                <span className="hidden print:inline font-bold tabular-nums text-gray-800">
                                  {val ?? '—'}
                                </span>
                              </td>
                            );
                          })}

                          <td className="border-b border-r border-gray-200/80 px-2 py-2 text-center font-extrabold tabular-nums bg-blue-50/40 text-blue-900">
                            {rowAvg}
                          </td>

                          <td className="border-b border-gray-200/80 px-3 py-1.5">
                            {row.updatedByName ? (
                              <div className="leading-tight">
                                <div className="font-bold text-gray-800 truncate max-w-[175px]">
                                  {row.updatedByName}
                                </div>
                                <div className="text-[10px] text-gray-500">
                                  {row.updatedByBranch || 'Branş Belirtilmedi'} •{' '}
                                  {formatDateTimeTr(row.updatedAt)}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-gray-400">Henüz giriş yok</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Dedicated Attribution Footer Block Below Table 3 */}
          <div className="bg-white rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/40 to-white p-4 sm:p-5 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <UserCheck size={20} />
                </div>
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Not Girişi Yapan Bilgileri ({formatClassLabel(selectedClassKey)})
                  </div>
                  <div className="mt-1 flex items-center gap-x-4 gap-y-1 flex-wrap text-sm">
                    <div>
                      <span className="text-gray-500 font-medium">Adı-Soyadı: </span>
                      <span className="font-extrabold text-gray-900">
                        {tutumDoc.updatedByName || teacherMeta.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-medium">Branşı: </span>
                      <span className="font-extrabold text-gray-900">
                        {tutumDoc.updatedByBranch || teacherMeta.branch}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-medium">Son Güncelleme: </span>
                      <span className="font-bold text-gray-800 tabular-nums">
                        {tutumDoc.updatedAt ? formatDateTimeTr(tutumDoc.updatedAt) : 'Henüz kayıt yapılmadı'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-xs text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2 shrink-0">
                <span className="font-bold text-gray-700">Aktif Kullanıcı: </span>
                {teacherMeta.name} ({teacherMeta.branch})
              </div>
            </div>

            {tutumContributors.length > 1 && (
              <div className="mt-3 pt-3 border-t border-blue-100">
                <div className="text-[11px] font-bold text-gray-500 mb-2">
                  Bu tabloda not girişi yapan tüm öğretmenler ({tutumContributors.length}):
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {tutumContributors.map((c, i) => (
                    <span
                      key={`${c.name}_${c.branch}_${i}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] text-gray-700 font-semibold"
                    >
                      <CheckCircle2 size={12} className="text-blue-600 shrink-0" />
                      <strong className="text-gray-900">{c.name}</strong>
                      <span className="text-gray-400">•</span>
                      <span>{c.branch}</span>
                      {c.updatedAt && (
                        <>
                          <span className="text-gray-400">•</span>
                          <span className="text-gray-500 tabular-nums">
                            {formatDateTimeTr(c.updatedAt)}
                          </span>
                        </>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TABLO 4: BELGE VE İLGİ TABLOSU                               */}
      {/* ============================================================ */}
      {activeSubTab === 'belge_ilgi' && (
        <div className="space-y-4">
          {/* Term Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                1. Dönem — % Takdir
              </div>
              <div className="mt-1 flex items-baseline justify-between tabular-nums">
                <span className="text-2xl font-extrabold text-emerald-700">
                  %{belgeTerm1Stats.takdirPct.toFixed(1)}
                </span>
                <span className="text-xs font-bold text-gray-500">
                  {belgeTerm1Stats.takdirCount} / {belgeTerm1Stats.totalStudents} öğrenci
                </span>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-blue-200/80 p-4 shadow-xs">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                1. Dönem — % Teşekkür
              </div>
              <div className="mt-1 flex items-baseline justify-between tabular-nums">
                <span className="text-2xl font-extrabold text-blue-700">
                  %{belgeTerm1Stats.tesekkurPct.toFixed(1)}
                </span>
                <span className="text-xs font-bold text-gray-500">
                  {belgeTerm1Stats.tesekkurCount} / {belgeTerm1Stats.totalStudents} öğrenci
                </span>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                2. Dönem — % Takdir
              </div>
              <div className="mt-1 flex items-baseline justify-between tabular-nums">
                <span className="text-2xl font-extrabold text-emerald-700">
                  %{belgeTerm2Stats.takdirPct.toFixed(1)}
                </span>
                <span className="text-xs font-bold text-gray-500">
                  {belgeTerm2Stats.takdirCount} / {belgeTerm2Stats.totalStudents} öğrenci
                </span>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-blue-200/80 p-4 shadow-xs">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                2. Dönem — % Teşekkür
              </div>
              <div className="mt-1 flex items-baseline justify-between tabular-nums">
                <span className="text-2xl font-extrabold text-blue-700">
                  %{belgeTerm2Stats.tesekkurPct.toFixed(1)}
                </span>
                <span className="text-xs font-bold text-gray-500">
                  {belgeTerm2Stats.tesekkurCount} / {belgeTerm2Stats.totalStudents} öğrenci
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
            {classStudents.length === 0 ? (
              <div className="p-10 text-center text-gray-500 text-sm">
                Seçili şubede kayıtlı öğrenci bulunmuyor.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[64vh] print:max-h-none print:overflow-visible">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-700 w-[68px] min-w-[68px]">
                        No
                      </th>
                      <th className="sticky left-[68px] top-0 z-30 bg-gray-100 border-b-2 border-r-2 border-gray-200 px-3.5 py-3 text-left font-extrabold text-gray-800 min-w-[200px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                        Adı Soyadı
                      </th>
                      <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-center font-extrabold text-gray-800 min-w-[140px]">
                        1. Dönem
                      </th>
                      <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-center font-extrabold text-gray-800 min-w-[140px]">
                        2. Dönem
                      </th>
                      <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-800 min-w-[220px]">
                        İlgi Alanı
                      </th>
                      <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-gray-200 px-3 py-3 text-left font-extrabold text-gray-800 min-w-[220px]">
                        2. İlgi Alanı (Varsa)
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredStudents.map((rawName, idx) => {
                      const { no, name } = extractStudentNoAndName(rawName);
                      const rowKey = getStudentRowKey(rawName);
                      const row = belgeIlgiDoc.rows[rowKey] || createEmptyBelgeRow(rawName);
                      const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40';
                      const stickyBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50';

                      return (
                        <tr
                          key={rowKey}
                          className={`${rowBg} hover:bg-blue-50/25 transition-colors`}
                        >
                          <td
                            className={`sticky left-0 z-10 ${stickyBg} border-b border-r border-gray-200 px-3 py-2 font-bold text-gray-500 tabular-nums`}
                          >
                            {no || idx + 1}
                          </td>
                          <td
                            className={`sticky left-[68px] z-10 ${stickyBg} border-b border-r-2 border-gray-200 px-3.5 py-2 font-bold text-gray-900 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]`}
                          >
                            {name || rawName}
                          </td>
                          <td className="border-b border-r border-gray-200/80 px-2.5 py-1.5 text-center">
                            <select
                              disabled={isReadOnlyArchive}
                              value={row.term1 || ''}
                              onChange={(e) =>
                                updateBelgeIlgiField(rawName, {
                                  term1: e.target.value as BelgeType,
                                })
                              }
                              className={`w-full max-w-[128px] px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 print:hidden ${getBelgeSelectClasses(
                                row.term1 || ''
                              )}`}
                            >
                              {BELGE_OPTIONS.map((opt) => (
                                <option key={opt.value || 'empty'} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <span className="hidden print:inline font-bold text-gray-800">
                              {row.term1 || '—'}
                            </span>
                          </td>
                          <td className="border-b border-r border-gray-200/80 px-2.5 py-1.5 text-center">
                            <select
                              disabled={isReadOnlyArchive}
                              value={row.term2 || ''}
                              onChange={(e) =>
                                updateBelgeIlgiField(rawName, {
                                  term2: e.target.value as BelgeType,
                                })
                              }
                              className={`w-full max-w-[128px] px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 print:hidden ${getBelgeSelectClasses(
                                row.term2 || ''
                              )}`}
                            >
                              {BELGE_OPTIONS.map((opt) => (
                                <option key={opt.value || 'empty'} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <span className="hidden print:inline font-bold text-gray-800">
                              {row.term2 || '—'}
                            </span>
                          </td>
                          <td className="border-b border-r border-gray-200/80 px-2.5 py-1.5">
                            <input
                              type="text"
                              list={interestOptions.length > 0 ? 'arif-interest-options' : undefined}
                              disabled={isReadOnlyArchive}
                              value={row.ilgiAlani1 || ''}
                              onChange={(e) =>
                                updateBelgeIlgiField(rawName, {
                                  ilgiAlani1: e.target.value,
                                })
                              }
                              placeholder="Örn. Robotik, Edebiyat, Basketbol..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-50 print:hidden"
                            />
                            <div className="hidden print:block text-gray-800">
                              {row.ilgiAlani1 || '—'}
                            </div>
                          </td>
                          <td className="border-b border-gray-200/80 px-2.5 py-1.5">
                            <input
                              type="text"
                              list={interestOptions.length > 0 ? 'arif-interest-options' : undefined}
                              disabled={isReadOnlyArchive}
                              value={row.ilgiAlani2 || ''}
                              onChange={(e) =>
                                updateBelgeIlgiField(rawName, {
                                  ilgiAlani2: e.target.value,
                                })
                              }
                              placeholder="Varsa 2. ilgi alanı..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-50 print:hidden"
                            />
                            <div className="hidden print:block text-gray-800">
                              {row.ilgiAlani2 || '—'}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  {/* Automatic Bottom Summary Rows (% Takdir & % Teşekkür) */}
                  <tfoot>
                    <tr className="bg-emerald-50/70 border-t-2 border-emerald-200">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-10 bg-emerald-100/80 border-b border-r-2 border-emerald-200 px-3.5 py-2.5 font-extrabold text-emerald-900"
                      >
                        % Takdir Oranı
                      </td>
                      <td className="border-b border-r border-emerald-200 px-3 py-2.5 text-center font-extrabold text-emerald-800 tabular-nums">
                        %{belgeTerm1Stats.takdirPct.toFixed(1)}{' '}
                        <span className="text-[11px] font-semibold text-emerald-700/80">
                          ({belgeTerm1Stats.takdirCount}/{belgeTerm1Stats.totalStudents})
                        </span>
                      </td>
                      <td className="border-b border-r border-emerald-200 px-3 py-2.5 text-center font-extrabold text-emerald-800 tabular-nums">
                        %{belgeTerm2Stats.takdirPct.toFixed(1)}{' '}
                        <span className="text-[11px] font-semibold text-emerald-700/80">
                          ({belgeTerm2Stats.takdirCount}/{belgeTerm2Stats.totalStudents})
                        </span>
                      </td>
                      <td
                        colSpan={2}
                        className="border-b border-emerald-200 px-3 py-2.5 text-[11px] font-semibold text-emerald-800/80"
                      >
                        Şube mevcudu ({classStudents.length} öğrenci) üzerinden otomatik hesaplanır
                      </td>
                    </tr>
                    <tr className="bg-blue-50/70">
                      <td
                        colSpan={2}
                        className="sticky left-0 z-10 bg-blue-100/80 border-r-2 border-blue-200 px-3.5 py-2.5 font-extrabold text-blue-900"
                      >
                        % Teşekkür Oranı
                      </td>
                      <td className="border-r border-blue-200 px-3 py-2.5 text-center font-extrabold text-blue-800 tabular-nums">
                        %{belgeTerm1Stats.tesekkurPct.toFixed(1)}{' '}
                        <span className="text-[11px] font-semibold text-blue-700/80">
                          ({belgeTerm1Stats.tesekkurCount}/{belgeTerm1Stats.totalStudents})
                        </span>
                      </td>
                      <td className="border-r border-blue-200 px-3 py-2.5 text-center font-extrabold text-blue-800 tabular-nums">
                        %{belgeTerm2Stats.tesekkurPct.toFixed(1)}{' '}
                        <span className="text-[11px] font-semibold text-blue-700/80">
                          ({belgeTerm2Stats.tesekkurCount}/{belgeTerm2Stats.totalStudents})
                        </span>
                      </td>
                      <td
                        colSpan={2}
                        className="px-3 py-2.5 text-[11px] font-semibold text-blue-800/80"
                      >
                        Toplam Belge Alanlar — 1. Dönem:{' '}
                        <strong>
                          {belgeTerm1Stats.takdirCount + belgeTerm1Stats.tesekkurCount}
                        </strong>{' '}
                        • 2. Dönem:{' '}
                        <strong>
                          {belgeTerm2Stats.takdirCount + belgeTerm2Stats.tesekkurCount}
                        </strong>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TABLO 5: OKUMA HIZI VE KONUŞMA ANALİZ TABLOSU                */}
      {/* ============================================================ */}
      {activeSubTab === 'okuma_konusma' && (
        <OkumaKonusmaTableView
          docData={okumaKonusmaDoc}
          classStudents={classStudents}
          filteredStudents={filteredStudents}
          isReadOnly={isReadOnlyArchive}
          isSyncing={isSyncingOkuma}
          onUpdateMeasurementDate={updateOkumaMeasurementDate}
          onUpdateRow={updateOkumaRow}
          onSyncFromModules={handleSyncOkumaKonusma}
        />
      )}

      {/* ============================================================ */}
      {/* TABLO 6: ÖĞRETMEN GÖRÜŞLERİ TABLOSU                          */}
      {/* ============================================================ */}
      {activeSubTab === 'ogretmen_gorusleri' && (
        <OgretmenGorusleriTableView
          docData={ogretmenGorusleriDoc}
          classStudents={classStudents}
          filteredStudents={filteredStudents}
          isReadOnly={isReadOnlyArchive}
          onUpdateRow={updateOgretmenGorusRow}
        />
      )}

      {/* ============================================================ */}
      {/* TABLO 7: REHBERLİK ANKET SONUÇLARI SINIF LİSTE TABLOSU       */}
      {/* ============================================================ */}
      {activeSubTab === 'rehberlik_anket' && (
        <RehberlikAnketTableView
          docData={rehberlikAnketDoc}
          classStudents={classStudents}
          filteredStudents={filteredStudents}
          isReadOnly={isReadOnlyArchive}
          availableGuidanceCount={availableGuidanceCountForClass}
          onUpdateField={updateRehberlikAnketField}
          onSyncFromGuidance={handleSyncRehberlikAnket}
        />
      )}

      {/* ============================================================ */}
      {/* TABLO 8: HAFTALIK OKUMA TAKİP ÇİZELGESİ                      */}
      {/* ============================================================ */}
      {activeSubTab === 'haftalik_okuma' && (
        <HaftalikOkumaTableView
          docData={haftalikOkumaDoc}
          classStudents={classStudents}
          filteredStudents={filteredStudents}
          isReadOnly={isReadOnlyArchive}
          defaultTargetPages={defaultWeeklyTargetPages}
          onUpdateTargetPages={updateHaftalikTargetPages}
          onAddWeek={addHaftalikReadingWeek}
          onRemoveWeek={removeHaftalikReadingWeek}
          onUpdateCell={updateHaftalikReadingCell}
        />
      )}

      {interestOptions.length > 0 && (
        <datalist id="arif-interest-options">
          {interestOptions.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>
      )}
    </div>
  );
};
