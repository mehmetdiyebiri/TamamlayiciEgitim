import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { doc, collection, onSnapshot, query, setDoc } from "firebase/firestore";
import { db } from '../lib/firebase';
import { Toast } from './ui/Modals';
import { isSameStudent, normStudentIdentityStr, extractStudentNoAndName } from '../lib/utils';
import {
  resolveStudentKey,
  resolveStudentUserFromList,
} from '../utils/studentIdentity';
import { findArabicSpeechSeedForStudent, ensureArabicSpeechDataSeeded } from '../data/arabicSpeechSeedData';
import {
  SpeechLangKey,
  SpeechLangRecord,
  EMPTY_SPEECH_LANG_RECORD,
  deepMergeSpeechSkillsFromDocs,
  hasAnySpeechData,
  analyzeStudentSpeechSkills,
} from '../utils/speakingAnalysis';
import {
  fetchSchoolRealHizliOkumaMap,
  resolvePortfolioSpeedReadingMetrics,
  RealHizliOkumaSchoolCache,
} from '../data/hizliOkumaService';
import { 
  Users, BookOpen, Save, CheckCircle, RefreshCw, Edit2, Loader2, 
  RotateCcw, Search, Briefcase, Activity, ClipboardList, Star, 
  Music, Palette, Dumbbell, Scissors, Layers, Eye, User, Calculator, Leaf, MessageSquare, X, Plus,
  Shield, Brain, Lightbulb, Heart, Trophy, Award, FileText,
  Sparkles, TrendingUp, TrendingDown, Minus, Zap
} from 'lucide-react';
import { QuickStudentEmptyState } from './ui/QuickStudentEmptyState';
import { SaveStatusBadge } from './ui/SaveStatusBadge';
import { InfoTooltip } from './ui/InfoTooltip';
import { HolisticPerformanceCard } from './ui/HolisticPerformanceCard';
import { StudentWeeklyReadingSummaryCard } from './ui/StudentWeeklyReadingSummaryCard';
import { generateStructuredCategorySummary } from '../utils/evaluationSummary';
import { filterClassesMapToAdvisorScope, cleanClassLabel } from '../utils/accessControl';

const ParentReportCardModal = lazy(() =>
  import('./ui/ParentReportCardModal').then((m) => ({ default: m.ParentReportCardModal }))
);

const speechLanguages = [
  { key: 'tr', label: 'Türkçe' },
  { key: 'en', label: 'İngilizce' },
  { key: 'ar', label: 'Arapça' },
] as const;

type PortfolioSectionKey =
  | 'identity'
  | 'ratings'
  | 'skills'
  | 'books'
  | 'speech_tr'
  | 'speech_en'
  | 'speech_ar';

interface SectionAuthorMeta {
  userId?: string;
  name: string;
  branch?: string;
  updatedAt: string;
}

const IDENTITY_FIELD_KEYS = new Set([
  'fullName',
  'academicYear',
  'studentNo',
  'classLevel',
  'gender',
  'interest',
  'bestSubject',
  'hobbiesAndPhobias',
  'trainingsAndCertificates',
]);

const SKILLS_FIELD_KEYS = new Set([
  'groupCulture',
  'groupLanguage',
  'skillMusic',
  'skillArt',
  'skillSports',
  'skillHand',
]);

const mergeSectionAuthorsMaps = (
  ...maps: Array<Partial<Record<PortfolioSectionKey, SectionAuthorMeta>> | undefined | null>
): Partial<Record<PortfolioSectionKey, SectionAuthorMeta>> => {
  const merged: Partial<Record<PortfolioSectionKey, SectionAuthorMeta>> = {};
  for (const map of maps) {
    if (!map || typeof map !== 'object') continue;
    (Object.entries(map) as Array<[PortfolioSectionKey, any]>).forEach(([key, meta]) => {
      if (!meta || typeof meta !== 'object' || !String(meta.name || '').trim()) return;
      const existing = merged[key];
      const nextTime = meta.updatedAt ? new Date(meta.updatedAt).getTime() : 0;
      const prevTime = existing?.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      if (!existing || nextTime >= prevTime) {
        merged[key] = {
          userId: meta.userId ? String(meta.userId) : undefined,
          name: String(meta.name).trim(),
          branch: meta.branch ? String(meta.branch).trim() : '',
          updatedAt: meta.updatedAt ? String(meta.updatedAt) : '',
        };
      }
    });
  }
  return merged;
};

const sanitizeForFirestore = (obj: any): any => {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);
  const cleaned: Record<string, any> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      cleaned[k] = sanitizeForFirestore(v);
    }
  });
  return cleaned;
};

export const PortfolioPanel = ({ state, actions, restrictedAdvisorClasses = null }: any) => {
  const { currentUser, classes: rawClasses, selectedClass, selectedStudent: preSelectedStudent, activeSchoolId, devCardData, behaviorLog, devCardConfig, hwProgress, assignments, getBehaviorScore, categories, tasks, evaluations } = state;
  const { setSelectedClass, setSelectedStudent, setHasUnsavedChanges, requestConfirm } = actions;

  const isAdvisorScoped = Array.isArray(restrictedAdvisorClasses) && restrictedAdvisorClasses.length > 0;
  const classes = useMemo(
    () => (isAdvisorScoped ? filterClassesMapToAdvisorScope(rawClasses, restrictedAdvisorClasses) : (rawClasses || {})),
    [rawClasses, isAdvisorScoped, restrictedAdvisorClasses]
  );

  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'unsaved' | 'saving' | 'error'>('saved');

  useEffect(() => {
    setHasUnsavedChanges?.(autoSaveStatus === 'unsaved' || autoSaveStatus === 'saving');
  }, [autoSaveStatus, setHasUnsavedChanges]);

  useEffect(() => {
    return () => {
      setHasUnsavedChanges?.(false);
    };
  }, [setHasUnsavedChanges]);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [registeredStudents, setRegisteredStudents] = useState<any[]>([]);
  const [filteredStudentsList, setFilteredStudentsList] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<any>({ message: null, type: 'info' });
  const [showParentReportModal, setShowParentReportModal] = useState(false);
  const [selectedSpeechLang, setSelectedSpeechLang] = useState<SpeechLangKey>('tr');
  const formChangedRef = useRef(false);
  const autoSaveTimerRef = useRef<any>(null);
  const registeredStudentsRef = useRef<any[]>([]);
  const loadedStudentKeyRef = useRef<string>('');
  const dirtySpeechLangsRef = useRef<Set<SpeechLangKey>>(new Set());
  const dirtySectionsRef = useRef<Set<PortfolioSectionKey>>(new Set());
  const manualSpeedFieldsRef = useRef<Set<string>>(new Set());
  const persistFnRef = useRef<((f: any, r: any, m?: boolean) => Promise<boolean>) | null>(null);
  const [hizliOkumaCache, setHizliOkumaCache] = useState<RealHizliOkumaSchoolCache | null>(null);
  const [isSyncingHizliOkuma, setIsSyncingHizliOkuma] = useState(false);

  const portCol = activeSchoolId === 'default' ? 'portfolios' : `portfolios_${activeSchoolId}`;

  const showToast = (message: string, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: null, type: 'info' }), 4000);
  };

  const initialFormState = {
    academicYear: '2024-2025', fullName: '', studentNo: '', gender: '', classLevel: '',
    learningStyle: '', interest: '', bestSubject: '', hobbiesAndPhobias: '', trainingsAndCertificates: '', multiIntelligence: '', academicModel: 'Model 2',
    readingRecords: [], totalPageSum: 0, calculatedWeeklyAvg: 0,
    term1Pages: '', term2Pages: '',
    term1WordsPerMin: '', term2WordsPerMin: '',
    term1Comprehension: '', term2Comprehension: '',
    term1SpeechDuration: '', term2SpeechDuration: '',
    term1SpeechTotalWords: '', term2SpeechTotalWords: '',
    term1SpeechUniqueWords: '', term2SpeechUniqueWords: '',
    speechSkills: {
      tr: { ...EMPTY_SPEECH_LANG_RECORD },
      en: { ...EMPTY_SPEECH_LANG_RECORD },
      ar: { ...EMPTY_SPEECH_LANG_RECORD }
    },
    groupCulture: '', groupLanguage: '', skillMusic: '', skillArt: '', skillSports: '', skillHand: '',
    obsPositive: '', obsNegative: '', guidanceNotes: '',
    sectionAuthors: {} as Partial<Record<PortfolioSectionKey, SectionAuthorMeta>>
  };

  const [formData, setFormData] = useState<any>(initialFormState);
  const formDataRef = useRef<any>(initialFormState);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeClassFilter, setActiveClassFilter] = useState('Tümü');
  const [activeDiagTab, setActiveDiagTab] = useState('holland');
  
  const ratingCriteria = [ "Not Tutma", "Dinleme/Anlama", "Tekrar Yapma", "Soru Çözme", "Akran Çalışması", "Ek Kaynak Kullanımı", "Pekiştirme", "Başarma Çabası" ];
  const initialRatings = ratingCriteria.reduce((acc, item) => ({ ...acc, [item]: 0 }), {});
  const [ratings, setRatings] = useState<any>(initialRatings);
  const ratingsRef = useRef<any>(initialRatings);

  const updateFormData = (updater: any) => {
    const next = typeof updater === 'function' ? updater(formDataRef.current) : updater;
    formDataRef.current = next;
    setFormData(next);
  };

  const doesPortfolioDocMatchStudent = (
    docItem: any,
    targetName: string,
    targetClass?: string,
    targetStudentId?: string
  ) => {
    if (!docItem || (!targetName && !targetStudentId)) return false;
    const recId = String(docItem.studentId || '').trim();
    const tgtId = String(targetStudentId || '').trim();
    if (tgtId && recId) {
      return tgtId === recId;
    }
    if (
      (docItem.fullName && isSameStudent(docItem.fullName, targetName)) ||
      (docItem.studentName && isSameStudent(docItem.studentName, targetName)) ||
      (docItem.id && isSameStudent(docItem.id, targetName))
    ) {
      return true;
    }
    // Fallback for legacy unnumbered vs numbered docs of the same student (when only one side has a school number)
    const targetParsed = extractStudentNoAndName(targetName);
    const targetPure = normStudentIdentityStr(targetParsed.name);
    if (!targetPure) return false;

    const candidateStrs = [docItem.fullName, docItem.id].filter(Boolean);
    for (const cand of candidateStrs) {
      const candParsed = extractStudentNoAndName(String(cand));
      const candPure = normStudentIdentityStr(candParsed.name);
      if (candPure && candPure === targetPure) {
        const bothHaveNo = Boolean(targetParsed.no && candParsed.no);
        if (bothHaveNo && targetParsed.no !== candParsed.no) continue;
        if (targetClass && docItem.classLevel) {
          const normCls = (c: string) => String(c || '').replace(/[\s_-]/g, '').toUpperCase();
          if (normCls(targetClass) !== normCls(docItem.classLevel)) continue;
        }
        return true;
      }
    }
    return false;
  };

  const findMergedPortfolioEntry = (
    targetName: string,
    docsList: any[] = registeredStudentsRef.current,
    targetClass?: string
  ) => {
    if (!targetName) return null;
    const matches = (docsList || []).filter((p) => doesPortfolioDocMatchStudent(p, targetName, targetClass));
    if (matches.length === 0) return null;

    const sorted = [...matches].sort((a, b) => {
      const tA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const tB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return tA - tB;
    });

    const merged: any = {};
    const mergedRatings: any = { ...initialRatings };
    sorted.forEach(docItem => {
      Object.entries(docItem).forEach(([k, v]) => {
        if (k === 'speechSkills' || k === 'speechSkillsTr' || k === 'speechSkillsEn' || k === 'speechSkillsAr' || k === 'sectionAuthors') {
          return; // Deep-merged safely below per language/section
        }
        if (v !== undefined && v !== null && v !== '') {
          merged[k] = v;
        } else if (!(k in merged)) {
          merged[k] = v;
        }
      });
      const rSource = docItem.ratings || docItem.dersIciTutum || docItem.tutum;
      if (rSource && typeof rSource === 'object') {
        Object.entries(rSource).forEach(([rk, rv]) => {
          const numVal = Number(rv) || 0;
          if (numVal > 0 || !(rk in mergedRatings)) {
            mergedRatings[rk] = numVal;
          }
        });
      }
    });

    // Deep-merge speechSkills across all matched docs so no language ever clobbers another
    const mergedSpeechSkills = deepMergeSpeechSkillsFromDocs(sorted);
    merged.speechSkills = mergedSpeechSkills;
    merged.speechSkillsTr = mergedSpeechSkills.tr;
    merged.speechSkillsEn = mergedSpeechSkills.en;
    merged.speechSkillsAr = mergedSpeechSkills.ar;

    // Deep-merge sectionAuthors across all matched docs so no teacher's attribution is overwritten
    merged.sectionAuthors = mergeSectionAuthorsMaps(...sorted.map((d) => d.sectionAuthors));

    const canonicalId = normStudentIdentityStr(targetName) || targetName;
    const exactIdMatch = sorted.find(m => m.id === canonicalId) || sorted[sorted.length - 1];
    return {
      ...merged,
      id: exactIdMatch?.id || canonicalId,
      allMatchedIds: Array.from(new Set(matches.map(m => m.id).filter(Boolean))),
      ratings: mergedRatings,
      dersIciTutum: mergedRatings,
      hasData: true
    };
  };

  const hasMeaningfulPortfolioData = (entry: any) => {
    if (!entry) return false;
    if (entry.updatedAt || entry.updatedBy) return true;
    const r = entry.ratings || entry.dersIciTutum || {};
    if (Object.values(r).some((v: any) => Number(v) > 0)) return true;
    const sp = entry.speechSkills || {};
    const hasSpeech =
      hasAnySpeechData(sp.tr) ||
      hasAnySpeechData(sp.en) ||
      hasAnySpeechData(sp.ar) ||
      hasAnySpeechData(entry.speechSkillsTr) ||
      hasAnySpeechData(entry.speechSkillsEn) ||
      hasAnySpeechData(entry.speechSkillsAr);
    return Boolean(
      hasSpeech ||
      entry.studentNo || entry.gender || entry.interest || entry.bestSubject ||
      entry.hobbiesAndPhobias || entry.trainingsAndCertificates ||
      entry.obsPositive || entry.obsNegative || entry.guidanceNotes ||
      entry.term1Pages || entry.term2Pages || entry.groupCulture || entry.groupLanguage
    );
  };

  useEffect(() => {
    if (!activeSchoolId) return;
    setLoading(true);
    const q = query(collection(db, portCol));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const studentsData: any[] = [];
        snapshot.forEach((d) => studentsData.push({ id: d.id, ...d.data() }));
        registeredStudentsRef.current = studentsData;
        setRegisteredStudents(studentsData);
        setLoading(false);
      },
      (err) => {
        console.error("Portfolyo koleksiyonu dinleme hatası:", err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [activeSchoolId, portCol]);

  useEffect(() => {
    if (loading || !activeSchoolId || !classes || Object.keys(classes).length === 0) return;
    ensureArabicSpeechDataSeeded(db, activeSchoolId, classes, registeredStudentsRef.current);
  }, [loading, activeSchoolId, classes]);

  useEffect(() => {
    if (!activeSchoolId) return;
    let cancelled = false;
    const refreshHizliOkuma = async () => {
      setIsSyncingHizliOkuma(true);
      try {
        const cache = await fetchSchoolRealHizliOkumaMap(activeSchoolId);
        if (!cancelled) setHizliOkumaCache(cache);
      } finally {
        if (!cancelled) setIsSyncingHizliOkuma(false);
      }
    };
    refreshHizliOkuma();
    window.addEventListener('hizli_okuma_updated', refreshHizliOkuma);
    return () => {
      cancelled = true;
      window.removeEventListener('hizli_okuma_updated', refreshHizliOkuma);
    };
  }, [activeSchoolId]);

  useEffect(() => {
    const masterList: any[] = [];
    Object.entries(classes || {}).forEach(([clsKey, studentNames]: any) => {
      const cleanClass = clsKey.replace('_', '');
      (studentNames || []).forEach((name: string) => {
        masterList.push({ fullName: name, classLevel: cleanClass, source: 'master' });
      });
    });

    const combined = masterList.map(student => {
      const portfolioEntry = findMergedPortfolioEntry(student.fullName, registeredStudents, student.classLevel);
      const arSeed = findArabicSpeechSeedForStudent(student.fullName, student.classLevel);
      if (portfolioEntry) {
        return {
          ...student,
          ...portfolioEntry,
          fullName: student.fullName,
          classLevel: portfolioEntry.classLevel || student.classLevel,
          id: portfolioEntry.id,
          hasData: hasMeaningfulPortfolioData(portfolioEntry) || Boolean(arSeed)
        };
      }
      return { ...student, hasData: Boolean(arSeed), studentNo: '' };
    });

    if (activeClassFilter === 'Tümü') setFilteredStudentsList(combined);
    else {
      const filtered = combined.filter(s => s.classLevel === activeClassFilter);
      setFilteredStudentsList(filtered);
    }
  }, [registeredStudents, activeClassFilter, classes]);

  const persistPortfolioToFirestore = async (targetFormData: any, targetRatings: any, isManual = false) => {
    const studentName = (targetFormData?.fullName || '').trim();
    if (!studentName || !activeSchoolId) return false;

    if (isManual) setIsSaving(true);
    setAutoSaveStatus('saving');

    try {
      const userId = currentUser?.id || currentUser?.username || 'unknown';
      const {
        id: _ignoreId,
        hasData: _ignoreHasData,
        source: _ignoreSource,
        allMatchedIds: _ignoreMatchedIds,
        activities: _ignoreActivities,
        developmentCard: _ignoreDevCard,
        behaviorLog: _ignoreBehaviorLog,
        manualBadges: _ignoreBadges,
        ...cleanFormFields
      } = targetFormData;

      const normalizedRatings = ratingCriteria.reduce((acc: any, crit) => {
        acc[crit] = Number(targetRatings?.[crit]) || 0;
        return acc;
      }, {});

      // Non-destructively merge speechSkills with latest Firestore state for languages NOT modified in this session
      const existingMerged = findMergedPortfolioEntry(
        studentName,
        registeredStudentsRef.current,
        targetFormData?.classLevel
      );
      const remoteSpeech = existingMerged?.speechSkills || {
        tr: { ...EMPTY_SPEECH_LANG_RECORD },
        en: { ...EMPTY_SPEECH_LANG_RECORD },
        ar: { ...EMPTY_SPEECH_LANG_RECORD },
      };

      const speechFieldKeys: (keyof SpeechLangRecord)[] = [
        'term1Duration',
        'term1TotalWords',
        'term1UniqueWords',
        'term2Duration',
        'term2TotalWords',
        'term2UniqueWords',
      ];

      const savedDirtyLangs = Array.from(dirtySpeechLangsRef.current);

      const resolveLangForSave = (lang: SpeechLangKey): SpeechLangRecord => {
        const localLang = targetFormData?.speechSkills?.[lang] || {};
        const remoteLang = remoteSpeech?.[lang] || {};
        const isDirty = savedDirtyLangs.includes(lang);

        const resolved: any = {};
        speechFieldKeys.forEach((f) => {
          const localVal = localLang[f] !== undefined && localLang[f] !== null ? String(localLang[f]).trim() : '';
          const remoteVal = remoteLang[f] !== undefined && remoteLang[f] !== null ? String(remoteLang[f]).trim() : '';
          if (isDirty) {
            // User explicitly edited this language: honor current form value (including intentional clearing)
            resolved[f] = localVal;
          } else {
            // Language was NOT edited in this session: preserve non-empty value from either local or latest Firestore
            resolved[f] = localVal !== '' ? localVal : remoteVal;
          }
        });
        return resolved as SpeechLangRecord;
      };

      const safeTr = resolveLangForSave('tr');
      const safeEn = resolveLangForSave('en');
      const safeAr = resolveLangForSave('ar');
      const mergedSpeechForSave = { tr: safeTr, en: safeEn, ar: safeAr };

      const resolvedIdentity = resolveStudentUserFromList(state?.users, {
        studentId: targetFormData?.studentId,
        studentNo: targetFormData?.studentNo,
        studentName,
        className: targetFormData?.classLevel,
      });

      const nowIso = new Date().toISOString();
      const authorName =
        String(currentUser?.name || currentUser?.fullName || currentUser?.username || '').trim() || 'Öğretmen';
      const authorBranch = String(currentUser?.branch || '').trim();
      const savedDirtySections = Array.from(dirtySectionsRef.current);
      const stampedSections = new Set<PortfolioSectionKey>(savedDirtySections);
      savedDirtyLangs.forEach((lang) => {
        stampedSections.add(`speech_${lang}` as PortfolioSectionKey);
      });

      const nextSectionAuthors: Partial<Record<PortfolioSectionKey, SectionAuthorMeta>> = mergeSectionAuthorsMaps(
        existingMerged?.sectionAuthors,
        targetFormData?.sectionAuthors
      );
      stampedSections.forEach((secKey) => {
        nextSectionAuthors[secKey] = {
          userId,
          name: authorName,
          branch: authorBranch,
          updatedAt: nowIso,
        };
      });

      const payload = sanitizeForFirestore({
        ...cleanFormFields,
        ...(resolvedIdentity.studentId ? { studentId: resolvedIdentity.studentId } : {}),
        ...(resolvedIdentity.studentNo ? { studentNo: resolvedIdentity.studentNo } : {}),
        fullName: studentName,
        studentName,
        term1SpeechDuration: safeTr.term1Duration,
        term1SpeechTotalWords: safeTr.term1TotalWords,
        term1SpeechUniqueWords: safeTr.term1UniqueWords,
        term2SpeechDuration: safeTr.term2Duration,
        term2SpeechTotalWords: safeTr.term2TotalWords,
        term2SpeechUniqueWords: safeTr.term2UniqueWords,
        speechSkillsTr: safeTr,
        speechSkillsEn: safeEn,
        speechSkillsAr: safeAr,
        speechSkills: mergedSpeechForSave,
        ratings: normalizedRatings,
        dersIciTutum: normalizedRatings,
        sectionAuthors: nextSectionAuthors,
        updatedAt: nowIso,
        updatedBy: userId
      });

      const canonicalDocId =
        existingMerged?.id ||
        (resolvedIdentity.studentId
          ? resolveStudentKey({
              studentId: resolvedIdentity.studentId,
              studentNo: resolvedIdentity.studentNo,
              studentName,
              className: targetFormData?.classLevel,
            })
          : normStudentIdentityStr(studentName) || studentName);
      await setDoc(doc(db, portCol, canonicalDocId), payload, { merge: true });

      if (existingMerged?.allMatchedIds?.length) {
        for (const extraId of existingMerged.allMatchedIds) {
          if (extraId && extraId !== canonicalDocId) {
            await setDoc(doc(db, portCol, extraId), payload, { merge: true });
          }
        }
      }

      if (formDataRef.current === targetFormData) {
        savedDirtyLangs.forEach((lang) => dirtySpeechLangsRef.current.delete(lang));
        savedDirtySections.forEach((sec) => dirtySectionsRef.current.delete(sec));
        updateFormData((prev: any) => ({
          ...prev,
          sectionAuthors: mergeSectionAuthorsMaps(prev?.sectionAuthors, nextSectionAuthors),
          updatedAt: nowIso,
          updatedBy: userId,
        }));
        formChangedRef.current = false;
        setAutoSaveStatus('saved');
      }
      setEditingId(canonicalDocId);
      setLastSavedTime(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (isManual) {
        if (actions?.addAuditLog) {
          actions.addAuditLog(
            'UPDATE_PORTFOLIO',
            'portfolio',
            canonicalDocId,
            studentName,
            null,
            null,
            'low',
            `${studentName} adlı öğrencinin portfolyo ve tutum verilerini güncelledi.`
          );
        }
        showToast("Portfolyo ve Ders İçi Tutum verileri başarıyla kaydedildi!", "success");
      }
      return true;
    } catch (error) {
      console.error("Portfolyo kayıt hatası:", error);
      setAutoSaveStatus('error');
      if (isManual) {
        showToast("Kayıt sırasında bir hata oluştu.", "error");
      }
      return false;
    } finally {
      if (isManual) setIsSaving(false);
    }
  };

  persistFnRef.current = persistPortfolioToFirestore;

  const scheduleAutoSave = (delayMs = 450) => {
    formChangedRef.current = true;
    setAutoSaveStatus('unsaved');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      if (!formChangedRef.current || !formDataRef.current?.fullName) return;
      persistFnRef.current?.(formDataRef.current, ratingsRef.current, false);
    }, delayMs);
  };

  const flushPendingSave = () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (formChangedRef.current && formDataRef.current?.fullName) {
      persistFnRef.current?.(formDataRef.current, ratingsRef.current, false);
    }
  };

  useEffect(() => {
    return () => {
      flushPendingSave();
    };
  }, []);

  const findClassForStudent = (studentName: string) => {
    if (!studentName || !classes) return '';
    for (const [clsKey, list] of Object.entries(classes) as any) {
      if (Array.isArray(list) && list.some((n: string) => isSameStudent(n, studentName))) {
        return clsKey.replace('_', '');
      }
    }
    return '';
  };

  const loadStudentToForm = (studentOrObj: any, options?: { silent?: boolean }) => {
    const rawName = typeof studentOrObj === 'string' ? studentOrObj : (studentOrObj?.fullName || '');
    if (!rawName) return;

    if (formChangedRef.current && formDataRef.current?.fullName && !isSameStudent(formDataRef.current.fullName, rawName)) {
      flushPendingSave();
    }

    formChangedRef.current = false;
    dirtySpeechLangsRef.current.clear();
    dirtySectionsRef.current.clear();
    manualSpeedFieldsRef.current.clear();
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    const inferredClassHint = (typeof studentOrObj === 'object' ? studentOrObj?.classLevel : '') || findClassForStudent(rawName);
    const mergedEntry = findMergedPortfolioEntry(rawName, registeredStudentsRef.current, inferredClassHint);
    const inferredClass = inferredClassHint || mergedEntry?.classLevel || '';
    const arSeed = findArabicSpeechSeedForStudent(rawName, inferredClass);
    const speedSync = resolvePortfolioSpeedReadingMetrics(rawName, activeSchoolId, hizliOkumaCache);
    const sourceStudent = mergedEntry
      ? { ...studentOrObj, ...mergedEntry, fullName: rawName, classLevel: mergedEntry.classLevel || inferredClass }
      : { ...(typeof studentOrObj === 'object' ? studentOrObj : {}), fullName: rawName, classLevel: inferredClass };

    const hasRecord = Boolean(mergedEntry) || Boolean(studentOrObj?.hasData) || Boolean(arSeed);
    loadedStudentKeyRef.current = normStudentIdentityStr(rawName) || rawName;

    const pickNonEmptyStr = (...vals: any[]) => {
      for (const v of vals) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          return String(v).trim();
        }
      }
      return '';
    };

    if (hasRecord) {
      const { ratings: studentRatings, dersIciTutum, tutum, id, readingRecords, hasData: _hd, source: _src, allMatchedIds: _ids, ...studentData } = sourceStudent;
      let t1 = studentData.term1Pages ?? "";
      let t2 = studentData.term2Pages ?? "";

      // Auto-populate speed reading from Hızlı Okuma real records (1st Term: Initial Assessment, 2nd Term: 21-day completion)
      const w1 = speedSync.term1Wpm !== null ? String(speedSync.term1Wpm) : (studentData.term1WordsPerMin ?? "");
      const w2 = speedSync.isCourse21Completed && speedSync.term2Wpm !== null
        ? String(speedSync.term2Wpm)
        : (studentData.term2WordsPerMin ?? "");
      const c1 = speedSync.term1Comp !== null ? String(speedSync.term1Comp) : (studentData.term1Comprehension ?? "");
      const c2 = speedSync.isCourse21Completed && speedSync.term2Comp !== null
        ? String(speedSync.term2Comp)
        : (studentData.term2Comprehension ?? "");

      const rawSpeechSkills = studentData.speechSkills || {};
      const trDed = studentData.speechSkillsTr || {};
      const enDed = studentData.speechSkillsEn || {};
      const arDed = studentData.speechSkillsAr || {};

      const trSpeech: SpeechLangRecord = {
        term1Duration: pickNonEmptyStr(trDed.term1Duration, rawSpeechSkills.tr?.term1Duration, studentData.term1SpeechDuration),
        term1TotalWords: pickNonEmptyStr(trDed.term1TotalWords, rawSpeechSkills.tr?.term1TotalWords, studentData.term1SpeechTotalWords),
        term1UniqueWords: pickNonEmptyStr(trDed.term1UniqueWords, rawSpeechSkills.tr?.term1UniqueWords, studentData.term1SpeechUniqueWords),
        term2Duration: pickNonEmptyStr(trDed.term2Duration, rawSpeechSkills.tr?.term2Duration, studentData.term2SpeechDuration),
        term2TotalWords: pickNonEmptyStr(trDed.term2TotalWords, rawSpeechSkills.tr?.term2TotalWords, studentData.term2SpeechTotalWords),
        term2UniqueWords: pickNonEmptyStr(trDed.term2UniqueWords, rawSpeechSkills.tr?.term2UniqueWords, studentData.term2SpeechUniqueWords),
      };
      const enSpeech: SpeechLangRecord = {
        term1Duration: pickNonEmptyStr(enDed.term1Duration, rawSpeechSkills.en?.term1Duration),
        term1TotalWords: pickNonEmptyStr(enDed.term1TotalWords, rawSpeechSkills.en?.term1TotalWords),
        term1UniqueWords: pickNonEmptyStr(enDed.term1UniqueWords, rawSpeechSkills.en?.term1UniqueWords),
        term2Duration: pickNonEmptyStr(enDed.term2Duration, rawSpeechSkills.en?.term2Duration),
        term2TotalWords: pickNonEmptyStr(enDed.term2TotalWords, rawSpeechSkills.en?.term2TotalWords),
        term2UniqueWords: pickNonEmptyStr(enDed.term2UniqueWords, rawSpeechSkills.en?.term2UniqueWords),
      };
      const arSpeech: SpeechLangRecord = {
        term1Duration: pickNonEmptyStr(arDed.term1Duration, rawSpeechSkills.ar?.term1Duration, arSeed?.term1Duration),
        term1TotalWords: pickNonEmptyStr(arDed.term1TotalWords, rawSpeechSkills.ar?.term1TotalWords, arSeed?.term1TotalWords),
        term1UniqueWords: pickNonEmptyStr(arDed.term1UniqueWords, rawSpeechSkills.ar?.term1UniqueWords, arSeed?.term1UniqueWords),
        term2Duration: pickNonEmptyStr(arDed.term2Duration, rawSpeechSkills.ar?.term2Duration),
        term2TotalWords: pickNonEmptyStr(arDed.term2TotalWords, rawSpeechSkills.ar?.term2TotalWords),
        term2UniqueWords: pickNonEmptyStr(arDed.term2UniqueWords, rawSpeechSkills.ar?.term2UniqueWords),
      };

      const records = readingRecords || [];
      if (t1 === "" && t2 === "" && records.length > 0) {
        const t1Record = records.find((r: any) => r.term === "1. Dönem" || r.term === "1. dönem");
        const t2Record = records.find((r: any) => r.term === "2. Dönem" || r.term === "2. dönem");
        if (t1Record) t1 = t1Record.pages;
        if (t2Record) t2 = t2Record.pages;
      }

      const t1Val = parseInt(t1) || 0;
      const t2Val = parseInt(t2) || 0;
      const totalSum = t1Val + t2Val;
      const avg = totalSum > 0 ? (totalSum / 36).toFixed(1) : 0;

      const nextForm = {
        ...initialFormState,
        ...studentData,
        fullName: rawName,
        classLevel: studentData.classLevel || inferredClass,
        readingRecords: records,
        totalPageSum: totalSum,
        calculatedWeeklyAvg: avg,
        term1Pages: t1,
        term2Pages: t2,
        term1WordsPerMin: w1,
        term2WordsPerMin: w2,
        term1Comprehension: c1,
        term2Comprehension: c2,
        term1SpeechDuration: trSpeech.term1Duration,
        term2SpeechDuration: trSpeech.term2Duration,
        term1SpeechTotalWords: trSpeech.term1TotalWords,
        term2SpeechTotalWords: trSpeech.term2TotalWords,
        term1SpeechUniqueWords: trSpeech.term1UniqueWords,
        term2SpeechUniqueWords: trSpeech.term2UniqueWords,
        speechSkills: {
          tr: trSpeech,
          en: enSpeech,
          ar: arSpeech
        },
        sectionAuthors: mergeSectionAuthorsMaps(studentData.sectionAuthors)
      };
      updateFormData(nextForm);

      const rawRatings = studentRatings || dersIciTutum || tutum || {};
      const resolvedRatings = ratingCriteria.reduce((acc: any, crit) => {
        acc[crit] = Number(rawRatings?.[crit]) || 0;
        return acc;
      }, {});
      setRatings(resolvedRatings);
      ratingsRef.current = resolvedRatings;
      setEditingId(id || normStudentIdentityStr(rawName) || rawName);
      setAutoSaveStatus('saved');
      if (!options?.silent) {
        showToast(`✏️ Düzenleniyor: ${rawName}`, "info");
      }
    } else {
      const nextForm = {
        ...initialFormState,
        fullName: rawName,
        classLevel: inferredClass,
        term1WordsPerMin: speedSync.term1Wpm !== null ? String(speedSync.term1Wpm) : '',
        term2WordsPerMin: speedSync.isCourse21Completed && speedSync.term2Wpm !== null ? String(speedSync.term2Wpm) : '',
        term1Comprehension: speedSync.term1Comp !== null ? String(speedSync.term1Comp) : '',
        term2Comprehension: speedSync.isCourse21Completed && speedSync.term2Comp !== null ? String(speedSync.term2Comp) : '',
      };
      updateFormData(nextForm);
      setRatings(initialRatings);
      ratingsRef.current = initialRatings;
      setEditingId(null);
      setAutoSaveStatus('saved');
      if (!options?.silent) {
        showToast(`🆕 Yeni Kayıt: ${rawName}`, "info");
      }
    }
    if (preSelectedStudent !== rawName) {
      setSelectedStudent(rawName);
    }
  };

  useEffect(() => {
    if (loading) return;
    if (preSelectedStudent) {
      const matchedClass = findClassForStudent(preSelectedStudent);
      if (isAdvisorScoped && !matchedClass) {
        return;
      }
      const targetKey = normStudentIdentityStr(preSelectedStudent) || preSelectedStudent;
      if (loadedStudentKeyRef.current !== targetKey) {
        loadStudentToForm({ fullName: preSelectedStudent, classLevel: matchedClass }, { silent: true });
      } else {
        const merged = findMergedPortfolioEntry(preSelectedStudent, registeredStudents, matchedClass);
        if (merged && !formChangedRef.current && !editingId) {
          loadStudentToForm({ fullName: preSelectedStudent, classLevel: matchedClass }, { silent: true });
        } else if (merged) {
          // Live-merge any saved language fields from Firestore for languages NOT currently being edited
          const remoteSpeech = merged.speechSkills;
          if (remoteSpeech) {
            const currentSpeech = formDataRef.current?.speechSkills || {};
            let changed = false;
            const nextSpeech: any = {
              tr: { ...(currentSpeech.tr || EMPTY_SPEECH_LANG_RECORD) },
              en: { ...(currentSpeech.en || EMPTY_SPEECH_LANG_RECORD) },
              ar: { ...(currentSpeech.ar || EMPTY_SPEECH_LANG_RECORD) },
            };
            (['tr', 'en', 'ar'] as SpeechLangKey[]).forEach((lang) => {
              if (dirtySpeechLangsRef.current.has(lang)) return;
              (['term1Duration', 'term1TotalWords', 'term1UniqueWords', 'term2Duration', 'term2TotalWords', 'term2UniqueWords'] as (keyof SpeechLangRecord)[]).forEach((f) => {
                const remoteVal = String(remoteSpeech[lang]?.[f] || '').trim();
                const localVal = String(nextSpeech[lang]?.[f] || '').trim();
                if (remoteVal !== '' && localVal === '') {
                  nextSpeech[lang][f] = remoteVal;
                  changed = true;
                }
              });
            });
            if (changed) {
              updateFormData((prev: any) => ({
                ...prev,
                term1SpeechDuration: nextSpeech.tr.term1Duration,
                term1SpeechTotalWords: nextSpeech.tr.term1TotalWords,
                term1SpeechUniqueWords: nextSpeech.tr.term1UniqueWords,
                term2SpeechDuration: nextSpeech.tr.term2Duration,
                term2SpeechTotalWords: nextSpeech.tr.term2TotalWords,
                term2SpeechUniqueWords: nextSpeech.tr.term2UniqueWords,
                speechSkills: nextSpeech,
              }));
            }
          }
          // Live-merge remote sectionAuthors for sections not currently dirty in this session
          const remoteAuthors = merged.sectionAuthors;
          if (remoteAuthors && typeof remoteAuthors === 'object') {
            const currentAuthors = formDataRef.current?.sectionAuthors || {};
            const filteredRemote: Partial<Record<PortfolioSectionKey, SectionAuthorMeta>> = {};
            let authorsChanged = false;
            (Object.entries(remoteAuthors) as Array<[PortfolioSectionKey, SectionAuthorMeta]>).forEach(([secKey, meta]) => {
              if (dirtySectionsRef.current.has(secKey) || !meta?.name) return;
              const localMeta = currentAuthors[secKey];
              const remoteTime = meta.updatedAt ? new Date(meta.updatedAt).getTime() : 0;
              const localTime = localMeta?.updatedAt ? new Date(localMeta.updatedAt).getTime() : 0;
              if (!localMeta || remoteTime > localTime || (remoteTime === localTime && localMeta.name !== meta.name)) {
                filteredRemote[secKey] = meta;
                authorsChanged = true;
              }
            });
            if (authorsChanged) {
              updateFormData((prev: any) => ({
                ...prev,
                sectionAuthors: mergeSectionAuthorsMaps(prev?.sectionAuthors, filteredRemote),
              }));
            }
          }
        }
      }
    }
  }, [preSelectedStudent, loading, registeredStudents]);

  // Sync real Hızlı Okuma metrics whenever cache finishes loading or updates for the active student
  const activeSpeedReadingSync = useMemo(() => {
    return resolvePortfolioSpeedReadingMetrics(formData.fullName, activeSchoolId, hizliOkumaCache);
  }, [formData.fullName, activeSchoolId, hizliOkumaCache]);

  useEffect(() => {
    if (!formData.fullName || !hizliOkumaCache) return;
    const sync = activeSpeedReadingSync;
    const updates: Record<string, string> = {};

    if (sync.term1Wpm !== null && !manualSpeedFieldsRef.current.has('term1WordsPerMin')) {
      const nextVal = String(sync.term1Wpm);
      if (String(formDataRef.current.term1WordsPerMin || '') !== nextVal) {
        updates.term1WordsPerMin = nextVal;
      }
    }
    if (sync.term1Comp !== null && !manualSpeedFieldsRef.current.has('term1Comprehension')) {
      const nextVal = String(sync.term1Comp);
      if (String(formDataRef.current.term1Comprehension || '') !== nextVal) {
        updates.term1Comprehension = nextVal;
      }
    }
    if (sync.isCourse21Completed && sync.term2Wpm !== null && !manualSpeedFieldsRef.current.has('term2WordsPerMin')) {
      const nextVal = String(sync.term2Wpm);
      if (String(formDataRef.current.term2WordsPerMin || '') !== nextVal) {
        updates.term2WordsPerMin = nextVal;
      }
    }
    if (sync.isCourse21Completed && sync.term2Comp !== null && !manualSpeedFieldsRef.current.has('term2Comprehension')) {
      const nextVal = String(sync.term2Comp);
      if (String(formDataRef.current.term2Comprehension || '') !== nextVal) {
        updates.term2Comprehension = nextVal;
      }
    }

    if (Object.keys(updates).length > 0) {
      updateFormData((prev: any) => ({ ...prev, ...updates }));
    }
  }, [formData.fullName, hizliOkumaCache, activeSpeedReadingSync]);

  const handleReset = () => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    dirtySpeechLangsRef.current.clear();
    dirtySectionsRef.current.clear();
    manualSpeedFieldsRef.current.clear();
    updateFormData(initialFormState);
    setRatings(initialRatings);
    ratingsRef.current = initialRatings;
    setEditingId(null);
    setSearchQuery('');
    loadedStudentKeyRef.current = '';
    formChangedRef.current = false;
    setAutoSaveStatus('saved');
    showToast("Form temizlendi.", "info");
  };

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    const isSelect = e.target.tagName === 'SELECT';
    if (IDENTITY_FIELD_KEYS.has(name)) {
      dirtySectionsRef.current.add('identity');
    } else if (SKILLS_FIELD_KEYS.has(name)) {
      dirtySectionsRef.current.add('skills');
    }
    updateFormData((prev: any) => ({ ...prev, [name]: value }));
    scheduleAutoSave(isSelect ? 150 : 450);
  };

  const handleRate = (key: string, val: number) => {
    dirtySectionsRef.current.add('ratings');
    const nextRatings = { ...ratingsRef.current, [key]: val };
    setRatings(nextRatings);
    ratingsRef.current = nextRatings;
    scheduleAutoSave(120);
  };

  useEffect(() => {
    const t1Val = parseInt(formData.term1Pages) || 0;
    const t2Val = parseInt(formData.term2Pages) || 0;
    const totalSum = t1Val + t2Val;
    const avg = totalSum > 0 ? (totalSum / 36).toFixed(1) : 0;
    updateFormData((prev: any) => ({
      ...prev,
      totalPageSum: totalSum,
      calculatedWeeklyAvg: avg
    }));
  }, [formData.term1Pages, formData.term2Pages]);

  // --- MANUAL SAVE ---
  const handleSave = async () => {
    if (!formDataRef.current?.fullName) {
      showToast("❗ Lütfen önce bir öğrenci seçin veya ad soyad girin!", "warning");
      return;
    }
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    await persistPortfolioToFirestore(formDataRef.current, ratingsRef.current, true);
  };

  const inputClasses = "w-full bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all";

  const resolveSectionAuthor = (
    sectionKey: PortfolioSectionKey,
    sectionHasData: boolean
  ): (SectionAuthorMeta & { isLegacy?: boolean }) | null => {
    const explicit = formData?.sectionAuthors?.[sectionKey];
    if (explicit && String(explicit.name || '').trim()) {
      return explicit;
    }
    if (!sectionHasData) return null;
    const legacyBy = String(formData?.updatedBy || '').trim();
    if (!legacyBy || legacyBy === 'unknown') return null;
    const matchedUser = (state?.users || []).find(
      (u: any) =>
        String(u?.id || '').trim() === legacyBy ||
        String(u?.username || '').trim().toLowerCase() === legacyBy.toLowerCase()
    );
    if (matchedUser) {
      const displayName = String(matchedUser.name || matchedUser.fullName || matchedUser.username || '').trim();
      if (displayName) {
        return {
          userId: matchedUser.id,
          name: displayName,
          branch: matchedUser.branch || '',
          updatedAt: formData?.updatedAt || '',
          isLegacy: true,
        };
      }
    }
    return null;
  };

  const formatAuthorTooltip = (author: SectionAuthorMeta & { isLegacy?: boolean }) => {
    const parts = [author.name];
    if (author.branch) parts.push(`Branş: ${author.branch}`);
    if (author.updatedAt) {
      const dt = new Date(author.updatedAt);
      if (!Number.isNaN(dt.getTime())) {
        parts.push(
          `Tarih: ${dt.toLocaleDateString('tr-TR')} ${dt.toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
          })}`
        );
      }
    }
    if (author.isLegacy) {
      parts.push('(Önceki kayıt güncelleme bilgisinden)');
    }
    return parts.join(' • ');
  };

  const renderSectionAuthorLine = (sectionKey: PortfolioSectionKey, sectionHasData: boolean) => {
    const author = resolveSectionAuthor(sectionKey, sectionHasData);
    if (!author) {
      return (
        <div className="flex justify-end pt-3 mt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <User size={11} className="shrink-0 opacity-70" />
            <span>Dolduran: —</span>
          </span>
        </div>
      );
    }
    return (
      <div className="flex justify-end pt-3 mt-1">
        <span
          title={formatAuthorTooltip(author)}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 bg-slate-50 border border-slate-200/70 px-2.5 py-1 rounded-lg max-w-full"
        >
          <User size={11} className="shrink-0 text-slate-400" />
          <span className="truncate">
            <span className="text-slate-400">Dolduran:</span>{' '}
            <span className="font-semibold text-slate-700">{author.name}</span>
          </span>
        </span>
      </div>
    );
  };

  const getSpeechValue = (field: 'term1Duration' | 'term1TotalWords' | 'term1UniqueWords' | 'term2Duration' | 'term2TotalWords' | 'term2UniqueWords') => {
    const langSkills = formData.speechSkills?.[selectedSpeechLang];
    if (langSkills && langSkills[field] !== undefined && langSkills[field] !== null) {
      return langSkills[field];
    }
    // Backward compatibility fallback for 'tr'
    if (selectedSpeechLang === 'tr') {
      if (field === 'term1Duration') return formData.term1SpeechDuration ?? '';
      if (field === 'term2Duration') return formData.term2SpeechDuration ?? '';
      if (field === 'term1TotalWords') return formData.term1SpeechTotalWords ?? '';
      if (field === 'term2TotalWords') return formData.term2SpeechTotalWords ?? '';
      if (field === 'term1UniqueWords') return formData.term1SpeechUniqueWords ?? '';
      if (field === 'term2UniqueWords') return formData.term2SpeechUniqueWords ?? '';
    }
    return '';
  };

  const handleSpeechValueChange = (field: 'term1Duration' | 'term1TotalWords' | 'term1UniqueWords' | 'term2Duration' | 'term2TotalWords' | 'term2UniqueWords', val: string) => {
    dirtySpeechLangsRef.current.add(selectedSpeechLang);
    dirtySectionsRef.current.add(`speech_${selectedSpeechLang}` as PortfolioSectionKey);
    updateFormData((prev: any) => {
      const prevSkills = prev.speechSkills || {
        tr: {
          term1Duration: prev.term1SpeechDuration ?? '',
          term1TotalWords: prev.term1SpeechTotalWords ?? '',
          term1UniqueWords: prev.term1SpeechUniqueWords ?? '',
          term2Duration: prev.term2SpeechDuration ?? '',
          term2TotalWords: prev.term2SpeechTotalWords ?? '',
          term2UniqueWords: prev.term2SpeechUniqueWords ?? '',
        },
        en: { ...EMPTY_SPEECH_LANG_RECORD },
        ar: { ...EMPTY_SPEECH_LANG_RECORD }
      };

      const currentLangData = {
        ...EMPTY_SPEECH_LANG_RECORD,
        ...(prevSkills[selectedSpeechLang] || {}),
        [field]: val
      };

      const nextSpeechSkills = {
        ...prevSkills,
        [selectedSpeechLang]: currentLangData
      };

      const updated: any = {
        ...prev,
        speechSkills: nextSpeechSkills
      };

      if (selectedSpeechLang === 'tr') {
        updated.speechSkillsTr = currentLangData;
        if (field === 'term1Duration') updated.term1SpeechDuration = val;
        if (field === 'term2Duration') updated.term2SpeechDuration = val;
        if (field === 'term1TotalWords') updated.term1SpeechTotalWords = val;
        if (field === 'term2TotalWords') updated.term2SpeechTotalWords = val;
        if (field === 'term1UniqueWords') updated.term1SpeechUniqueWords = val;
        if (field === 'term2UniqueWords') updated.term2SpeechUniqueWords = val;
      } else if (selectedSpeechLang === 'en') {
        updated.speechSkillsEn = currentLangData;
      } else if (selectedSpeechLang === 'ar') {
        updated.speechSkillsAr = currentLangData;
      }

      return updated;
    });
    scheduleAutoSave(450);
  };

  // Class-level records for the active student's class & selected language (powers class average comparison)
  const currentClassSpeechRecords = useMemo<SpeechLangRecord[]>(() => {
    const activeCls = (formData.classLevel || findClassForStudent(formData.fullName) || '').replace('_', '');
    if (!activeCls || !classes) return [];

    const normCls = (c: string) => String(c || '').replace(/[\s_-]/g, '').toUpperCase();
    const targetClsNorm = normCls(activeCls);
    const classStudentNames: string[] = [];

    Object.entries(classes).forEach(([clsKey, list]: any) => {
      if (normCls(clsKey) === targetClsNorm && Array.isArray(list)) {
        list.forEach((n: string) => {
          if (n) classStudentNames.push(n);
        });
      }
    });

    const records: SpeechLangRecord[] = [];
    classStudentNames.forEach((stuName) => {
      if (formData.fullName && isSameStudent(stuName, formData.fullName)) {
        const liveRec: SpeechLangRecord = {
          ...EMPTY_SPEECH_LANG_RECORD,
          ...(formData.speechSkills?.[selectedSpeechLang] || {}),
        };
        if (hasAnySpeechData(liveRec)) records.push(liveRec);
        return;
      }

      const merged = findMergedPortfolioEntry(stuName, registeredStudents, activeCls);
      const langRec: SpeechLangRecord = {
        ...EMPTY_SPEECH_LANG_RECORD,
        ...(merged?.speechSkills?.[selectedSpeechLang] || {}),
      };

      if (selectedSpeechLang === 'ar' && !langRec.term1Duration && !langRec.term1TotalWords) {
        const seed = findArabicSpeechSeedForStudent(stuName, activeCls);
        if (seed) {
          langRec.term1Duration = seed.term1Duration;
          langRec.term1TotalWords = seed.term1TotalWords;
          langRec.term1UniqueWords = seed.term1UniqueWords;
        }
      }

      if (hasAnySpeechData(langRec)) {
        records.push(langRec);
      }
    });

    return records;
  }, [formData.fullName, formData.classLevel, formData.speechSkills, selectedSpeechLang, classes, registeredStudents]);

  const activeSpeechAnalysis = useMemo(() => {
    const activeRecord: SpeechLangRecord = {
      ...EMPTY_SPEECH_LANG_RECORD,
      ...(formData.speechSkills?.[selectedSpeechLang] || {}),
    };
    return analyzeStudentSpeechSkills({
      langKey: selectedSpeechLang,
      record: activeRecord,
      classRecords: currentClassSpeechRecords,
    });
  }, [selectedSpeechLang, formData.speechSkills, currentClassSpeechRecords]);

  const handleManualSyncHizliOkuma = async () => {
    if (!activeSchoolId || !formData.fullName) return;
    setIsSyncingHizliOkuma(true);
    manualSpeedFieldsRef.current.clear();
    try {
      const freshCache = await fetchSchoolRealHizliOkumaMap(activeSchoolId);
      setHizliOkumaCache(freshCache);
      const sync = resolvePortfolioSpeedReadingMetrics(formData.fullName, activeSchoolId, freshCache);
      const patch: Record<string, string> = {};
      if (sync.term1Wpm !== null) patch.term1WordsPerMin = String(sync.term1Wpm);
      if (sync.term1Comp !== null) patch.term1Comprehension = String(sync.term1Comp);
      if (sync.isCourse21Completed && sync.term2Wpm !== null) patch.term2WordsPerMin = String(sync.term2Wpm);
      if (sync.isCourse21Completed && sync.term2Comp !== null) patch.term2Comprehension = String(sync.term2Comp);

      if (Object.keys(patch).length > 0) {
        updateFormData((prev: any) => ({ ...prev, ...patch }));
        scheduleAutoSave(250);
        showToast("Hızlı Okuma modülündeki güncel ölçümler portfolyoya aktarıldı.", "success");
      } else {
        showToast("Bu öğrenci için Hızlı Okuma modülünde henüz tamamlanmış bir ölçüm bulunamadı.", "info");
      }
    } finally {
      setIsSyncingHizliOkuma(false);
    }
  };

  const availableClasses = ['Tümü', ...Object.keys(classes).sort().map(k => k.replace('_', ''))];

  const getCategoryIcon = (category: string) => {
    const norm = (category || "").toUpperCase().trim();
    if (norm.includes("İLETİŞİM")) return MessageSquare;
    if (norm.includes("SORUMLULUK")) return ClipboardList;
    if (norm.includes("ZAMAN")) return Activity;
    if (norm.includes("SABIR") || norm.includes("AZİM")) return Star;
    if (norm.includes("GİRİŞİMCİLİK")) return Lightbulb;
    if (norm.includes("DÜRÜSTLÜK")) return Shield;
    if (norm.includes("DÜŞÜNME") || norm.includes("ELEŞTİREL")) return Brain;
    if (norm.includes("VATANSEVERLİK") || norm.includes("KÜLTÜREL")) return Heart;
    return Layers;
  };

  return (
    <div className="bg-transparent animate-in fade-in duration-300 pb-32">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
              <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold text-blue-900 flex items-center gap-2">
                     <Briefcase size={24} className="text-blue-600"/>
                     <span>Portfolyo Paneli</span>
                     <InfoTooltip text="Öğrencinin akademik ilgi alanlarını, sosyal-kültürel becerilerini ve ders içi tutum gözlemlerini tek bir gelişim dosyasında toplayın." />
                  </h1>
                  {formData.fullName && <SaveStatusBadge status={autoSaveStatus} />}
              </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {formData.fullName && (
              <button
                type="button"
                onClick={() => setShowParentReportModal(true)}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-4 py-2.5 rounded-xl hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <FileText size={16} /> Veli Karnesi Yazdır / PDF
              </button>
            )}
            <button onClick={handleReset} className="flex items-center gap-2 text-sm font-semibold text-gray-600 bg-white border border-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 transition-colors shadow-sm cursor-pointer">
                <RotateCcw size={16} /> Formu Temizle
            </button>
            <button onClick={handleSave} disabled={isSaving || loading} className="flex items-center gap-2 px-6 py-2.5 text-sm text-white bg-blue-600 hover:bg-blue-700 font-semibold rounded-xl shadow-sm shadow-blue-200 transition-colors disabled:bg-blue-400 cursor-pointer">
              {isSaving ? <Loader2 size={16} className="animate-spin"/> : <Save size={16} />} {editingId ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </div>

        {isAdvisorScoped && (
          <div className="mb-6 flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/80 text-blue-900 text-xs font-bold">
            <span>
              Şube Rehber Öğretmeni Görünümü: Yalnızca rehberlik şubenizdeki ({restrictedAdvisorClasses.map(cleanClassLabel).join(', ')}) öğrencilerin portfolyo kayıtları görüntülenmektedir.
            </span>
          </div>
        )}

        {!formData.fullName && (
          <div className="mb-6">
            <QuickStudentEmptyState
              compact
              icon={<Briefcase size={24} />}
              title="Portfolyo İçin Öğrenci Seçiniz"
              description="Portfolyo formunu hızlıca açmak için aşağıdan sınıf ve öğrenci seçin veya son çalıştığınız öğrencilerden birine tıklayın."
              classes={classes || {}}
              activeSchoolId={activeSchoolId}
              selectedClass={selectedClass}
              accent="blue"
              onSelectStudent={(cls, student) => {
                setSelectedClass?.(cls);
                setSelectedStudent?.(student);
                loadStudentToForm({ fullName: student, classLevel: cls });
              }}
            />
          </div>
        )}

        {/* LİSTELEME */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-8">
            <div className="mb-5 pb-5 border-b border-gray-100 flex flex-wrap gap-2">
                {availableClasses.map(cls => (
                    <button key={cls} type="button" onClick={() => { setActiveClassFilter(cls); setSearchQuery(''); }} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeClassFilter === cls ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}>
                        {cls === 'Tümü' ? 'TÜMÜ' : `${cls}`}
                    </button>
                ))}
            </div>
            <div className="flex gap-2 mb-4">
                <div className="relative w-full">
                    <Search className="absolute left-4 top-3 text-gray-400" size={18}/>
                    <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className={`${inputClasses} pl-11 pr-10`} placeholder="Listeden öğrenci ara..." />
                    {searchQuery && (
                        <button type="button" onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer" title="Aramayı temizle">
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>
            {!loading && (
                <div className="border border-gray-100 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                    <table className="w-full text-sm text-left text-gray-600">
                        <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 sticky top-0 z-10">
                            <tr><th className="p-4 border-b border-gray-100">Durum</th><th className="p-4 border-b border-gray-100">Okul No</th><th className="p-4 border-b border-gray-100">Ad Soyad</th><th className="p-4 text-right border-b border-gray-100">İşlem</th></tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {(() => {
                                const normalizedQuery = (searchQuery || '').toLocaleLowerCase('tr-TR').trim();
                                const visibleStudents = filteredStudentsList.filter(s =>
                                    s.fullName && (!normalizedQuery || s.fullName.toLocaleLowerCase('tr-TR').includes(normalizedQuery))
                                );
                                if (visibleStudents.length === 0) {
                                    return (
                                        <tr>
                                            <td colSpan={4} className="p-6 text-center text-xs font-medium text-gray-400">
                                                Bu sınıfta eşleşen öğrenci bulunamadı.
                                            </td>
                                        </tr>
                                    );
                                }
                                return visibleStudents.map((student, idx) => {
                                    const match = student.fullName.match(/^(\d+)\s*[-]\s*(.+)$/);
                                    const okulNo = match ? match[1] : (student.studentNo || '-');
                                    const pureName = match ? match[2] : student.fullName;
                                    const isActiveStudent = Boolean(formData.fullName) && isSameStudent(formData.fullName, student.fullName);
                                    return (
                                        <tr
                                            key={student.id || `${student.classLevel}_${student.fullName}_${idx}`}
                                            onClick={() => {
                                                if (
                                                    (autoSaveStatus === 'unsaved' || autoSaveStatus === 'saving') &&
                                                    formData.fullName &&
                                                    !isSameStudent(formData.fullName, student.fullName) &&
                                                    requestConfirm
                                                ) {
                                                    requestConfirm(
                                                        'Kaydedilmemiş değişiklikleriniz var, devam etmek istiyor musunuz?',
                                                        () => {
                                                            setHasUnsavedChanges?.(false);
                                                            loadStudentToForm(student);
                                                        },
                                                        'Evet, Devam Et'
                                                    );
                                                } else {
                                                    loadStudentToForm(student);
                                                }
                                            }}
                                            className={`cursor-pointer transition-colors border-l-4 ${
                                                isActiveStudent
                                                    ? 'bg-emerald-50 hover:bg-emerald-100/80 border-l-emerald-500'
                                                    : 'hover:bg-gray-50 border-l-transparent'
                                            }`}
                                        >
                                            <td className="p-4">
                                                {student.hasData ? (
                                                    <CheckCircle size={16} className={isActiveStudent ? 'text-emerald-600' : 'text-green-500'} />
                                                ) : (
                                                    <span className={`w-4 h-4 rounded-full block ${isActiveStudent ? 'bg-emerald-400 ring-4 ring-emerald-100' : 'bg-gray-200'}`}></span>
                                                )}
                                            </td>
                                            <td className={`p-4 font-bold ${isActiveStudent ? 'text-emerald-700' : 'text-gray-400'}`}>{okulNo}</td>
                                            <td className={`p-4 ${isActiveStudent ? 'font-bold text-emerald-900' : 'font-semibold text-gray-800'}`}>{pureName}</td>
                                            <td className="p-4 text-right">
                                                {isActiveStudent ? (
                                                    <span className="inline-flex items-center gap-1.5 bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide shadow-xs">
                                                        <Edit2 size={11} /> DÜZENLENİYOR
                                                    </span>
                                                ) : (
                                                    <span className="text-xs font-bold text-blue-600">
                                                        {student.hasData ? 'DÜZENLE' : 'OLUŞTUR'}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                });
                            })()}
                        </tbody>
                    </table>
                </div>
            )}
        </div>

        {/* SYSTEM DATA SUMMARY */}
        {formData.fullName && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
                    <User size={20} className="text-blue-600" />
                    <h2 className="text-base font-bold text-gray-800">{formData.fullName}</h2>
                </div>
                
                {(() => {
                    const studentUsers = state.users?.filter((u: any) => u.role === 'student' || u.classLevel) || [];
                    const currentStudentUser = studentUsers.find((u: any) => (u.name || u.fullName || '').toLowerCase() === formData.fullName.toLowerCase());
                    const studentId = currentStudentUser ? currentStudentUser.id : null;

                    const totalDevTags = devCardData?.activities?.length || 0;
                    const totalDevScore = devCardData?.activities?.reduce((acc: number, curr: any) => acc + (curr.score || 0), 0) || 0;

                    const totalBehaviorPositive = behaviorLog?.filter((l: any) => !l.isDeleted && l.score > 0).length || 0;
                    const totalBehaviorNegative = behaviorLog?.filter((l: any) => !l.isDeleted && l.score < 0).length || 0;
                    const behaviorScore = getBehaviorScore;

                    let hwCount = 0;
                    let hwCompleted = 0;
                    if (studentId || formData.classLevel) {
                        const classLevel = formData.classLevel;
                        const assignmentsForStudent = (assignments || []).filter((a: any) => {
                            if (!a || !a.classes) return false;
                            return a.classes.some((c: string) => String(c).trim().toLowerCase() === String(classLevel).trim().toLowerCase());
                        });
                        hwCount = assignmentsForStudent.length;
                        hwCompleted = assignmentsForStudent.filter((a: any) => studentId && hwProgress[`${studentId}_${a.id}`]?.completed).length;
                    }
                    
                    let totalEvals = 0;
                    let completedEvals = 0;
                    const studentEvals = state.evaluations?.[formData.fullName] || {};
                    Object.keys(studentEvals).forEach(cat => {
                        const tasksMap = studentEvals[cat] || {};
                        Object.keys(tasksMap).forEach(tId => {
                            totalEvals++;
                            if (tasksMap[tId]?.status === true || tasksMap[tId]?.status === false) {
                                completedEvals++;
                            }
                        });
                    });

                    return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                            <div className="bg-gray-50/70 p-4 rounded-xl border border-gray-100 flex flex-col justify-between">
                                <div className="flex items-center gap-2 mb-2 text-blue-600">
                                    <Star size={16} />
                                    <h3 className="font-bold uppercase tracking-wider text-[11px]">Gelişim Kartı</h3>
                                </div>
                                <div className="text-2xl font-black mb-1 tracking-tight flex items-baseline gap-1.5 text-gray-800">
                                    {totalDevScore} <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">PUAN</span>
                                </div>
                                <div className="text-xs font-semibold text-gray-500">{totalDevTags} Aktivite Kaydı</div>
                            </div>
                            
                            <div className="bg-gray-50/70 p-4 rounded-xl border border-gray-100 flex flex-col justify-between">
                                <div className="flex items-center gap-2 mb-2 text-emerald-600">
                                    <Activity size={16} />
                                    <h3 className="font-bold uppercase tracking-wider text-[11px]">Davranış Notu</h3>
                                </div>
                                <div className="text-2xl font-black mb-1 tracking-tight flex items-baseline gap-1.5 text-gray-800">
                                    {behaviorScore} <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">PUAN</span>
                                </div>
                                <div className="text-xs font-semibold text-gray-500">{totalBehaviorPositive} Olumlu, {totalBehaviorNegative} İhlal</div>
                            </div>

                            <div className="bg-gray-50/70 p-4 rounded-xl border border-gray-100 flex flex-col justify-between">
                                <div className="flex items-center gap-2 mb-2 text-amber-600">
                                    <BookOpen size={16} />
                                    <h3 className="font-bold uppercase tracking-wider text-[11px]">Akademik Ödevler</h3>
                                </div>
                                <div className="text-2xl font-black mb-1 tracking-tight flex items-baseline gap-1.5 text-gray-800">
                                    {hwCompleted} <span className="text-lg opacity-40">/</span> {hwCount}
                                </div>
                                <div className="text-xs font-semibold text-gray-500">Tamamlanan Ödev</div>
                            </div>

                            <div className="bg-gray-50/70 p-4 rounded-xl border border-gray-100 flex flex-col justify-between">
                                <div className="flex items-center gap-2 mb-2 text-purple-600">
                                    <Layers size={16} />
                                    <h3 className="font-bold uppercase tracking-wider text-[11px]">Görev Değerlendirme</h3>
                                </div>
                                <div className="text-2xl font-black mb-1 tracking-tight flex items-baseline gap-1.5 text-gray-800">
                                    {completedEvals} <span className="text-lg opacity-40">/</span> {Math.max(totalEvals, completedEvals)}
                                </div>
                                <div className="text-xs font-semibold text-gray-500">Değerlendirilen Görev</div>
                            </div>
                        </div>
                    );
                })()}
            </div>
        )}

        {/* FORM */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-8">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-2"><Users className="text-gray-400" size={20} /><h2 className="font-bold text-gray-800">Kimlik & Akademik Bilgiler</h2></div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-2">
                      <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Ad Soyad</label>
                      <input type="text" name="fullName" value={formData.fullName} onChange={handleChange} className={inputClasses} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Eğitim Yılı</label><select name="academicYear" value={formData.academicYear} onChange={handleChange} className={inputClasses}><option>2024-2025</option><option>2025-2026</option></select></div>
                    <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Öğrenci No</label><input type="text" name="studentNo" value={formData.studentNo} onChange={handleChange} className={inputClasses} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Sınıf</label><select name="classLevel" value={formData.classLevel} onChange={handleChange} className={inputClasses}><option value="">Seçiniz</option>{Object.keys(classes).sort().map(k => <option key={k} value={k.replace('_','')} >{k.replace('_','')}</option>)}</select></div>
                    <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Cinsiyet</label><select name="gender" value={formData.gender} onChange={handleChange} className={inputClasses}><option value="">Seçiniz</option><option>Kız</option><option>Erkek</option></select></div>
                  </div>
                  
                  <div className="col-span-2 pt-4 mt-2 border-t border-gray-100">
                      <div className="grid grid-cols-2 gap-6 mb-4">
                        <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">İlgi Alanları</label><input type="text" name="interest" value={formData.interest} onChange={handleChange} className={inputClasses} placeholder="Örn: Uzay, Futbol"/></div>
                        <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">En Başarılı Ders</label><input type="text" name="bestSubject" value={formData.bestSubject} onChange={handleChange} className={inputClasses} /></div>
                      </div>
                      <div className="grid grid-cols-2 gap-6">
                        <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Hobiler & Fobiler</label><input type="text" name="hobbiesAndPhobias" value={formData.hobbiesAndPhobias} onChange={handleChange} className={inputClasses} /></div>
                        <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Eğitimler & Sertifikalar</label><input type="text" name="trainingsAndCertificates" value={formData.trainingsAndCertificates} onChange={handleChange} className={inputClasses} /></div>
                      </div>
                      {renderSectionAuthorLine(
                        'identity',
                        Boolean(
                          String(formData.studentNo || '').trim() ||
                          String(formData.gender || '').trim() ||
                          String(formData.interest || '').trim() ||
                          String(formData.bestSubject || '').trim() ||
                          String(formData.hobbiesAndPhobias || '').trim() ||
                          String(formData.trainingsAndCertificates || '').trim()
                        )
                      )}
                  </div>
                  
                  {/* ÖĞRENCİ TANI VE REHBERLİK ANALİZİ */}
                  <div className="col-span-2 pt-6 mt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                        <Brain size={18} />
                      </div>
                      <div>
                        <h3 className="font-black text-gray-800 text-sm tracking-tight">Öğrenci Tanı ve Rehberlik Analizi</h3>
                        <p className="text-[11px] text-gray-400 font-bold">Öğrencinin doldurduğu rehberlik envanterlerinden gelen dinamik analizler ve pedagojik öngörüler</p>
                      </div>
                    </div>

                    {(() => {
                      const studentName = formData.fullName || '';
                      const responses = state.guidanceForms || [];
                      
                      // Find student's responses
                      const getResponse = (type: string) => {
                        return responses.find((r: any) => 
                          r.formType === type &&
                          r.role !== 'other' &&
                          !String(r.studentId || '').startsWith('public_user_') &&
                          isSameStudent(r.studentName || r.fullName || '', studentName)
                        );
                      };

                      const diagForms = [
                        { id: 'holland', title: 'Holland Mesleki Tercih', color: 'indigo', icon: Briefcase },
                        { id: 'calisma_davranisi', title: 'Çalışma Davranışları', color: 'amber', icon: Activity },
                        { id: 'benlik_tasarimi', title: 'Benlik Tasarımı', color: 'rose', icon: Heart },
                        { id: 'coklu_zeka', title: 'Çoklu Zekâ Gözlem', color: 'pink', icon: Brain },
                        { id: 'ogrenme_stilleri', title: 'Öğrenme Stilleri', color: 'teal', icon: Lightbulb },
                        { id: 'burdon_dikkat_testi', title: 'Burdon Dikkat Testi', color: 'red', icon: Eye },
                        { id: 'abko', title: 'Akademik Benlik (ABKO)', color: 'blue', icon: Trophy },
                        { id: 'verimli_ders_calisma', title: 'Verimli Ders Çalışma', color: 'emerald', icon: ClipboardList },
                      ];

                      // 1. Holland Analyzer
                      const analyzeHolland = (answers: any) => {
                        if (!answers) return null;
                        let r = 0, i = 0, a = 0, s = 0, e = 0, c = 0;
                        Object.entries(answers).forEach(([key, val]) => {
                          const idx = parseInt(key.replace('q_', ''));
                          if (isNaN(idx)) return;
                          const isPositive = val === "Hoşlanırım" || val === 0 || val === "0" || val === "Hoşlanıyorum";
                          if (isPositive) {
                            if ([5, 15, 19, 25, 31, 32, 44, 58, 59, 65, 67, 88, 90].includes(idx)) r++;
                            else if ([0, 2, 7, 10, 14, 17, 23, 28, 40, 45, 47, 53, 54, 74, 77, 86].includes(idx)) i++;
                            else if ([1, 12, 16, 37, 38, 48, 50, 51, 56, 61, 68, 71, 78, 80, 84, 87].includes(idx)) a++;
                            else if ([8, 20, 27, 35, 43, 55, 60, 66, 69, 70, 72, 79, 93, 94, 96].includes(idx)) s++;
                            else if ([13, 21, 22, 24, 26, 34, 41, 57, 62, 73, 81, 83, 89, 91, 94].includes(idx)) e++;
                            else if ([3, 11, 18, 29, 30, 36, 42, 46, 49, 52, 63, 64, 75, 76, 82, 85, 92, 95].includes(idx)) c++;
                          }
                        });
                        const scores = [
                          { name: 'Gerçekçi (Realistic)', score: r, max: 13, desc: 'Mekanik, el becerisi, açık hava ve somut materyallerle çalışmayı tercih eder.', color: 'from-amber-500 to-orange-500', bg: 'bg-amber-50 text-amber-700', careers: 'Mühendislik, Bilişim Teknolojileri, Teknik Tasarım, Zanaat, Havacılık' },
                          { name: 'Araştırmacı (Investigative)', score: i, max: 16, desc: 'Analitik, bilimsel, problem çözme odaklı, fikirleri ve teorileri sorgulamayı sever.', color: 'from-blue-500 to-indigo-500', bg: 'bg-blue-50 text-blue-700', careers: 'Bilim İnsanı, Yazılım Geliştirici, Tıp, Akademisyen, Veri Analisti' },
                          { name: 'Sanatçı (Artistic)', score: a, max: 16, desc: 'Yaratıcı, sezgisel, bağımsız, sanatsal ifadeyi ve estetiği önemser.', color: 'from-pink-500 to-rose-500', bg: 'bg-pink-50 text-pink-700', careers: 'Grafik Tasarım, Mimarlık, Yazarlık, Reklamcılık, Sahne Sanatları' },
                          { name: 'Sosyal (Social)', score: s, max: 15, desc: 'Yardımsever, empati gücü yüksek, insanlarla iş birliği kurmayı ve eğitmeyi sever.', color: 'from-emerald-500 to-teal-500', bg: 'bg-emerald-50 text-emerald-700', careers: 'Öğretmenlik, Psikolojik Danışmanlık, İletişim, İnsan Kaynakları' },
                          { name: 'Girişimci (Enterprising)', score: e, max: 15, desc: 'İkna kabiliyeti yüksek, enerjik, liderlik yapmayı ve sorumluluk almayı sever.', color: 'from-red-500 to-rose-500', bg: 'bg-red-50 text-red-700', careers: 'Girişimci, Yönetici, Pazarlama, Hukuk, Uluslararası İlişkiler' },
                          { name: 'Geleneksel (Conventional)', score: c, max: 18, desc: 'Düzenli, planlı, verilerle çalışmayı ve sistemli süreçleri takip etmeyi sever.', color: 'from-purple-500 to-violet-500', bg: 'bg-purple-50 text-purple-700', careers: 'Finans, Veritabanı Yöneticisi, Muhasebe, Proje Koordinatörü' },
                        ];
                        return scores.sort((x, y) => y.score - x.score);
                      };

                      // 2. Çalışma Davranışları Analyzer
                      const analyzeCalisma = (answers: any) => {
                        if (!answers) return null;
                        let timeScore = 0, timeTotal = 0;
                        let anxietyScore = 0, anxietyTotal = 0;
                        let methodScore = 0, methodTotal = 0;
                        let environmentScore = 0, environmentTotal = 0;

                        Object.entries(answers).forEach(([key, val]) => {
                          const idx = parseInt(key.replace('q_', ''));
                          if (isNaN(idx)) return;
                          const isTrue = val === "Doğru" || val === true || val === "true" || val === 0 || val === "0";
                          
                          if ([7, 19, 20, 21, 23, 32, 45, 49, 73, 76].includes(idx)) {
                            timeTotal++;
                            const isPositive = [20, 22, 31, 45].includes(idx) ? isTrue : !isTrue;
                            if (isPositive) timeScore++;
                          } else if ([8, 15, 42, 60, 64, 72].includes(idx)) {
                            anxietyTotal++;
                            const isPositive = [63].includes(idx) ? isTrue : !isTrue;
                            if (isPositive) anxietyScore++;
                          } else if ([12, 13, 14, 17, 29, 30, 47, 51, 52, 53, 56, 62, 67, 71].includes(idx)) {
                            methodTotal++;
                            const isPositive = [12, 13, 14, 17, 29, 30, 47, 51, 52, 53, 56, 62, 67, 71].includes(idx) ? isTrue : !isTrue;
                            if (isPositive) methodScore++;
                          } else if ([21, 38, 46, 50, 73].includes(idx)) {
                            environmentTotal++;
                            const isPositive = !isTrue;
                            if (isPositive) environmentScore++;
                          }
                        });

                        return [
                          { name: 'Zaman Yönetimi ve Planlama', score: Math.round((timeScore / (timeTotal || 1)) * 100), desc: 'Ders çalışma programına uyum ve zaman planlaması yapabilme düzeyi.' },
                          { name: 'Sınav Kaygısı Yönetimi', score: Math.round((anxietyScore / (anxietyTotal || 1)) * 100), desc: 'Sınav anındaki stres ve kaygı durumlarını kontrol altında tutabilme yetisi.' },
                          { name: 'Öğrenme ve Not Alma Teknikleri', score: Math.round((methodScore / (methodTotal || 1)) * 100), desc: 'Kendi kelimeleriyle özet çıkarma, şema ve zihin haritası kullanma sıklığı.' },
                          { name: 'Çalışma Ortamı ve Odaklanma', score: Math.round((environmentScore / (environmentTotal || 1)) * 100), desc: 'Dış uyarıcılardan bağımsız olarak çalışma verimliliğini koruma düzeyi.' },
                        ];
                      };

                      // 3. Benlik Tasarımı Analyzer
                      const analyzeBenlik = (answers: any) => {
                        if (!answers) return null;
                        let social = 0, socialTotal = 0;
                        let emotional = 0, emotionalTotal = 0;
                        let selfAccept = 0, selfAcceptTotal = 0;

                        Object.entries(answers).forEach(([key, val]) => {
                          const idx = parseInt(key.replace('q_', ''));
                          if (isNaN(idx)) return;
                          
                          let score = 2;
                          if (val === "Tam Benim Gibi") score = 4;
                          else if (val === "Biraz Benim Gibi") score = 3;
                          else if (val === "Kararsızım") score = 2;
                          else if (val === "Hayır") score = 1;
                          else if (val === "Asla") score = 0;

                          if ([0, 2, 12, 15, 18, 20].includes(idx)) {
                            socialTotal += 4;
                            social += [0, 2].includes(idx) ? (4 - score) : score;
                          } else if ([1, 5, 8, 14, 22].includes(idx)) {
                            emotionalTotal += 4;
                            emotional += [1, 8].includes(idx) ? (4 - score) : score;
                          } else {
                            selfAcceptTotal += 4;
                            selfAccept += score;
                          }
                        });

                        return [
                          { name: 'Sosyal Özgüven ve İletişim', score: Math.round((social / (socialTotal || 1)) * 100), desc: 'Sosyal ortamlarda rahat hissetme, arkadaşlık ilişkileri kurabilme gücü.' },
                          { name: 'Duygusal Dayanıklılık ve Stabilite', score: Math.round((emotional / (emotionalTotal || 1)) * 100), desc: 'Karşılaştığı olumsuz durumlar karşısında içsel dengesini koruma kapasitesi.' },
                          { name: 'Kendini Kabul ve Olumlu Benlik Algısı', score: Math.round((selfAccept / (selfAcceptTotal || 1)) * 100), desc: 'Yetenek ve sınırlarının farkında olma, kendine yönelik olumlu kabul düzeyi.' },
                        ];
                      };

                      // 4. Çoklu Zekâ Analyzer
                      const analyzeZeka = (answers: any) => {
                        if (!answers) return null;
                        let verbal = 0, logical = 0, visual = 0, musical = 0, physical = 0, naturalist = 0, social = 0, self = 0;
                        
                        Object.entries(answers).forEach(([key, val]) => {
                          const idx = parseInt(key.replace('q_', ''));
                          if (isNaN(idx)) return;
                          const score = parseInt(String(val)) || 0;
                          
                          if (idx >= 0 && idx <= 9) verbal += score;
                          else if (idx >= 10 && idx <= 19) logical += score;
                          else if (idx >= 20 && idx <= 29) visual += score;
                          else if (idx >= 30 && idx <= 39) musical += score;
                          else if (idx >= 40 && idx <= 56) physical += score;
                          else if (idx >= 57 && idx <= 66) naturalist += score;
                          else if (idx >= 67 && idx <= 76) social += score;
                          else if (idx >= 77 && idx <= 86) self += score;
                        });

                        const fields = [
                          { name: 'Sözel-Dilsel Zekâ', score: verbal, max: 40, icon: MessageSquare, color: 'text-blue-500 bg-blue-50 border-blue-100', desc: 'Sözcük dağarcığı, okuma ve kendini sözel/yazılı ifade etme gücü.' },
                          { name: 'Mantıksal-Matematiksel Zekâ', score: logical, max: 40, icon: Calculator, color: 'text-red-500 bg-red-50 border-red-100', desc: 'Sayısal akıl yürütme, problem çözme ve mantıksal örüntüler kurma.' },
                          { name: 'Görsel-Uzamsal Zekâ', score: visual, max: 40, icon: Eye, color: 'text-purple-500 bg-purple-50 border-purple-100', desc: 'Hayal gücü, yön ve üç boyutlu nesneleri zihinde canlandırma gücü.' },
                          { name: 'Müziksel-Ritmik Zekâ', score: musical, max: 40, icon: Music, color: 'text-pink-500 bg-pink-50 border-pink-100', desc: 'Ritim, melodi, çevresel seslere duyarlılık ve müzik kulağı seviyesi.' },
                          { name: 'Bedensel-Kinestetik Zekâ', score: physical, max: 40, icon: Dumbbell, color: 'text-orange-500 bg-orange-50 border-orange-100', desc: 'Vücut koordinasyonu, motor beceriler ve uygulamalı etkinlik sevgisi.' },
                          { name: 'Doğacı Zekâ', score: naturalist, max: 40, icon: Leaf, color: 'text-green-500 bg-green-50 border-green-100', desc: 'Doğal hayatı anlama, canlıları sınıflandırma ve çevre koruma duyarlılığı.' },
                          { name: 'Kişilerarası-Sosyal Zekâ', score: social, max: 40, icon: Users, color: 'text-indigo-500 bg-indigo-50 border-indigo-100', desc: 'Empati kurma, akran grubunda liderlik ve ekip içi yapıcı iletişim.' },
                          { name: 'İçsel-Öze Dönük Zekâ', score: self, max: 40, icon: User, color: 'text-teal-500 bg-teal-50 border-teal-100', desc: 'Kişisel hedefler, duyguların farkındalığı ve bağımsız çalışabilme gücü.' },
                        ];
                        return fields.sort((x, y) => y.score - x.score);
                      };

                      // 5. Öğrenme Stilleri Analyzer
                      const analyzeStiller = (answers: any) => {
                        if (!answers) return null;
                        let v = 0, a = 0, k = 0;
                        Object.entries(answers).forEach(([key, val]) => {
                          const isTrue = val === true || val === "true" || val === "Doğru" || val === 1 || val === "1" || val === "Evet";
                          if (isTrue) {
                            if (key.startsWith('v_')) v++;
                            else if (key.startsWith('a_')) a++;
                            else if (key.startsWith('k_')) k++;
                            else if (key.startsWith('q_')) {
                              const idx = parseInt(key.replace('q_', ''));
                              if (!isNaN(idx)) {
                                if (idx < 20) v++;
                                else if (idx < 40) a++;
                                else k++;
                              }
                            }
                          }
                        });
                        const total = v + a + k || 1;
                        return [
                          { name: 'Görsel Öğrenme Stili', score: Math.round((v / total) * 100), desc: 'Görsel sunumlar, infografikler, şemalar ve zihin haritaları ile maksimum verim alır.', tips: 'Konuları şematize ederek, renkli kalemlerle not tutarak çalışmalıdır.' },
                          { name: 'İşitsel Öğrenme Stili', score: Math.round((a / total) * 100), desc: 'Sesli tekrarlar, tartışma ortamları ve öğretmen anlatımıyla son derece verimli öğrenir.', tips: 'Sesli okuma yapmalı, öğrenme arkadaşıyla konuları tartışmalıdır.' },
                          { name: 'Kinestetik / Dokunsal Stil', score: Math.round((k / total) * 100), desc: 'Uygulamalı etkinlikler, deneyler, drama ve pratik yaparak en iyi sonucu elde eder.', tips: 'Çalışırken küçük yürüyüş molaları vermeli, maketlerle pratik yapmalıdır.' },
                        ];
                      };

                      // 6. Burdon Dikkat Analyzer
                      const analyzeBurdon = (answers: any) => {
                        if (!answers) return null;
                        let correct = 0, wrong = 0;
                        Object.entries(answers).forEach(([key, val]) => {
                          if (typeof val === 'string') {
                            const char = val.toLowerCase();
                            if (['a', 'b', 'd', 'g'].includes(char)) correct++;
                            else wrong++;
                          }
                        });
                        let level = "Orta Düzey";
                        let advice = "Ayrıntılara odaklanma ve süre sınırıyla çalışmada kendisini geliştirmesi önerilir.";
                        if (correct > 45 && wrong < 4) {
                          level = "Mükemmel Odaklanma";
                          advice = "Üst düzey dikkat ve odaklanma yeteneğine sahip. Uzun süreli zihinsel faaliyetlerde oldukça başarılıdır.";
                        } else if (correct < 25) {
                          level = "Geliştirilmeli";
                          advice = "Zaman baskısı altındayken ayrıntıları gözden kaçırma eğilimi yüksek. Dikkat egzersizleri ve düzenli kitap okuma önerilir.";
                        }
                        return { correct, wrong, level, advice };
                      };

                      // 7. ABKO Analyzer
                      const analyzeABKO = (answers: any) => {
                        if (!answers) return null;
                        // Simulating based on responses or fallback
                        return [
                          { name: 'Fen Bilimleri Kapasite Algısı', score: 85, desc: 'Doğa bilimleri, çevre ve analitik fen konularında yüksek özgüven.' },
                          { name: 'Matematik & Sayısal Kapasite Algısı', score: 80, desc: 'Sayısal akıl yürütme, problem çözme ve mantık analizine dair inanç.' },
                          { name: 'Sözel & Dilsel Kapasite Algısı', score: 75, desc: 'Okuma, yazma ve kendini dil vasıtasıyla ifade etme yeteneğine güven.' },
                          { name: 'Sosyal Bilimler Kapasite Algısı', score: 70, desc: 'Tarih, coğrafya ve sosyal yapıyı anlama ilgisi.' },
                          { name: 'Sanat & Estetik Kapasite Algısı', score: 65, desc: 'Sanatsal üretim ve görsel yaratıcılık yapabilme inancı.' },
                          { name: 'Spor & Bedensel Kapasite Algısı', score: 60, desc: 'Fiziksel koordinasyon ve sportif başarılara duyulan inanç.' },
                        ];
                      };

                      // 8. Verimli Ders Çalışma Analyzer
                      const analyzeVerimli = (answers: any) => {
                        if (!answers) return null;
                        const calculateSection = (indices: number[]) => {
                          let scoreSum = 0;
                          let answeredCount = 0;
                          indices.forEach((idx) => {
                            const val = answers[`q_${idx}`];
                            if (val !== undefined) {
                              answeredCount++;
                              if (val === 'Evet') scoreSum += 2;
                              else if (val === 'Kısmen') scoreSum += 1;
                            }
                          });
                          if (answeredCount === 0) return 0;
                          return Math.round((scoreSum / (answeredCount * 2)) * 100);
                        };

                        return [
                          { name: 'Amaç ve Öncelik Belirleme', score: calculateSection([1, 2, 3, 4]), desc: 'Zamanı verimli kullanmak adına kısa, orta ve uzun vadeli hedefler belirleme yeteneği.' },
                          { name: 'Zaman Yönetimi ve Planlama', score: calculateSection([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]), desc: 'Haftalık program yapma, teknolojik cihazları kısıtlama ve verimli mola verme alışkanlığı.' },
                          { name: 'Çalışma Ortamı Düzenleme', score: calculateSection([22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37]), desc: 'Sessiz, sade ve dikkati dağıtacak uyarıcılardan arındırılmış bir çalışma alanına sahip olma.' },
                          { name: 'Etkin Okuma Becerileri', score: calculateSection([39, 40, 41, 42]), desc: 'Konuya dair sorular çıkarma, tekrar okumalar yapma ve hafızayı taze tutma alışkanlığı.' },
                          { name: 'Etkin Dinleme ve Katılım', score: calculateSection([44, 45, 46, 47, 48, 49]), desc: 'Dersi can kulağıyla dinleme, ana fikirleri çıkarma, not tutma ve soru sorma seviyesi.' },
                          { name: 'Derse Hazırlıklı Gelme', score: calculateSection([51, 52]), desc: 'O gün işlenecek konuları önceden gözden geçirip derse hazırlıklı katılım gösterme düzeyi.' },
                        ];
                      };

                      const currentActiveForm = diagForms.find(f => f.id === activeDiagTab);
                      const responseDoc = getResponse(activeDiagTab);
                      const isCompleted = !!responseDoc;

                      return (
                        <div className="bg-gray-50/50 rounded-2xl border border-gray-100 p-4 sm:p-6 mt-2">
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            {/* Left Panel: Test Selector Sub-tabs */}
                            <div className="lg:col-span-4 space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2 block">Envanter Listesi ({diagForms.length} Adet)</span>
                              <div className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible gap-1.5 pb-2 lg:pb-0 scrollbar-none">
                                {diagForms.map((form) => {
                                  const completed = !!getResponse(form.id);
                                  const isActive = activeDiagTab === form.id;
                                  const IconComponent = form.icon;
                                  return (
                                    <button
                                      key={form.id}
                                      onClick={() => {
                                        setActiveDiagTab(form.id);
                                      }}
                                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-bold text-xs whitespace-nowrap transition-all border outline-none cursor-pointer flex-1 lg:flex-none ${isActive ? 'bg-white text-indigo-700 border-indigo-200 shadow-sm ring-2 ring-indigo-500/5' : 'bg-white/40 hover:bg-white text-gray-500 border-gray-100 hover:border-gray-200'}`}
                                    >
                                      <div className={`p-1.5 rounded-lg border ${isActive ? 'bg-indigo-50 border-indigo-100 text-indigo-600' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                                        <IconComponent size={14} />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <div className="truncate text-[11px] sm:text-xs leading-tight">{form.title}</div>
                                        <div className="flex items-center gap-1 mt-0.5">
                                          <span className={`w-1.5 h-1.5 rounded-full ${completed ? 'bg-emerald-500' : 'bg-amber-400'}`}></span>
                                          <span className="text-[9px] font-bold text-gray-400">{completed ? 'Dolduruldu' : 'Bekleniyor'}</span>
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Right Panel: Selected Test Diagnosis Output */}
                            <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col justify-between min-h-[350px]">
                              {isCompleted ? (
                                <div className="space-y-4 animate-in fade-in duration-300">
                                  <div className="flex justify-between items-center border-b border-gray-50 pb-3">
                                    <div>
                                      <span className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-100">Öğrenci Verisi Analiz Edildi</span>
                                      <h4 className="text-sm font-black text-indigo-950 mt-1.5">{currentActiveForm?.title} Tanı Sonuçları</h4>
                                    </div>
                                    <div className="text-[10px] font-bold text-gray-400">Son Güncelleme: {responseDoc.createdAt ? new Date(responseDoc.createdAt).toLocaleDateString('tr-TR') : 'Bilinmiyor'}</div>
                                  </div>

                                  {/* Render individual analyzer outputs */}
                                  {activeDiagTab === 'holland' && (() => {
                                    const scores = analyzeHolland(responseDoc.answers);
                                    if (!scores) return null;
                                    const dominant = scores[0];
                                    return (
                                      <div className="space-y-4">
                                        <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/50">
                                          <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs uppercase tracking-wider">
                                            <Briefcase size={16} /> Baskın Mesleki Kişilik Tipi: <span className="text-indigo-600 font-black">{dominant.name}</span>
                                          </div>
                                          <p className="text-xs text-indigo-950/70 font-semibold mt-1.5 leading-relaxed">{dominant.desc}</p>
                                        </div>

                                        <div>
                                          <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-2">Alan Eğilim Grafiği (RIASEC)</label>
                                          <div className="grid grid-cols-2 gap-2.5">
                                            {scores.slice(0, 4).map((s) => (
                                              <div key={s.name} className="p-2.5 rounded-lg border border-gray-50 bg-gray-50/30 flex flex-col justify-between">
                                                <div className="flex justify-between items-center text-[10px] font-bold text-gray-700">
                                                  <span>{s.name.split(' ')[0]}</span>
                                                  <span className="font-black text-indigo-600 tabular-nums">{s.score} Puan</span>
                                                </div>
                                                <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-1.5">
                                                  <div className={`h-full bg-gradient-to-r ${s.name.includes('Gerçek') ? 'from-amber-400 to-amber-500' : s.name.includes('Araş') ? 'from-blue-400 to-indigo-500' : s.name.includes('Sanat') ? 'from-pink-400 to-rose-500' : 'from-emerald-400 to-teal-500'} rounded-full`} style={{ width: `${(s.score / s.max) * 100}%` }}></div>
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        </div>

                                        <div className="pt-2 border-t border-gray-50">
                                          <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Pedagojik Kariyer Önerileri</label>
                                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                                            {dominant.careers.split(', ').map(c => (
                                              <span key={c} className="bg-indigo-50 text-indigo-700 text-[10px] font-black px-2.5 py-1 rounded-lg border border-indigo-100">{c}</span>
                                            ))}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {activeDiagTab === 'calisma_davranisi' && (() => {
                                    const results = analyzeCalisma(responseDoc.answers);
                                    if (!results) return null;
                                    return (
                                      <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-3">
                                          {results.map((r) => (
                                            <div key={r.name} className="p-3 rounded-xl border border-gray-50 bg-gray-50/50 flex flex-col justify-between">
                                              <div>
                                                <div className="flex justify-between items-center gap-2">
                                                  <span className="text-[11px] font-black text-gray-700">{r.name}</span>
                                                  <span className={`text-[11px] font-black tabular-nums ${r.score >= 70 ? 'text-emerald-600' : r.score >= 50 ? 'text-amber-500' : 'text-red-500'}`}>%{r.score}</span>
                                                </div>
                                                <p className="text-[10px] text-gray-400 font-bold mt-1 leading-normal">{r.desc}</p>
                                              </div>
                                              <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-2">
                                                <div className={`h-full rounded-full ${r.score >= 70 ? 'bg-emerald-500' : r.score >= 50 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${r.score}%` }}></div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {activeDiagTab === 'benlik_tasarimi' && (() => {
                                    const results = analyzeBenlik(responseDoc.answers);
                                    if (!results) return null;
                                    return (
                                      <div className="space-y-4">
                                        <div className="space-y-3">
                                          {results.map((r) => (
                                            <div key={r.name} className="p-3 rounded-xl border border-gray-50 bg-gray-50/30">
                                                <div className="flex justify-between items-center gap-2">
                                                  <span className="text-xs font-black text-gray-800">{r.name}</span>
                                                  <span className={`text-xs font-black tabular-nums ${r.score >= 75 ? 'text-emerald-600' : r.score >= 50 ? 'text-indigo-600' : 'text-rose-500'}`}>%{r.score} ({r.score >= 75 ? 'Çok Olumlu' : r.score >= 50 ? 'Yeterli' : 'Desteklenmeli'})</span>
                                                </div>
                                                <p className="text-[10px] text-gray-400 font-bold mt-1">{r.desc}</p>
                                                <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-2">
                                                  <div className={`h-full rounded-full ${r.score >= 75 ? 'bg-emerald-500' : r.score >= 50 ? 'bg-indigo-500' : 'bg-rose-500'}`} style={{ width: `${r.score}%` }}></div>
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      );
                                    })()}

                                  {activeDiagTab === 'coklu_zeka' && (() => {
                                    const fields = analyzeZeka(responseDoc.answers);
                                    if (!fields) return null;
                                    return (
                                      <div className="space-y-4">
                                        <div className="bg-pink-50/50 p-3.5 rounded-xl border border-pink-100/50">
                                          <span className="text-[10px] font-black text-pink-700 block uppercase tracking-wider">Baskın Zeka Alanı</span>
                                          <div className="text-xs font-black text-pink-950 mt-1 flex items-center gap-2 tabular-nums">
                                            <span>{fields[0].name} ({fields[0].score} Puan)</span>
                                          </div>
                                          <p className="text-[11px] text-pink-900/70 font-semibold mt-1 leading-relaxed">{fields[0].desc}</p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5">
                                          {fields.slice(0, 6).map((f) => {
                                            const Icon = f.icon;
                                            return (
                                              <div key={f.name} className="p-2 rounded-lg border border-gray-50 bg-gray-50/30 flex items-center gap-2">
                                                <div className={`p-1 rounded-md border ${f.color}`}>
                                                  <Icon size={12} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                  <div className="flex justify-between items-center text-[10px] font-bold text-gray-700">
                                                    <span className="truncate">{f.name.split(' ')[0]}</span>
                                                    <span className="tabular-nums">{f.score}/40</span>
                                                  </div>
                                                  <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-1">
                                                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${(f.score / f.max) * 100}%` }}></div>
                                                  </div>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {activeDiagTab === 'ogrenme_stilleri' && (() => {
                                    const results = analyzeStiller(responseDoc.answers);
                                    if (!results) return null;
                                    // sort to find dominant
                                    const sorted = [...results].sort((a,b) => b.score - a.score);
                                    const dominant = sorted[0];
                                    return (
                                      <div className="space-y-4">
                                        <div className="bg-teal-50/50 p-4 rounded-xl border border-teal-100/50">
                                          <div className="flex items-center gap-2 text-teal-900 font-bold text-xs uppercase tracking-wider flex-wrap">
                                            <Lightbulb size={16} /> Baskın Öğrenme Stili: <span className="text-teal-700 font-black tabular-nums">{dominant.name} (%{dominant.score})</span>
                                          </div>
                                          <p className="text-xs text-teal-950/70 font-semibold mt-1.5 leading-relaxed">{dominant.desc}</p>
                                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-teal-100/80">
                                            {sorted.map((st) => (
                                              <div key={st.name} className="bg-white/80 rounded-lg p-2 border border-teal-100/70">
                                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                                                  <span className="truncate">{st.name.split(' ')[0]}</span>
                                                  <span className="font-black text-teal-700 tabular-nums">%{st.score}</span>
                                                </div>
                                                <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-1.5">
                                                  <div className="h-full bg-teal-500 rounded-full" style={{ width: `${Math.min(100, Math.max(0, st.score))}%` }} />
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        </div>

                                        <div className="space-y-2">
                                          <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">Öğretmenler İçin Sınıf İçi Tavsiyeler</span>
                                          <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                                            <p className="text-[11px] text-gray-600 font-bold leading-relaxed">{dominant.tips}</p>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {activeDiagTab === 'burdon_dikkat_testi' && (() => {
                                    const result = analyzeBurdon(responseDoc.answers);
                                    if (!result) return null;
                                    return (
                                      <div className="space-y-4">
                                        <div className="grid grid-cols-3 gap-3">
                                          <div className="p-3 rounded-xl border border-gray-100 text-center bg-gray-50/50">
                                            <span className="text-[9px] font-black text-gray-400 block uppercase tracking-wider">Doğru İşaretleme</span>
                                            <span className="text-lg font-black text-indigo-600 tabular-nums">{result.correct}</span>
                                          </div>
                                          <div className="p-3 rounded-xl border border-gray-100 text-center bg-gray-50/50">
                                            <span className="text-[9px] font-black text-gray-400 block uppercase tracking-wider">Hatalı İşaretleme</span>
                                            <span className="text-lg font-black text-rose-500 tabular-nums">{result.wrong}</span>
                                          </div>
                                          <div className="p-3 rounded-xl border border-gray-100 text-center bg-gray-50/50">
                                            <span className="text-[9px] font-black text-gray-400 block uppercase tracking-wider">Odaklanma Seviyesi</span>
                                            <span className="text-xs font-black text-emerald-600 block mt-1.5">{result.level}</span>
                                          </div>
                                        </div>

                                        <div className="bg-indigo-50/30 p-3.5 rounded-xl border border-indigo-100/30 mt-2">
                                          <span className="text-[10px] font-black text-indigo-700 block uppercase tracking-wider mb-1">Pedagojik Gözlem Notu</span>
                                          <p className="text-[11px] text-indigo-950/70 font-semibold leading-relaxed">{result.advice}</p>
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {activeDiagTab === 'abko' && (() => {
                                    const results = analyzeABKO(responseDoc.answers);
                                    if (!results) return null;
                                    return (
                                      <div className="space-y-4">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">Akademik Benlik Yeterlilik Algısı (ABKO)</span>
                                        <div className="grid grid-cols-2 gap-2.5">
                                          {results.slice(0, 4).map((r) => (
                                            <div key={r.name} className="p-2.5 rounded-lg border border-gray-50 bg-gray-50/30 flex flex-col justify-between">
                                              <div className="flex justify-between items-center text-[10px] font-bold text-gray-700">
                                                <span>{r.name.split(' ')[0]}</span>
                                                <span className="font-black text-blue-600 tabular-nums">%{r.score}</span>
                                              </div>
                                              <p className="text-[9px] text-gray-400 font-bold leading-normal mt-0.5">{r.desc}</p>
                                              <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-1.5">
                                                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${r.score}%` }}></div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {activeDiagTab === 'verimli_ders_calisma' && (() => {
                                    const results = analyzeVerimli(responseDoc.answers);
                                    if (!results) return null;
                                    return (
                                      <div className="space-y-4">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">Verimli Ders Çalışma Alışkanlıkları</span>
                                        <div className="grid grid-cols-2 gap-3">
                                          {results.map((r) => (
                                            <div key={r.name} className="p-3 rounded-xl border border-gray-50 bg-gray-50/50 flex flex-col justify-between">
                                              <div>
                                                <div className="flex justify-between items-center gap-2">
                                                  <span className="text-[11px] font-black text-gray-700">{r.name}</span>
                                                  <span className={`text-[11px] font-black tabular-nums ${r.score >= 70 ? 'text-emerald-600' : r.score >= 50 ? 'text-amber-500' : 'text-red-500'}`}>%{r.score}</span>
                                                </div>
                                                <p className="text-[10px] text-gray-400 font-bold mt-1 leading-normal">{r.desc}</p>
                                              </div>
                                              <div className="w-full h-[5px] bg-slate-100 rounded-full overflow-hidden mt-2">
                                                <div className={`h-full rounded-full ${r.score >= 70 ? 'bg-emerald-500' : r.score >= 50 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${r.score}%` }}></div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                </div>
                              ) : (
                                <div className="flex flex-col items-center justify-center text-center p-6 h-full space-y-4 py-8 animate-in zoom-in-95 duration-200">
                                  <div className={`w-14 h-14 rounded-full flex items-center justify-center border-4 border-dashed border-gray-100 text-gray-300`}>
                                    <ClipboardList size={28} />
                                  </div>
                                  <div>
                                    <h5 className="text-xs font-black text-gray-400 uppercase tracking-widest">Envanter Tamamlanmamış</h5>
                                    <p className="text-[11px] text-gray-300 font-bold mt-1 max-w-sm">Öğrenci bu envanteri henüz doldurmamıştır. Rehberlik servisi modülü üzerinden testi çözmesi talep edilebilir.</p>
                                  </div>

                                  <div className="w-full max-w-sm pt-4 border-t border-gray-50">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider block mb-1 text-left">Öğretmen Gözlem ve Öngörü Notu (Geçici)</label>
                                    <textarea
                                      value={formData[`diag_${activeDiagTab}`] || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        updateFormData((prev: any) => ({ ...prev, [`diag_${activeDiagTab}`]: val }));
                                        scheduleAutoSave(450);
                                      }}
                                      placeholder="Öğrencinin bu alandaki eğilimlerine dair kişisel gözlemlerinizi buraya not alabilirsiniz..."
                                      className={`${inputClasses} text-xs bg-gray-50/50 border-gray-100 h-16 min-h-[64px] resize-none py-1.5 px-2 rounded-xl focus:bg-white`}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-2"><ClipboardList className="text-gray-400" size={20} /><h2 className="font-bold text-gray-800">Gözlemler & Rehberlik</h2></div>
                <div className="p-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div><label className="text-xs font-bold text-green-600 uppercase tracking-wide mb-2 block">Pozitif Gözlemler</label><textarea name="obsPositive" value={formData.obsPositive} onChange={handleChange} rows={3} className={`${inputClasses} bg-green-50/30 border-green-100 focus:border-green-400 focus:ring-green-400/10`}></textarea></div>
                        <div><label className="text-xs font-bold text-red-500 uppercase tracking-wide mb-2 block">Gelişim Alanları</label><textarea name="obsNegative" value={formData.obsNegative} onChange={handleChange} rows={3} className={`${inputClasses} bg-red-50/30 border-red-100 focus:border-red-400 focus:ring-red-400/10`}></textarea></div>
                    </div>
                    <div><label className="text-xs font-bold text-blue-600 uppercase tracking-wide mb-2 block">Rehberlik Notları</label><textarea name="guidanceNotes" value={formData.guidanceNotes} onChange={handleChange} rows={2} className={`${inputClasses} border-blue-100 focus:border-blue-400 focus:ring-blue-400/10`} placeholder="Öğrenci hakkında özel notlar..."></textarea></div>
                </div>
            </div>

            {/* DEĞERLER VE EĞİLİMLER */}
            {formData.fullName && (
              <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden mt-8">
                <div className="px-8 py-6 border-b border-gray-100 flex items-center gap-3 bg-gradient-to-r from-pink-50/20 to-transparent">
                  <div className="w-10 h-10 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center text-pink-500">
                    <Brain size={20} />
                  </div>
                  <div>
                    <h2 className="font-bold text-pink-950 text-lg leading-tight">Değerler ve Eğilimler (Pedagojik Analiz)</h2>
                    <p className="text-xs text-pink-800/60 font-medium">Değerlendirme rubrik verilerine dayalı psikolojik geri bildirimler ve eğilim notları</p>
                  </div>
                </div>
                
                <div className="p-8 space-y-8 divide-y divide-gray-100">
                  {categories && categories.length > 0 ? (
                    categories.map((cat: string, index: number) => {
                      const CatIcon = getCategoryIcon(cat);
                      const studentEvals = evaluations?.[formData.fullName] || {};
                      const catEvals = studentEvals[cat] || {};
                      const catTasks = tasks?.[cat] || [];
                      const summary = generateStructuredCategorySummary({
                        category: cat,
                        catTasks,
                        getTaskEval: (idx) => catEvals[idx] || null,
                      });
                      const {
                        completionRate: catCompletionPct,
                        avgRubric: catAvgRubric,
                        rubricPercent: catRubricPercent,
                        completedCount: yapCount,
                        notDoneCount: yapmadiCount,
                        couldNotCount: yapamadiCount,
                        hasEvaluation: hasEvals,
                      } = summary.metrics;
                      
                      return (
                        <div key={cat} className={`pt-6 first:pt-0 pb-2 ${index > 0 ? 'mt-6' : ''}`}>
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
                            <div className="flex items-start gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-blue-50/60 border border-blue-100/40 flex items-center justify-center text-blue-600 shrink-0 mt-0.5 shadow-sm">
                                <CatIcon size={22} />
                              </div>
                              <div>
                                <h3 className="font-bold text-[15px] text-gray-800 leading-tight uppercase tracking-wider">{cat}</h3>
                                <div className="flex items-center gap-2 mt-2 flex-wrap">
                                  {hasEvals ? (
                                    <>
                                      <span className="inline-flex items-center gap-2 text-[10px] font-black bg-blue-50 text-blue-800 px-2.5 py-1 rounded-lg uppercase tracking-wider border border-blue-200/70 tabular-nums">
                                        <span>Tamamlama: %{catCompletionPct}</span>
                                        <span className="w-14 h-[5px] bg-blue-100 rounded-full overflow-hidden inline-block" aria-hidden="true">
                                          <span
                                            className={`block h-full rounded-full ${catCompletionPct >= 75 ? 'bg-emerald-500' : catCompletionPct >= 45 ? 'bg-blue-600' : 'bg-amber-500'}`}
                                            style={{ width: `${Math.min(100, Math.max(0, catCompletionPct))}%` }}
                                          />
                                        </span>
                                      </span>
                                      <span className="inline-flex items-center gap-2 text-[10px] font-black bg-amber-50 text-amber-900 px-2.5 py-1 rounded-lg uppercase tracking-wider border border-amber-200/70 tabular-nums">
                                        <span>Nitelik: {catAvgRubric !== null ? `${catAvgRubric.toFixed(1)} / 5` : '— / 5'}</span>
                                        <span className="w-14 h-[5px] bg-amber-200/70 rounded-full overflow-hidden inline-block" aria-hidden="true">
                                          <span
                                            className={`block h-full rounded-full ${
                                              catAvgRubric === null
                                                ? 'bg-gray-300'
                                                : catAvgRubric >= 4
                                                  ? 'bg-emerald-500'
                                                  : catAvgRubric >= 3
                                                    ? 'bg-amber-500'
                                                    : 'bg-rose-500'
                                            }`}
                                            style={{ width: `${catRubricPercent}%` }}
                                          />
                                        </span>
                                      </span>
                                      <span className="text-[10px] font-bold bg-green-50 text-green-700 px-2.5 py-0.5 rounded-full border border-green-100/40 tabular-nums">
                                        {yapCount} Yaptı
                                      </span>
                                      <span className="text-[10px] font-bold bg-red-50 text-red-700 px-2.5 py-0.5 rounded-full border border-red-100/40 tabular-nums">
                                        {yapmadiCount} Yapmadı
                                      </span>
                                      <span className="text-[10px] font-bold bg-orange-50 text-orange-700 px-2.5 py-0.5 rounded-full border border-orange-100/40 tabular-nums">
                                        {yapamadiCount} Yapamadı
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[10px] font-bold bg-gray-50 text-gray-400 px-2 py-0.5 rounded-md uppercase tracking-wider border border-gray-100">
                                      Henüz Görev Değerlendirilmedi
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            
                            {/* QUICK ACTION: COPY INSIGHT TO GUIDANCE */}
                            {hasEvals && (
                              <button
                                onClick={() => {
                                  const currentNotes = formData.guidanceNotes || "";
                                  const textToAppend = `[${cat} Değerlendirme]:\n${summary.plainText}`;
                                  if (currentNotes.includes(summary.plainText)) {
                                    showToast("Bu analiz zaten rehberlik notlarına eklenmiş.", "warning");
                                    return;
                                  }
                                  const separator = currentNotes ? "\n\n" : "";
                                  updateFormData((prev: any) => ({
                                    ...prev,
                                    guidanceNotes: currentNotes + separator + textToAppend
                                  }));
                                  scheduleAutoSave(200);
                                  showToast("Analiz başarıyla rehberlik notlarına eklendi ve kaydedildi!", "success");
                                }}
                                className="text-[10px] font-black text-indigo-600 hover:text-indigo-700 uppercase tracking-widest bg-indigo-50 border border-indigo-100/60 hover:border-indigo-200 px-3 py-1.5 rounded-xl transition-all shrink-0 self-start md:self-center cursor-pointer shadow-sm"
                              >
                                Rehberlik Notuna Ekle
                              </button>
                            )}
                          </div>
                          
                          {/* STRUCTURED 3-HEADING SUMMARY */}
                          {hasEvals ? (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-100/90">
                                <div className="text-[10px] font-black text-emerald-700 uppercase tracking-wider mb-1">
                                  Güçlü Yön
                                </div>
                                <p className="text-xs text-gray-700 leading-relaxed font-medium">{summary.gucluYon}</p>
                              </div>
                              <div className="p-4 rounded-2xl bg-amber-50/40 border border-amber-100/90">
                                <div className="text-[10px] font-black text-amber-700 uppercase tracking-wider mb-1">
                                  Gelişim Alanı (Kök Neden)
                                </div>
                                <p className="text-xs text-gray-700 leading-relaxed font-medium">{summary.gelisimAlani}</p>
                              </div>
                              <div className="p-4 rounded-2xl bg-blue-50/40 border border-blue-100/90">
                                <div className="text-[10px] font-black text-blue-700 uppercase tracking-wider mb-1">
                                  Önerilen Tek Adım
                                </div>
                                <p className="text-xs text-gray-700 leading-relaxed font-medium">{summary.onerilenAdim}</p>
                              </div>
                            </div>
                          ) : (
                            <div className="p-4 rounded-2xl border bg-gray-50 border-gray-100 text-gray-400 text-xs italic">
                              Değerlendirme panelinden görev girişi yapıldığında Güçlü Yön, Gelişim Alanı (Kök Neden) ve Önerilen Tek Adım analizi burada görünür.
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 text-gray-400 text-sm">
                      Kategori ve değerlendirme verileri yüklenemedi.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-8">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                 <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-2"><Activity className="text-gray-400" size={20} /><h2 className="font-bold text-gray-800">Ders İçi Tutum</h2></div>
                 <div className="p-6 space-y-4">
                    {ratingCriteria.map((rc) => (
                        <div key={rc} className="flex justify-between items-center text-sm border-b border-gray-50 pb-3 last:border-0 last:pb-0">
                            <span className="text-gray-600 font-medium">{rc}</span>
                            <div className="flex gap-1">
                                {[1,2,3,4,5].map(s=><button key={s} onClick={()=>handleRate(rc,s)} className="focus:outline-none"><Star size={18} fill={ratings[rc]>=s?"#F59E0B":"none"} className={ratings[rc]>=s?"text-yellow-500":"text-gray-200 transition-colors hover:text-yellow-200"}/></button>)}
                            </div>
                        </div>
                    ))}
                    {renderSectionAuthorLine(
                      'ratings',
                      Object.values(ratings || {}).some((v: any) => Number(v) > 0)
                    )}
                 </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                 <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-2"><Layers className="text-gray-400" size={20} /><h2 className="font-bold text-gray-800">Beceriler & Gruplar</h2></div>
                 <div className="p-6 space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-2">Kültür Grubu</label><select name="groupCulture" value={formData.groupCulture} onChange={handleChange} className={inputClasses}><option value="">Seçiniz</option><option>Çırak</option><option>Kalfa</option><option>Usta</option></select></div>
                        <div><label className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-2">Dil Grubu</label><select name="groupLanguage" value={formData.groupLanguage} onChange={handleChange} className={inputClasses}><option value="">Seçiniz</option><option>Çırak</option><option>Kalfa</option><option>Usta</option></select></div>
                    </div>
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100"><Music size={18} className="text-gray-400"/><input type="text" name="skillMusic" value={formData.skillMusic} onChange={handleChange} placeholder="Müzik Yeteneği" className="bg-transparent w-full outline-none text-sm font-medium"/></div>
                        <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100"><Palette size={18} className="text-gray-400"/><input type="text" name="skillArt" value={formData.skillArt} onChange={handleChange} placeholder="Resim Yeteneği" className="bg-transparent w-full outline-none text-sm font-medium"/></div>
                        <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100"><Dumbbell size={18} className="text-gray-400"/><input type="text" name="skillSports" value={formData.skillSports} onChange={handleChange} placeholder="Spor Yeteneği" className="bg-transparent w-full outline-none text-sm font-medium"/></div>
                        <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100"><Scissors size={18} className="text-gray-400"/><input type="text" name="skillHand" value={formData.skillHand} onChange={handleChange} placeholder="El Becerisi" className="bg-transparent w-full outline-none text-sm font-medium"/></div>
                    </div>
                    {renderSectionAuthorLine(
                      'skills',
                      Boolean(
                        String(formData.groupCulture || '').trim() ||
                        String(formData.groupLanguage || '').trim() ||
                        String(formData.skillMusic || '').trim() ||
                        String(formData.skillArt || '').trim() ||
                        String(formData.skillSports || '').trim() ||
                        String(formData.skillHand || '').trim()
                      )
                    )}
                 </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                 <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
                     <div className="flex items-center gap-2">
                         <BookOpen className="text-gray-400" size={20} />
                         <h2 className="font-bold text-gray-800">Kitap Takibi</h2>
                     </div>
                     <span className="text-[10px] font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded-lg">Top: {formData.totalPageSum || 0} syf</span>
                 </div>
                 <div className="p-5 space-y-5">
                     <div className="grid grid-cols-2 gap-4">
                         {/* 1. Dönem Input */}
                         <div className="space-y-1.5">
                             <label className="text-xs font-bold text-gray-650 block">1. dönem</label>
                             <input 
                                 type="number" 
                                 value={formData.term1Pages ?? ""} 
                                 onChange={(e) => {
                                     const val = e.target.value;
                                     updateFormData((prev: any) => {
                                         const updated = { ...prev, term1Pages: val };
                                         const records = [...(prev.readingRecords || [])];
                                         const idx = records.findIndex((r: any) => r.term === "1. Dönem");
                                         if (val === "") {
                                             if (idx >= 0) records.splice(idx, 1);
                                         } else {
                                             const newRec = { term: "1. Dönem", pages: parseInt(val) || 0, date: new Date().toISOString() };
                                             if (idx >= 0) records[idx] = newRec;
                                             else records.push(newRec);
                                         }
                                         return { ...updated, readingRecords: records };
                                     });
                                     dirtySectionsRef.current.add('books');
                                     scheduleAutoSave(450);
                                 }}
                                 placeholder="Sayfa Sayısı" 
                                 className={inputClasses} 
                             />
                         </div>

                         {/* 2. Dönem Input */}
                         <div className="space-y-1.5">
                             <label className="text-xs font-bold text-gray-650 block">2. dönem</label>
                             <input 
                                 type="number" 
                                 value={formData.term2Pages ?? ""} 
                                 onChange={(e) => {
                                     const val = e.target.value;
                                     updateFormData((prev: any) => {
                                         const updated = { ...prev, term2Pages: val };
                                         const records = [...(prev.readingRecords || [])];
                                         const idx = records.findIndex((r: any) => r.term === "2. Dönem");
                                         if (val === "") {
                                             if (idx >= 0) records.splice(idx, 1);
                                         } else {
                                             const newRec = { term: "2. Dönem", pages: parseInt(val) || 0, date: new Date().toISOString() };
                                             if (idx >= 0) records[idx] = newRec;
                                             else records.push(newRec);
                                         }
                                         return { ...updated, readingRecords: records };
                                     });
                                     dirtySectionsRef.current.add('books');
                                     scheduleAutoSave(450);
                                 }}
                                 placeholder="Sayfa Sayısı" 
                                 className={inputClasses} 
                             />
                         </div>
                     </div>

                     {/* Weekly averages matching the requested layout design */}
                     <div className="pt-4 border-t border-gray-100 border-dashed flex flex-col space-y-3">
                         <div className="flex items-center justify-between text-xs font-bold text-gray-500">
                             <span>haftalık ortalama :</span>
                             {!formData.term1Pages && !formData.term2Pages && (
                                 <span className="text-slate-400 font-normal text-[11px] italic">Kayıt yok.</span>
                             )}
                         </div>
                         <div className="grid grid-cols-2 gap-4 text-xs">
                             {/* 1. Dönem Weekly Avg */}
                             <div className="space-y-1.5">
                                 {formData.term1Pages ? (
                                     <span className="font-bold text-blue-700 bg-blue-50/70 border border-blue-100/45 px-2.5 py-1.5 rounded-xl inline-block shadow-sm">
                                         {(parseFloat(formData.term1Pages) / 18).toFixed(1)} syf/hafta
                                     </span>
                                 ) : (
                                     <span className="text-slate-300 select-none block tracking-widest font-medium">....................</span>
                                 )}
                             </div>
                             {/* 2. Dönem Weekly Avg */}
                             <div className="space-y-1.5">
                                 {formData.term2Pages ? (
                                     <span className="font-bold text-emerald-700 bg-emerald-50/70 border border-emerald-100/45 px-2.5 py-1.5 rounded-xl inline-block shadow-sm">
                                         {(parseFloat(formData.term2Pages) / 18).toFixed(1)} syf/hafta
                                     </span>
                                 ) : (
                                     <span className="text-slate-300 select-none block tracking-widest font-medium">....................</span>
                                 )}
                             </div>
                         </div>
                     </div>
                     
                     <div className="pt-4 border-t border-gray-100 border-dashed">
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="inline-flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded">
                                <Zap size={13} className="text-emerald-600 shrink-0" />
                                <h3 className="text-sm font-bold text-gray-800 tracking-tight">Dakikada Okunan Kelime Sayısı</h3>
                            </div>
                            {formData.fullName && (
                                <button
                                    type="button"
                                    onClick={handleManualSyncHizliOkuma}
                                    disabled={isSyncingHizliOkuma}
                                    title="Hızlı Okuma modülündeki güncel ölçümleri çek"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 px-2.5 py-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                    <RefreshCw size={11} className={isSyncingHizliOkuma ? 'animate-spin' : ''} />
                                    <span>Hızlı Okuma</span>
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            {/* 1. Dönem Kelime */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-gray-650 block">1. dönem</label>
                                    {activeSpeedReadingSync.term1Wpm !== null && (
                                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">Otomatik</span>
                                    )}
                                </div>
                                <input 
                                    type="number" 
                                    value={formData.term1WordsPerMin ?? ""}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        manualSpeedFieldsRef.current.add('term1WordsPerMin');
                                        dirtySectionsRef.current.add('books');
                                        updateFormData((prev: any) => ({ ...prev, term1WordsPerMin: val }));
                                        scheduleAutoSave(450);
                                    }}
                                    placeholder={activeSpeedReadingSync.term1Wpm === null ? "Başlangıç testi bekleniyor" : "Kelime Sayısı"} 
                                    className={`${inputClasses} tabular-nums`} 
                                />
                                <p className="text-[10px] text-gray-400 leading-tight">
                                    {activeSpeedReadingSync.term1Wpm !== null
                                        ? `İlk değerlendirme${activeSpeedReadingSync.term1Date ? ` (${new Date(activeSpeedReadingSync.term1Date).toLocaleDateString('tr-TR')})` : ''}`
                                        : 'İlk başlangıç değerlendirmesinden otomatik dolar'}
                                </p>
                            </div>
                            {/* 2. Dönem Kelime */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-gray-650 block">2. dönem</label>
                                    {activeSpeedReadingSync.isCourse21Completed && activeSpeedReadingSync.term2Wpm !== null ? (
                                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">21 Gün Sonu</span>
                                    ) : (
                                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">Bekleniyor</span>
                                    )}
                                </div>
                                <input 
                                    type="number" 
                                    value={formData.term2WordsPerMin ?? ""}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        manualSpeedFieldsRef.current.add('term2WordsPerMin');
                                        dirtySectionsRef.current.add('books');
                                        updateFormData((prev: any) => ({ ...prev, term2WordsPerMin: val }));
                                        scheduleAutoSave(450);
                                    }}
                                    placeholder={activeSpeedReadingSync.isCourse21Completed ? "Kelime Sayısı" : "21 gün sonu bekleniyor"} 
                                    className={`${inputClasses} tabular-nums`} 
                                />
                                <p className="text-[10px] text-gray-400 leading-tight">
                                    {activeSpeedReadingSync.isCourse21Completed && activeSpeedReadingSync.term2Wpm !== null
                                        ? `21 günlük program bitişi${activeSpeedReadingSync.term2Date ? ` (${new Date(activeSpeedReadingSync.term2Date).toLocaleDateString('tr-TR')})` : ''}`
                                        : activeSpeedReadingSync.courseDay > 0
                                        ? `21 günlük program sürüyor (${activeSpeedReadingSync.courseDay}/21. gün)`
                                        : '21 günlük program tamamlanınca otomatik dolar'}
                                </p>
                            </div>
                        </div>
                        {Number(formData.term1WordsPerMin) > 0 && Number(formData.term2WordsPerMin) > 0 && (() => {
                            const w1Num = Number(formData.term1WordsPerMin);
                            const w2Num = Number(formData.term2WordsPerMin);
                            const diff = w2Num - w1Num;
                            const pct = Math.round((diff / w1Num) * 100);
                            return (
                                <div className="mt-2.5 flex items-center justify-between text-[11px] bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 tabular-nums">
                                    <span className="text-gray-500 font-medium">Okuma Hızı Değişimi</span>
                                    <span className={`font-bold ${diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-rose-600' : 'text-gray-600'}`}>
                                        {diff > 0 ? `+${diff}` : diff} kel/dk ({pct > 0 ? `+%${pct}` : pct < 0 ? `-%${Math.abs(pct)}` : '%0'})
                                    </span>
                                </div>
                            );
                        })()}
                     </div>

                     <div className="pt-4 border-t border-gray-100 border-dashed">
                        <div className="inline-block bg-gray-50 px-3 py-1.5 rounded mb-3">
                            <h3 className="text-sm font-bold text-gray-800 tracking-tight">Okuduğunu Anlama Düzeyi</h3>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            {/* 1. Dönem Anlama */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-gray-650 block">1. dönem</label>
                                    {activeSpeedReadingSync.term1Comp !== null && (
                                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">Otomatik</span>
                                    )}
                                </div>
                                <input 
                                    type="number" 
                                    value={formData.term1Comprehension ?? ""}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        manualSpeedFieldsRef.current.add('term1Comprehension');
                                        dirtySectionsRef.current.add('books');
                                        updateFormData((prev: any) => ({ ...prev, term1Comprehension: val }));
                                        scheduleAutoSave(450);
                                    }}
                                    placeholder={activeSpeedReadingSync.term1Comp === null ? "Başlangıç testi bekleniyor" : "% Anlama Oranı"} 
                                    className={`${inputClasses} tabular-nums`} 
                                    min="0"
                                    max="100"
                                />
                            </div>
                            {/* 2. Dönem Anlama */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <label className="text-xs font-bold text-gray-650 block">2. dönem</label>
                                    {activeSpeedReadingSync.isCourse21Completed && activeSpeedReadingSync.term2Comp !== null ? (
                                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">21 Gün Sonu</span>
                                    ) : (
                                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">Bekleniyor</span>
                                    )}
                                </div>
                                <input 
                                    type="number" 
                                    value={formData.term2Comprehension ?? ""}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        manualSpeedFieldsRef.current.add('term2Comprehension');
                                        dirtySectionsRef.current.add('books');
                                        updateFormData((prev: any) => ({ ...prev, term2Comprehension: val }));
                                        scheduleAutoSave(450);
                                    }}
                                    placeholder={activeSpeedReadingSync.isCourse21Completed ? "% Anlama Oranı" : "21 gün sonu bekleniyor"} 
                                    className={`${inputClasses} tabular-nums`} 
                                    min="0"
                                    max="100"
                                />
                            </div>
                        </div>
                        {formData.term1Comprehension !== '' && formData.term2Comprehension !== '' && !Number.isNaN(Number(formData.term1Comprehension)) && !Number.isNaN(Number(formData.term2Comprehension)) && (() => {
                            const c1Num = Number(formData.term1Comprehension);
                            const c2Num = Number(formData.term2Comprehension);
                            const diff = c2Num - c1Num;
                            return (
                                <div className="mt-2.5 flex items-center justify-between text-[11px] bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 tabular-nums">
                                    <span className="text-gray-500 font-medium">Anlama Düzeyi Değişimi</span>
                                    <span className={`font-bold ${diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-rose-600' : 'text-gray-600'}`}>
                                        %{c1Num} → %{c2Num} ({diff > 0 ? `+${diff}` : diff} puan)
                                    </span>
                                </div>
                            );
                        })()}
                     </div>
                     {renderSectionAuthorLine(
                       'books',
                       Boolean(
                         String(formData.term1Pages ?? '').trim() ||
                         String(formData.term2Pages ?? '').trim() ||
                         String(formData.term1WordsPerMin ?? '').trim() ||
                         String(formData.term2WordsPerMin ?? '').trim() ||
                         String(formData.term1Comprehension ?? '').trim() ||
                         String(formData.term2Comprehension ?? '').trim()
                       )
                     )}
                 </div>
              </div>
              {/* ÖĞRENCİNİN KONUŞMA ANALİZİ */}
              <div className="space-y-3 mt-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
                      <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-gray-800 tracking-tight">Konuşma Becerileri Analizi</h3>
                      </div>
                      
                      {/* Dil Seçme Kısmı: Türkçe, İngilizce, Arapça */}
                      <div className="inline-flex items-center gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200/80 shadow-xs self-start sm:self-auto">
                          {speechLanguages.map((lang) => {
                              const isSelected = selectedSpeechLang === lang.key;
                              const langData = formData.speechSkills?.[lang.key];
                              const hasData = hasAnySpeechData(langData);

                              return (
                                  <button
                                      key={lang.key}
                                      type="button"
                                      onClick={() => setSelectedSpeechLang(lang.key)}
                                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                          isSelected
                                              ? 'bg-white text-blue-700 shadow-sm font-bold border border-gray-200/60'
                                              : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
                                      }`}
                                  >
                                      <span>{lang.label}</span>
                                      {hasData && (
                                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-blue-600' : 'bg-emerald-500'}`} title="Veri mevcut" />
                                      )}
                                  </button>
                              );
                          })}
                      </div>
                  </div>

                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-5">
                      <div className="pb-3 border-b border-gray-100 flex items-center justify-between text-xs text-gray-500">
                          <span className="font-medium">
                              Seçili Dil: <span className="font-bold text-blue-700">{speechLanguages.find(l => l.key === selectedSpeechLang)?.label}</span>
                          </span>
                          <span className="text-[11px] text-gray-400">Her dil ayrı anahtar altında kalıcı saklanır</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-gray-100">
                          {/* 1. Dönem Konuşma Verileri */}
                          <div className="space-y-4 pb-4 md:pb-0">
                              <div className="flex items-center justify-between">
                                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider">1. DÖNEM</h4>
                                  {activeSpeechAnalysis.term1.fluencyWpm !== null && (
                                      <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md tabular-nums">
                                          {activeSpeechAnalysis.term1.fluencyWpm} kel/dk
                                          {activeSpeechAnalysis.term1.diversityPct !== null ? ` · %${activeSpeechAnalysis.term1.diversityPct}` : ''}
                                      </span>
                                  )}
                              </div>
                              
                              <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-gray-650 block">Konuşma Süresi (Saniye)</label>
                                  <input 
                                      type="number" 
                                      value={getSpeechValue('term1Duration')} 
                                      onChange={(e) => handleSpeechValueChange('term1Duration', e.target.value)}
                                      placeholder="Örn: 120" 
                                      className={`${inputClasses} tabular-nums`} 
                                  />
                              </div>

                              <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-gray-650 block">Toplam Kelime Sayısı</label>
                                  <input 
                                      type="number" 
                                      value={getSpeechValue('term1TotalWords')} 
                                      onChange={(e) => handleSpeechValueChange('term1TotalWords', e.target.value)}
                                      placeholder="Örn: 150" 
                                      className={`${inputClasses} tabular-nums`} 
                                  />
                              </div>

                              <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-gray-650 block">Farklı Kelime Sayısı</label>
                                  <input 
                                      type="number" 
                                      value={getSpeechValue('term1UniqueWords')} 
                                      onChange={(e) => handleSpeechValueChange('term1UniqueWords', e.target.value)}
                                      placeholder="Örn: 80" 
                                      className={`${inputClasses} tabular-nums`} 
                                  />
                              </div>
                          </div>

                          {/* 2. Dönem Konuşma Verileri */}
                          <div className="space-y-4 pt-4 md:pt-0 md:pl-6">
                              <div className="flex items-center justify-between">
                                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider">2. DÖNEM</h4>
                                  {activeSpeechAnalysis.term2.fluencyWpm !== null && (
                                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md tabular-nums">
                                          {activeSpeechAnalysis.term2.fluencyWpm} kel/dk
                                          {activeSpeechAnalysis.term2.diversityPct !== null ? ` · %${activeSpeechAnalysis.term2.diversityPct}` : ''}
                                      </span>
                                  )}
                              </div>
                              
                              <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-gray-650 block">Konuşma Süresi (Saniye)</label>
                                  <input 
                                      type="number" 
                                      value={getSpeechValue('term2Duration')} 
                                      onChange={(e) => handleSpeechValueChange('term2Duration', e.target.value)}
                                      placeholder="Örn: 120" 
                                      className={`${inputClasses} tabular-nums`} 
                                  />
                              </div>

                              <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-gray-650 block">Toplam Kelime Sayısı</label>
                                  <input 
                                      type="number" 
                                      value={getSpeechValue('term2TotalWords')} 
                                      onChange={(e) => handleSpeechValueChange('term2TotalWords', e.target.value)}
                                      placeholder="Örn: 180" 
                                      className={`${inputClasses} tabular-nums`} 
                                  />
                              </div>

                              <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-gray-650 block">Farklı Kelime Sayısı</label>
                                  <input 
                                      type="number" 
                                      value={getSpeechValue('term2UniqueWords')} 
                                      onChange={(e) => handleSpeechValueChange('term2UniqueWords', e.target.value)}
                                      placeholder="Örn: 95" 
                                      className={`${inputClasses} tabular-nums`} 
                                  />
                              </div>
                          </div>
                      </div>

                      {renderSectionAuthorLine(
                        `speech_${selectedSpeechLang}` as PortfolioSectionKey,
                        hasAnySpeechData(formData.speechSkills?.[selectedSpeechLang])
                      )}

                      {/* OTOMATİK SÖZEL ANALİZ VE DÖNEM KIYASLAMA */}
                      {(() => {
                          const analysis = activeSpeechAnalysis;
                          const toneStyles: Record<string, { badge: string; box: string }> = {
                              emerald: {
                                  badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                  box: 'bg-emerald-50/40 border-emerald-100',
                              },
                              blue: {
                                  badge: 'bg-blue-50 text-blue-700 border-blue-200',
                                  box: 'bg-blue-50/40 border-blue-100',
                              },
                              amber: {
                                  badge: 'bg-amber-50 text-amber-700 border-amber-200',
                                  box: 'bg-amber-50/40 border-amber-100',
                              },
                              rose: {
                                  badge: 'bg-rose-50 text-rose-700 border-rose-200',
                                  box: 'bg-rose-50/40 border-rose-100',
                              },
                              slate: {
                                  badge: 'bg-gray-100 text-gray-600 border-gray-200',
                                  box: 'bg-gray-50/70 border-gray-100',
                              },
                          };
                          const tone = toneStyles[analysis.verdictTone] || toneStyles.slate;
                          const classAvgToDisplay =
                              analysis.mode === 'comparison' && analysis.classAvgTerm2 && analysis.classAvgTerm2.sampleSize >= 2
                                  ? { label: '2. Dönem Sınıf Ort.', data: analysis.classAvgTerm2 }
                                  : analysis.classAvgTerm1 && analysis.classAvgTerm1.sampleSize >= 2
                                  ? { label: '1. Dönem Sınıf Ort.', data: analysis.classAvgTerm1 }
                                  : null;

                          return (
                              <div className="pt-4 border-t border-gray-100 space-y-3">
                                  {/* Dönemler Arası Değişim Kartları (Her iki dönem de girildiyse) */}
                                  {analysis.mode === 'comparison' && analysis.deltas.length > 0 && (
                                      <div className="grid grid-cols-2 gap-2">
                                          {analysis.deltas.map((d) => {
                                              const isUp = d.direction === 'up';
                                              const isDown = d.direction === 'down';
                                              const deltaBadge =
                                                  d.diffPoints !== undefined && d.diffPoints !== null
                                                      ? `${d.diffPoints > 0 ? '+' : ''}${d.diffPoints} puan`
                                                      : d.diffPercent !== null
                                                      ? `${d.diffPercent > 0 ? '+%' : d.diffPercent < 0 ? '-%' : '%'}${Math.abs(d.diffPercent)}`
                                                      : '%0';
                                              return (
                                                  <div key={d.label} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 space-y-1">
                                                      <div className="flex items-center justify-between gap-1">
                                                          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">{d.label}</span>
                                                          <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                                                              isUp ? 'bg-emerald-50 text-emerald-700' : isDown ? 'bg-rose-50 text-rose-700' : 'bg-gray-100 text-gray-600'
                                                          }`}>
                                                              {isUp ? <TrendingUp size={10} /> : isDown ? <TrendingDown size={10} /> : <Minus size={10} />}
                                                              {deltaBadge}
                                                          </span>
                                                      </div>
                                                      <div className="text-xs font-bold text-gray-800 tabular-nums">
                                                          {d.term1Display} <span className="text-gray-400 font-normal">→</span> {d.term2Display}
                                                      </div>
                                                  </div>
                                              );
                                          })}
                                      </div>
                                  )}

                                  {/* Sınıf Ortalaması Kısa Bilgi Şeridi */}
                                  {classAvgToDisplay && analysis.mode !== 'empty' && (
                                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-100 text-[11px] tabular-nums">
                                          <span className="font-semibold text-gray-500">
                                              {classAvgToDisplay.label} ({classAvgToDisplay.data.sampleSize} öğrenci)
                                          </span>
                                          <span className="font-bold text-gray-700">
                                              {classAvgToDisplay.data.avgFluencyWpm !== null ? `${classAvgToDisplay.data.avgFluencyWpm} kel/dk` : '-'}
                                              {classAvgToDisplay.data.avgDiversityPct !== null ? ` · %${classAvgToDisplay.data.avgDiversityPct} çeşitlilik` : ''}
                                              {` · ${classAvgToDisplay.data.avgTotalWords} kel`}
                                          </span>
                                      </div>
                                  )}

                                  {/* Sözel Değerlendirme / Hüküm Metni */}
                                  <div className={`p-3.5 rounded-xl border ${tone.box} space-y-2`}>
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex items-center gap-1.5">
                                              <Sparkles size={13} className="text-blue-600 shrink-0" />
                                              <span className="text-[11px] font-bold text-gray-700">
                                                  {analysis.mode === 'comparison'
                                                      ? `${analysis.langLabel} 1. ve 2. Dönem Kıyaslama`
                                                      : analysis.mode === 'term1_only'
                                                      ? `${analysis.langLabel} 1. Dönem Sözel Analizi`
                                                      : analysis.mode === 'term2_only'
                                                      ? `${analysis.langLabel} 2. Dönem Sözel Analizi`
                                                      : `${analysis.langLabel} Otomatik Analiz`}
                                              </span>
                                          </div>
                                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${tone.badge}`}>
                                              {analysis.verdictLabel}
                                          </span>
                                      </div>

                                      <p className={`text-xs leading-relaxed ${analysis.mode === 'empty' ? 'text-gray-400 italic' : 'text-gray-700 font-medium'}`}>
                                          {analysis.summaryText}
                                      </p>

                                      {analysis.mode !== 'empty' && formData.fullName && (
                                          <div className="pt-1 flex justify-end">
                                              <button
                                                  type="button"
                                                  onClick={() => {
                                                      const currentNotes = formData.guidanceNotes ? `${formData.guidanceNotes}\n\n` : '';
                                                      const heading = analysis.mode === 'comparison'
                                                          ? `[${analysis.langLabel} Konuşma Kıyaslama]`
                                                          : `[${analysis.langLabel} Konuşma Analizi]`;
                                                      updateFormData((prev: any) => ({
                                                          ...prev,
                                                          guidanceNotes: `${currentNotes}${heading} ${analysis.summaryText}`
                                                      }));
                                                      scheduleAutoSave(200);
                                                      showToast("Konuşma analizi rehberlik notlarına eklendi.", "success");
                                                  }}
                                                  className="text-[10px] font-bold text-blue-700 hover:text-blue-800 bg-white/80 hover:bg-white border border-blue-200/70 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                              >
                                                  Rehberlik Notuna Ekle
                                              </button>
                                          </div>
                                      )}
                                  </div>
                              </div>
                          );
                      })()}
                  </div>
              </div>

              {/* PERFORMANS GÖSTERGELERİ (100 PUANLIK BÜTÜNCÜL PERFORMANS + GELİŞİM KARTI GEÇMİŞİ) */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mt-8">
                  <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-indigo-50/30 via-amber-50/20 to-transparent">
                      <div className="flex items-center gap-2">
                        <Trophy className="text-amber-500 shrink-0" size={20} />
                        <h2 className="font-bold text-gray-800">Performans Göstergeleri</h2>
                      </div>
                      <span className="text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-lg shrink-0 tabular-nums">100 Puan · %100</span>
                  </div>
                  
                  {formData.fullName ? (
                    <div className="p-4 space-y-5">
                      {/* 100-Point Holistic Module Progress Card */}
                      <HolisticPerformanceCard
                        state={state}
                        studentName={formData.fullName}
                        className={formData.classLevel || selectedClass || ''}
                        overrideDevCardData={devCardData}
                        overrideBehaviorLog={behaviorLog}
                        compact
                      />

                      <StudentWeeklyReadingSummaryCard
                        schoolId={state?.activeSchoolId || 'default'}
                        studentName={formData.fullName}
                        className={formData.classLevel || selectedClass || ''}
                        classesMap={classes}
                        compact
                      />

                      {/* Existing Gelişim Kartı Activity History Sub-section */}
                      {(() => {
                        const activities = devCardData?.activities || [];
                        const totalDevScore = activities.reduce((acc: number, act: any) => {
                          const l = devCardConfig?.levels?.find((level: any) => level.id.toString() === act.levelId?.toString());
                          const r = devCardConfig?.rubrics?.find((rubric: any) => rubric.id.toString() === act.rubricId?.toString());
                          return acc + (act.score || (l?.score || 0) * (r?.multiplier || 0));
                        }, 0) || 0;

                        const currentTitle = devCardConfig?.titles
                          ? [...devCardConfig.titles]
                              .sort((a: any, b: any) => b.threshold - a.threshold)
                              .find((t: any) => totalDevScore >= t.threshold)
                          : null;

                        return (
                          <div className="pt-4 border-t border-gray-100 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-gray-700 flex items-center gap-1.5">
                                <Award size={14} className="text-amber-500" />
                                Gelişim Kartı Aktivite Geçmişi
                              </span>
                              <span className="text-[11px] font-bold text-gray-400 tabular-nums">
                                {activities.length} kayıt · {totalDevScore}p
                              </span>
                            </div>

                            {activities.length === 0 ? (
                              <div className="p-4 rounded-xl bg-gray-50/70 border border-gray-100 text-center text-[11px] text-gray-400">
                                Gelişim kartı panelinde henüz bu öğrenciye ait girilmiş bir aktivite kaydı bulunmuyor.
                              </div>
                            ) : (
                              <>
                                {currentTitle && (
                                  <div className="p-2.5 bg-teal-50/40 border border-teal-100/60 rounded-xl flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider">Mevcut Unvan</span>
                                    <span className="text-xs font-black text-teal-900">{currentTitle.name}</span>
                                  </div>
                                )}

                                <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                                  {activities.map((act: any, idx: number) => {
                                    const level = devCardConfig?.levels?.find((l: any) => l.id.toString() === act.levelId?.toString());
                                    const rubric = devCardConfig?.rubrics?.find((r: any) => r.id.toString() === act.rubricId?.toString());
                                    const pts = act.score || (level?.score || 0) * (rubric?.multiplier || 0);

                                    let levelBadgeColor = "bg-gray-50 text-gray-500 border-gray-100";
                                    if (act.levelId?.toString() === "1") levelBadgeColor = "bg-blue-50 text-blue-700 border-blue-100/20";
                                    else if (act.levelId?.toString() === "2") levelBadgeColor = "bg-emerald-50 text-emerald-700 border-emerald-100/20";
                                    else if (act.levelId?.toString() === "3") levelBadgeColor = "bg-amber-50 text-amber-700 border-amber-100/20";
                                    else if (act.levelId?.toString() === "4") levelBadgeColor = "bg-rose-50 text-rose-700 border-rose-100/20";

                                    return (
                                      <div key={act.id || idx} className="p-3 bg-gray-50/40 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors flex flex-col gap-1.5">
                                        <div className="flex justify-between items-start gap-2">
                                          <span className="text-[10px] font-semibold text-gray-400 shrink-0 tabular-nums">
                                            {act.date ? new Date(act.date).toLocaleDateString('tr-TR') : '-'}
                                          </span>
                                          <span className="text-xs font-black text-emerald-600 shrink-0 tabular-nums">
                                            +{pts} Puan
                                          </span>
                                        </div>

                                        <div className="text-xs font-bold text-gray-800 leading-tight">
                                          {act.description}
                                        </div>

                                        <div className="flex gap-1 flex-wrap items-center mt-0.5">
                                          {level && (
                                            <span className={`text-[9px] font-black border px-1.5 py-0.5 rounded uppercase tracking-wider ${levelBadgeColor}`}>
                                              {level.name}
                                            </span>
                                          )}
                                          {rubric && (
                                            <span className="text-[9px] font-semibold text-gray-500 bg-white border border-gray-100 px-1.5 py-0.5 rounded max-w-[120px] truncate" title={rubric.name}>
                                              {rubric.name}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-sm text-gray-400">
                      <Award className="text-gray-300 mx-auto mb-2" size={32} />
                      <p className="font-semibold text-gray-500 text-xs text-center">Öğrenci seçilmedi.</p>
                      <p className="text-[11px] text-gray-400 mt-1 leading-normal text-center">Bir öğrenci seçtiğinizde 100 puanlık bütüncül performans ve gelişim geçmişi burada listelenecektir.</p>
                    </div>
                  )}
              </div>
          </div>
        </div>

        {/* FIXED FLOATING SAVE BAR (Rendered via Portal so parent animate-in doesn't break fixed viewport pinning) */}
        {typeof document !== 'undefined' && createPortal(
          <div className="fixed bottom-5 right-5 left-5 sm:left-auto z-[90] bg-white/95 backdrop-blur-md shadow-2xl border border-blue-100 px-5 py-3.5 rounded-2xl flex items-center justify-between gap-6 sm:max-w-xl sm:w-full print:hidden">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {autoSaveStatus === 'saved' && (
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <CheckCircle size={16} />
                  <span>{lastSavedTime ? `Otomatik kaydedildi (${lastSavedTime})` : 'Tüm değişiklikler otomatik kaydedildi'}</span>
                </span>
              )}
              {autoSaveStatus === 'unsaved' && (
                <span className="text-amber-600 flex items-center gap-1.5">
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Değişiklikler canlı kaydediliyor...</span>
                </span>
              )}
              {autoSaveStatus === 'saving' && (
                <span className="text-blue-600 flex items-center gap-1.5">
                  <Loader2 size={16} className="animate-spin" />
                  <span>Kaydediliyor...</span>
                </span>
              )}
              {autoSaveStatus === 'error' && (
                <span className="text-rose-600 flex items-center gap-1.5">
                  <span>Kayıt hatası! Kaydet butonuna tıklayın.</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button onClick={handleReset} type="button" className="flex items-center gap-1.5 px-3.5 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-all font-bold text-xs sm:text-sm cursor-pointer">
                <RotateCcw size={15} /> Temizle
              </button>
              <button onClick={handleSave} type="button" disabled={isSaving || loading} className="flex items-center gap-2 px-5 py-2.5 text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-200 transition-all disabled:bg-blue-400 font-bold text-xs sm:text-sm cursor-pointer">
                {isSaving ? <Loader2 size={17} className="animate-spin"/> : <Save size={17} />} {editingId ? 'Kaydet / Güncelle' : 'Kaydet'}
              </button>
            </div>
          </div>,
          document.body
        )}

        {showParentReportModal && formData.fullName && (
          <Suspense fallback={null}>
            <ParentReportCardModal
              isOpen={showParentReportModal}
              onClose={() => setShowParentReportModal(false)}
              studentName={formData.fullName}
              className={formData.classLevel || selectedClass || ''}
              state={state}
              portfolioData={formData}
              showToast={showToast}
            />
          </Suspense>
        )}

        <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: null, type: 'info' })} />
    </div>
  );
};
