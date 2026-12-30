import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { trackFirestoreDelete } from '../utils/firebaseUsageTracker';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Shield,
  Users,
  GraduationCap,
  LogOut,
  BarChart3,
  AlertTriangle,
  BookOpen,
  Compass,
  Search,
  ChevronRight,
  ChevronDown,
  X,
  Trophy,
  ClipboardCheck,
  Building2,
  User,
  UserPlus,
  Edit2,
  Trash2,
  Key,
  Save,
  Eye,
  EyeOff,
  RefreshCw,
  Download,
  Printer,
  Filter,
  Check,
  CheckCircle2,
  Database,
  ArrowUpRight,
  Clock,
  Calendar,
  SlidersHorizontal,
  Target,
  Menu,
  Layers,
} from 'lucide-react';
import { RahleIcon } from './rahle/RahleIcon';
import { ModalBackdrop } from './ui/Modals';
import { InfoTooltip } from './ui/InfoTooltip';
import { PdfExportButton, ExcelExportButton } from './ui/ActionExportButton';
import {
  ModuleKey,
  RegionalPeriodKey,
  REGIONAL_PERIOD_OPTIONS,
  MetricDelta,
  SchoolLevelKey,
  SCHOOL_LEVEL_OPTIONS,
  SchoolRealMetrics,
  RegionalBenchmarks,
  DEFAULT_REGIONAL_BENCHMARKS,
  BenchmarkStatus,
  SchoolBenchmarkEvaluation,
  fetchRegionalAnalyticsDataset,
  sortSchoolsDataFirst,
  computeRegionalMacroSummary,
  computeDistrictSummaries,
  aggregateRegionalOutcomeGaps,
  computeRegionalPusulaOutcomeExtremes,
  extractRegionalExamOptions,
  extractWrittenExamSubjects,
  isSchoolPassive,
  formatLastDataEntryDateOnly,
  applyPeriodFilterToSchool,
  computeRegionalKpiDeltas,
  computeRegionalMonthlyTrends,
  readLocalRegionalBenchmarks,
  loadRegionalBenchmarks,
  saveRegionalBenchmarks,
  evaluateSchoolBenchmarks,
  computeRegionalExecutiveBrief,
} from '../services/regionalAnalyticsService';
import {
  exportRegionalBriefingPdf,
  exportRegionalWorkbookExcel,
  exportSingleSchoolExcel,
  RegionalExportPayload,
} from '../utils/regionalReportExport';
import { RegionalSchoolDrawer } from './regional/RegionalSchoolDrawer';
import { RegionalSchoolExecutiveModal } from './regional/RegionalSchoolExecutiveModal';
import { RegionalMonthlyTrendSection } from './regional/RegionalMonthlyTrendSection';
import { RegionalBenchmarkModal } from './regional/RegionalBenchmarkModal';
import { RegionalPrintSheet } from './regional/RegionalPrintSheet';
import { ArifOkdsEvaluationPanel } from './regional/ArifOkdsEvaluationPanel';
import { EducationDevelopmentCenterPanel } from './regional/egm/EducationDevelopmentCenterPanel';

type RegionalTab =
  | 'dashboard'
  | 'comparison'
  | 'egm'
  | 'okds'
  | 'pusula'
  | 'written_exams'
  | 'alim'
  | 'arif'
  | 'rahle'
  | 'risk_map'
  | 'users'
  | 'profile';

const MODULE_META: Record<
  ModuleKey,
  {
    id: ModuleKey;
    label: string;
    subtitle: string;
    badgeBg: string;
    badgeText: string;
    border: string;
    accentBg: string;
  }
> = {
  arif: {
    id: 'arif',
    label: 'ARİF',
    subtitle: 'Değerler, Ödev & Performans',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    border: 'border-blue-200',
    accentBg: 'bg-blue-600',
  },
  alim: {
    id: 'alim',
    label: 'ALİM',
    subtitle: 'Okuryazarlık, MİT & BEP',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    border: 'border-emerald-200',
    accentBg: 'bg-emerald-600',
  },
  pusula: {
    id: 'pusula',
    label: 'PUSULA',
    subtitle: 'LGS, Deneme & Koçluk',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-700',
    border: 'border-purple-200',
    accentBg: 'bg-purple-600',
  },
  rahle: {
    id: 'rahle',
    label: 'RAHLE',
    subtitle: 'Hafızlık & Kur’an Eğitimi',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-700',
    border: 'border-amber-200',
    accentBg: 'bg-amber-600',
  },
};

export const RegionalDashboard = ({ state, actions }: any) => {
  const { currentUser, schools = [], activeSchoolId } = state;
  const { setCurrentUser, showToast, requestConfirm, handleImpersonate } = actions;

  const [activeTab, setActiveTab] = useState<RegionalTab>('dashboard');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(null);
  const [selectedSchoolLevel, setSelectedSchoolLevel] = useState<SchoolLevelKey>('all');
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<string[]>([]);
  const [isSchoolFilterOpen, setIsSchoolFilterOpen] = useState<boolean>(false);
  const [schoolFilterSearch, setSchoolFilterSearch] = useState<string>('');
  const schoolFilterRef = useRef<HTMLDivElement | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<RegionalPeriodKey>('full_year');
  const [expandedDistrictId, setExpandedDistrictId] = useState<string | null>(null);
  const [executiveModalSchoolId, setExecutiveModalSchoolId] = useState<string | null>(null);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithData, setOnlyWithData] = useState(false);
  const [passiveThresholdDays, setPassiveThresholdDays] = useState<15 | 30>(15);
  const [onlyPassiveSchools, setOnlyPassiveSchools] = useState(false);
  const [onlyBelowBenchmark, setOnlyBelowBenchmark] = useState(false);
  const [benchmarks, setBenchmarks] = useState<RegionalBenchmarks>(() =>
    readLocalRegionalBenchmarks(activeSchoolId)
  );
  const [showBenchmarkModal, setShowBenchmarkModal] = useState(false);
  const [isSavingBenchmarks, setIsSavingBenchmarks] = useState(false);
  const passiveSectionRef = useRef<HTMLDivElement | null>(null);

  // Report-specific controls
  const [comparisonSort, setComparisonSort] = useState<
    'data' | 'completeness' | 'lastEntry' | 'students' | 'lgs' | 'written' | 'alim' | 'arif' | 'rahle' | 'attendance'
  >('data');
  const [selectedExamKey, setSelectedExamKey] = useState<string>('all');
  const [pusulaZumreMode, setPusulaZumreMode] = useState<'auto' | 'outcomes' | 'subjects'>('auto');
  const [selectedWrittenSubject, setSelectedWrittenSubject] = useState<string>('all');
  const [printSchoolTarget, setPrintSchoolTarget] = useState<SchoolRealMetrics | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showLinkSchoolsModal, setShowLinkSchoolsModal] = useState<boolean>(false);
  const [linkingSchoolId, setLinkingSchoolId] = useState<string | null>(null);
  const [linkTargetDistrictId, setLinkTargetDistrictId] = useState<string>('');

  // Load regional KPI benchmarks from localStorage + org Firestore settings
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  useEffect(() => {
    if (!isSchoolFilterOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (schoolFilterRef.current && !schoolFilterRef.current.contains(e.target as Node)) {
        setIsSchoolFilterOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSchoolFilterOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSchoolFilterOpen]);

  useEffect(() => {
    let active = true;
    setBenchmarks(readLocalRegionalBenchmarks(activeSchoolId));
    loadRegionalBenchmarks(activeSchoolId)
      .then((loaded) => {
        if (active) setBenchmarks(loaded);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeSchoolId]);

  const handleSaveBenchmarks = useCallback(
    async (next: RegionalBenchmarks) => {
      setIsSavingBenchmarks(true);
      try {
        const { saved, syncedToFirestore } = await saveRegionalBenchmarks(activeSchoolId, next);
        setBenchmarks(saved);
        setShowBenchmarkModal(false);
        if (showToast) {
          showToast(
            syncedToFirestore
              ? 'Hedef eşikleri kurum ayarlarına kaydedildi.'
              : 'Hedef eşikleri kaydedildi.',
            'success'
          );
        }
      } finally {
        setIsSavingBenchmarks(false);
      }
    },
    [activeSchoolId, showToast]
  );

  const handleJumpToPassive15 = useCallback(() => {
    setPassiveThresholdDays(15);
    setOnlyWithData(false);
    setOnlyBelowBenchmark(false);
    setOnlyPassiveSchools(true);
    setTimeout(() => {
      passiveSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  // Live Firestore dataset state
  const [schoolMetricsMap, setSchoolMetricsMap] = useState<Record<string, SchoolRealMetrics>>({});
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [loadProgress, setLoadProgress] = useState<{ loaded: number; total: number }>({ loaded: 0, total: 0 });
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const currentOrg = schools.find((s: any) => s.id === activeSchoolId);
  const isProvincial = currentUser?.role === 'provincial_admin';
  const roleLabel = isProvincial ? 'İl Milli Eğitim Müdürlüğü' : 'İlçe Milli Eğitim Müdürlüğü';
  const orgTitle = currentOrg?.name || currentUser?.name || 'Bölge Yönetim Merkezi';

  // Regional User Management & Profile States (preserved)
  const [userTargetOrgId, setUserTargetOrgId] = useState<string>(activeSchoolId || '');
  const [orgUsers, setOrgUsers] = useState<any[]>([]);
  const [newRegionalUser, setNewRegionalUser] = useState({
    name: '',
    username: '',
    password: '',
    title: isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi',
  });
  const [editingRegionalUser, setEditingRegionalUser] = useState<any | null>(null);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [profileData, setProfileData] = useState({
    name: currentUser?.name || '',
    username: currentUser?.username || '',
    password: '',
    title: currentUser?.title || (isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi'),
  });
  const [showProfilePassword, setShowProfilePassword] = useState(false);

  useEffect(() => {
    if (activeSchoolId) setUserTargetOrgId(activeSchoolId);
  }, [activeSchoolId]);

  useEffect(() => {
    if (currentUser) {
      setProfileData({
        name: currentUser.name || '',
        username: currentUser.username || '',
        password: '',
        title: currentUser.title || (isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi'),
      });
    }
  }, [currentUser?.id, currentUser?.name, currentUser?.username, currentUser?.title, isProvincial]);

  // Real-time listener for users of the selected İl / İlçe organization
  useEffect(() => {
    const targetId = userTargetOrgId || activeSchoolId;
    if (!targetId || targetId === 'superadmin') return;

    let unsubscribe: (() => void) | null = null;
    (async () => {
      try {
        const colName = targetId === 'default' ? 'users' : `users_${targetId}`;
        unsubscribe = onSnapshot(collection(db, colName), (snap) => {
          const list: any[] = [];
          snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
          setOrgUsers(list);
        });
      } catch (err) {
        console.warn('Regional users listener warning:', err);
      }
    })();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [userTargetOrgId, activeSchoolId]);

  // Bound districts & schools in this authority
  const myDistricts = useMemo(() => {
    return schools.filter((s: any) => s.type === 'ilce' && s.parentId === activeSchoolId);
  }, [schools, activeSchoolId]);

  // Normalize Turkish strings for matching unassigned legacy schools (e.g. default -> Göynük İmam Hatip Ortaokulu)
  const normalizeRegionName = useCallback((val: string) => {
    return String(val || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .trim();
  }, []);

  // Resolve effective districtId & parentId for legacy unassigned schools whose name matches an existing district/province
  const resolvedSchoolsList = useMemo(() => {
    const allDistricts = schools.filter((s: any) => s.type === 'ilce' && s.name);
    const allProvinces = schools.filter((s: any) => s.type === 'il' && s.name);

    return schools.map((s: any) => {
      if (s.type && s.type !== 'okul') return s;
      if (s.districtId || s.parentId) return s;

      const normSchoolName = normalizeRegionName(s.name || '');
      if (!normSchoolName) return s;

      const matchedDistrict = allDistricts.find((d: any) => {
        const dn = normalizeRegionName(d.name);
        return dn.length >= 3 && normSchoolName.includes(dn);
      });
      if (matchedDistrict) {
        return {
          ...s,
          districtId: matchedDistrict.id,
          parentId: matchedDistrict.parentId || null,
          _autoMatched: true,
        };
      }

      const matchedProvince = allProvinces.find((p: any) => {
        const pn = normalizeRegionName(p.name);
        return pn.length >= 3 && normSchoolName.includes(pn);
      });
      if (matchedProvince) {
        return {
          ...s,
          parentId: matchedProvince.id,
          districtId: null,
          _autoMatched: true,
        };
      }

      return s;
    });
  }, [schools, normalizeRegionName]);

  const allAuthoritySchools = useMemo(() => {
    return resolvedSchoolsList.filter((s: any) => {
      if (s.type && s.type !== 'okul') return false;
      if (isProvincial) {
        const isDirectlyAttached = s.parentId === activeSchoolId;
        const isViaDistrict =
          s.districtId &&
          resolvedSchoolsList.find((d: any) => d.id === s.districtId)?.parentId === activeSchoolId;
        return Boolean(isDirectlyAttached || isViaDistrict);
      }
      if (currentUser?.role === 'district_admin') {
        return s.parentId === activeSchoolId || s.districtId === activeSchoolId;
      }
      return false;
    });
  }, [resolvedSchoolsList, activeSchoolId, isProvincial, currentUser?.role]);

  // Schools in Firestore that are still not explicitly linked to any district/province
  const unlinkedSchools = useMemo(() => {
    return schools.filter((s: any) => (!s.type || s.type === 'okul') && !s.districtId && !s.parentId);
  }, [schools]);

  const handleLinkSchoolToAuthority = async (schoolObj: any) => {
    if (!schoolObj?.id || !activeSchoolId) return;
    setLinkingSchoolId(schoolObj.id);
    try {

      const targetParentId = isProvincial ? activeSchoolId : currentOrg?.parentId || null;
      const targetDistrictId = isProvincial
        ? linkTargetDistrictId || null
        : activeSchoolId;

      await updateDoc(doc(db, 'schools', schoolObj.id), {
        parentId: targetParentId,
        districtId: targetDistrictId,
      });

      if (showToast) {
        showToast(`${schoolObj.name} kurumu başarıyla bağlandı.`, 'success');
      }
    } catch (err) {
      console.error('Error linking school:', err);
      if (showToast) showToast('Okul bağlanırken bir hata oluştu.', 'error');
    } finally {
      setLinkingSchoolId(null);
    }
  };

  // Load 100% REAL Firestore data for all authority schools
  const loadRealRegionalData = useCallback(
    async (forceRefresh = false) => {
      if (allAuthoritySchools.length === 0) {
        setSchoolMetricsMap({});
        setIsLoadingData(false);
        return;
      }
      setIsLoadingData(true);
      setLoadProgress({ loaded: 0, total: allAuthoritySchools.length });
      try {
        const map = await fetchRegionalAnalyticsDataset(allAuthoritySchools, schools, {
          isProvincial,
          orgTitle,
          forceRefresh,
          onProgress: (loaded, total) => setLoadProgress({ loaded, total }),
        });
        setSchoolMetricsMap(map);
        setLastSyncedAt(new Date());
      } catch (err) {
        console.error('Regional analytics fetch error:', err);
        if (showToast) showToast('Veriler yüklenirken bir sorun oluştu.', 'error');
      } finally {
        setIsLoadingData(false);
      }
    },
    [allAuthoritySchools, schools, isProvincial, orgTitle, showToast]
  );

  useEffect(() => {
    loadRealRegionalData(false);
  }, [loadRealRegionalData]);

  const selectedDistrictLabel = useMemo(() => {
    if (!isProvincial || !selectedDistrictId) return null;
    if (selectedDistrictId === '__merkez__') return 'Merkez Okullar';
    return myDistricts.find((d: any) => d.id === selectedDistrictId)?.name || 'Seçili İlçe';
  }, [isProvincial, selectedDistrictId, myDistricts]);

  const selectedSchoolLevelLabel = useMemo(() => {
    if (selectedSchoolLevel === 'all') return null;
    return SCHOOL_LEVEL_OPTIONS.find((opt) => opt.key === selectedSchoolLevel)?.label || null;
  }, [selectedSchoolLevel]);

  const selectedPeriodLabel = useMemo(() => {
    return REGIONAL_PERIOD_OPTIONS.find((opt) => opt.key === selectedPeriod)?.label || 'Tüm Eğitim Yılı';
  }, [selectedPeriod]);

  // Period-filtered real metrics map (instant in-memory recomputation across all tabs)
  const periodMetricsMap = useMemo(() => {
    if (selectedPeriod === 'full_year') return schoolMetricsMap;
    const next: Record<string, SchoolRealMetrics> = {};
    Object.entries(schoolMetricsMap).forEach(([id, m]) => {
      next[id] = applyPeriodFilterToSchool(m, selectedPeriod);
    });
    return next;
  }, [schoolMetricsMap, selectedPeriod]);

  // Available school options within active district + school level scope (sorted alphabetically in Turkish)
  const availableSchoolFilterOptions = useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      levelLabel: string;
      districtName: string;
      hasAnyData: boolean;
    }> = [];
    allAuthoritySchools.forEach((s: any) => {
      const m = periodMetricsMap[s.id];
      const districtId = m ? m.districtId : s.districtId || '';
      if (isProvincial && selectedDistrictId) {
        if (selectedDistrictId === '__merkez__') {
          if (districtId) return;
        } else if (districtId !== selectedDistrictId) {
          return;
        }
      }
      if (selectedSchoolLevel !== 'all' && m && m.schoolLevel !== selectedSchoolLevel) {
        return;
      }
      list.push({
        id: String(s.id),
        name: m?.schoolName || s.name || 'İsimsiz Okul',
        levelLabel: m?.schoolLevelLabel || '',
        districtName: m?.districtName || '',
        hasAnyData: Boolean(m?.hasAnyData),
      });
    });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [allAuthoritySchools, periodMetricsMap, isProvincial, selectedDistrictId, selectedSchoolLevel]);

  // Prune selected schools that fall outside the current district/level scope
  useEffect(() => {
    if (selectedSchoolIds.length === 0 || allAuthoritySchools.length === 0) return;
    const validIds = new Set(availableSchoolFilterOptions.map((o) => o.id));
    setSelectedSchoolIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [availableSchoolFilterOptions, allAuthoritySchools.length, selectedSchoolIds.length]);

  const selectedSchoolIdSet = useMemo(() => new Set(selectedSchoolIds), [selectedSchoolIds]);

  const filteredSchoolDropdownOptions = useMemo(() => {
    const q = schoolFilterSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return availableSchoolFilterOptions;
    return availableSchoolFilterOptions.filter(
      (opt) =>
        opt.name.toLocaleLowerCase('tr-TR').includes(q) ||
        opt.districtName.toLocaleLowerCase('tr-TR').includes(q) ||
        opt.levelLabel.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [availableSchoolFilterOptions, schoolFilterSearch]);

  const selectedSchoolFilterNames = useMemo(() => {
    if (selectedSchoolIds.length === 0) return [];
    const nameMap = new Map(availableSchoolFilterOptions.map((o) => [o.id, o.name]));
    return selectedSchoolIds.map((id) => nameMap.get(id) || periodMetricsMap[id]?.schoolName || id);
  }, [selectedSchoolIds, availableSchoolFilterOptions, periodMetricsMap]);

  const toggleSchoolFilterId = useCallback((schoolId: string) => {
    setSelectedSchoolIds((prev) =>
      prev.includes(schoolId) ? prev.filter((id) => id !== schoolId) : [...prev, schoolId]
    );
  }, []);

  // Scope label for header & exports
  const currentScopeLabel = useMemo(() => {
    const parts: string[] = [selectedDistrictLabel || (isProvincial ? 'Tüm İlçeler & Merkez' : orgTitle)];
    if (selectedSchoolLevelLabel) parts.push(selectedSchoolLevelLabel);
    if (selectedSchoolFilterNames.length === 1) {
      parts.push(selectedSchoolFilterNames[0]);
    } else if (selectedSchoolFilterNames.length > 1) {
      parts.push(`${selectedSchoolFilterNames.length} Seçili Okul`);
    }
    if (selectedPeriod !== 'full_year') parts.push(selectedPeriodLabel);
    return parts.join(' · ');
  }, [
    selectedDistrictLabel,
    selectedSchoolLevelLabel,
    selectedSchoolFilterNames,
    selectedPeriod,
    selectedPeriodLabel,
    isProvincial,
    orgTitle,
  ]);

  // School level counts within current district scope (for accurate peer counts in filter select)
  const schoolLevelCounts = useMemo(() => {
    const counts: Record<SchoolLevelKey, number> = {
      all: 0,
      ilkokul: 0,
      ortaokul: 0,
      lise: 0,
      imam_hatip: 0,
      ozel_egitim: 0,
    };
    allAuthoritySchools.forEach((s: any) => {
      const m = periodMetricsMap[s.id];
      if (!m) return;
      if (isProvincial && selectedDistrictId) {
        if (selectedDistrictId === '__merkez__') {
          if (m.districtId) return;
        } else if (m.districtId !== selectedDistrictId) {
          return;
        }
      }
      counts.all++;
      counts[m.schoolLevel] = (counts[m.schoolLevel] || 0) + 1;
    });
    return counts;
  }, [allAuthoritySchools, periodMetricsMap, isProvincial, selectedDistrictId]);

  // Full-timeline scope list (district + level + selected schools + search, before onlyWithData) for accurate trend & previous-period deltas
  const scopedMetricsForTrends = useMemo(() => {
    const baseList: SchoolRealMetrics[] = allAuthoritySchools
      .map((s: any) => schoolMetricsMap[s.id])
      .filter(Boolean);

    return baseList.filter((m) => {
      if (isProvincial && selectedDistrictId) {
        if (selectedDistrictId === '__merkez__') {
          if (m.districtId) return false;
        } else if (m.districtId !== selectedDistrictId) {
          return false;
        }
      }
      if (selectedSchoolLevel !== 'all' && m.schoolLevel !== selectedSchoolLevel) {
        return false;
      }
      if (selectedSchoolIdSet.size > 0 && !selectedSchoolIdSet.has(m.schoolId)) {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLocaleLowerCase('tr-TR');
        if (
          !m.schoolName.toLocaleLowerCase('tr-TR').includes(q) &&
          !m.districtName.toLocaleLowerCase('tr-TR').includes(q) &&
          !m.schoolLevelLabel.toLocaleLowerCase('tr-TR').includes(q) &&
          !(m.schoolPrincipal || '').toLocaleLowerCase('tr-TR').includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    allAuthoritySchools,
    schoolMetricsMap,
    isProvincial,
    selectedDistrictId,
    selectedSchoolLevel,
    selectedSchoolIdSet,
    searchQuery,
  ]);

  // Filtered real metrics list (period + district + school level + selected schools + search + onlyWithData toggle)
  const filteredMetrics = useMemo(() => {
    const baseList: SchoolRealMetrics[] = allAuthoritySchools
      .map((s: any) => periodMetricsMap[s.id])
      .filter(Boolean);

    return baseList.filter((m) => {
      if (isProvincial && selectedDistrictId) {
        if (selectedDistrictId === '__merkez__') {
          if (m.districtId) return false;
        } else if (m.districtId !== selectedDistrictId) {
          return false;
        }
      }
      if (selectedSchoolLevel !== 'all' && m.schoolLevel !== selectedSchoolLevel) {
        return false;
      }
      if (selectedSchoolIdSet.size > 0 && !selectedSchoolIdSet.has(m.schoolId)) {
        return false;
      }
      if (onlyWithData && !m.hasAnyData) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLocaleLowerCase('tr-TR');
        if (
          !m.schoolName.toLocaleLowerCase('tr-TR').includes(q) &&
          !m.districtName.toLocaleLowerCase('tr-TR').includes(q) &&
          !m.schoolLevelLabel.toLocaleLowerCase('tr-TR').includes(q) &&
          !(m.schoolPrincipal || '').toLocaleLowerCase('tr-TR').includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    allAuthoritySchools,
    periodMetricsMap,
    isProvincial,
    selectedDistrictId,
    selectedSchoolLevel,
    selectedSchoolIdSet,
    onlyWithData,
    searchQuery,
  ]);

  // Aggregations
  const macroSummary = useMemo(() => computeRegionalMacroSummary(filteredMetrics), [filteredMetrics]);
  const kpiDeltas = useMemo(
    () => computeRegionalKpiDeltas(scopedMetricsForTrends, selectedPeriod),
    [scopedMetricsForTrends, selectedPeriod]
  );
  const monthlyTrends = useMemo(
    () => computeRegionalMonthlyTrends(scopedMetricsForTrends, selectedPeriod),
    [scopedMetricsForTrends, selectedPeriod]
  );

  const benchmarkEvalMap = useMemo(() => {
    const map: Record<string, SchoolBenchmarkEvaluation> = {};
    filteredMetrics.forEach((m) => {
      map[m.schoolId] = evaluateSchoolBenchmarks(m, benchmarks);
    });
    return map;
  }, [filteredMetrics, benchmarks]);

  const executiveBrief = useMemo(
    () => computeRegionalExecutiveBrief(filteredMetrics, benchmarks),
    [filteredMetrics, benchmarks]
  );

  const hasCustomBenchmarks =
    benchmarks.homeworkRate !== DEFAULT_REGIONAL_BENCHMARKS.homeworkRate ||
    benchmarks.hizliOkumaWpm !== DEFAULT_REGIONAL_BENCHMARKS.hizliOkumaWpm ||
    benchmarks.bepCompletionRate !== DEFAULT_REGIONAL_BENCHMARKS.bepCompletionRate ||
    benchmarks.absenteeismMaxRate !== DEFAULT_REGIONAL_BENCHMARKS.absenteeismMaxRate;

  // Passive / awaiting-data-entry schools for selected threshold (15 or 30 days)
  const passiveSchoolsList = useMemo(() => {
    return filteredMetrics
      .filter((m) => isSchoolPassive(m, passiveThresholdDays))
      .sort((a, b) => {
        const aNoEntry = a.lastDataEntryAt === null ? 0 : 1;
        const bNoEntry = b.lastDataEntryAt === null ? 0 : 1;
        if (aNoEntry !== bNoEntry) return aNoEntry - bNoEntry;
        const aDays = a.daysSinceLastEntry ?? Number.MAX_SAFE_INTEGER;
        const bDays = b.daysSinceLastEntry ?? Number.MAX_SAFE_INTEGER;
        if (bDays !== aDays) return bDays - aDays;
        return a.schoolName.localeCompare(b.schoolName, 'tr');
      });
  }, [filteredMetrics, passiveThresholdDays]);

  const districtSummaries = useMemo(() => {
    if (!isProvincial) return [];
    const hasLevelFilter = selectedSchoolLevel !== 'all';
    const hasSchoolFilter = selectedSchoolIdSet.size > 0;
    const allowedIds =
      hasLevelFilter || hasSchoolFilter
        ? new Set<string>(
            allAuthoritySchools
              .filter((s: any) => {
                const sid = String(s.id);
                if (hasSchoolFilter && !selectedSchoolIdSet.has(sid)) return false;
                if (hasLevelFilter && periodMetricsMap[sid]?.schoolLevel !== selectedSchoolLevel) return false;
                return true;
              })
              .map((s: any) => String(s.id))
          )
        : undefined;
    return computeDistrictSummaries(
      myDistricts,
      allAuthoritySchools,
      periodMetricsMap,
      orgTitle,
      allowedIds
    );
  }, [
    isProvincial,
    myDistricts,
    allAuthoritySchools,
    periodMetricsMap,
    orgTitle,
    selectedSchoolLevel,
    selectedSchoolIdSet,
  ]);

  const regionalExamOptions = useMemo(() => extractRegionalExamOptions(filteredMetrics), [filteredMetrics]);
  const pusulaOutcomeExtremes = useMemo(
    () => computeRegionalPusulaOutcomeExtremes(filteredMetrics, selectedExamKey),
    [filteredMetrics, selectedExamKey]
  );
  const writtenExamSubjects = useMemo(() => extractWrittenExamSubjects(filteredMetrics), [filteredMetrics]);
  const regionalOutcomeGaps = useMemo(
    () => aggregateRegionalOutcomeGaps(filteredMetrics, selectedWrittenSubject),
    [filteredMetrics, selectedWrittenSubject]
  );

  // Selected school for executive modal & deep-dive drawer
  const executiveModalSchool = executiveModalSchoolId ? periodMetricsMap[executiveModalSchoolId] || null : null;
  const selectedSchoolMetrics = selectedSchoolId ? periodMetricsMap[selectedSchoolId] || null : null;

  const handleOpenSchoolCard = useCallback((schoolId: string) => {
    setExecutiveModalSchoolId(schoolId);
  }, []);

  const handleSelectDistrict = useCallback((districtId: string | null) => {
    setSelectedDistrictId(districtId);
    setExecutiveModalSchoolId(null);
    setSelectedSchoolId(null);
  }, []);

  const handleEnterSchoolPanel = useCallback(
    (metric: SchoolRealMetrics) => {
      if (!handleImpersonate) {
        if (showToast) showToast('Okul paneline geçiş yetkisi bulunamadı.', 'error');
        return;
      }
      const rawSchool = schools.find((s: any) => s.id === metric.schoolId) || {
        id: metric.schoolId,
        name: metric.schoolName,
        type: 'okul',
        districtId: metric.districtId,
        isSpecialEducation: metric.isSpecialEducation,
        activeProjects: metric.activeProjects,
      };
      setExecutiveModalSchoolId(null);
      setSelectedSchoolId(null);
      handleImpersonate(rawSchool);
    },
    [handleImpersonate, schools, showToast]
  );

  const handleExportSingleSchoolExcel = useCallback(
    async (metric: SchoolRealMetrics) => {
      try {
        await exportSingleSchoolExcel(metric, orgTitle);
        if (showToast) showToast(`${metric.schoolName} Excel karnesi indirildi.`, 'success');
      } catch (error) {
        console.error('Single school Excel export error:', error);
        if (showToast) showToast('Excel karnesi oluşturulurken hata oluştu.', 'error');
      }
    },
    [orgTitle, showToast]
  );

  // Build active-scope official export payload (reflects period, district, school level & quick filters)
  const buildRegionalExportPayload = useCallback((): RegionalExportPayload => {
    let exportMetrics = filteredMetrics;
    if (onlyPassiveSchools) {
      exportMetrics = exportMetrics.filter((m) => isSchoolPassive(m, passiveThresholdDays));
    }
    if (onlyBelowBenchmark) {
      exportMetrics = exportMetrics.filter((m) => benchmarkEvalMap[m.schoolId]?.isBelowAnyTarget);
    }

    const usesQuickFilters = onlyPassiveSchools || onlyBelowBenchmark;
    const exportMacro = usesQuickFilters
      ? computeRegionalMacroSummary(exportMetrics)
      : macroSummary;
    const exportBrief = usesQuickFilters
      ? computeRegionalExecutiveBrief(exportMetrics, benchmarks)
      : executiveBrief;

    const filterParts: string[] = [];
    if (selectedDistrictLabel) filterParts.push(`İlçe: ${selectedDistrictLabel}`);
    if (selectedSchoolLevelLabel) filterParts.push(`Kademe: ${selectedSchoolLevelLabel}`);
    if (selectedSchoolFilterNames.length > 0) {
      filterParts.push(
        selectedSchoolFilterNames.length <= 3
          ? `Okul: ${selectedSchoolFilterNames.join(', ')}`
          : `Okullar: ${selectedSchoolFilterNames.length} kurum seçili`
      );
    }
    if (onlyWithData) filterParts.push('Sadece Verisi Olanlar');
    if (onlyPassiveSchools) filterParts.push(`Pasif Okullar (${passiveThresholdDays} gün)`);
    if (onlyBelowBenchmark) filterParts.push('Sadece Hedef Altı Okullar');
    if (searchQuery.trim()) filterParts.push(`Arama: "${searchQuery.trim()}"`);

    const scopedDistrictSummaries =
      isProvincial && selectedDistrictId
        ? districtSummaries.filter((d) =>
            selectedDistrictId === '__merkez__'
              ? d.id === '__merkez__' || d.id === ''
              : d.id === selectedDistrictId
          )
        : districtSummaries;

    return {
      orgTitle,
      roleLabel,
      scopeLabel: currentScopeLabel,
      periodLabel: selectedPeriodLabel,
      activeFiltersSummary:
        filterParts.length > 0 ? filterParts.join(' · ') : 'Filtre Yok (Tüm Bağlı Okullar)',
      isProvincial,
      metricsList: exportMetrics,
      districtSummaries: scopedDistrictSummaries,
      macro: exportMacro,
      executiveBrief: exportBrief,
      benchmarks,
      outcomeGaps: aggregateRegionalOutcomeGaps(exportMetrics, 'all'),
      passiveThresholdDays,
      preparedByName: currentUser?.name || '',
      preparedByTitle: currentUser?.title || '',
    };
  }, [
    filteredMetrics,
    onlyPassiveSchools,
    passiveThresholdDays,
    onlyBelowBenchmark,
    benchmarkEvalMap,
    macroSummary,
    executiveBrief,
    benchmarks,
    selectedDistrictLabel,
    selectedSchoolLevelLabel,
    selectedSchoolFilterNames,
    onlyWithData,
    searchQuery,
    isProvincial,
    selectedDistrictId,
    districtSummaries,
    orgTitle,
    roleLabel,
    currentScopeLabel,
    selectedPeriodLabel,
    currentUser,
  ]);

  const handlePrintSingleSchool = (school: SchoolRealMetrics) => {
    setPrintSchoolTarget(school);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintSchoolTarget(null), 400);
    }, 120);
  };

  const handleExportRegionalExcel = async () => {
    if (isExportingExcel) return;
    const payload = buildRegionalExportPayload();
    if (payload.metricsList.length === 0) {
      if (showToast) showToast('Aktif filtrelere uygun dışa aktarılacak okul kaydı bulunamadı.', 'error');
      return;
    }
    setIsExportingExcel(true);
    try {
      const fileName = await exportRegionalWorkbookExcel(payload);
      if (showToast) showToast(`Çok sekmeli Excel raporu indirildi (${fileName}).`, 'success');
    } catch (error) {
      console.error('Regional Excel export error:', error);
      if (showToast) showToast('Excel raporu oluşturulurken bir hata oluştu.', 'error');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportRegionalPdf = async () => {
    if (isExportingPdf) return;
    const payload = buildRegionalExportPayload();
    if (payload.metricsList.length === 0) {
      if (showToast) showToast('Aktif filtrelere uygun PDF brifing kaydı bulunamadı.', 'error');
      return;
    }
    setIsExportingPdf(true);
    try {
      const fileName = await exportRegionalBriefingPdf(payload);
      if (showToast) showToast(`Resmi A4 brifing PDF indirildi (${fileName}).`, 'success');
    } catch (error) {
      console.error('Regional PDF briefing export error:', error);
      if (showToast) showToast('PDF brifing raporu oluşturulurken bir hata oluştu.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // --- USER MANAGEMENT & PROFILE HANDLERS (Preserved Intact) ---
  const handleAddRegionalUser = async () => {
    const targetId = userTargetOrgId || activeSchoolId;
    if (!newRegionalUser.name.trim() || !targetId) {
      if (showToast) showToast('Lütfen Ad Soyad alanını doldurun.', 'error');
      return;
    }
    try {
      const { generateCredentials } = await import('../lib/utils');

      const targetOrgObj = schools.find((s: any) => s.id === targetId);
      const targetOrgType = targetOrgObj?.type || (isProvincial ? 'il' : 'ilce');
      const assignedRole =
        targetOrgType === 'il'
          ? 'provincial_admin'
          : targetOrgType === 'ilce'
          ? 'district_admin'
          : 'admin';

      const cleanName = newRegionalUser.name.trim();
      const creds = generateCredentials(cleanName);
      const finalUsername = newRegionalUser.username.trim() || creds.username;
      const finalPassword = newRegionalUser.password.trim() || creds.password;

      const colName = targetId === 'default' ? 'users' : `users_${targetId}`;
      await addDoc(collection(db, colName), {
        name: cleanName,
        username: finalUsername,
        password: finalPassword,
        role: assignedRole,
        title:
          newRegionalUser.title.trim() ||
          (assignedRole === 'provincial_admin' ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi'),
        schoolId: targetId,
        createdAt: new Date().toISOString(),
      });

      setNewRegionalUser({
        name: '',
        username: '',
        password: '',
        title: assignedRole === 'provincial_admin' ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi',
      });
      if (showToast) showToast('Yeni kullanıcı başarıyla eklendi.', 'success');
    } catch (error) {
      console.error('Error adding regional user:', error);
      if (showToast) showToast('Kullanıcı eklenirken bir hata oluştu.', 'error');
    }
  };

  const handleUpdateRegionalUser = async () => {
    const targetId = userTargetOrgId || activeSchoolId;
    if (!editingRegionalUser || !editingRegionalUser.id || !targetId) return;
    if (!editingRegionalUser.name?.trim() || !editingRegionalUser.username?.trim()) {
      if (showToast) showToast('Ad Soyad ve Kullanıcı Adı boş bırakılamaz.', 'error');
      return;
    }
    try {
      const colName = targetId === 'default' ? 'users' : `users_${targetId}`;
      const { id, ...updatePayload } = editingRegionalUser;

      await updateDoc(doc(db, colName, id), {
        name: updatePayload.name.trim(),
        username: updatePayload.username.trim(),
        password: updatePayload.password,
        title: updatePayload.title || (isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi'),
      });

      if (currentUser && currentUser.id === id) {
        setCurrentUser({
          ...currentUser,
          name: updatePayload.name.trim(),
          username: updatePayload.username.trim(),
          password: updatePayload.password,
          title: updatePayload.title,
        });
      }

      setEditingRegionalUser(null);
      if (showToast) showToast('Kullanıcı bilgileri güncellendi.', 'success');
    } catch (error) {
      console.error('Error updating regional user:', error);
      if (showToast) showToast('Güncelleme sırasında bir hata oluştu.', 'error');
    }
  };

  const handleResetRegionalUserPassword = async (user: any) => {
    const targetId = userTargetOrgId || activeSchoolId;
    if (!user?.id || !targetId) return;
    const doReset = async () => {
      try {
        const colName = targetId === 'default' ? 'users' : `users_${targetId}`;
        const newPassword = Math.floor(1000 + Math.random() * 9000).toString();
        await updateDoc(doc(db, colName, user.id), { password: newPassword });
        if (currentUser && currentUser.id === user.id) {
          setCurrentUser({ ...currentUser, password: newPassword });
        }
        if (showToast) showToast(`${user.name} şifresi sıfırlandı: ${newPassword}`, 'success');
      } catch (error) {
        console.error('Error resetting regional user password:', error);
        if (showToast) showToast('Şifre sıfırlanırken hata oluştu.', 'error');
      }
    };

    if (requestConfirm) {
      requestConfirm(`${user.name} kullanıcısının şifresini sıfırlamak istiyor musunuz?`, doReset);
    } else {
      await doReset();
    }
  };

  const handleDeleteRegionalUser = async (user: any) => {
    const targetId = userTargetOrgId || activeSchoolId;
    if (!user?.id || !targetId) return;
    if (currentUser && user.id === currentUser.id) {
      if (showToast) showToast('Kendi aktif oturum hesabınızı silemezsiniz.', 'error');
      return;
    }
    const doDelete = async () => {
      try {
        const colName = targetId === 'default' ? 'users' : `users_${targetId}`;
        await deleteDoc(doc(db, colName, user.id));
        trackFirestoreDelete(1);
        if (showToast) showToast('Kullanıcı başarıyla silindi.', 'success');
      } catch (error) {
        console.error('Error deleting regional user:', error);
        if (showToast) showToast('Kullanıcı silinirken bir hata oluştu.', 'error');
      }
    };

    if (requestConfirm) {
      requestConfirm(`${user.name} kullanıcısını silmek istediğinize emin misiniz?`, doDelete);
    } else {
      await doDelete();
    }
  };

  const handleSaveMyProfile = async () => {
    if (!profileData.name.trim() || !profileData.username.trim()) {
      if (showToast) showToast('Ad Soyad ve Kullanıcı Adı alanları zorunludur.', 'error');
      return;
    }
    try {

      const updatedPassword = profileData.password.trim()
        ? profileData.password.trim()
        : currentUser?.password;

      if (currentUser?.id && activeSchoolId && activeSchoolId !== 'superadmin') {
        const colName = activeSchoolId === 'default' ? 'users' : `users_${activeSchoolId}`;
        const userRef = doc(db, colName, currentUser.id);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, {
            name: profileData.name.trim(),
            username: profileData.username.trim(),
            password: updatedPassword,
            title: profileData.title.trim(),
          });
        } else if (currentUser.originalRole === 'superadmin' && currentUser.id !== 'default_admin') {
          const saRef = doc(db, 'superadmins', currentUser.id);
          const saSnap = await getDoc(saRef);
          if (saSnap.exists()) {
            await updateDoc(saRef, {
              name: profileData.name.trim(),
              username: profileData.username.trim(),
              password: updatedPassword,
            });
          }
        }
      }

      setCurrentUser({
        ...currentUser,
        name: profileData.name.trim(),
        username: profileData.username.trim(),
        password: updatedPassword,
        title: profileData.title.trim(),
      });
      setProfileData((prev) => ({ ...prev, password: '' }));
      if (showToast) showToast('Profil bilgileriniz başarıyla güncellendi.', 'success');
    } catch (error) {
      console.error('Error updating regional profile:', error);
      if (showToast) showToast('Profil güncellenirken bir hata oluştu.', 'error');
    }
  };

  // --- REUSABLE LOADING SKELETON ---
  const renderLoadingState = () => {
    const pct =
      loadProgress.total > 0 ? Math.round((loadProgress.loaded / loadProgress.total) * 100) : 15;
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span className="flex items-center gap-2">
              <RefreshCw size={15} className="animate-spin text-slate-900" />
              <span>Kurumların canlı veritabanı kayıtları okunuyor...</span>
            </span>
            <span className="font-mono tabular-nums text-slate-500">
              {loadProgress.loaded} / {loadProgress.total} okul (%{pct})
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(8, pct)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 animate-pulse">
              <div className="h-3 w-24 bg-slate-100 rounded" />
              <div className="h-8 w-20 bg-slate-200 rounded" />
              <div className="h-3 w-32 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  };

  // --- SIDEBAR NAVIGATION ---
  const renderSidebar = () => {
    const navGroups: {
      heading?: string;
      items: {
        id: RegionalTab;
        label: string;
        subtitle: string;
        icon: React.ReactNode;
        activeClass: string;
        iconColor: string;
      }[];
    }[] = [
      {
        items: [
          {
            id: 'dashboard',
            label: 'Makro Yönetici Özeti',
            subtitle: 'Canlı Kurum Ağacı & Özet',
            icon: <BarChart3 size={18} />,
            activeClass: 'bg-slate-900 text-white',
            iconColor: 'text-slate-500',
          },
          {
            id: 'comparison',
            label: 'Kurum Kıyaslama Matrisi',
            subtitle: 'Tüm Alanlarda Sıralama',
            icon: <Trophy size={18} />,
            activeClass: 'bg-slate-900 text-white',
            iconColor: 'text-slate-500',
          },
          {
            id: 'egm',
            label: 'Eğitim Gelişim Merkezi',
            subtitle: isProvincial
              ? 'İl Gelişim & Bakanlık Raporu'
              : '8 Sekmeli İlçe Merkezi · 5 Yıllık Dosya',
            icon: <Layers size={18} />,
            activeClass: 'bg-indigo-700 text-white',
            iconColor: 'text-indigo-600',
          },
          {
            id: 'okds',
            label: 'ARİF-OKDS Değerlendirme',
            subtitle: 'İlçe Komisyonu · 400+60 Puan',
            icon: <ClipboardCheck size={18} />,
            activeClass: 'bg-blue-700 text-white',
            iconColor: 'text-blue-600',
          },
        ],
      },
      {
        heading: 'Akademik & Modül Raporları',
        items: [
          {
            id: 'pusula',
            label: 'LGS & Deneme Başarı',
            subtitle: 'PUSULA · Puan, Branş Netleri',
            icon: <Compass size={18} />,
            activeClass: 'bg-purple-600 text-white',
            iconColor: 'text-purple-600',
          },
          {
            id: 'written_exams',
            label: 'Yazılı Kazanım Analizi',
            subtitle: 'Sınav Ort. & Eksik Kazanımlar',
            icon: <ClipboardCheck size={18} />,
            activeClass: 'bg-indigo-600 text-white',
            iconColor: 'text-indigo-600',
          },
          {
            id: 'alim',
            label: 'Okuryazarlık & BEP',
            subtitle: 'ALİM · Makale, Edebiyat, MİT',
            icon: <GraduationCap size={18} />,
            activeClass: 'bg-emerald-600 text-white',
            iconColor: 'text-emerald-600',
          },
          {
            id: 'arif',
            label: 'Değerler & Performans',
            subtitle: 'ARİF · Erdem, Ödev, Öğrt.',
            icon: <BookOpen size={18} />,
            activeClass: 'bg-blue-600 text-white',
            iconColor: 'text-blue-600',
          },
          {
            id: 'rahle',
            label: 'Hafızlık Merkezi',
            subtitle: 'RAHLE · Cüz, Dönüş, İcazet',
            icon: <RahleIcon size={18} />,
            activeClass: 'bg-amber-600 text-white',
            iconColor: 'text-amber-600',
          },
          {
            id: 'risk_map',
            label: 'Devam, Davranış & Rehb.',
            subtitle: 'Devamsızlık, Kartlar & Anket',
            icon: <AlertTriangle size={18} />,
            activeClass: 'bg-rose-600 text-white',
            iconColor: 'text-rose-600',
          },
        ],
      },
      {
        heading: 'Yönetim & Hesap',
        items: [
          {
            id: 'users',
            label: 'Kullanıcılar',
            subtitle: 'Yetkili Hesap Yönetimi',
            icon: <Users size={18} />,
            activeClass: 'bg-slate-900 text-white',
            iconColor: 'text-slate-600',
          },
          {
            id: 'profile',
            label: 'Profilim',
            subtitle: 'Bilgiler & Şifre Güncelle',
            icon: <User size={18} />,
            activeClass: 'bg-slate-900 text-white',
            iconColor: 'text-slate-600',
          },
        ],
      },
    ];

    const renderSidebarInner = (isMobileDrawer: boolean) => (
      <>
        <div className="p-5 border-b border-slate-100 flex items-center gap-3.5">
          <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0">
            <Shield size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
              {roleLabel}
            </div>
            <h2 className="font-black text-slate-900 text-sm leading-snug truncate" title={orgTitle}>
              {orgTitle}
            </h2>
          </div>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Menüyü Kapat"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {isProvincial && (
          <div className="px-4 pt-3.5 pb-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 px-1">
              Bölge / İlçe Kapsamı
            </label>
            <select
              value={selectedDistrictId || ''}
              onChange={(e) => {
                handleSelectDistrict(e.target.value || null);
                if (isMobileDrawer) setMobileSidebarOpen(false);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-slate-900 focus:bg-white transition-colors cursor-pointer"
            >
              <option value="">Tüm İlçeler & Merkez ({allAuthoritySchools.length} Okul)</option>
              <option value="__merkez__">Merkez Okullar</option>
              {myDistricts.map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
          {navGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {group.heading && (
                <div className="px-2.5 pb-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    {group.heading}
                  </span>
                </div>
              )}
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (isMobileDrawer) setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isActive ? item.activeClass : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`shrink-0 ${isActive ? 'text-white' : item.iconColor}`}>{item.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className={`text-[10px] truncate ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-slate-100 bg-slate-50/70 space-y-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              if (isMobileDrawer) setMobileSidebarOpen(false);
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">{currentUser?.name}</div>
              <div className="text-[10px] text-slate-500 truncate">
                {currentUser?.title || (isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi')}
              </div>
            </div>
            <span className="text-[10px] font-bold text-slate-500 shrink-0 ml-2">Profil</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (isMobileDrawer) setMobileSidebarOpen(false);
              setCurrentUser(null);
            }}
            className="w-full flex items-center justify-center gap-2 text-xs font-bold text-slate-600 hover:text-rose-600 transition-colors bg-white py-2 rounded-xl border border-slate-200 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut size={15} /> Güvenli Çıkış
          </button>
        </div>
      </>
    );

    return (
      <>
        <aside className="hidden lg:flex w-72 bg-white h-screen fixed left-0 top-0 border-r border-slate-200 flex-col z-30 print:hidden">
          {renderSidebarInner(false)}
        </aside>

        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex print:hidden" role="dialog" aria-modal="true" aria-label="Gezinme Menüsü">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 shadow-2xl flex flex-col animate-in slide-in-from-left duration-200">
              {renderSidebarInner(true)}
            </aside>
          </div>
        )}
      </>
    );
  };

  // --- TOP CONTEXT BAR ---
  const renderTopContextBar = () => {
    const isAccountTab =
      activeTab === 'users' || activeTab === 'profile' || activeTab === 'okds' || activeTab === 'egm';
    return (
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 print:hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Menüyü Aç"
              className="inline-flex lg:hidden items-center justify-center w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
            >
              <Menu size={18} />
            </button>
            {!isAccountTab ? (
              <>
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Okul, ilçe veya müdür ara..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-slate-900 transition-colors"
                  />
                </div>
                {isProvincial && (
                  <select
                    aria-label="İlçe Filtresi"
                    value={selectedDistrictId || ''}
                    onChange={(e) => handleSelectDistrict(e.target.value || null)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <option value="">Tüm İlçeler</option>
                    <option value="__merkez__">Merkez Okullar</option>
                    {myDistricts.map((d: any) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Okul Türü / Kademe Filtresi"
                  value={selectedSchoolLevel}
                  onChange={(e) => setSelectedSchoolLevel(e.target.value as SchoolLevelKey)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold outline-none transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedSchoolLevel !== 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white focus:bg-white focus:border-slate-900'
                  }`}
                >
                  {SCHOOL_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key} className="bg-white text-slate-800">
                      {opt.label}
                      {schoolLevelCounts[opt.key] > 0 ? ` (${schoolLevelCounts[opt.key]})` : ''}
                    </option>
                  ))}
                </select>
                <div ref={schoolFilterRef} className="relative shrink-0">
                  <button
                    type="button"
                    aria-label="Okul Adı Filtresi"
                    aria-expanded={isSchoolFilterOpen}
                    onClick={() => {
                      setIsSchoolFilterOpen((prev) => {
                        if (prev) setSchoolFilterSearch('');
                        return !prev;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedSchoolIds.length > 0
                        ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <Building2
                      size={13}
                      className={selectedSchoolIds.length > 0 ? 'text-slate-300 shrink-0' : 'text-slate-400 shrink-0'}
                    />
                    <span className="max-w-[170px] truncate">
                      {selectedSchoolIds.length === 0
                        ? `Tüm Okullar (${availableSchoolFilterOptions.length})`
                        : selectedSchoolIds.length === 1
                        ? selectedSchoolFilterNames[0]
                        : `${selectedSchoolIds.length} Okul Seçili`}
                    </span>
                    <ChevronDown
                      size={13}
                      className={`shrink-0 transition-transform ${isSchoolFilterOpen ? 'rotate-180' : ''} ${
                        selectedSchoolIds.length > 0 ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    />
                  </button>

                  {isSchoolFilterOpen && (
                    <div className="absolute left-0 top-full mt-1.5 z-40 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
                      <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-600">
                          {selectedSchoolIds.length > 0
                            ? `${selectedSchoolIds.length} / ${availableSchoolFilterOptions.length} okul seçili`
                            : `Okul Seçimi (${availableSchoolFilterOptions.length})`}
                        </span>
                        <div className="flex items-center gap-2">
                          {filteredSchoolDropdownOptions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const visibleIds = filteredSchoolDropdownOptions.map((o) => o.id);
                                const allVisibleSelected = visibleIds.every((id) => selectedSchoolIdSet.has(id));
                                if (allVisibleSelected) {
                                  const visibleSet = new Set(visibleIds);
                                  setSelectedSchoolIds((prev) => prev.filter((id) => !visibleSet.has(id)));
                                } else {
                                  setSelectedSchoolIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                                }
                              }}
                              className="text-[11px] font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
                            >
                              {filteredSchoolDropdownOptions.every((o) => selectedSchoolIdSet.has(o.id))
                                ? 'Seçimi Kaldır'
                                : schoolFilterSearch.trim()
                                ? 'Görünenleri Seç'
                                : 'Tümünü Seç'}
                            </button>
                          )}
                          {selectedSchoolIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedSchoolIds([])}
                              className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                            >
                              Temizle
                            </button>
                          )}
                        </div>
                      </div>

                      {availableSchoolFilterOptions.length > 5 && (
                        <div className="p-2 border-b border-slate-100">
                          <div className="relative">
                            <Search
                              size={13}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              type="text"
                              value={schoolFilterSearch}
                              onChange={(e) => setSchoolFilterSearch(e.target.value)}
                              placeholder="Okul adı ara..."
                              className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-slate-900"
                            />
                            {schoolFilterSearch && (
                              <button
                                type="button"
                                onClick={() => setSchoolFilterSearch('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                aria-label="Aramayı temizle"
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                        {filteredSchoolDropdownOptions.length === 0 ? (
                          <div className="px-4 py-6 text-center text-xs text-slate-400">
                            Eşleşen okul bulunamadı.
                          </div>
                        ) : (
                          filteredSchoolDropdownOptions.map((opt) => {
                            const checked = selectedSchoolIdSet.has(opt.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => toggleSchoolFilterId(opt.id)}
                                className={`w-full px-3 py-2.5 flex items-start gap-2.5 text-left transition-colors cursor-pointer ${
                                  checked ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                                }`}
                              >
                                <span
                                  className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                    checked
                                      ? 'bg-slate-900 border-slate-900 text-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {checked && <Check size={11} strokeWidth={3} />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold text-slate-800 truncate">{opt.name}</div>
                                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        opt.hasAnyData ? 'bg-emerald-500' : 'bg-slate-300'
                                      }`}
                                      title={opt.hasAnyData ? 'Veri girişi mevcut' : 'Henüz veri girişi yok'}
                                    />
                                    {opt.levelLabel && <span className="truncate">{opt.levelLabel}</span>}
                                    {isProvincial && opt.districtName && (
                                      <>
                                        <span className="text-slate-300">·</span>
                                        <span className="truncate">{opt.districtName}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>

                      <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-slate-500">
                          {selectedSchoolIds.length === 0
                            ? 'Tüm kurumlar gösteriliyor'
                            : `${selectedSchoolIds.length} kurum filtrelendi`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSchoolFilterOpen(false);
                            setSchoolFilterSearch('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          Tamam
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="relative inline-flex items-center shrink-0">
                  <Calendar
                    size={13}
                    className={`pointer-events-none absolute left-3 ${
                      selectedPeriod !== 'full_year' ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  />
                  <select
                    aria-label="Tarih / Dönem Seçici"
                    value={selectedPeriod}
                    onChange={(e) => setSelectedPeriod(e.target.value as RegionalPeriodKey)}
                    className={`pl-8 pr-3 py-2 rounded-xl border text-xs font-bold outline-none transition-colors cursor-pointer whitespace-nowrap ${
                      selectedPeriod !== 'full_year'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white focus:bg-white focus:border-slate-900'
                    }`}
                  >
                    {REGIONAL_PERIOD_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key} className="bg-white text-slate-800">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyWithData((v) => {
                      const next = !v;
                      if (next) setOnlyPassiveSchools(false);
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    onlyWithData
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Filter size={13} />
                  <span>Sadece Verisi Olanlar</span>
                </button>
                {selectedDistrictLabel && (
                  <button
                    type="button"
                    onClick={() => handleSelectDistrict(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-900 bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Tüm ilçelere dön"
                  >
                    <span>İlçe: {selectedDistrictLabel}</span>
                    <span className="text-slate-300 font-normal">· Tüm İlçeler</span>
                    <X size={12} />
                  </button>
                )}
                {selectedSchoolLevelLabel && (
                  <button
                    type="button"
                    onClick={() => setSelectedSchoolLevel('all')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{selectedSchoolLevelLabel}</span>
                    <X size={12} />
                  </button>
                )}
                {selectedSchoolIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSchoolIds([])}
                    title={selectedSchoolFilterNames.join(', ')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Building2 size={12} className="text-slate-500 shrink-0" />
                    <span className="max-w-[180px] truncate">
                      {selectedSchoolFilterNames.length === 1
                        ? selectedSchoolFilterNames[0]
                        : `${selectedSchoolFilterNames.length} Okul`}
                    </span>
                    <X size={12} />
                  </button>
                )}
                {onlyPassiveSchools && (
                  <button
                    type="button"
                    onClick={() => setOnlyPassiveSchools(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Clock size={13} />
                    <span>Pasif Filtre ({passiveThresholdDays}g)</span>
                    <X size={12} />
                  </button>
                )}
              </>
            ) : (
              <div className="text-xs font-bold text-slate-500">
                {roleLabel} · {orgTitle}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {lastSyncedAt && !isAccountTab && (
              <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400 mr-1">
                <Database size={12} />
                <span>
                  {lastSyncedAt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
            )}
            {!isAccountTab && (
              <>
                <button
                  type="button"
                  onClick={() => setShowBenchmarkModal(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    hasCustomBenchmarks
                      ? 'border-slate-900 bg-slate-900/5 text-slate-900 hover:bg-slate-900/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                  title="İl / İlçe KPI hedef eşiklerini düzenle"
                >
                  <SlidersHorizontal size={13} />
                  <span>Hedef Ayarları</span>
                  {hasCustomBenchmarks && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={isLoadingData}
                  onClick={() => loadRealRegionalData(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw size={13} className={isLoadingData ? 'animate-spin' : ''} />
                  <span>Yenile</span>
                </button>
                <ExcelExportButton
                  onClick={handleExportRegionalExcel}
                  loading={isExportingExcel}
                  disabled={isLoadingData || isExportingPdf || filteredMetrics.length === 0}
                  label="Excel İndir"
                  loadingLabel="Excel Hazırlanıyor..."
                  title="Çok sekmeli resmi Excel (.xlsx) raporu indir"
                  iconSize={13}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                />
                <PdfExportButton
                  onClick={handleExportRegionalPdf}
                  loading={isExportingPdf}
                  disabled={isLoadingData || isExportingExcel || filteredMetrics.length === 0}
                  label="PDF İndir"
                  loadingLabel="PDF Hazırlanıyor..."
                  title="Valilik / Kaymakamlık toplantıları için resmi A4 brifing PDF indir"
                  iconSize={13}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                />
              </>
            )}
          </div>
        </div>
      </header>
    );
  };

  // --- HELPER: STANDARDIZED NO-DATA BADGE ---
  const renderNoDataBadge = (label = 'Veri Girişi Yok') => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold whitespace-nowrap">
      {label}
    </span>
  );

  // --- HELPER: REAL DATA MODULE STRIP ---
  const renderSchoolDataDots = (m: SchoolRealMetrics) => {
    const items: { label: string; has: boolean; cls: string }[] = [
      { label: 'PUSULA', has: m.pusula.hasData, cls: 'text-purple-700 bg-purple-50 border-purple-200' },
      { label: 'Yazılı', has: m.writtenExams.hasData, cls: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
      { label: 'ALİM', has: m.alim.hasData, cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
      { label: 'ARİF', has: m.arif.hasData, cls: 'text-blue-700 bg-blue-50 border-blue-200' },
      { label: 'RAHLE', has: m.rahle.hasData, cls: 'text-amber-700 bg-amber-50 border-amber-200' },
    ];
    const activeOnes = items.filter((x) => x.has);
    if (activeOnes.length === 0) {
      return renderNoDataBadge();
    }
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {activeOnes.map((it) => (
          <span
            key={it.label}
            className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${it.cls}`}
          >
            {it.label}
          </span>
        ))}
      </div>
    );
  };

  // --- HELPER: DATA COMPLETENESS CELL ---
  const renderCompletenessCell = (m: SchoolRealMetrics) => {
    const rate = m.dataCompletenessRate;
    const barColor =
      rate >= 75 ? 'bg-emerald-500' : rate >= 40 ? 'bg-amber-500' : rate > 0 ? 'bg-slate-400' : 'bg-slate-200';
    const textColor =
      rate >= 75 ? 'text-emerald-700' : rate >= 40 ? 'text-amber-700' : rate > 0 ? 'text-slate-700' : 'text-slate-400';

    return (
      <div className="inline-flex flex-col items-end gap-1 min-w-[74px]">
        <div className="flex items-baseline gap-1 font-mono tabular-nums">
          <span className={`font-black text-xs ${textColor}`}>%{rate}</span>
          <span className="text-[10px] text-slate-400">
            ({m.activeProjectsWithDataCount}/{m.activeProjectsTotalCount})
          </span>
        </div>
        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, rate)}%` }} />
        </div>
      </div>
    );
  };

  // --- HELPER: LAST DATA ENTRY DATE CELL ---
  const renderLastEntryCell = (m: SchoolRealMetrics) => {
    if (!m.lastDataEntryAt) {
      return renderNoDataBadge();
    }
    const days = m.daysSinceLastEntry;
    const dateOnly = formatLastDataEntryDateOnly(m.lastDataEntryAt);
    const subLabel =
      days === null ? '' : days <= 0 ? 'Bugün' : days === 1 ? 'Dün' : `${days} gün önce`;
    const subColor =
      days !== null && days >= 30
        ? 'text-rose-600'
        : days !== null && days >= 15
        ? 'text-amber-600'
        : 'text-slate-400';

    return (
      <div className="inline-flex flex-col items-end font-mono tabular-nums">
        <span className="text-[11px] font-bold text-slate-700">{dateOnly}</span>
        {subLabel && <span className={`text-[10px] font-sans font-semibold ${subColor}`}>{subLabel}</span>}
      </div>
    );
  };

  // --- HELPER: KPI BENCHMARK CELL HIGHLIGHT CHIP ---
  const renderBenchmarkChip = (
    text: string,
    status: BenchmarkStatus,
    tooltip?: string,
    belowTone: 'amber' | 'rose' = 'amber'
  ) => {
    if (status === 'above') {
      return (
        <span
          title={tooltip}
          className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono tabular-nums font-bold"
        >
          {text}
        </span>
      );
    }
    if (status === 'below') {
      const toneClass =
        belowTone === 'rose'
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-amber-50 text-amber-800 border-amber-200';
      return (
        <span
          title={tooltip}
          className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono tabular-nums font-bold ${toneClass}`}
        >
          {text}
        </span>
      );
    }
    return <span className="font-mono tabular-nums text-slate-700">{text}</span>;
  };

  // --- HELPER: "SADECE HEDEF ALTI OKULLAR" QUICK FILTER TOGGLE ---
  const renderBelowTargetToggle = (belowCount: number) => (
    <button
      type="button"
      onClick={() => setOnlyBelowBenchmark((v) => !v)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
        onlyBelowBenchmark
          ? 'bg-amber-50 text-amber-900 border-amber-300 ring-1 ring-amber-200'
          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
      }`}
      title="Aktif KPI hedef eşiklerinin altında kalan okulları hızlıca filtrele"
    >
      <Target size={13} className={onlyBelowBenchmark ? 'text-amber-700' : 'text-slate-400'} />
      <span>Sadece Hedef Altı Okullar</span>
      <span
        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-black ${
          onlyBelowBenchmark
            ? 'bg-amber-200/80 text-amber-950'
            : belowCount > 0
            ? 'bg-rose-50 text-rose-700 border border-rose-200'
            : 'bg-slate-100 text-slate-500'
        }`}
      >
        {belowCount}
      </span>
    </button>
  );

  // --- HELPER: AUTOMATIC EXECUTIVE BRIEF STRIP (DASHBOARD TOP) ---
  const renderExecutiveBriefStrip = () => (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <ClipboardCheck size={14} />
          </div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Otomatik Yönetici Özeti
            </h2>
            <InfoTooltip
              text="Bağlı okulların canlı verileri ve aktif hedef eşiklerinden otomatik derlenen günlük karar-destek özetidir."
              align="left"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowBenchmarkModal(true)}
          className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
          title="Hedef eşiklerini değiştir"
        >
          <span>
            Hedefler: Ödev ≥%{benchmarks.homeworkRate} · Okuma ≥{benchmarks.hizliOkumaWpm} WPM · BEP ≥%
            {benchmarks.bepCompletionRate} · Devamsızlık ≤%{benchmarks.absenteeismMaxRate}
          </span>
          <SlidersHorizontal size={12} className="shrink-0" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        {/* 1. Top 3 Performing Schools */}
        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
              <Trophy size={12} />
              Öne Çıkan İlk 3 Okul
            </span>
          </div>
          {executiveBrief.topSchools.length > 0 ? (
            <div className="space-y-1.5">
              {executiveBrief.topSchools.map((sch, idx) => (
                <button
                  key={sch.schoolId}
                  type="button"
                  onClick={() => handleOpenSchoolCard(sch.schoolId)}
                  className="w-full flex items-center justify-between gap-2 text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      <span className="font-mono text-slate-400 mr-1">{idx + 1}.</span>
                      {sch.schoolName}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{sch.highlight}</div>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                    {sch.compositeScore.toFixed(0)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="pt-1">
              {renderNoDataBadge()}
              <p className="text-[11px] text-slate-400 mt-1">
                Sıralama için en az bir okulda gerçek veri girişi bekleniyor.
              </p>
            </div>
          )}
        </div>

        {/* 2. Critical Support Schools & Top Risk Reason */}
        <button
          type="button"
          onClick={() => setActiveTab('risk_map')}
          className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle size={12} />
              Kritik Destek Gerektiren
            </span>
            <ArrowUpRight size={13} className="text-slate-300" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-2xl font-black font-mono tabular-nums ${
                  executiveBrief.criticalSupportCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {executiveBrief.criticalSupportCount}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                / {filteredMetrics.length} okul
              </span>
            </div>
            <div className="text-[11px] text-slate-600 mt-1.5 leading-snug">
              <span className="font-semibold text-slate-400">En sık risk: </span>
              <strong className="text-slate-800">{executiveBrief.topRiskReason}</strong>
              {executiveBrief.topRiskReasonCount > 0 && (
                <span className="font-mono text-slate-400"> ({executiveBrief.topRiskReasonCount} okul)</span>
              )}
            </div>
          </div>
        </button>

        {/* 3. Passive in Last 15 Days (Click scrolls to list & filters) */}
        <button
          type="button"
          onClick={handleJumpToPassive15}
          className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
              <Clock size={12} />
              Son 15 Günde Veri Girişi Yok
            </span>
            <ChevronDown size={13} className="text-slate-400" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-2xl font-black font-mono tabular-nums ${
                  executiveBrief.passive15Count > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {executiveBrief.passive15Count}
              </span>
              <span className="text-xs font-semibold text-slate-500">okul</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5 leading-snug">
              {executiveBrief.passive15Count > 0
                ? 'Pasif kurumları listelemek ve incelemek için tıklayın.'
                : 'Tüm okullarda son 15 gün içinde aktif kayıt mevcut.'}
            </div>
          </div>
        </button>

        {/* 4. Benchmark Compliance Quick Jump */}
        <button
          type="button"
          onClick={() => {
            setOnlyBelowBenchmark(true);
            setActiveTab('comparison');
          }}
          className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <Target size={12} />
              Hedef Eşiği Altı Okul
            </span>
            <ArrowUpRight size={13} className="text-slate-300" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-2xl font-black font-mono tabular-nums ${
                  executiveBrief.belowBenchmarkSchoolCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {executiveBrief.belowBenchmarkSchoolCount}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                / {executiveBrief.evaluatedBenchmarkSchoolCount} değerlendirilen
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5 leading-snug">
              {executiveBrief.belowBenchmarkSchoolCount > 0
                ? 'Hedef altı okulları kıyaslama matrisinde filtrelemek için tıklayın.'
                : executiveBrief.evaluatedBenchmarkSchoolCount > 0
                ? 'Değerlendirilen tüm okullar aktif eşiklerin üzerinde.'
                : 'Eşik değerlendirmesi için ödev, okuma, BEP veya devam verisi bekleniyor.'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  // --- HELPER: COMPACT PASSIVE / AWAITING DATA ENTRY SCHOOLS CARD & FILTER ---
  const renderPassiveSchoolsCard = () => {
    const passiveCount = passiveSchoolsList.length;
    const totalCount = filteredMetrics.length;
    const hasPassive = passiveCount > 0;

    return (
      <div
        ref={passiveSectionRef}
        className={`bg-white rounded-2xl border overflow-hidden scroll-mt-24 ${
          onlyPassiveSchools
            ? 'border-amber-300 ring-1 ring-amber-200'
            : hasPassive
            ? 'border-slate-200'
            : 'border-emerald-200'
        }`}
      >
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                hasPassive ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              <Clock size={15} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xs font-black text-slate-900">
                  Pasif / Veri Girişi Beklenen Okullar
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-black border ${
                    hasPassive
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {passiveCount} / {totalCount} okul
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Son {passiveThresholdDays} günde gerçek modül kaydı güncellenmeyen veya hiç veri girişi bulunmayan kurumlar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5">
              {([15, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setPassiveThresholdDays(days)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    passiveThresholdDays === days
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Son {days} Gün
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!hasPassive && !onlyPassiveSchools}
              onClick={() => {
                setOnlyPassiveSchools((prev) => {
                  const next = !prev;
                  if (next) setOnlyWithData(false);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors disabled:opacity-45 cursor-pointer ${
                onlyPassiveSchools
                  ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-600'
                  : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
              }`}
            >
              <Filter size={12} />
              <span>{onlyPassiveSchools ? 'Tüm Okulları Göster' : 'Pasif Okulları Filtrele'}</span>
            </button>
          </div>
        </div>

        {hasPassive ? (
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {passiveSchoolsList.slice(0, 6).map((m) => (
                <button
                  key={m.schoolId}
                  type="button"
                  onClick={() => handleOpenSchoolCard(m.schoolId)}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50/70 hover:bg-slate-100/80 border border-slate-200/80 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{m.schoolName}</div>
                    <div className="text-[10px] text-slate-500 truncate mt-0.5">
                      {m.districtName} · Doluluk %{m.dataCompletenessRate}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {m.lastDataEntryAt ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-mono font-bold">
                        {m.daysSinceLastEntry}g önce
                      </span>
                    ) : (
                      renderNoDataBadge()
                    )}
                  </div>
                </button>
              ))}
            </div>
            {passiveCount > 6 && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Toplam <strong className="text-slate-800">{passiveCount}</strong> pasif okuldan ilk 6 kurum gösteriliyor.
                </span>
                {!onlyPassiveSchools && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyWithData(false);
                      setOnlyPassiveSchools(true);
                    }}
                    className="font-bold text-slate-900 hover:underline cursor-pointer"
                  >
                    Tamamını tabloda listele →
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="px-5 py-3 text-xs text-emerald-700 font-semibold flex items-center gap-2">
            <CheckCircle2 size={14} className="shrink-0" />
            <span>
              Seçili kapsamdaki tüm okullarda son {passiveThresholdDays} gün içinde aktif veri girişi kaydı bulunmaktadır.
            </span>
          </div>
        )}
      </div>
    );
  };

  // --- HELPER: PROVINCIAL DISTRICT SCORECARD (İLÇE KARNESİ) ---
  const renderDistrictScorecard = () => {
    if (!isProvincial || districtSummaries.length === 0) return null;

    return (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-black text-slate-900">
                İlçe Karnesi — Yan Yana İlçe Kıyaslaması
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-mono tabular-nums font-bold">
                {districtSummaries.length} İlçe / Bölge
              </span>
              {selectedSchoolLevelLabel && (
                <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold">
                  {selectedSchoolLevelLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Herhangi bir ilçeye tıklayarak üstteki ilçe filtresini o ilçeye sabitleyebilir veya okulları genişletebilirsiniz.
            </p>
          </div>
          {selectedDistrictId && (
            <button
              type="button"
              onClick={() => handleSelectDistrict(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Tüm İlçelere Dön</span>
              <X size={12} />
            </button>
          )}
        </div>

        <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">İlçe / Bölge</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Okul</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Aktif Veri Oranı</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Öğr. / Öğrt.</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-blue-700 whitespace-nowrap">ARİF Ort.</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-emerald-700 whitespace-nowrap">ALİM Ort.</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-purple-700 whitespace-nowrap">PUSULA Ort.</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-amber-700 whitespace-nowrap">RAHLE Ort.</th>
                <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {districtSummaries.map((dist) => {
                const isPinned = selectedDistrictId === dist.id;
                const isExpanded = expandedDistrictId === dist.id;
                const barColor =
                  dist.activeDataSchoolRate >= 75
                    ? 'bg-emerald-500'
                    : dist.activeDataSchoolRate >= 40
                    ? 'bg-amber-500'
                    : 'bg-slate-300';

                return (
                  <React.Fragment key={dist.id}>
                    <tr
                      onClick={() => handleSelectDistrict(isPinned ? null : dist.id)}
                      className={`group transition-colors cursor-pointer ${
                        isPinned ? 'bg-slate-100' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <td
                        className={`sticky left-0 z-[5] px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors ${
                          isPinned ? 'bg-slate-100' : 'bg-white group-hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedDistrictId(isExpanded ? null : dist.id);
                            }}
                            title="Bağlı okulları göster / gizle"
                            className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0 cursor-pointer"
                          >
                            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900">{dist.name}</span>
                              {isPinned && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9px] font-bold uppercase">
                                  Seçili
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                              Doluluk ort. %{dist.avgDataCompletenessRate} · {dist.passive15DaysCount} pasif (15g)
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-slate-900">
                        {dist.schools.length}
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <div className="inline-flex flex-col items-end gap-1 min-w-[78px]">
                          <div className="flex items-baseline gap-1 font-mono tabular-nums">
                            <span className="font-black text-slate-900">%{dist.activeDataSchoolRate}</span>
                            <span className="text-[10px] text-slate-400">
                              ({dist.schoolsWithData}/{dist.schools.length})
                            </span>
                          </div>
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${Math.min(100, dist.activeDataSchoolRate)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        <strong className="text-slate-900">{dist.studentCount.toLocaleString('tr-TR')}</strong> /{' '}
                        {dist.teacherCount}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {dist.arifDataSchools > 0 ? (
                          <div>
                            <div className="font-bold text-blue-700">
                              {dist.avgArifHomeworkRate > 0 ? `%${dist.avgArifHomeworkRate}` : `${dist.totalArifErdemActivities} Erdem`}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {dist.totalArifErdemActivities} faal · {dist.arifDataSchools} okul
                            </div>
                          </div>
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {dist.alimDataSchools > 0 ? (
                          <div>
                            <div className="font-bold text-emerald-700">
                              {dist.totalMakaleSubmissions > 0
                                ? `%${dist.avgAlimMakalePassRate}`
                                : `${dist.totalAlimKelimelikCorrect.toLocaleString('tr-TR')} Kel.`}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {dist.totalMakaleSubmissions} mak. · {dist.alimDataSchools} okul
                            </div>
                          </div>
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {dist.lgsSchoolCount > 0 ? (
                          <div>
                            <div className="font-bold text-purple-700">{dist.avgLgsScore.toFixed(1)}</div>
                            <div className="text-[10px] text-slate-400">
                              {dist.avgLgsNet.toFixed(1)} net · {dist.lgsSchoolCount} okul
                            </div>
                          </div>
                        ) : dist.writtenSchoolCount > 0 ? (
                          <div>
                            <div className="font-bold text-indigo-700">{dist.avgWrittenScore.toFixed(1)} Yz.</div>
                            <div className="text-[10px] text-slate-400">{dist.writtenSchoolCount} okul</div>
                          </div>
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {dist.rahleDataSchools > 0 ? (
                          <div>
                            <div className="font-bold text-amber-700">
                              {dist.avgCompletedJuz > 0 ? `${dist.avgCompletedJuz} Cüz` : `${dist.totalHafizCandidates} Aday`}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {dist.totalRahleLessons} ders · {dist.rahleDataSchools} okul
                            </div>
                          </div>
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                            isPinned ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {isPinned ? 'Filtreyi Kaldır' : 'İlçeyi Filtrele'}
                          <ChevronRight size={13} />
                        </span>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan={9} className="bg-slate-50/70 px-6 py-3 border-t border-slate-100">
                          <div className="space-y-2">
                            {dist.schools.map((sch) => (
                              <div
                                key={sch.schoolId}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenSchoolCard(sch.schoolId);
                                }}
                                className="bg-white rounded-xl border border-slate-200 hover:border-slate-400 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900">
                                    {sch.schoolName}{' '}
                                    <span className="font-normal text-slate-400">· {sch.schoolLevelLabel}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                    {sch.studentCount} öğr · {sch.teacherCount} öğrt · Doluluk %{sch.dataCompletenessRate} · Son Veri:{' '}
                                    {formatLastDataEntryDateOnly(sch.lastDataEntryAt)}
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  {renderSchoolDataDots(sch)}
                                  <ChevronRight size={14} className="text-slate-400" />
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 1. MAKRO YÖNETİCİ ÖZETİ (DASHBOARD)
  // =========================================================================
  const renderMacroDashboard = () => {
    if (isLoadingData) return renderLoadingState();

    const baseDashboardList = onlyPassiveSchools
      ? filteredMetrics.filter((m) => isSchoolPassive(m, passiveThresholdDays))
      : filteredMetrics;

    const dashboardBelowCount = baseDashboardList.filter(
      (m) => benchmarkEvalMap[m.schoolId]?.isBelowAnyTarget
    ).length;

    const dashboardTargetFiltered = onlyBelowBenchmark
      ? baseDashboardList.filter((m) => benchmarkEvalMap[m.schoolId]?.isBelowAnyTarget)
      : baseDashboardList;

    const orderedSchools = sortSchoolsDataFirst(
      dashboardTargetFiltered,
      (m) => m.hasAnyData,
      (m) => m.dataCompletenessRate * 10000 + m.activeDataModuleCount * 1000 + m.studentCount
    );

    return (
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-500 mb-1">
              {roleLabel} · {currentScopeLabel}
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
              Makro Yönetici Özeti
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Tüm göstergeler bağlı okulların canlı veritabanından hesaplanır; verisi girilen okullar üstte listelenir.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-xs font-mono tabular-nums text-slate-600 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
              Veri Girilen Kurum:{' '}
              <strong className="text-slate-900">
                {macroSummary.schoolsWithDataCount} / {macroSummary.schoolCount}
              </strong>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
              Ort. Veri Doluluk:{' '}
              <strong className="text-slate-900">%{macroSummary.avgDataCompletenessRate}</strong>
            </div>
          </div>
        </div>

        {/* Automatic Executive Brief Strip */}
        {renderExecutiveBriefStrip()}

        {/* 4 Clean Primary KPI Cards with Previous-Period Delta Badges */}
        {(() => {
          const renderKpiDeltaBadge = (delta: MetricDelta, invertPolarity = false) => {
            if (!delta.hasComparison || delta.direction === 'none') {
              return (
                <span
                  title={delta.comparisonLabel}
                  className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold whitespace-nowrap"
                >
                  —
                </span>
              );
            }
            if (delta.direction === 'flat') {
              return (
                <span
                  title={delta.comparisonLabel}
                  className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-mono tabular-nums font-bold whitespace-nowrap"
                >
                  {delta.formatted}
                </span>
              );
            }
            const isPositiveOutcome = invertPolarity ? delta.direction === 'down' : delta.direction === 'up';
            return (
              <span
                title={delta.comparisonLabel}
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-mono tabular-nums font-bold whitespace-nowrap ${
                  isPositiveOutcome
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {delta.formatted}
              </span>
            );
          };

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Kayıtlı Kurum & Nüfus
                  </span>
                  {renderKpiDeltaBadge(kpiDeltas.activeRecords)}
                </div>
                <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1.5">
                  {macroSummary.totalStudents.toLocaleString('tr-TR')}
                </div>
                <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                  {macroSummary.schoolCount} Okul · {macroSummary.totalTeachers} Öğrt · {macroSummary.totalClasses} Şube
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('pusula')}
                className="bg-white rounded-2xl border border-slate-200 hover:border-purple-300 p-5 text-left transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-purple-600 uppercase tracking-wider">LGS Puan Ort.</span>
                  <div className="flex items-center gap-1.5">
                    {renderKpiDeltaBadge(kpiDeltas.lgsScore)}
                    <ArrowUpRight size={14} className="text-slate-300 group-hover:text-purple-600 transition-colors" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1.5">
                  {macroSummary.lgsDataSchools > 0 ? macroSummary.avgLgsScore.toFixed(1) : '0'}
                </div>
                <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                  {macroSummary.lgsDataSchools > 0
                    ? `${macroSummary.avgLgsNet.toFixed(1)} Net · ${macroSummary.lgsDataSchools}/${macroSummary.schoolCount} okul`
                    : 'Veri Girişi Yok'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('written_exams')}
                className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-5 text-left transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Yazılı Puan Ort.</span>
                  <div className="flex items-center gap-1.5">
                    {renderKpiDeltaBadge(kpiDeltas.writtenScore)}
                    <ArrowUpRight size={14} className="text-slate-300 group-hover:text-indigo-600 transition-colors" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1.5">
                  {macroSummary.writtenExamDataSchools > 0 ? macroSummary.avgWrittenScore.toFixed(1) : '0'}
                </div>
                <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                  {macroSummary.writtenExamDataSchools > 0
                    ? `${macroSummary.totalWrittenExams} sınav · %${macroSummary.avgWrittenPassRate} başarı`
                    : 'Veri Girişi Yok'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('risk_map')}
                className="bg-white rounded-2xl border border-slate-200 hover:border-rose-300 p-5 text-left transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">Devam & Davranış</span>
                  <div className="flex items-center gap-1.5">
                    {renderKpiDeltaBadge(kpiDeltas.behaviorAlerts, true)}
                    <ArrowUpRight size={14} className="text-slate-300 group-hover:text-rose-600 transition-colors" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1.5">
                  {macroSummary.totalSurekliDevamsiz}
                </div>
                <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                  Sürekli Devamsız · {macroSummary.totalRedCards} Kırmızı Kart · {macroSummary.totalGuidanceResponses} Anket
                </div>
              </button>
            </div>
          );
        })()}

        {/* Aylık Gelişim (Trend) Bölümü */}
        <RegionalMonthlyTrendSection
          points={monthlyTrends}
          deltas={kpiDeltas}
          scopeLabel={currentScopeLabel}
          periodLabel={selectedPeriodLabel}
        />

        {/* Module Real-Data Strip (6 Report Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              tab: 'pusula' as RegionalTab,
              title: 'LGS & Deneme Başarı (PUSULA)',
              color: 'text-purple-700',
              coverage: `${macroSummary.pusulaDataSchools}/${macroSummary.schoolCount} okulda veri`,
              metrics: [
                { k: 'Deneme Kaydı', v: String(macroSummary.totalExamRecords) },
                { k: 'Koçluk Öğr.', v: String(macroSummary.totalCoachedStudents) },
                { k: 'LGS Ort. Net', v: macroSummary.lgsDataSchools > 0 ? macroSummary.avgLgsNet.toFixed(1) : '—' },
              ],
            },
            {
              tab: 'written_exams' as RegionalTab,
              title: 'Yazılı Kazanım Analizi',
              color: 'text-indigo-700',
              coverage: `${macroSummary.writtenExamDataSchools}/${macroSummary.schoolCount} okulda veri`,
              metrics: [
                { k: 'Analiz Edilen', v: `${macroSummary.totalWrittenExams} yazılı` },
                { k: 'Öğrenci Kaydı', v: String(macroSummary.totalWrittenStudentEntries) },
                { k: 'Dönüt Formu', v: String(macroSummary.totalFeedbackDocs) },
              ],
            },
            {
              tab: 'alim' as RegionalTab,
              title: 'Okuryazarlık & BEP (ALİM)',
              color: 'text-emerald-700',
              coverage: `${macroSummary.alimDataSchools}/${macroSummary.schoolCount} okulda veri`,
              metrics: [
                { k: 'Makale Gönd.', v: String(macroSummary.totalMakaleSubmissions) },
                { k: 'Kelimelik Doğru', v: macroSummary.totalKelimelikCorrect.toLocaleString('tr-TR') },
                { k: 'BEP Öğrenci', v: String(macroSummary.totalBepStudents) },
              ],
            },
            {
              tab: 'arif' as RegionalTab,
              title: 'Değerler & Ödev (ARİF)',
              color: 'text-blue-700',
              coverage: `${macroSummary.arifDataSchools}/${macroSummary.schoolCount} okulda veri`,
              metrics: [
                { k: 'Erdem Faaliyeti', v: String(macroSummary.totalErdemActivities) },
                {
                  k: 'Ödev Oranı',
                  v: macroSummary.homeworkDataSchools > 0 ? `%${macroSummary.avgHomeworkRate}` : '—',
                },
                { k: 'Öğrt. Perf.', v: String(macroSummary.totalTeacherPerfActivities) },
              ],
            },
            {
              tab: 'rahle' as RegionalTab,
              title: 'Hafızlık Merkezi (RAHLE)',
              color: 'text-amber-700',
              coverage: `${macroSummary.rahleDataSchools}/${macroSummary.schoolCount} okulda veri`,
              metrics: [
                { k: 'Hafız Adayı', v: String(macroSummary.totalHafizCandidates) },
                { k: 'Ort. Cüz', v: macroSummary.avgCompletedJuz > 0 ? String(macroSummary.avgCompletedJuz) : '—' },
                { k: 'Verilen Ders', v: String(macroSummary.totalRahleLessons) },
              ],
            },
            {
              tab: 'risk_map' as RegionalTab,
              title: 'Devam, Davranış & Rehberlik',
              color: 'text-rose-700',
              coverage: `${macroSummary.attendanceDataSchools}/${macroSummary.schoolCount} okulda veri`,
              metrics: [
                { k: 'Yeşil Kart (+)', v: String(macroSummary.totalGreenCards) },
                { k: 'Sarı / Kırmızı', v: `${macroSummary.totalYellowCards} / ${macroSummary.totalRedCards}` },
                { k: 'Rehb. Yanıtı', v: String(macroSummary.totalGuidanceResponses) },
              ],
            },
          ].map((card) => (
            <button
              type="button"
              key={card.tab}
              onClick={() => setActiveTab(card.tab)}
              className="bg-white rounded-2xl border border-slate-200 hover:border-slate-300 p-5 text-left transition-colors cursor-pointer space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className={`text-sm font-black ${card.color}`}>{card.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">{card.coverage}</div>
                </div>
                <ChevronRight size={16} className="text-slate-300 shrink-0 mt-0.5" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                {card.metrics.map((mt) => (
                  <div key={mt.k}>
                    <div className="text-[10px] font-bold text-slate-400 truncate">{mt.k}</div>
                    <div className="text-sm font-black text-slate-900 font-mono tabular-nums mt-0.5">{mt.v}</div>
                  </div>
                ))}
              </div>
            </button>
          ))}
        </div>

        {/* Provincial District Scorecard (İlçe Karnesi) */}
        {renderDistrictScorecard()}

        {/* Compact Passive / Awaiting Data Entry Schools Card & Filter */}
        {renderPassiveSchoolsCard()}

        {/* School List Table (Data-First Sorted) */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-black text-slate-900">
                  {onlyPassiveSchools
                    ? `Pasif / Veri Girişi Beklenen Okullar (${orderedSchools.length})`
                    : `Bağlı Okullar (${orderedSchools.length})`}
                </h2>
                {onlyPassiveSchools && (
                  <button
                    type="button"
                    onClick={() => setOnlyPassiveSchools(false)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold hover:bg-amber-100 cursor-pointer"
                  >
                    <span>Son {passiveThresholdDays}g filtresi aktif</span>
                    <X size={11} />
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Canlı okul karnesini açmak için herhangi bir okul satırına tıklayın.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {renderBelowTargetToggle(dashboardBelowCount)}
              {unlinkedSchools.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowLinkSchoolsModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Building2 size={13} />
                  <span>Bağlanmamış Okulları Bağla ({unlinkedSchools.length})</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[210px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul & İlçe</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Öğr. / Öğrt.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Veri Doluluk</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Son Veri Girişi</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 whitespace-nowrap">Aktif Veri Alanları</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">LGS Ort.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Yazılı Ort.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Devamsız / Kart</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Karne</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orderedSchools.map((m) => {
                  const ev = benchmarkEvalMap[m.schoolId];
                  return (
                    <tr
                      key={m.schoolId}
                      onClick={() => handleOpenSchoolCard(m.schoolId)}
                      className={`group bg-white hover:bg-slate-50 transition-colors cursor-pointer ${
                        !m.hasAnyData ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                        <div className="font-bold text-slate-900">{m.schoolName}</div>
                        <div className="text-[11px] text-slate-400">
                          {m.districtName} · {m.schoolLevelLabel}
                          {m.schoolPrincipal ? ` · ${m.schoolPrincipal}` : ''}
                        </div>
                        {ev?.isBelowAnyTarget && (
                          <div className="text-[10px] font-semibold text-amber-700 mt-0.5">
                            Hedef altı: {ev.belowLabels.join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        <span className="font-bold text-slate-900">{m.studentCount}</span> / {m.teacherCount}
                      </td>
                      <td className="px-3 py-3.5 text-right">{renderCompletenessCell(m)}</td>
                      <td className="px-3 py-3.5 text-right">{renderLastEntryCell(m)}</td>
                      <td className="px-3 py-3.5">{renderSchoolDataDots(m)}</td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-purple-700">
                        {m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore.toFixed(1) : renderNoDataBadge()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-indigo-700">
                        {m.writtenExams.examCount > 0 ? m.writtenExams.avgScore.toFixed(1) : renderNoDataBadge()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {m.attendanceAndGuidance.hasData ? (
                          m.attendanceAndGuidance.trackedAttendanceCount > 0 ? (
                            renderBenchmarkChip(
                              `${m.attendanceAndGuidance.surekliDevamsizCount} (%${m.attendanceAndGuidance.absenteeismRate})`,
                              ev?.absenteeism || 'none',
                              `Devamsızlık üst eşiği: %${benchmarks.absenteeismMaxRate}`,
                              'rose'
                            )
                          ) : (
                            <span className="text-slate-700">
                              <strong
                                className={
                                  m.attendanceAndGuidance.surekliDevamsizCount > 0 ? 'text-rose-600' : 'text-slate-700'
                                }
                              >
                                {m.attendanceAndGuidance.surekliDevamsizCount}
                              </strong>{' '}
                              / {m.attendanceAndGuidance.redCardCount}K
                            </span>
                          )
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                          İncele <ChevronRight size={13} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {orderedSchools.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                      Seçili filtreye uygun kurum bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 2. KURUM KIYASLAMA MATRİSİ
  // =========================================================================
  const renderComparisonMatrix = () => {
    if (isLoadingData) return renderLoadingState();

    const comparisonBelowCount = filteredMetrics.filter(
      (m) => benchmarkEvalMap[m.schoolId]?.isBelowAnyTarget
    ).length;

    const comparisonBase = onlyBelowBenchmark
      ? filteredMetrics.filter((m) => benchmarkEvalMap[m.schoolId]?.isBelowAnyTarget)
      : filteredMetrics;

    const sorted = sortSchoolsDataFirst(
      comparisonBase,
      (m) => {
        if (comparisonSort === 'completeness') return m.dataCompletenessRate > 0;
        if (comparisonSort === 'lastEntry') return m.lastDataEntryAt !== null;
        if (comparisonSort === 'lgs') return m.pusula.lgsExamCount > 0;
        if (comparisonSort === 'written') return m.writtenExams.examCount > 0;
        if (comparisonSort === 'alim') return m.alim.hasData;
        if (comparisonSort === 'arif') return m.arif.hasData;
        if (comparisonSort === 'rahle') return m.rahle.hasData;
        if (comparisonSort === 'attendance') return m.attendanceAndGuidance.hasData;
        return m.hasAnyData;
      },
      (m) => {
        if (comparisonSort === 'completeness') return m.dataCompletenessRate * 100 + m.activeDataModuleCount;
        if (comparisonSort === 'lastEntry') return m.lastDataEntryAt ? Date.parse(m.lastDataEntryAt) : 0;
        if (comparisonSort === 'students') return m.studentCount;
        if (comparisonSort === 'lgs') return m.pusula.lgsAvgScore;
        if (comparisonSort === 'written') return m.writtenExams.avgScore;
        if (comparisonSort === 'alim')
          return m.alim.makaleSubmissionCount * 10 + m.alim.kelimelikTotalCorrect;
        if (comparisonSort === 'arif') return m.arif.homeworkRate + m.arif.erdemActivityCount;
        if (comparisonSort === 'rahle') return m.rahle.avgCompletedJuz * 10 + m.rahle.hafizCandidateCount;
        if (comparisonSort === 'attendance')
          return m.attendanceAndGuidance.surekliDevamsizCount * 10 + m.attendanceAndGuidance.redCardCount * 5;
        return m.dataCompletenessRate * 1000 + m.activeDataModuleCount * 100 + m.studentCount;
      }
    );

    const sortOptions: { id: typeof comparisonSort; label: string }[] = [
      { id: 'data', label: 'Veri Kapsamı' },
      { id: 'completeness', label: 'Veri Doluluk %' },
      { id: 'lastEntry', label: 'Son Veri Girişi' },
      { id: 'students', label: 'Öğrenci Sayısı' },
      { id: 'lgs', label: 'LGS Puanı' },
      { id: 'written', label: 'Yazılı Ort.' },
      { id: 'alim', label: 'Okuryazarlık (ALİM)' },
      { id: 'arif', label: 'Değerler (ARİF)' },
      { id: 'rahle', label: 'Hafızlık (RAHLE)' },
      { id: 'attendance', label: 'Devamsızlık & Kart' },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-slate-500 mb-1">Karşılaştırmalı Bölge Analizi</div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Kurum Kıyaslama Matrisi</h1>
            <p className="text-xs text-slate-500 mt-1">
              Seçili kriterde verisi bulunan okullar üstte sıralanır, hedef üstü değerler yeşil, hedef altı değerler kehribar/kırmızı vurgulanır.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {sortOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setComparisonSort(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  comparisonSort === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Provincial District Scorecard (İlçe Karnesi) */}
        {renderDistrictScorecard()}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-black text-slate-900">
                Okul Kıyaslama Tablosu ({sorted.length})
              </h2>
              <span className="text-[11px] font-mono text-slate-400">
                Ödev ≥%{benchmarks.homeworkRate} · Okuma ≥{benchmarks.hizliOkumaWpm} WPM · BEP ≥%
                {benchmarks.bepCompletionRate} · Devamsızlık ≤%{benchmarks.absenteeismMaxRate}
              </span>
            </div>
            {renderBelowTargetToggle(comparisonBelowCount)}
          </div>
          <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-slate-50 px-2 py-3 w-10 min-w-[40px] max-w-[40px] text-center">#</th>
                  <th className="sticky top-0 left-10 z-20 bg-slate-50 px-4 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Öğr.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Doluluk %</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Son Veri</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-purple-700 whitespace-nowrap">LGS Puan</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-indigo-700 whitespace-nowrap">Yazılı Ort.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-emerald-700 whitespace-nowrap">ALİM (WPM / BEP)</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-blue-700 whitespace-nowrap">ARİF Ödev / Erdem</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-amber-700 whitespace-nowrap">RAHLE Cüz</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-rose-700 whitespace-nowrap">Devamsızlık / Kır.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((m, idx) => {
                  const ev = benchmarkEvalMap[m.schoolId];
                  return (
                    <tr
                      key={m.schoolId}
                      onClick={() => handleOpenSchoolCard(m.schoolId)}
                      className={`group bg-white hover:bg-slate-50 transition-colors cursor-pointer ${
                        !m.hasAnyData ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-2 py-3.5 w-10 min-w-[40px] max-w-[40px] text-center font-mono text-slate-400 transition-colors">{idx + 1}</td>
                      <td className="sticky left-10 z-[5] bg-white group-hover:bg-slate-50 px-4 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                        <div className="font-bold text-slate-900">{m.schoolName}</div>
                        <div className="text-[11px] text-slate-400">
                          {m.districtName} · {m.schoolLevelLabel}
                        </div>
                        {ev?.isBelowAnyTarget && (
                          <div className="text-[10px] font-semibold text-amber-700 mt-0.5">
                            {ev.belowLabels.join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-slate-800">
                        {m.studentCount}
                      </td>
                      <td className="px-3 py-3.5 text-right">{renderCompletenessCell(m)}</td>
                      <td className="px-3 py-3.5 text-right">{renderLastEntryCell(m)}</td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-purple-700">
                        {m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore.toFixed(1) : renderNoDataBadge()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-indigo-700">
                        {m.writtenExams.examCount > 0 ? m.writtenExams.avgScore.toFixed(1) : renderNoDataBadge()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {m.alim.hasData ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            {m.alim.hizliOkumaStudentCount > 0 && m.alim.hizliOkumaAvgWpm > 0 ? (
                              renderBenchmarkChip(
                                `${m.alim.hizliOkumaAvgWpm} WPM`,
                                ev?.hizliOkuma || 'none',
                                `Hızlı Okuma hedefi: ≥ ${benchmarks.hizliOkumaWpm} WPM`,
                                'amber'
                              )
                            ) : m.alim.bepTotalGoals > 0 ? (
                              renderBenchmarkChip(
                                `BEP %${m.alim.bepCompletionRate}`,
                                ev?.bep || 'none',
                                `BEP hedefi: ≥ %${benchmarks.bepCompletionRate}`,
                                'amber'
                              )
                            ) : (
                              <span className="text-emerald-700 font-semibold">
                                {m.alim.makaleSubmissionCount} mak. / {m.alim.kelimelikTotalCorrect} kel.
                              </span>
                            )}
                            {m.alim.hizliOkumaStudentCount > 0 && m.alim.bepTotalGoals > 0 && (
                              <span className="text-[10px] text-slate-400">
                                BEP %{m.alim.bepCompletionRate}
                              </span>
                            )}
                          </div>
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {m.arif.hasData ? (
                          <div className="inline-flex flex-col items-end gap-0.5">
                            {m.arif.homeworkTotalRecords > 0 ? (
                              renderBenchmarkChip(
                                `%${m.arif.homeworkRate}`,
                                ev?.homework || 'none',
                                `Ödev hedefi: ≥ %${benchmarks.homeworkRate}`,
                                'amber'
                              )
                            ) : (
                              <span className="text-blue-700 font-semibold">0%</span>
                            )}
                            <span className="text-[10px] text-slate-400">{m.arif.erdemActivityCount} Erdem</span>
                          </div>
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-amber-700 font-semibold">
                        {m.rahle.activeProfileCount > 0 ? `${m.rahle.avgCompletedJuz} Cüz` : renderNoDataBadge()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        {m.attendanceAndGuidance.hasData ? (
                          m.attendanceAndGuidance.trackedAttendanceCount > 0 ? (
                            <div className="inline-flex flex-col items-end gap-0.5">
                              {renderBenchmarkChip(
                                `%${m.attendanceAndGuidance.absenteeismRate}`,
                                ev?.absenteeism || 'none',
                                `Devamsızlık üst eşiği: ≤ %${benchmarks.absenteeismMaxRate}`,
                                'rose'
                              )}
                              <span className="text-[10px] text-slate-400">
                                {m.attendanceAndGuidance.surekliDevamsizCount} dev · {m.attendanceAndGuidance.redCardCount}K
                              </span>
                            </div>
                          ) : (
                            <span className="font-semibold text-rose-600">
                              {m.attendanceAndGuidance.surekliDevamsizCount} / {m.attendanceAndGuidance.redCardCount}
                            </span>
                          )
                        ) : (
                          renderNoDataBadge()
                        )}
                      </td>
                    </tr>
                  );
                })}
                {sorted.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-6 py-12 text-center text-slate-400">
                      Seçili hedef ve arama kriterine uygun okul bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 3. LGS & DENEME SINAVI İL/İLÇE BAŞARI RAPORU (PUSULA)
  // =========================================================================
  const renderPusulaReport = () => {
    if (isLoadingData) return renderLoadingState();

    // Compute per-school row depending on selected exam filter ('all' vs specific examKey)
    const rows = filteredMetrics.map((m) => {
      if (selectedExamKey === 'all') {
        return {
          m,
          hasExam: m.pusula.lgsExamCount > 0,
          participants: m.pusula.studentsWithExamCount,
          examRecords: m.pusula.lgsExamCount,
          avgScore: m.pusula.lgsAvgScore,
          avgNet: m.pusula.lgsAvgTotalNet,
          subs: m.pusula.lgsSubjects,
        };
      }
      const found = m.pusula.examBreakdowns.find((eb) => eb.examKey === selectedExamKey);
      return {
        m,
        hasExam: Boolean(found),
        participants: found?.participantCount || 0,
        examRecords: found?.participantCount || 0,
        avgScore: found?.avgScore || 0,
        avgNet: found?.avgTotalNet || 0,
        subs: found?.subjects || { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 },
      };
    });

    rows.sort((a, b) => {
      if (a.hasExam !== b.hasExam) return a.hasExam ? -1 : 1;
      if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
      if (b.avgNet !== a.avgNet) return b.avgNet - a.avgNet;
      return a.m.schoolName.localeCompare(b.m.schoolName, 'tr');
    });

    const activeRows = rows.filter((r) => r.hasExam);
    const avgOf = (getter: (r: (typeof activeRows)[0]) => number) =>
      activeRows.length > 0
        ? (activeRows.reduce((acc, r) => acc + getter(r), 0) / activeRows.length).toFixed(2)
        : '—';

    const tytAytSchools = filteredMetrics.filter(
      (m) => m.pusula.tytExamCount > 0 || m.pusula.aytExamCount > 0
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-purple-600 mb-1">PUSULA · Sınav & Koçluk İzleme</div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              LGS ve Deneme Sınavı Başarı Raporu
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Tüm denemeler veya ortak bir sınav bazında okul puanları, toplam net ve 6 branş ortalaması.
            </p>
          </div>

          <div className="min-w-[260px]">
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
              Sınav Filtresi
            </label>
            <select
              value={selectedExamKey}
              onChange={(e) => setSelectedExamKey(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-purple-600 cursor-pointer"
            >
              <option value="all">Tüm LGS Denemeleri Ortalaması</option>
              {regionalExamOptions.map((opt) => (
                <option key={opt.examKey} value={opt.examKey}>
                  {opt.examName} ({opt.schoolCount} okul · {opt.totalParticipants} öğr.)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Regional LGS KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-purple-600 uppercase tracking-wider">Bölge LGS Puan Ort.</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {activeRows.length > 0 ? avgOf((r) => r.avgScore) : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {activeRows.length} / {filteredMetrics.length} okulda sınav verisi
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ort. Toplam Net</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {activeRows.length > 0 ? avgOf((r) => r.avgNet) : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              90 soru üzerinden LGS ortalaması
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Toplam Sınav Kaydı</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalExamRecords}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {macroSummary.totalCoachedStudents} aktif koçluk öğrencisi
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ana Branş Ort.</div>
            <div className="text-xs font-mono tabular-nums text-slate-800 mt-2 space-y-1">
              <div className="flex justify-between">
                <span className="font-sans text-slate-500">Türkçe / Mat / Fen</span>
                <span className="font-black">
                  {avgOf((r) => r.subs.tur)} · {avgOf((r) => r.subs.mat)} · {avgOf((r) => r.subs.fen)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-slate-500">İnk / Din / İng</span>
                <span className="font-bold text-slate-600">
                  {avgOf((r) => r.subs.sos)} · {avgOf((r) => r.subs.din)} · {avgOf((r) => r.subs.ing)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Zümre Exam Outcome & Subject Extremes (En Düşük 5 & En Yüksek 5) */}
        {(() => {
          const hasOutcomes = pusulaOutcomeExtremes.totalOutcomesCount > 0;
          const hasSubjects = pusulaOutcomeExtremes.totalSubjectsCount > 0;
          const activeZumreView: 'outcomes' | 'subjects' =
            pusulaZumreMode === 'auto'
              ? hasOutcomes
                ? 'outcomes'
                : 'subjects'
              : pusulaZumreMode === 'outcomes' && !hasOutcomes && hasSubjects
              ? 'subjects'
              : pusulaZumreMode === 'subjects' && !hasSubjects && hasOutcomes
              ? 'outcomes'
              : pusulaZumreMode;

          const lowestList =
            activeZumreView === 'outcomes'
              ? pusulaOutcomeExtremes.lowest5Outcomes
              : pusulaOutcomeExtremes.lowest5Subjects;
          const highestList =
            activeZumreView === 'outcomes'
              ? pusulaOutcomeExtremes.highest5Outcomes
              : pusulaOutcomeExtremes.highest5Subjects;

          return (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-black text-slate-900">
                      Zümre Sınav Kazanım ve Ders Başarı Özeti
                    </h2>
                    <InfoTooltip text="Şube müdürlerinin zümre toplantıları için il ve ilçe genelindeki gerçek sınav sonuçlarından en düşük ve en yüksek başarı gösterilen 5 ders veya kazanımı listeler." />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    İl/ilçe genelindeki gerçek deneme ve yazılı kazanım kayıtlarına göre güçlü ve desteklenmesi gereken alanlar
                  </p>
                </div>

                {hasOutcomes && hasSubjects && (
                  <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setPusulaZumreMode('outcomes')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        activeZumreView === 'outcomes'
                          ? 'bg-white text-purple-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Kazanım Bazlı ({pusulaOutcomeExtremes.totalOutcomesCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPusulaZumreMode('subjects')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        activeZumreView === 'subjects'
                          ? 'bg-white text-purple-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Ders Bazlı ({pusulaOutcomeExtremes.totalSubjectsCount})
                    </button>
                  </div>
                )}
              </div>

              {!hasOutcomes && !hasSubjects ? (
                <div className="p-8 text-center">
                  <div className="inline-flex items-center gap-2 mb-1.5">{renderNoDataBadge()}</div>
                  <p className="text-xs text-slate-500">
                    Seçili bölge ve dönemde en düşük/en yüksek başarı analizi için henüz sınav veya kazanım kaydı bulunmuyor.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                  {/* Lowest 5 */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                          En Düşük Başarı Gösterilen 5 {activeZumreView === 'outcomes' ? 'Kazanım' : 'Ders'}
                        </h3>
                        <InfoTooltip
                          text="Gerçek sınav kayıtlarında başarı yüzdesi en düşük olan 5 alanı öncelikli zümre ve telafi gündemi olarak sıralar."
                          align="left"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                        Öncelikli Destek
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[10px] font-black text-slate-400 uppercase border-b border-slate-100">
                          <tr>
                            <th className="py-2 pr-2 w-7">#</th>
                            <th className="py-2 pr-2">Ders / Kazanım</th>
                            <th className="py-2 px-2 text-right whitespace-nowrap">Kapsam</th>
                            <th className="py-2 pl-2 text-right w-24">Başarı %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {lowestList.map((item, idx) => (
                            <tr key={item.key}>
                              <td className="py-2.5 pr-2 font-mono font-bold text-slate-400 align-top">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 pr-2 align-top">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] font-black text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">
                                    {item.subject}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-400">
                                    {item.sourceLabel}
                                  </span>
                                </div>
                                <div className="text-xs font-semibold text-slate-800 mt-1 leading-snug">
                                  {item.title}
                                </div>
                                {item.avgNet !== undefined && item.maxQuestions !== undefined && (
                                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                    Ort. {item.avgNet.toFixed(2)} / {item.maxQuestions} net
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[11px] text-slate-500 align-top whitespace-nowrap">
                                {item.schoolCount} okul
                                <div className="text-[10px] text-slate-400">{item.studentCount} kayıt</div>
                              </td>
                              <td className="py-2.5 pl-2 text-right align-top">
                                <div
                                  className={`font-mono tabular-nums font-black ${
                                    item.avgRate < 50 ? 'text-rose-600' : 'text-amber-600'
                                  }`}
                                >
                                  %{item.avgRate}
                                </div>
                                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                                  <div
                                    className={`h-full rounded-full ${
                                      item.avgRate < 50 ? 'bg-rose-500' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${Math.min(100, item.avgRate)}%` }}
                                  />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Highest 5 */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                          En Yüksek Başarı Gösterilen 5 {activeZumreView === 'outcomes' ? 'Kazanım' : 'Ders'}
                        </h3>
                        <InfoTooltip
                          text="Gerçek sınav kayıtlarında başarı yüzdesi en yüksek olan 5 alanı iyi uygulama örnekleri için özetler."
                          align="right"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        Güçlü Alanlar
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[10px] font-black text-slate-400 uppercase border-b border-slate-100">
                          <tr>
                            <th className="py-2 pr-2 w-7">#</th>
                            <th className="py-2 pr-2">Ders / Kazanım</th>
                            <th className="py-2 px-2 text-right whitespace-nowrap">Kapsam</th>
                            <th className="py-2 pl-2 text-right w-24">Başarı %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {highestList.map((item, idx) => (
                            <tr key={item.key}>
                              <td className="py-2.5 pr-2 font-mono font-bold text-slate-400 align-top">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 pr-2 align-top">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                    {item.subject}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-400">
                                    {item.sourceLabel}
                                  </span>
                                </div>
                                <div className="text-xs font-semibold text-slate-800 mt-1 leading-snug">
                                  {item.title}
                                </div>
                                {item.avgNet !== undefined && item.maxQuestions !== undefined && (
                                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                    Ort. {item.avgNet.toFixed(2)} / {item.maxQuestions} net
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[11px] text-slate-500 align-top whitespace-nowrap">
                                {item.schoolCount} okul
                                <div className="text-[10px] text-slate-400">{item.studentCount} kayıt</div>
                              </td>
                              <td className="py-2.5 pl-2 text-right align-top">
                                <div className="font-mono tabular-nums font-black text-emerald-700">
                                  %{item.avgRate}
                                </div>
                                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                                  <div
                                    className="h-full rounded-full bg-emerald-500"
                                    style={{ width: `${Math.min(100, item.avgRate)}%` }}
                                  />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* School LGS Branch Net Comparison Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900">Okul Bazlı LGS Puan & 6 Branş Net Tablosu</h2>
            <span className="text-xs text-slate-400">Okul karnesi için satıra tıklayın</span>
          </div>
          <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-slate-50 px-2 py-3 w-10 min-w-[40px] max-w-[40px] text-center">#</th>
                  <th className="sticky top-0 left-10 z-20 bg-slate-50 px-4 py-3 min-w-[190px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Katılım</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Türkçe</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Mat.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Fen</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">İnkılap</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Din K.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">İng.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Top. Net</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right text-purple-700 whitespace-nowrap">LGS Puan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr
                    key={r.m.schoolId}
                    onClick={() => handleOpenSchoolCard(r.m.schoolId)}
                    className={`group bg-white hover:bg-slate-50 transition-colors cursor-pointer ${
                      !r.hasExam ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-2 py-3 w-10 min-w-[40px] max-w-[40px] text-center font-mono text-slate-400 transition-colors">{r.hasExam ? idx + 1 : '—'}</td>
                    <td className="sticky left-10 z-[5] bg-white group-hover:bg-slate-50 px-4 py-3 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                      <div className="font-bold text-slate-900">{r.m.schoolName}</div>
                      <div className="text-[11px] text-slate-400">{r.m.districtName}</div>
                    </td>
                    {r.hasExam ? (
                      <>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">{r.participants}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{r.subs.tur.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{r.subs.mat.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{r.subs.fen.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{r.subs.sos.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{r.subs.din.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{r.subs.ing.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums font-bold text-slate-900">
                          {r.avgNet.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-black text-purple-700">
                          {r.avgScore > 0 ? r.avgScore.toFixed(2) : '—'}
                        </td>
                      </>
                    ) : (
                      <td colSpan={9} className="px-4 py-3 text-right">
                        {renderNoDataBadge()}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Optional TYT/AYT High School Section (shown if real TYT/AYT exams exist) */}
        {tytAytSchools.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-sm font-black text-slate-900">Lise YKS (TYT / AYT) Deneme Özeti</h2>
            </div>
            <div className="overflow-auto max-h-[60vh] print:max-h-none print:overflow-visible">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[190px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                    <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">TYT Kayıt</th>
                    <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">TYT Ort. Net</th>
                    <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">AYT Kayıt</th>
                    <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">AYT Ort. Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tytAytSchools.map((m) => (
                    <tr
                      key={m.schoolId}
                      onClick={() => handleOpenSchoolCard(m.schoolId)}
                      className="group bg-white hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3 font-bold text-slate-900 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">{m.schoolName}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.pusula.tytExamCount}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-purple-700">
                        {m.pusula.tytExamCount > 0 ? m.pusula.tytAvgNet : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.pusula.aytExamCount}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-purple-700">
                        {m.pusula.aytExamCount > 0 ? m.pusula.aytAvgNet : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // 4. YAZILI SINAV KAZANIM VE EKSİK ANALİZİ RAPORU
  // =========================================================================
  const renderWrittenExamsReport = () => {
    if (isLoadingData) return renderLoadingState();

    const sorted = sortSchoolsDataFirst(
      filteredMetrics,
      (m) => {
        if (selectedWrittenSubject === 'all') return m.writtenExams.hasData;
        return m.writtenExams.exams.some((ex) => ex.subject === selectedWrittenSubject);
      },
      (m) => {
        const list =
          selectedWrittenSubject === 'all'
            ? m.writtenExams.exams
            : m.writtenExams.exams.filter((ex) => ex.subject === selectedWrittenSubject);
        if (list.length === 0) return 0;
        return list.reduce((a, b) => a + b.avgScore, 0) / list.length;
      }
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-indigo-600 mb-1">Akademik Kazanım İzleme</div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Yazılı Sınav Kazanım ve Eksik Analizi
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Okullarda girilen yazılı sınav analizleri, ders başarı ortalamaları ve bölgede en çok zorlanılan kazanımlar.
            </p>
          </div>

          <div className="min-w-[220px]">
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
              Ders Filtresi
            </label>
            <select
              value={selectedWrittenSubject}
              onChange={(e) => setSelectedWrittenSubject(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-indigo-600 cursor-pointer"
            >
              <option value="all">Tüm Dersler</option>
              {writtenExamSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Bölge Yazılı Ort.</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.writtenExamDataSchools > 0 ? macroSummary.avgWrittenScore.toFixed(1) : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {macroSummary.writtenExamDataSchools}/{macroSummary.schoolCount} okulda analiz
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Başarı Oranı (&gt;=50)</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.writtenExamDataSchools > 0 ? `%${macroSummary.avgWrittenPassRate}` : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {macroSummary.totalWrittenStudentEntries} öğrenci sınav kaydı
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Analiz Edilen Sınav</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalWrittenExams}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {writtenExamSubjects.length} farklı ders
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Öğrenci Dönütleri</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalFeedbackDocs}
            </div>
            <div className="text-xs text-slate-500 mt-1.5">Eksik kazanım çalışma kaydı</div>
          </div>
        </div>

        {/* Regional Struggling Outcomes */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                Bölge Genelinde En Çok Zorlanılan Kazanımlar
              </h2>
              <p className="text-xs text-slate-500">
                Soru bazlı gerçek yazılı notlarından hesaplanan en düşük başarı yüzdeli kazanımlar
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400">{regionalOutcomeGaps.length} kazanım</span>
          </div>

          {regionalOutcomeGaps.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              Seçili ders veya bölge için soru bazlı kazanım analizi verisi henüz girilmedi.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {regionalOutcomeGaps.slice(0, 15).map((gap, idx) => (
                <div key={idx} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-400">#{idx + 1}</span>
                      <span className="font-black text-indigo-700">{gap.subject}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        {gap.schoolCount} okul · {gap.totalStudents} öğrenci
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 leading-relaxed">{gap.outcome}</p>
                    <div className="text-[11px] text-slate-400 truncate">
                      Okullar: {gap.schools.join(', ')}
                    </div>
                  </div>
                  <div className="w-full md:w-44 shrink-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-400 font-sans text-[11px]">Başarı Oranı</span>
                      <span
                        className={`font-black ${
                          gap.avgRate < 50 ? 'text-rose-600' : gap.avgRate < 70 ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        %{gap.avgRate}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          gap.avgRate < 50 ? 'bg-rose-500' : gap.avgRate < 70 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, gap.avgRate)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* School Written Exam Breakdown Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-sm font-black text-slate-900">Okul Bazlı Yazılı Sınav Analiz Durumu</h2>
          </div>
          <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Analiz Sayısı</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Öğrenci Kaydı</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Puan Ort.</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Başarı (&gt;=50)</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Dönüt / Çalışma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((m) => {
                  const subExams =
                    selectedWrittenSubject === 'all'
                      ? m.writtenExams.exams
                      : m.writtenExams.exams.filter((e) => e.subject === selectedWrittenSubject);
                  const hasSub = subExams.length > 0;
                  const subAvg = hasSub
                    ? Number((subExams.reduce((a, b) => a + b.avgScore, 0) / subExams.length).toFixed(1))
                    : 0;
                  const subPass = hasSub
                    ? Number((subExams.reduce((a, b) => a + b.passRate, 0) / subExams.length).toFixed(1))
                    : 0;
                  const subEntries = subExams.reduce((a, b) => a + b.enteredCount, 0);

                  return (
                    <tr
                      key={m.schoolId}
                      onClick={() => handleOpenSchoolCard(m.schoolId)}
                      className={`group bg-white hover:bg-slate-50 cursor-pointer ${!hasSub ? 'opacity-60' : ''}`}
                    >
                      <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                        <div className="font-bold text-slate-900">{m.schoolName}</div>
                        <div className="text-[11px] text-slate-400">{m.districtName}</div>
                      </td>
                      {hasSub ? (
                        <>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold">{subExams.length}</td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums">{subEntries}</td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums font-black text-indigo-700">
                            {subAvg.toFixed(1)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold">%{subPass}</td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600">
                            {m.writtenExams.feedbackCount > 0
                              ? `${m.writtenExams.feedbackCount} (%${m.writtenExams.studiedFeedbackRate})`
                              : '0'}
                          </td>
                        </>
                      ) : (
                        <td colSpan={5} className="px-4 py-3.5 text-right">
                          {renderNoDataBadge()}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 5. OKURYAZARLIK, MİT & BEP RAPORU (ALİM — EMERALD GREEN)
  // =========================================================================
  const renderAlimReport = () => {
    if (isLoadingData) return renderLoadingState();

    const sorted = sortSchoolsDataFirst(
      filteredMetrics,
      (m) => m.alim.hasData,
      (m) =>
        m.alim.makaleSubmissionCount * 20 +
        m.alim.kelimelikTotalCorrect +
        m.alim.edebiyatMemorizedCount * 10 +
        m.alim.hizliOkumaStudentCount * 15 +
        m.alim.bepStudentCount * 10
    );

    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-emerald-600 mb-1">ALİM · Dil, Okuryazarlık & Özel Eğitim</div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Okuryazarlık, Zihinsel Gelişim ve BEP Raporu
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Makale Okulu, Edebiyat Köşesi, Hızlı Okuma, Kelimelik, MİT ve BEP gerçek kullanım ve başarı verileri.
          </p>
        </div>

        {/* 6 Clean Emerald-accented KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold text-emerald-600 uppercase">Edebiyat Modülü</div>
              <InfoTooltip
                text="Okullarda tamamlanan ezber, senaryo ve özgün edebiyat etkinlik sayısını ve değerlendirilen çalışmaların ortalama başarısını gösterir."
                align="left"
              />
            </div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalEdebiyatCompleted}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.edebiyatScoredSchools > 0
                ? `Ort. %${macroSummary.avgEdebiyatScore} başarı`
                : macroSummary.edebiyatDataSchools > 0
                ? `${macroSummary.totalEdebiyatMemorized} ezber · ${macroSummary.totalEdebiyatCreative} eser`
                : 'Veri Girişi Yok'}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold text-emerald-600 uppercase">Makale / Paragraf</div>
              <InfoTooltip
                text="Çözülen makale ve paragraf etkinlik sayısını ile öğrencilerin anlama ve doğruluk yüzdesini gösterir."
                align="left"
              />
            </div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalMakaleSubmissions}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.makaleDataSchools > 0 ? `%${macroSummary.avgMakalePassRate} doğruluk` : 'Veri Girişi Yok'}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold text-emerald-600 uppercase">MİT (Matematik)</div>
              <InfoTooltip
                text="Matematik tanılama testini tamamlayan öğrenci oranını ve gerçek matematik işlem/test başarı ortalamasını gösterir."
                align="center"
              />
            </div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.mitMathDataSchools > 0 ? `%${macroSummary.avgMitMathSuccessAvg}` : '0'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.mitDiagnosticDataSchools > 0
                ? `Tanılama %${macroSummary.avgMitDiagnosticRate}`
                : macroSummary.totalMitRecords > 0
                ? `${macroSummary.totalMitRecords} kayıt`
                : 'Veri Girişi Yok'}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-emerald-600 uppercase">Kelimelik Doğru</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalKelimelikCorrect.toLocaleString('tr-TR')}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Toplam doğru kelime</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-emerald-600 uppercase">Hızlı Okuma</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.hizliOkumaDataSchools > 0 ? macroSummary.avgHizliOkumaWpm : '0'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.hizliOkumaDataSchools > 0
                ? `Ort. K/dk (${macroSummary.hizliOkumaDataSchools} okul)`
                : 'Veri Girişi Yok'}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-emerald-600 uppercase">BEP Takibi</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalBepStudents}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.bepDataSchools > 0 ? `%${macroSummary.avgBepCompletionRate} hedef` : 'Veri Girişi Yok'}
            </div>
          </div>
        </div>

        {/* Regional Module Breakdown Cards: Edebiyat, Makale/Paragraf, MİT (Matematik) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Edebiyat Modülü Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-black text-slate-900">Edebiyat Modülü Özeti</h2>
                  <InfoTooltip
                    text="Edebiyat köşesinde öğrencilerin tamamladığı ezber, senaryo ve özgün yazı etkinlikleri ile öğretmen rubrik başarı ortalamasını özetler."
                    align="left"
                  />
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  {macroSummary.edebiyatDataSchools}/{macroSummary.schoolCount} okul
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Okul ve ilçe bazında tamamlanan eser/etkinlik sayısı ve ortalama başarı
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Tamamlanan Eser/Etkinlik</div>
                <div className="text-xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                  {macroSummary.totalEdebiyatCompleted}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Ortalama Başarı</div>
                <div className="text-xl font-black text-emerald-700 font-mono tabular-nums mt-0.5">
                  {macroSummary.edebiyatScoredSchools > 0 ? `%${macroSummary.avgEdebiyatScore}` : '0'}
                </div>
                {macroSummary.edebiyatScoredSchools === 0 && (
                  <div className="text-[10px] text-slate-400 mt-0.5">Rubrik değerlendirmesi yok</div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-3 font-mono tabular-nums">
              <span>Ezber: {macroSummary.totalEdebiyatMemorized}</span>
              <span>Özgün Eser: {macroSummary.totalEdebiyatCreative}</span>
            </div>
          </div>

          {/* Makale / Paragraf Modülü Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-black text-slate-900">Makale / Paragraf Özeti</h2>
                  <InfoTooltip
                    text="Makale Okulu atölyelerinde çözülen toplam metin/paragraf sayısını ve test doğruluk oranını gerçek gönderimlerden hesaplar."
                    align="center"
                  />
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  {macroSummary.makaleDataSchools}/{macroSummary.schoolCount} okul
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Çözülen makale/paragraf sayısı ve okuduğunu anlama doğruluk oranı
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Çözülen Makale</div>
                <div className="text-xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                  {macroSummary.totalMakaleSubmissions}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Doğruluk Oranı</div>
                <div className="text-xl font-black text-emerald-700 font-mono tabular-nums mt-0.5">
                  {macroSummary.makaleDataSchools > 0 ? `%${macroSummary.avgMakalePassRate}` : '0'}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Bölge Paragraf Doğruluk Düzeyi</span>
                <span className="font-mono font-bold text-slate-700">
                  {macroSummary.makaleDataSchools > 0 ? `%${macroSummary.avgMakalePassRate}` : 'Veri Girişi Yok'}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${Math.min(100, macroSummary.avgMakalePassRate)}%` }}
                />
              </div>
            </div>
          </div>

          {/* MİT (Matematik) Modülü Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-black text-slate-900">MİT (Matematik) Özeti</h2>
                  <InfoTooltip
                    text="MİT modülünde seviye belirleme tanılamasını tamamlayan öğrenci oranı ile zihinsel işlem ve konu testi matematik başarı ortalamasını gösterir."
                    align="right"
                  />
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  {macroSummary.mitDataSchools}/{macroSummary.schoolCount} okul
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Tanılama tamamlanma oranı ve matematik başarı ortalaması
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Tanılama Tamamlama</div>
                <div className="text-xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                  {macroSummary.mitDiagnosticDataSchools > 0 ? `%${macroSummary.avgMitDiagnosticRate}` : '0'}
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {macroSummary.totalMitDiagnosticStudents} öğrenci
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Matematik Başarı Ort.</div>
                <div className="text-xl font-black text-emerald-700 font-mono tabular-nums mt-0.5">
                  {macroSummary.mitMathDataSchools > 0 ? `%${macroSummary.avgMitMathSuccessAvg}` : '0'}
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {macroSummary.totalMitRecords} oturum/kayıt
                </div>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Matematik Doğruluk Ortalaması</span>
                <span className="font-mono font-bold text-slate-700">
                  {macroSummary.mitMathDataSchools > 0 ? `%${macroSummary.avgMitMathSuccessAvg}` : 'Veri Girişi Yok'}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, macroSummary.avgMitMathSuccessAvg)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* School ALİM Matrix */}
        {(() => {
          const alimBelowCount = sorted.filter((m) => {
            const ev = benchmarkEvalMap[m.schoolId];
            return ev?.hizliOkuma === 'below' || ev?.bep === 'below';
          }).length;
          const displayedAlim = onlyBelowBenchmark
            ? sorted.filter((m) => {
                const ev = benchmarkEvalMap[m.schoolId];
                return ev?.hizliOkuma === 'below' || ev?.bep === 'below';
              })
            : sorted;

          return (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm font-black text-slate-900">
                    Okul Bazlı Okuryazarlık, Edebiyat, MİT & BEP Tablosu
                  </h2>
                  <InfoTooltip
                    text="Her okulun Edebiyat, Makale/Paragraf, MİT Matematik, Kelimelik, Hızlı Okuma ve BEP verilerini yan yana kıyaslar; Hızlı Okuma ve BEP hedef eşiklerine göre vurgulanır."
                    align="left"
                  />
                  <span className="text-[11px] font-mono text-slate-400 ml-1">
                    Okuma ≥{benchmarks.hizliOkumaWpm} WPM · BEP ≥%{benchmarks.bepCompletionRate}
                  </span>
                </div>
                {renderBelowTargetToggle(alimBelowCount)}
              </div>
              <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Edebiyat (Eser / Ort.)</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Makale (Çözülen / Doğr.)</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">MİT (Tanı % / Mat. Ort.)</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Kelimelik</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Hızlı Okuma</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">BEP (Hedef %)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedAlim.map((m) => {
                      const ev = benchmarkEvalMap[m.schoolId];
                      return (
                        <tr
                          key={m.schoolId}
                          onClick={() => handleOpenSchoolCard(m.schoolId)}
                          className={`group bg-white hover:bg-slate-50 cursor-pointer ${!m.alim.hasData ? 'opacity-60' : ''}`}
                        >
                          <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <div className="font-bold text-slate-900">{m.schoolName}</div>
                            <div className="text-[11px] text-slate-400">{m.districtName}</div>
                          </td>
                          {m.alim.hasData ? (
                            <>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                {m.alim.edebiyatCompletedCount > 0 || m.alim.edebiyatActiveStudents > 0 ? (
                                  <div>
                                    <span className="font-bold text-slate-900">{m.alim.edebiyatCompletedCount}</span>
                                    {m.alim.edebiyatReviewedCount > 0 && (
                                      <span className="text-emerald-700 font-bold ml-1">
                                        (%{m.alim.edebiyatAvgScore})
                                      </span>
                                    )}
                                    <div className="text-[10px] text-slate-400">
                                      {m.alim.edebiyatMemorizedCount} ezber · {m.alim.edebiyatCreativeCount} eser
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                {m.alim.makaleSubmissionCount > 0 ? (
                                  <div>
                                    <span className="font-bold text-slate-900">{m.alim.makaleSubmissionCount}</span>
                                    <span className="text-emerald-700 font-bold ml-1">
                                      (%{m.alim.makalePassRate})
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                {m.alim.mitReportCount > 0 || m.alim.mitMathScoredItems > 0 ? (
                                  <div>
                                    <span className="font-bold text-slate-800">
                                      {m.alim.mitDiagnosticStudentCount > 0
                                        ? `%${m.alim.mitDiagnosticCompletionRate}`
                                        : '—'}
                                    </span>
                                    <span className="text-slate-300 mx-1">/</span>
                                    <span className="font-bold text-emerald-700">
                                      {m.alim.mitMathScoredItems > 0 ? `%${m.alim.mitMathSuccessAvg}` : '—'}
                                    </span>
                                    <div className="text-[10px] text-slate-400">
                                      {m.alim.mitDiagnosticStudentCount} tanı ·{' '}
                                      {m.alim.mitMathCount + m.alim.mitStudyCount} işlem
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                                {m.alim.kelimelikTotalCorrect > 0
                                  ? `${m.alim.kelimelikTotalCorrect} (${m.alim.kelimelikActiveStudents} öğr)`
                                  : '—'}
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                {m.alim.hizliOkumaStudentCount > 0 ? (
                                  <div className="inline-flex flex-col items-end gap-0.5">
                                    {renderBenchmarkChip(
                                      `${m.alim.hizliOkumaAvgWpm} K/dk`,
                                      ev?.hizliOkuma || 'none',
                                      `Hızlı Okuma hedefi: ≥ ${benchmarks.hizliOkumaWpm} WPM`,
                                      'amber'
                                    )}
                                    <span className="text-[10px] text-slate-400">
                                      {m.alim.hizliOkumaStudentCount} öğr.
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                                {m.alim.bepStudentCount > 0 ? (
                                  <div className="inline-flex flex-col items-end gap-0.5">
                                    {m.alim.bepTotalGoals > 0 ? (
                                      renderBenchmarkChip(
                                        `%${m.alim.bepCompletionRate}`,
                                        ev?.bep || 'none',
                                        `BEP hedefi: ≥ %${benchmarks.bepCompletionRate}`,
                                        'amber'
                                      )
                                    ) : (
                                      <span className="font-bold text-slate-800">—</span>
                                    )}
                                    <span className="text-[10px] text-slate-400">{m.alim.bepStudentCount} öğr.</span>
                                  </div>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            </>
                          ) : (
                            <td colSpan={6} className="px-4 py-3.5 text-right">
                              {renderNoDataBadge()}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {displayedAlim.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                          ALİM hedef eşiklerinin altında kalan okul bulunmuyor.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  // =========================================================================
  // 6. DEĞERLER, ÖDEV & PERFORMANS RAPORU (ARİF — BLUE)
  // =========================================================================
  const renderArifReport = () => {
    if (isLoadingData) return renderLoadingState();

    const sorted = sortSchoolsDataFirst(
      filteredMetrics,
      (m) => m.arif.hasData,
      (m) => m.arif.erdemActivityCount * 2 + m.arif.homeworkCompletedCount + m.arif.teacherPerfActivityCount * 3
    );

    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-blue-600 mb-1">ARİF · Değerler, Ödev & Öğretmen Performansı</div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">ARİF Kurumsal Performans Raporu</h1>
          <p className="text-xs text-slate-500 mt-1">
            Erdem ve gelişim kartı faaliyetleri, ödev ve genel kültür tamamlama oranları, öğretmen faaliyetleri ve kulüpler.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-blue-600 uppercase">Erdem Faaliyeti</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalErdemActivities}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono">
              {macroSummary.arifDataSchools}/{macroSummary.schoolCount} okulda ARİF verisi
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase">Ödev Tamamlama Ort.</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.homeworkDataSchools > 0 ? `%${macroSummary.avgHomeworkRate}` : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono">
              {macroSummary.homeworkDataSchools} okulun gerçek ödev kaydı
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase">Genel Kültür Ort.</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.gkDataSchools > 0 ? `%${macroSummary.avgGkRate}` : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono">
              {macroSummary.gkDataSchools} okulda GK etkinliği
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-slate-400 uppercase">Öğrt. Perf. & Kulüp</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalTeacherPerfActivities}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono">
              {macroSummary.totalSocialClubs} kulüp · {macroSummary.totalIdeas} fikir
            </div>
          </div>
        </div>

        {(() => {
          const arifBelowCount = sorted.filter((m) => benchmarkEvalMap[m.schoolId]?.homework === 'below').length;
          const displayedArif = onlyBelowBenchmark
            ? sorted.filter((m) => benchmarkEvalMap[m.schoolId]?.homework === 'below')
            : sorted;

          return (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-black text-slate-900">Okul Bazlı ARİF Faaliyet Tablosu</h2>
                  <span className="text-[11px] font-mono text-slate-400">
                    Ödev hedefi ≥ %{benchmarks.homeworkRate}
                  </span>
                </div>
                {renderBelowTargetToggle(arifBelowCount)}
              </div>
              <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Erdem Faaliyeti</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Ödev Oranı</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Genel Kültür</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Öğrt. Perf.</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Kulüp / Fikir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedArif.map((m) => {
                      const ev = benchmarkEvalMap[m.schoolId];
                      return (
                        <tr
                          key={m.schoolId}
                          onClick={() => handleOpenSchoolCard(m.schoolId)}
                          className={`group bg-white hover:bg-slate-50 cursor-pointer ${!m.arif.hasData ? 'opacity-60' : ''}`}
                        >
                          <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <div className="font-bold text-slate-900">{m.schoolName}</div>
                            <div className="text-[11px] text-slate-400">{m.districtName}</div>
                          </td>
                          {m.arif.hasData ? (
                            <>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-blue-700">
                                {m.arif.erdemActivityCount}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                                {m.arif.homeworkTotalRecords > 0 ? (
                                  <div className="inline-flex flex-col items-end gap-0.5">
                                    {renderBenchmarkChip(
                                      `%${m.arif.homeworkRate}`,
                                      ev?.homework || 'none',
                                      `Ödev tamamlama hedefi: ≥ %${benchmarks.homeworkRate}`,
                                      'amber'
                                    )}
                                    <span className="text-[10px] text-slate-400">
                                      {m.arif.homeworkCompletedCount}/{m.arif.homeworkTotalRecords}
                                    </span>
                                  </div>
                                ) : (
                                  `${m.arif.assignmentCount} ödev`
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                                {m.arif.gkTotalRecords > 0 ? `%${m.arif.gkRate}` : m.arif.gkAssignmentCount || '—'}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                                {m.arif.teacherPerfActivityCount} ({m.arif.teacherPerfTeacherCount} öğrt.)
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                                {m.arif.socialClubCount} / {m.arif.ideaCount}
                              </td>
                            </>
                          ) : (
                            <td colSpan={5} className="px-4 py-3.5 text-right">
                              {renderNoDataBadge()}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {displayedArif.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                          Ödev tamamlama hedefinin (%{benchmarks.homeworkRate}) altında kalan okul bulunmuyor.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  // =========================================================================
  // 7. HAFIZLIK MERKEZİ RAPORU (RAHLE — AMBER)
  // =========================================================================
  const renderRahleReport = () => {
    if (isLoadingData) return renderLoadingState();

    const sorted = sortSchoolsDataFirst(
      filteredMetrics,
      (m) => m.rahle.hasData,
      (m) => m.rahle.totalMemorizedPages + m.rahle.totalLessonsGiven * 2 + m.rahle.hafizCandidateCount
    );

    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-amber-600 mb-1">RAHLE · Hafızlık & Kur’an Eğitimi</div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hafızlık İzleme Raporu</h1>
          <p className="text-xs text-slate-500 mt-1">
            Hafızlık sınıflarındaki gerçek aday sayısı, ezberlenen cüz ortalamaları, aşama dağılımı ve günlük ders takibi.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-amber-600 uppercase">Hafız Adayı</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalHafizCandidates}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.rahleDataSchools}/{macroSummary.schoolCount} okulda kayıt
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Ort. Tamamlanan Cüz</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.avgCompletedJuz > 0 ? macroSummary.avgCompletedJuz : '0'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Aktif profiller ort.</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Verilen Günlük Ders</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalRahleLessons.toLocaleString('tr-TR')}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Toplam ders kaydı</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[10px] font-bold text-slate-400 uppercase">İcazet / Mezun</div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalIcazet}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Hafızlığını tamamlayan</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold text-amber-600 uppercase">Sure / Dua Tamamlama</div>
              <InfoTooltip
                text="Okullardaki Sure ve Dua takip panosunda öğrencilerin standart müfredat kazanımlarını ortalama tamamlama yüzdesini gösterir."
                align="right"
              />
            </div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.sureDuaDataSchools > 0 ? `%${macroSummary.avgSureDuaCompletionRate}` : '0'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.sureDuaDataSchools > 0
                ? `${macroSummary.totalSureDuaStudents} öğr. · ${macroSummary.sureDuaDataSchools} okul`
                : 'Veri Girişi Yok'}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold text-amber-600 uppercase">Yüzünden Hazırlık</div>
              <InfoTooltip
                text="Hafızlık öncesi yüzünden okuma hazırlık endeks puanı ve hatim okuma ilerleme yüzdesinin okul ortalamasını gösterir."
                align="right"
              />
            </div>
            <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.yuzundenDataSchools > 0 ? `%${macroSummary.avgYuzundenPrepRate}` : '0'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono">
              {macroSummary.yuzundenDataSchools > 0
                ? `${macroSummary.totalYuzundenStudents} öğr. · ${macroSummary.yuzundenDataSchools} okul`
                : 'Veri Girişi Yok'}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-black text-slate-900">
                Okul Bazlı Hafızlık, Sure/Dua ve Yüzünden Hazırlık Tablosu
              </h2>
              <InfoTooltip
                text="Hafızlık aşamaları (çiğ, pişkin, dönüş, icazet) ile birlikte Sure/Dua tamamlama oranı ve yüzünden hazırlık ilerleme oranını okul bazında listeler."
                align="left"
              />
            </div>
            <span className="text-xs text-slate-400">Okul karnesi için satıra tıklayın</span>
          </div>
          <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Hafız Adayı</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Ort. Cüz</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Ezber Sayfa</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Çiğ / Pişkin / Dönüş / İcazet</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Verilen Ders</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Sure / Dua %</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Yüzünden Hazırlık %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((m) => (
                  <tr
                    key={m.schoolId}
                    onClick={() => handleOpenSchoolCard(m.schoolId)}
                    className={`group bg-white hover:bg-slate-50 cursor-pointer ${!m.rahle.hasData ? 'opacity-60' : ''}`}
                  >
                    <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                      <div className="font-bold text-slate-900">{m.schoolName}</div>
                      <div className="text-[11px] text-slate-400">{m.districtName}</div>
                    </td>
                    {m.rahle.hasData ? (
                      <>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold">
                          {m.rahle.hafizCandidateCount}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums font-black text-amber-700">
                          {m.rahle.activeProfileCount > 0 ? m.rahle.avgCompletedJuz : '—'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                          {m.rahle.totalMemorizedPages}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                          {m.rahle.cigCount} / {m.rahle.piskinCount} / {m.rahle.donusCount} / {m.rahle.icazetCount}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                          {m.rahle.totalLessonsGiven}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                          {m.rahle.sureDuaStudentCount > 0 ? (
                            <div className="inline-flex flex-col items-end">
                              <span className="font-bold text-amber-700">%{m.rahle.sureDuaCompletionRate}</span>
                              <span className="text-[10px] text-slate-400">{m.rahle.sureDuaStudentCount} öğr.</span>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                          {m.rahle.yuzundenStudentCount > 0 ? (
                            <div className="inline-flex flex-col items-end">
                              <span className="font-bold text-emerald-700">%{m.rahle.yuzundenPrepRate}</span>
                              <span className="text-[10px] text-slate-400">{m.rahle.yuzundenStudentCount} öğr.</span>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <td colSpan={7} className="px-4 py-3.5 text-right">
                        {renderNoDataBadge()}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 8. DEVAM-DEVAMSIZLIK, DAVRANIŞ KARTI VE REHBERLİK RAPORU
  // =========================================================================
  const renderAttendanceAndGuidanceReport = () => {
    if (isLoadingData) return renderLoadingState();

    const baseRiskList = onlyPassiveSchools
      ? filteredMetrics.filter((m) => isSchoolPassive(m, passiveThresholdDays))
      : filteredMetrics;

    const sorted = sortSchoolsDataFirst(
      baseRiskList,
      (m) => m.attendanceAndGuidance.hasData,
      (m) =>
        m.attendanceAndGuidance.surekliDevamsizCount * 20 +
        m.attendanceAndGuidance.redCardCount * 10 +
        m.attendanceAndGuidance.yellowCardCount * 3 +
        m.attendanceAndGuidance.guidanceResponseCount
    );

    const prioritySchools = sorted.filter(
      (m) =>
        m.attendanceAndGuidance.attentionLevel === 'Öncelikli' ||
        m.attendanceAndGuidance.attentionLevel === 'Takip Önerilir'
    );

    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold text-rose-600 mb-1">Öğrenci Refahı & Rehberlik İzleme</div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Devam-Devamsızlık, Davranış Kartı ve Rehberlik Raporu
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Gerçek devam kayıtları, Yeşil/Sarı/Kırmızı davranış kartları ve rehberlik anket yanıtlarına dayalı izleme.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-rose-600 uppercase">Sürekli Devamsız</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalSurekliDevamsiz}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {macroSummary.totalKayitDondurdu} Donduran · {macroSummary.totalNakil} Nakil
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-emerald-600 uppercase">Yeşil Kart (Ödül)</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalGreenCards}
            </div>
            <div className="text-xs text-slate-500 mt-1.5">Pozitif davranış kaydı</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-amber-600 uppercase">Sarı / Kırmızı Kart</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalYellowCards}{' '}
              <span className="text-rose-600">/ {macroSummary.totalRedCards}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1.5">Gerçek disiplin / uyarı kayıtları</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold text-indigo-600 uppercase">Rehberlik Yanıtları</div>
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums mt-1">
              {macroSummary.totalGuidanceResponses}
            </div>
            <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {macroSummary.totalGuidanceForms} aktif anket/form
            </div>
          </div>
        </div>

        {/* Real-data-only Priority Follow-Up Banner */}
        {prioritySchools.length > 0 && (
          <div className="bg-white rounded-2xl border border-rose-200 overflow-hidden">
            <div className="px-6 py-4 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-rose-600" />
                <h2 className="text-sm font-black text-rose-900">
                  Gerçek Kayıtlara Göre Takip Gerektiren Kurumlar ({prioritySchools.length})
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-rose-700">
                Yalnızca sürekli devamsızlık veya kırmızı/sarı kart kaydı bulunan okullar
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {prioritySchools.map((m) => (
                <div
                  key={m.schoolId}
                  onClick={() => handleOpenSchoolCard(m.schoolId)}
                  className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {m.schoolName}{' '}
                      <span className="font-normal text-slate-400">· {m.districtName}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {m.attendanceAndGuidance.attentionReason}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      m.attendanceAndGuidance.attentionLevel === 'Öncelikli'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {m.attendanceAndGuidance.attentionLevel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Compact Passive / Awaiting Data Entry Schools Card & Filter */}
        {renderPassiveSchoolsCard()}

        {/* Full School Table */}
        {(() => {
          const attBelowCount = sorted.filter(
            (m) => benchmarkEvalMap[m.schoolId]?.absenteeism === 'below'
          ).length;
          const displayedAtt = onlyBelowBenchmark
            ? sorted.filter((m) => benchmarkEvalMap[m.schoolId]?.absenteeism === 'below')
            : sorted;

          return (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-black text-slate-900">
                    {onlyPassiveSchools
                      ? `Pasif Okullar — Devam & Veri Girişi Durumu (${displayedAtt.length})`
                      : `Okul Bazlı Devam, Davranış Kartı ve Rehberlik Tablosu (${displayedAtt.length})`}
                  </h2>
                  <span className="text-[11px] font-mono text-slate-400">
                    Devamsızlık üst eşiği ≤ %{benchmarks.absenteeismMaxRate}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {renderBelowTargetToggle(attBelowCount)}
                  {onlyPassiveSchools && (
                    <button
                      type="button"
                      onClick={() => setOnlyPassiveSchools(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                    >
                      <span>Son {passiveThresholdDays}g pasif filtresi</span>
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="sticky top-0 left-0 z-20 bg-slate-50 px-5 py-3 min-w-[200px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Okul</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Veri Doluluk</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Son Veri Girişi</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Devam Eden</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-rose-600 whitespace-nowrap">Sürekli Dev. (%)</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap">Donduran / Nakil</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-emerald-700 whitespace-nowrap">Yeşil / Sarı / Kır.</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-3 py-3 text-right text-indigo-700 whitespace-nowrap">Rehb. Form / Yanıt</th>
                      <th className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right whitespace-nowrap">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedAtt.map((m) => {
                      const att = m.attendanceAndGuidance;
                      const ev = benchmarkEvalMap[m.schoolId];
                      return (
                        <tr
                          key={m.schoolId}
                          onClick={() => handleOpenSchoolCard(m.schoolId)}
                          className={`group bg-white hover:bg-slate-50 cursor-pointer ${!att.hasData ? 'opacity-70' : ''}`}
                        >
                          <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-5 py-3.5 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                            <div className="font-bold text-slate-900">{m.schoolName}</div>
                            <div className="text-[11px] text-slate-400">{m.districtName}</div>
                          </td>
                          <td className="px-3 py-3.5 text-right">{renderCompletenessCell(m)}</td>
                          <td className="px-3 py-3.5 text-right">{renderLastEntryCell(m)}</td>
                          {att.hasData ? (
                            <>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">{att.devamEdenCount}</td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                {att.trackedAttendanceCount > 0 ? (
                                  <div className="inline-flex flex-col items-end gap-0.5">
                                    {renderBenchmarkChip(
                                      `%${att.absenteeismRate}`,
                                      ev?.absenteeism || 'none',
                                      `Devamsızlık üst eşiği: ≤ %${benchmarks.absenteeismMaxRate}`,
                                      'rose'
                                    )}
                                    <span className="text-[10px] text-slate-400">{att.surekliDevamsizCount} öğr.</span>
                                  </div>
                                ) : (
                                  <span className="font-bold text-rose-600">{att.surekliDevamsizCount}</span>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                {att.kayitDondurduCount} / {att.nakilCount}
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                                <span className="font-bold text-emerald-700">{att.greenCardCount}</span>
                                <span className="text-slate-300 mx-1">/</span>
                                <span className="font-bold text-amber-600">{att.yellowCardCount}</span>
                                <span className="text-slate-300 mx-1">/</span>
                                <span className="font-bold text-rose-600">{att.redCardCount}</span>
                              </td>
                              <td className="px-3 py-3.5 text-right font-mono tabular-nums font-bold text-indigo-700">
                                {att.guidanceFormCount} / {att.guidanceResponseCount}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <span
                                  className={`text-[11px] font-bold ${
                                    att.attentionLevel === 'Öncelikli'
                                      ? 'text-rose-600'
                                      : att.attentionLevel === 'Takip Önerilir'
                                      ? 'text-amber-600'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {att.attentionLevel}
                                </span>
                              </td>
                            </>
                          ) : (
                            <td colSpan={6} className="px-4 py-3.5 text-right">
                              {renderNoDataBadge()}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {displayedAtt.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                          Seçili filtreye uygun kurum bulunamadı.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  // =========================================================================
  // 9. KULLANICILAR YÖNETİMİ (PRESERVED INTACT)
  // =========================================================================
  const renderUsersManagement = () => {
    const selectedTargetOrg =
      schools.find((s: any) => s.id === (userTargetOrgId || activeSchoolId)) || currentOrg;
    const isTargetProvincial = selectedTargetOrg?.type === 'il';

    const roleOptions = isTargetProvincial
      ? [
          'İl MEM Yöneticisi',
          'İl Milli Eğitim Müdürü',
          'İl Milli Eğitim Müdür Yardımcısı',
          'Şube Müdürü',
          'İl Maarif Koordinatörü',
          'AR-GE & Rehberlik Uzmanı',
        ]
      : [
          'İlçe MEM Yöneticisi',
          'İlçe Milli Eğitim Müdürü',
          'Şube Müdürü',
          'İlçe Maarif Koordinatörü',
          'AR-GE & Rehberlik Uzmanı',
        ];

    return (
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-emerald-600 mb-1">
              {roleLabel} · Yetkili ve Kullanıcı Yönetimi
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
              Kurum Kullanıcıları ve Yetkili Hesaplar
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {selectedTargetOrg?.name || orgTitle} bünyesinde panele erişebilecek yeni kullanıcılar ekleyebilir veya mevcut kullanıcıların bilgilerini güncelleyebilirsiniz.
            </p>
          </div>

          {isProvincial && myDistricts.length > 0 && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 min-w-[260px]">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                İşlem Yapılan Birim (İl / Bağlı İlçe)
              </label>
              <select
                value={userTargetOrgId || activeSchoolId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setUserTargetOrgId(nextId);
                  const nextOrg = schools.find((s: any) => s.id === nextId);
                  setNewRegionalUser((prev) => ({
                    ...prev,
                    title: nextOrg?.type === 'il' ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi',
                  }));
                }}
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-emerald-600 cursor-pointer"
              >
                <option value={activeSchoolId}>{orgTitle} (İl MEM Merkez)</option>
                {myDistricts.map((d: any) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (İlçe MEM)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <UserPlus size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Yeni Kullanıcı Ekle</h3>
                <p className="text-xs text-slate-500">
                  Kullanıcı adı veya şifre boş bırakılırsa ad soyada göre otomatik oluşturulur
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
              Hedef Birim: {selectedTargetOrg?.name || orgTitle}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Görev / Ünvan
              </label>
              <select
                value={newRegionalUser.title}
                onChange={(e) => setNewRegionalUser({ ...newRegionalUser, title: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-emerald-600 transition-colors cursor-pointer"
              >
                {roleOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Ad Soyad *
              </label>
              <input
                type="text"
                value={newRegionalUser.name}
                onChange={(e) => setNewRegionalUser({ ...newRegionalUser, name: e.target.value })}
                placeholder="Örn: Ahmet Yılmaz"
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-emerald-600 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Kullanıcı Adı
              </label>
              <input
                type="text"
                value={newRegionalUser.username}
                onChange={(e) => setNewRegionalUser({ ...newRegionalUser, username: e.target.value })}
                placeholder="Oto. Üretilir"
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-emerald-600 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Şifre
              </label>
              <input
                type="text"
                value={newRegionalUser.password}
                onChange={(e) => setNewRegionalUser({ ...newRegionalUser, password: e.target.value })}
                placeholder="Oto. Üretilir"
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-emerald-600 transition-colors"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={handleAddRegionalUser}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-black text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus size={16} />
                <span>Kullanıcıyı Kaydet</span>
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-black text-slate-900">
              Kayıtlı Kullanıcılar ({orgUsers.length})
            </h3>
            <p className="text-xs text-slate-500">
              {selectedTargetOrg?.name || orgTitle} yönetim ekranına giriş yetkisi bulunan kullanıcılar
            </p>
          </div>

          <div className="overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-[11px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-slate-50 px-6 py-3.5 min-w-[180px] border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">Ad Soyad</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-6 py-3.5 whitespace-nowrap">Görev / Rol</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-6 py-3.5 whitespace-nowrap">Kullanıcı Adı</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-6 py-3.5 whitespace-nowrap">Şifre</th>
                  <th className="sticky top-0 z-10 bg-slate-50 px-6 py-3.5 text-right whitespace-nowrap">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orgUsers.map((u: any, idx: number) => {
                  const isMe = currentUser && u.id === currentUser.id;
                  const isPassVisible = Boolean(visiblePasswords[u.id || idx]);
                  return (
                    <tr key={u.id || `${u.username}-${idx}`} className="group bg-white hover:bg-slate-50 transition-colors">
                      <td className="sticky left-0 z-[5] bg-white group-hover:bg-slate-50 px-6 py-4 font-bold text-slate-900 border-r border-slate-100 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)] transition-colors">
                        <div className="flex items-center gap-2">
                          <span>{u.name}</span>
                          {isMe && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-extrabold">
                              Aktif Oturum (Siz)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {u.title ||
                            (u.role === 'provincial_admin'
                              ? 'İl MEM Yöneticisi'
                              : u.role === 'district_admin'
                              ? 'İlçe MEM Yöneticisi'
                              : 'Yönetici')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-bold text-slate-700">{u.username}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-600">
                            {isPassVisible ? u.password || '—' : '••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setVisiblePasswords((prev) => ({
                                ...prev,
                                [u.id || idx]: !prev[u.id || idx],
                              }))
                            }
                            className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
                            title={isPassVisible ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                          >
                            {isPassVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingRegionalUser({
                                id: u.id,
                                name: u.name || '',
                                username: u.username || '',
                                password: u.password || '',
                                title:
                                  u.title ||
                                  (u.role === 'provincial_admin'
                                    ? 'İl MEM Yöneticisi'
                                    : 'İlçe MEM Yöneticisi'),
                              })
                            }
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="Kullanıcıyı Düzenle"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetRegionalUserPassword(u)}
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                            title="Şifreyi Sıfırla"
                          >
                            <Key size={16} />
                          </button>
                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRegionalUser(u)}
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Kullanıcıyı Sil"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {orgUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-xs font-medium">
                      Bu birimde henüz kayıtlı kullanıcı bulunmuyor. Yukarıdaki formdan yeni kullanıcı ekleyebilirsiniz.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 10. PROFİLİM (PRESERVED INTACT)
  // =========================================================================
  const renderProfileSettings = () => (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      <div>
        <div className="text-xs font-bold text-blue-600 mb-1">
          {roleLabel} · Kişisel Hesap Ayarları
        </div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Profilim ve Giriş Bilgilerim
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Kendi ad soyad, görev ünvanı, kullanıcı adı ve şifre bilgilerinizi buradan güncelleyebilirsiniz.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-8 space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <User size={30} />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold mb-1">
              <Shield size={12} />
              <span>{roleLabel}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900">{currentUser?.name}</h2>
            <p className="text-xs text-slate-500">{orgTitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
              Ad Soyad
            </label>
            <input
              type="text"
              value={profileData.name}
              onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
              Görev / Ünvan
            </label>
            <input
              type="text"
              value={profileData.title}
              onChange={(e) => setProfileData({ ...profileData, title: e.target.value })}
              placeholder={isProvincial ? 'İl MEM Yöneticisi' : 'İlçe MEM Yöneticisi'}
              className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
              Kullanıcı Adı
            </label>
            <input
              type="text"
              value={profileData.username}
              onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
              Yeni Şifre (Değiştirmek İsterseniz)
            </label>
            <div className="relative">
              <input
                type={showProfilePassword ? 'text' : 'password'}
                value={profileData.password}
                onChange={(e) => setProfileData({ ...profileData, password: e.target.value })}
                placeholder="Mevcut şifreyi korumak için boş bırakın"
                className="w-full bg-slate-50 border border-slate-200 pl-4 pr-10 py-3 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowProfilePassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showProfilePassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-400">
            Değişiklikler kaydedildiğinde aktif oturumunuz kesintisiz devam eder.
          </span>
          <button
            type="button"
            onClick={handleSaveMyProfile}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-black text-xs transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Save size={16} />
            <span>Değişiklikleri Kaydet</span>
          </button>
        </div>
      </div>
    </div>
  );

  // Edit Regional User Modal
  const renderEditRegionalUserModal = () => {
    if (!editingRegionalUser) return null;
    return (
      <ModalBackdrop
        onClose={() => setEditingRegionalUser(null)}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 print:hidden"
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 max-w-md w-full max-h-[90dvh] overflow-y-auto space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-black text-slate-900">Kullanıcı Bilgilerini Düzenle</h3>
            <button
              type="button"
              onClick={() => setEditingRegionalUser(null)}
              className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Ad Soyad
              </label>
              <input
                type="text"
                value={editingRegionalUser.name}
                onChange={(e) => setEditingRegionalUser({ ...editingRegionalUser, name: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Görev / Ünvan
              </label>
              <input
                type="text"
                value={editingRegionalUser.title || ''}
                onChange={(e) => setEditingRegionalUser({ ...editingRegionalUser, title: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Kullanıcı Adı
              </label>
              <input
                type="text"
                value={editingRegionalUser.username}
                onChange={(e) => setEditingRegionalUser({ ...editingRegionalUser, username: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Şifre
              </label>
              <input
                type="text"
                value={editingRegionalUser.password}
                onChange={(e) => setEditingRegionalUser({ ...editingRegionalUser, password: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditingRegionalUser(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleUpdateRegionalUser}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save size={14} />
              <span>Kaydet</span>
            </button>
          </div>
        </div>
      </ModalBackdrop>
    );
  };

  // Unlinked Schools Binding Modal
  const renderLinkSchoolsModal = () => {
    if (!showLinkSchoolsModal) return null;
    return (
      <ModalBackdrop
        onClose={() => setShowLinkSchoolsModal(false)}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 print:hidden"
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 max-w-lg w-full max-h-[85dvh] flex flex-col gap-4">
          <div className="flex items-start justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-black text-slate-900">Henüz Birime Bağlanmamış Okullar</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {orgTitle} bünyesine eklemek istediğiniz okulları tek tıkla kalıcı olarak bağlayabilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLinkSchoolsModal(false)}
              className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {isProvincial && myDistricts.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Hedef İlçe (Opsiyonel — Boş Bırakılırsa Merkez Okul Olur)
              </label>
              <select
                value={linkTargetDistrictId}
                onChange={(e) => setLinkTargetDistrictId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-slate-900 cursor-pointer"
              >
                <option value="">{orgTitle} Merkez Okulu Olarak Bağla</option>
                {myDistricts.map((d: any) => (
                  <option key={d.id} value={d.id}>
                    {d.name} İlçesine Bağla
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
            {unlinkedSchools.map((sch: any) => {
              const isBusy = linkingSchoolId === sch.id;
              const isAutoShown = allAuthoritySchools.some((a: any) => a.id === sch.id);
              return (
                <div key={sch.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{sch.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {isAutoShown
                        ? 'İsme göre otomatik listeleniyor — kalıcı bağlamak için tıklayın'
                        : 'Herhangi bir il veya ilçeye bağlı değil'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleLinkSchoolToAuthority(sch)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    {isBusy ? 'Bağlanıyor...' : 'Bağla'}
                  </button>
                </div>
              );
            })}
            {unlinkedSchools.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">
                Bağlanmamış okul kalmadı.
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowLinkSchoolsModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Kapat
            </button>
          </div>
        </div>
      </ModalBackdrop>
    );
  };

  // Expose MODULE_META check to avoid unused constant lint warning if needed
  void MODULE_META;

  return (
    <>
      <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex print:hidden">
        {renderSidebar()}
        <div className="lg:ml-72 flex-1 min-h-screen flex flex-col min-w-0">
          {renderTopContextBar()}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {activeTab === 'dashboard' && renderMacroDashboard()}
            {activeTab === 'comparison' && renderComparisonMatrix()}
            {activeTab === 'egm' && (
              <EducationDevelopmentCenterPanel
                authorityId={activeSchoolId}
                orgTitle={orgTitle}
                currentUser={currentUser}
                isProvincial={isProvincial}
                authoritySchools={allAuthoritySchools}
                districts={myDistricts}
                metricsMap={periodMetricsMap}
                activeAcademicYear={state?.activeAcademicYear || '2025-2026'}
                aiEnabled={state?.aiEnabled !== false}
                onToast={showToast}
              />
            )}
            {activeTab === 'okds' && (
              <ArifOkdsEvaluationPanel
                authorityId={activeSchoolId}
                orgTitle={orgTitle}
                currentUser={currentUser}
                isProvincial={isProvincial}
                schools={allAuthoritySchools}
                metricsMap={periodMetricsMap}
                activeAcademicYear={state?.activeAcademicYear || '2025-2026'}
                aiEnabled={state?.aiEnabled !== false}
                onToast={showToast}
              />
            )}
            {activeTab === 'pusula' && renderPusulaReport()}
            {activeTab === 'written_exams' && renderWrittenExamsReport()}
            {activeTab === 'alim' && renderAlimReport()}
            {activeTab === 'arif' && renderArifReport()}
            {activeTab === 'rahle' && renderRahleReport()}
            {activeTab === 'risk_map' && renderAttendanceAndGuidanceReport()}
            {activeTab === 'users' && renderUsersManagement()}
            {activeTab === 'profile' && renderProfileSettings()}
          </main>
        </div>

        <RegionalSchoolExecutiveModal
          school={executiveModalSchool}
          peerSchools={filteredMetrics}
          onClose={() => setExecutiveModalSchoolId(null)}
          onEnterSchoolPanel={handleEnterSchoolPanel}
          onOpenDetailedDrawer={(sch) => {
            setExecutiveModalSchoolId(null);
            setSelectedSchoolId(sch.schoolId);
          }}
          onExportExcel={handleExportSingleSchoolExcel}
          onPrintPdf={handlePrintSingleSchool}
        />

        <RegionalSchoolDrawer
          school={selectedSchoolMetrics}
          orgTitle={orgTitle}
          onClose={() => setSelectedSchoolId(null)}
          onPrintSchool={handlePrintSingleSchool}
        />

        <RegionalBenchmarkModal
          open={showBenchmarkModal}
          orgTitle={orgTitle}
          benchmarks={benchmarks}
          isSaving={isSavingBenchmarks}
          onClose={() => setShowBenchmarkModal(false)}
          onSave={handleSaveBenchmarks}
        />

        {renderEditRegionalUserModal()}
        {renderLinkSchoolsModal()}
      </div>

      <RegionalPrintSheet
        orgTitle={orgTitle}
        roleLabel={roleLabel}
        scopeLabel={currentScopeLabel}
        metricsList={filteredMetrics}
        macro={macroSummary}
        outcomeGaps={regionalOutcomeGaps}
        printSchool={printSchoolTarget}
      />
    </>
  );
};
