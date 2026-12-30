import React, { useState, useMemo } from 'react';
import { EmptyState } from '../ui/EmptyState';
import {
  Award,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Target,
  CalendarDays,
  MessageSquare,
  Copy,
  Check,
  Printer,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  RefreshCw,
  Flame,
  FileCheck,
  FileText,
  Users,
  Pencil,
  X,
  Search,
  History,
  Building2,
  Zap,
  SlidersHorizontal
} from 'lucide-react';
import {
  PusulaStudentProfile,
  PusulaExam,
  PusulaPlanItem,
  PusulaCoachingNote,
  PusulaExamOutcome
} from '../../types/pusula';
import { PusulaExamOutcomesTable, OutcomeStatusFilter } from './PusulaExamOutcomesTable';
import { ModalBackdrop } from '../ui/Modals';
import { PrintButton } from '../ui/ActionExportButton';
import { PusulaInstitutionRoadmapCard } from './PusulaInstitutionRoadmapCard';
import { moveToTrashBin, restoreFromTrashBin } from '../../utils/trashBinService';

interface PusulaExamsProps {
  profile: PusulaStudentProfile;
  onUpdateProfile: (updated: Partial<PusulaStudentProfile>) => void;
  onUpdateGoal?: (goal: {
    targetSchool?: string;
    targetScoreOrNet?: string;
    weeklyQuestionGoal?: number;
  }) => Promise<void> | void;
  canEditGoal?: boolean;
  onOpenGoalModal?: () => void;
  onBackToAllStudents?: () => void;
  onDeleteExamGlobally?: (examName: string, examDate?: string) => Promise<void> | void;
  onDeleteAllExamsGlobally?: () => Promise<void> | void;
  isOpenNewExamModal?: boolean;
  onCloseNewExamModal?: () => void;
  readOnly?: boolean;
  isStudent?: boolean;
  showRankings?: boolean;
  onOpenPdfModal?: (mode: 'okul' | 'sinif' | 'ogrenci', updateExamName?: string) => void;
  classes?: Record<string, string[]>;
  allProfiles?: Record<string, PusulaStudentProfile>;
  activeClass?: string | null;
  activeSchoolId?: string;
  schoolInfo?: any;
  currentUser?: any;
  showToast?: (
    message: string,
    type?: string,
    options?: { actionLabel?: string; onAction?: () => Promise<void> | void; durationMs?: number }
  ) => void;
  pusulaModuleSettings?: any;
}

type WorkspaceTab = 'student' | 'history' | 'branch' | 'institution';
type AnalysisSubTab = 'nets' | 'outcomes' | 'plan' | 'feedback';

const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'] as const;

const DEFAULT_LOW_SCORE_THRESHOLD = 220;
const makeLowScoreWarning = (threshold: number) =>
  `${threshold} puan ve altı sonuçlar genellikle soruların büyük çoğunluğunu okumadan yanıtlama ya da kaydırma yapma nedeniyle ortaya çıkar.`;

const isScoreAtOrBelowThreshold = (
  score: number | null | undefined,
  threshold: number = DEFAULT_LOW_SCORE_THRESHOLD
): boolean =>
  typeof score === 'number' && Number.isFinite(score) && score > 0 && score <= threshold;

const EXAM_SUBJECT_MAX: Record<string, Record<string, number>> = {
  TYT: {
    'Türkçe': 40,
    'Temel Matematik': 40,
    'Fen Bilimleri': 20,
    'Sosyal Bilgiler': 20
  },
  AYT: {
    'Matematik': 40,
    'Fizik': 14,
    'Kimya': 13,
    'Biyoloji': 13,
    'Edebiyat': 24,
    'Tarih-1': 10,
    'Coğrafya-1': 6
  },
  LGS: {
    'Türkçe': 20,
    'Matematik': 20,
    'Fen Bilimleri': 20,
    'İnkılap Tarihi': 10,
    'İngilizce': 10,
    'Din Kültürü': 10
  },
  KPSS: {
    'Genel Yetenek (Türkçe-Mat)': 60,
    'Genel Kültür (Tarih-Coğrafya-Vatandaşlık)': 60
  },
  AGS: {
    'Sözel Yetenek': 30,
    'Sayısal Yetenek': 30,
    'Tarih': 15,
    'Türkiye Coğrafyası': 15,
    'Mevzuat': 10
  }
};

export const PusulaExams: React.FC<PusulaExamsProps> = ({
  profile,
  onUpdateProfile,
  onUpdateGoal,
  canEditGoal,
  onOpenGoalModal,
  onBackToAllStudents,
  onDeleteExamGlobally,
  onDeleteAllExamsGlobally,
  isOpenNewExamModal = false,
  onCloseNewExamModal,
  readOnly = false,
  isStudent = false,
  showRankings = false,
  onOpenPdfModal,
  classes = {},
  allProfiles = {},
  activeClass = null,
  activeSchoolId = 'default',
  schoolInfo = null,
  currentUser = null,
  showToast,
  pusulaModuleSettings
}) => {
  const canEditGoalEffective = Boolean(canEditGoal ?? !readOnly);
  const lowScoreThreshold =
    Number(pusulaModuleSettings?.exams?.lowScoreWarningThreshold) > 0
      ? Number(pusulaModuleSettings.exams.lowScoreWarningThreshold)
      : DEFAULT_LOW_SCORE_THRESHOLD;
  const lowScoreWarning = makeLowScoreWarning(lowScoreThreshold);
  const isLowScore220OrBelow = (score: number | null | undefined): boolean =>
    isScoreAtOrBelowThreshold(score, lowScoreThreshold);
  const ioCount =
    Number(pusulaModuleSettings?.exams?.inputOutputCount) >= 1
      ? Math.max(1, Math.min(10, Math.round(Number(pusulaModuleSettings.exams.inputOutputCount))))
      : 2;

  // Top-level workspace tab & inner analysis sub-tab
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('student');
  const [analysisSubTab, setAnalysisSubTab] = useState<AnalysisSubTab>('nets');
  const [outcomeStatusInit, setOutcomeStatusInit] = useState<OutcomeStatusFilter>('all');

  // Guard: students (readOnly) can never view branch or institution tabs
  React.useEffect(() => {
    if (readOnly && (workspaceTab === 'branch' || workspaceTab === 'institution')) {
      setWorkspaceTab('student');
    }
  }, [readOnly, workspaceTab]);

  // Modal & Filters
  const [showModal, setShowModal] = useState(isOpenNewExamModal);
  const [filterType, setFilterType] = useState<string>('Hepsi');
  const [historySearch, setHistorySearch] = useState<string>('');
  const [institutionSearch, setInstitutionSearch] = useState<string>('');
  const [examFormError, setExamFormError] = useState<string>('');
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);
  const [confirmDeleteGlobalKey, setConfirmDeleteGlobalKey] = useState<string | null>(null);
  const [deletingGlobalKey, setDeletingGlobalKey] = useState<string | null>(null);

  // Inline Goal Editing State
  const [isEditingGoalCard, setIsEditingGoalCard] = useState(false);
  const [goalNetInput, setGoalNetInput] = useState('');
  const [goalSchoolInput, setGoalSchoolInput] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSavedToast, setGoalSavedToast] = useState(false);

  // Active selected exam
  const [selectedExamId, setSelectedExamId] = useState<string | null>(() => {
    return profile.exams && profile.exams.length > 0 ? profile.exams[0].id : null;
  });

  // On-demand expanded row in Deneme Geçmişi table (default closed!)
  const [expandedTableExamId, setExpandedTableExamId] = useState<string | null>(null);

  // Manual New Exam Modal Form State
  const [examType, setExamType] = useState<'TYT' | 'AYT' | 'LGS' | 'KPSS' | 'AGS'>('LGS');
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [scoresInput, setScoresInput] = useState<Record<string, { d: string; y: string; net: string }>>({});
  const [mistakeTopicInput, setMistakeTopicInput] = useState('');
  const [selectedMistakes, setSelectedMistakes] = useState<string[]>([]);
  const [selectedSubjectForTopic, setSelectedSubjectForTopic] = useState<string>('Türkçe');
  const [subjectMistakesMap, setSubjectMistakesMap] = useState<Record<string, string[]>>({});
  const [manualOutcomes, setManualOutcomes] = useState<PusulaExamOutcome[]>([]);
  const [outcomeSubject, setOutcomeSubject] = useState<string>('Türkçe');
  const [outcomeText, setOutcomeText] = useState<string>('');
  const [outcomeS, setOutcomeS] = useState<string>('2');
  const [outcomeD, setOutcomeD] = useState<string>('1');
  const [outcomeY, setOutcomeY] = useState<string>('1');

  // Feedback & Toasts
  const [feedbackTone, setFeedbackTone] = useState<'motive' | 'discipline' | 'solution'>('motive');
  const [customFeedbackText, setCustomFeedbackText] = useState<string>('');
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [planAddedToast, setPlanAddedToast] = useState(false);
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  // Reset per-student ephemeral states when student changes
  React.useEffect(() => {
    setIsEditingGoalCard(false);
    setConfirmDeleteExamId(null);
    setExpandedTableExamId(null);
    setCustomFeedbackText('');
  }, [profile.studentName, profile.className]);

  const normalizeGoalText = (val?: string): string => {
    const t = (val || '').trim();
    if (!t || t === 'Hedef Belirlenmedi' || t === 'Belirlenmedi') return '';
    return t;
  };

  const cleanTargetSchool = normalizeGoalText(profile.targetSchool);
  const cleanTargetScoreOrNet = normalizeGoalText(profile.targetScoreOrNet);

  const openInlineGoalEditor = () => {
    if (!canEditGoalEffective) return;
    setGoalNetInput(cleanTargetScoreOrNet);
    setGoalSchoolInput(cleanTargetSchool);
    setIsEditingGoalCard(true);
  };

  const handleSaveInlineGoal = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEditGoalEffective || savingGoal) return;
    setSavingGoal(true);
    try {
      const patch = {
        targetScoreOrNet: goalNetInput.trim(),
        targetSchool: goalSchoolInput.trim()
      };
      if (onUpdateGoal) {
        await onUpdateGoal(patch);
      } else {
        onUpdateProfile(patch);
      }
      setIsEditingGoalCard(false);
      setGoalSavedToast(true);
      setTimeout(() => setGoalSavedToast(false), 2500);
    } finally {
      setSavingGoal(false);
    }
  };

  React.useEffect(() => {
    if (isOpenNewExamModal) setShowModal(true);
  }, [isOpenNewExamModal]);

  // Keep selectedExamId valid when exams list updates
  const firstExamId = profile.exams && profile.exams.length > 0 ? profile.exams[0].id : null;
  const prevFirstExamIdRef = React.useRef<string | null>(firstExamId);

  React.useEffect(() => {
    if (!profile.exams || profile.exams.length === 0) {
      if (selectedExamId !== null) setSelectedExamId(null);
      prevFirstExamIdRef.current = null;
      return;
    }
    const exists = profile.exams.some(e => e.id === selectedExamId);
    const firstChanged = firstExamId !== prevFirstExamIdRef.current;
    prevFirstExamIdRef.current = firstExamId;

    if (!selectedExamId || !exists || firstChanged) {
      setSelectedExamId(profile.exams[0].id);
    }
  }, [profile.exams, firstExamId, selectedExamId]);

  const handleClose = () => {
    setShowModal(false);
    setExamFormError('');
    if (onCloseNewExamModal) onCloseNewExamModal();
  };

  const getSubjectsForType = (type: string) => {
    switch (type) {
      case 'TYT':
        return ['Türkçe', 'Sosyal Bilgiler', 'Temel Matematik', 'Fen Bilimleri'];
      case 'AYT':
        return ['Matematik', 'Fizik', 'Kimya', 'Biyoloji', 'Edebiyat', 'Tarih-1', 'Coğrafya-1'];
      case 'LGS':
        return ['Türkçe', 'Sosyal Bilgiler', 'Din K.ve A.B.', 'İngilizce', 'Matematik', 'Fen'];
      case 'KPSS':
        return ['Genel Yetenek (Türkçe-Mat)', 'Genel Kültür (Tarih-Coğrafya-Vatandaşlık)'];
      case 'AGS':
        return ['Sözel Yetenek', 'Sayısal Yetenek', 'Tarih', 'Türkiye Coğrafyası', 'Mevzuat'];
      default:
        return ['Türkçe', 'Matematik', 'Fen'];
    }
  };

  const currentSubjects = getSubjectsForType(examType);

  const handleScoreChange = (sub: string, field: 'd' | 'y' | 'net', val: string) => {
    const existing = scoresInput[sub] || { d: '0', y: '0', net: '0' };
    const updated = { ...existing, [field]: val };

    if (field === 'd' || field === 'y') {
      const dVal = parseFloat(field === 'd' ? val : updated.d) || 0;
      const yVal = parseFloat(field === 'y' ? val : updated.y) || 0;
      const divisor = examType === 'LGS' ? 3 : 4;
      const calcNet = Math.max(0, dVal - yVal / divisor);
      updated.net = calcNet.toFixed(2).replace(/\.00$/, '');
    }

    setScoresInput(prev => ({ ...prev, [sub]: updated }));
  };

  const handleAddMistakeTopic = () => {
    const topic = mistakeTopicInput.trim();
    if (!topic) return;

    if (!selectedMistakes.includes(topic)) {
      setSelectedMistakes(prev => [...prev, topic]);
      setSubjectMistakesMap(prev => {
        const list = prev[selectedSubjectForTopic] || [];
        return {
          ...prev,
          [selectedSubjectForTopic]: [...list, topic]
        };
      });
    }
    setMistakeTopicInput('');
  };

  const handleAddManualOutcome = () => {
    const text = outcomeText.trim();
    if (!text) return;
    const s = Math.max(1, parseInt(outcomeS, 10) || 1);
    const d = Math.max(0, Math.min(s, parseInt(outcomeD, 10) || 0));
    const y = Math.max(0, Math.min(s - d, parseInt(outcomeY, 10) || 0));
    const empty = Math.max(0, s - (d + y));
    const bPct = s > 0 ? Math.round((d / s) * 100) : 0;

    const newOutcome: PusulaExamOutcome = {
      subject: outcomeSubject || currentSubjects[0] || 'Türkçe',
      outcome: text,
      totalQuestions: s,
      correct: d,
      wrong: y,
      empty,
      successPercent: bPct
    };

    setManualOutcomes(prev => [...prev, newOutcome]);
    setOutcomeText('');
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim()) {
      setExamFormError('Lütfen deneme adını girin.');
      return;
    }
    setExamFormError('');

    const scoresMap: Record<string, number> = {};
    const detailedScoresMap: Record<string, { d: number; y: number; net: number }> = {};
    let total = 0;

    currentSubjects.forEach(sub => {
      const input = scoresInput[sub] || { d: '0', y: '0', net: '0' };
      const d = parseFloat(input.d) || 0;
      const y = parseFloat(input.y) || 0;
      const net = parseFloat(input.net) || 0;

      scoresMap[sub] = net;
      detailedScoresMap[sub] = { d, y, net };
      total += net;
    });

    const autoMistakesFromOutcomes = manualOutcomes
      .filter(o => o.successPercent < 60 || o.wrong > 0)
      .map(o => `${o.subject}: ${o.outcome}`);
    const combinedMistakes = Array.from(new Set([...selectedMistakes, ...autoMistakesFromOutcomes]));

    const newExamId = 'ex_' + Date.now();
    const newExam: PusulaExam = {
      id: newExamId,
      name: examName.trim(),
      date: examDate,
      type: examType,
      scores: scoresMap,
      detailedScores: detailedScoresMap,
      mistakeTopics: combinedMistakes,
      topicMistakesBySubject: subjectMistakesMap,
      outcomes: manualOutcomes.length > 0 ? manualOutcomes : undefined,
      totalNet: parseFloat(total.toFixed(2))
    };

    const updatedExams = [newExam, ...(profile.exams || [])];
    onUpdateProfile({ exams: updatedExams });

    setSelectedExamId(newExamId);
    setWorkspaceTab('student');
    setAnalysisSubTab('nets');

    setExamName('');
    setScoresInput({});
    setSelectedMistakes([]);
    setSubjectMistakesMap({});
    setManualOutcomes([]);
    handleClose();
  };

  const [isDeletingExamFromAll, setIsDeletingExamFromAll] = useState(false);
  const [confirmDeleteAllExams, setConfirmDeleteAllExams] = useState(false);
  const [isDeletingAllExams, setIsDeletingAllExams] = useState(false);
  const [deleteActionError, setDeleteActionError] = useState<string | null>(null);

  const handleDeleteExam = async (id: string) => {
    setDeleteActionError(null);
    const allExams = profile.exams || [];
    const targetExam = allExams.find(ex => ex.id === id);
    const targetNormName = targetExam?.name ? normalizeBranchStr(targetExam.name) : '';
    const removedExams: PusulaExam[] = [];
    const filtered = allExams.filter(ex => {
      if (ex.id === id) {
        removedExams.push(ex);
        return false;
      }
      if (
        targetNormName &&
        normalizeBranchStr(ex.name || '') === targetNormName &&
        (ex.date || '') === (targetExam?.date || '')
      ) {
        removedExams.push(ex);
        return false;
      }
      return true;
    });

    let trashItem: any = null;
    if (removedExams.length > 0) {
      try {
        const cls = profile.className || activeClass || 'Genel';
        const stuName = profile.studentName || 'Öğrenci';
        const studentKey = `${cls}_${stuName}`;
        trashItem = await moveToTrashBin({
          schoolId: activeSchoolId || 'default',
          originalCollection: 'pusula_coaching',
          originalDocId: studentKey,
          moduleName: 'Denemeler',
          title: `${targetExam?.name || 'Deneme'} — ${stuName}`,
          subtitle: `${cls}${targetExam?.date ? ` • ${targetExam.date}` : ''}`,
          deletedBy: currentUser?.name || currentUser?.username || 'Kullanıcı',
          restoreStrategy: 'pusula_student_exam',
          payload: {
            schoolId: activeSchoolId || 'default',
            studentKey,
            studentName: stuName,
            className: cls,
            exam: targetExam,
            removedExams
          }
        });
      } catch (trashErr) {
        console.error('Pusula student exam trash backup error:', trashErr);
      }
    }

    onUpdateProfile({ exams: filtered });
    setConfirmDeleteExamId(null);
    if (selectedExamId === id) {
      setSelectedExamId(filtered.length > 0 ? filtered[0].id : null);
    }

    if (trashItem && showToast) {
      const captured = trashItem;
      showToast(
        `"${targetExam?.name || 'Deneme'}" kaydı Çöp Kutusu'na taşındı.`,
        'info',
        {
          actionLabel: 'Geri Al',
          onAction: async () => {
            try {
              await restoreFromTrashBin(captured);
              showToast('Deneme kaydı geri yüklendi.', 'success');
            } catch {
              showToast('Deneme kaydı geri yüklenirken hata oluştu.', 'error');
            }
          }
        }
      );
    }
  };

  const handleDeleteExamFromInstitution = async (examName: string, examId: string) => {
    if (!onDeleteExamGlobally || readOnly) return;
    setDeleteActionError(null);
    setIsDeletingExamFromAll(true);
    try {
      await onDeleteExamGlobally(examName);
      setConfirmDeleteExamId(null);
      if (selectedExamId === examId) {
        const remaining = (profile.exams || []).filter(
          ex => ex.id !== examId && (ex.name || '').trim().toLocaleLowerCase('tr-TR') !== examName.trim().toLocaleLowerCase('tr-TR')
        );
        setSelectedExamId(remaining.length > 0 ? remaining[0].id : null);
      }
    } catch (err: any) {
      setDeleteActionError(err?.message || 'Deneme sınavı silinirken bir hata oluştu.');
    } finally {
      setIsDeletingExamFromAll(false);
    }
  };

  const handleConfirmDeleteAllExams = async () => {
    if (!onDeleteAllExamsGlobally || readOnly) return;
    setDeleteActionError(null);
    setIsDeletingAllExams(true);
    try {
      await onDeleteAllExamsGlobally();
      setConfirmDeleteAllExams(false);
      setConfirmDeleteGlobalKey(null);
      setConfirmDeleteExamId(null);
      setSelectedExamId(null);
    } catch (err: any) {
      setDeleteActionError(err?.message || 'Tüm deneme sınavları temizlenirken bir hata oluştu.');
    } finally {
      setIsDeletingAllExams(false);
    }
  };

  // Global list of all added exams across every student in the institution
  const globalExamsList = useMemo(() => {
    const byStudent = new Map<string, PusulaStudentProfile>();
    const mergeProf = (p: PusulaStudentProfile | null | undefined) => {
      if (!p || !p.studentName) return;
      const cleanName = p.studentName.replace(/^\d+\s*[-–.]+\s*/, '').trim();
      const sKey = `${normalizeBranchStr(p.className || '')}_${normalizeBranchStr(cleanName)}`;
      const existing = byStudent.get(sKey);
      if (!existing) {
        byStudent.set(sKey, p);
      } else {
        const exMap = new Map<string, PusulaExam>();
        (existing.exams || []).forEach(e => {
          if (e) exMap.set(`${(e.name || '').trim()}__${(e.date || '').trim()}`, e);
        });
        (p.exams || []).forEach(e => {
          if (e) exMap.set(`${(e.name || '').trim()}__${(e.date || '').trim()}`, e);
        });
        byStudent.set(sKey, { ...existing, ...p, exams: Array.from(exMap.values()) });
      }
    };
    Object.values(allProfiles || {}).forEach(mergeProf);
    mergeProf(profile);

    type GlobalExamAgg = {
      key: string;
      name: string;
      date: string;
      type: string;
      studentCount: number;
      branches: Set<string>;
      totalNetSum: number;
      scoreSum: number;
    };

    const examMap = new Map<string, GlobalExamAgg>();
    byStudent.forEach(p => {
      const branchLabel = (p.className || 'Genel').replace('_', '-');
      const seenStudentExams = new Set<string>();
      (p.exams || []).forEach(ex => {
        if (!ex || !ex.name) return;
        const cleanExamName = ex.name.trim();
        const cleanDate = (ex.date || '').trim();
        const groupKey = `${cleanExamName}__${cleanDate}`;
        if (seenStudentExams.has(groupKey)) return;
        seenStudentExams.add(groupKey);

        const cur = examMap.get(groupKey) || {
          key: groupKey,
          name: cleanExamName,
          date: cleanDate,
          type: ex.type || 'LGS',
          studentCount: 0,
          branches: new Set<string>(),
          totalNetSum: 0,
          scoreSum: 0
        };
        cur.studentCount += 1;
        if (branchLabel) cur.branches.add(branchLabel);
        cur.totalNetSum += Number(ex.totalNet || 0);
        cur.scoreSum += estimateLgsScore(ex);
        examMap.set(groupKey, cur);
      });
    });

    return Array.from(examMap.values())
      .map(item => ({
        key: item.key,
        name: item.name,
        date: item.date,
        type: item.type,
        studentCount: item.studentCount,
        branches: Array.from(item.branches).sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true })),
        avgNet: item.studentCount > 0 ? Number((item.totalNetSum / item.studentCount).toFixed(2)) : 0,
        avgScore: item.studentCount > 0 ? Number((item.scoreSum / item.studentCount).toFixed(3)) : 0
      }))
      .sort((a, b) => {
        const dateCmp = (b.date || '').localeCompare(a.date || '');
        if (dateCmp !== 0) return dateCmp;
        return a.name.localeCompare(b.name, 'tr-TR');
      });
  }, [allProfiles, profile]);

  // Count how many students across the institution hold a given exam name (for clear delete scope)
  const getInstitutionCountForExamName = (examName: string): number => {
    const norm = normalizeBranchStr(examName || '');
    if (!norm) return 0;
    return globalExamsList
      .filter(item => normalizeBranchStr(item.name) === norm)
      .reduce((sum, item) => sum + item.studentCount, 0);
  };

  const filteredGlobalExams = useMemo(() => {
    const q = institutionSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return globalExamsList;
    return globalExamsList.filter(item =>
      item.name.toLocaleLowerCase('tr-TR').includes(q) ||
      item.type.toLocaleLowerCase('tr-TR').includes(q) ||
      item.branches.some(br => br.toLocaleLowerCase('tr-TR').includes(q))
    );
  }, [globalExamsList, institutionSearch]);

  const handleConfirmDeleteGlobalExam = async (item: { key: string; name: string; date: string }) => {
    if (!onDeleteExamGlobally || readOnly) return;
    setDeleteActionError(null);
    setDeletingGlobalKey(item.key);
    try {
      // Delete by exam name across ALL dates and ALL students so zero residual copies remain on any student screen
      await onDeleteExamGlobally(item.name);
      setConfirmDeleteGlobalKey(null);
    } catch (err: any) {
      setDeleteActionError(err?.message || 'Deneme sınavı silinirken bir hata oluştu.');
    } finally {
      setDeletingGlobalKey(null);
    }
  };

  // Student exams list & summary metrics
  const studentExams = profile.exams || [];
  const availableExamTypes = useMemo(() => {
    const types = Array.from(new Set(studentExams.map(e => e.type).filter(Boolean)));
    return ['Hepsi', ...types];
  }, [studentExams]);

  const filteredExams = useMemo(() => {
    const q = historySearch.trim().toLocaleLowerCase('tr-TR');
    return studentExams.filter(ex => {
      const matchType = filterType === 'Hepsi' || ex.type === filterType;
      const matchQuery = !q ||
        ex.name.toLocaleLowerCase('tr-TR').includes(q) ||
        (ex.date || '').toLocaleLowerCase('tr-TR').includes(q);
      return matchType && matchQuery;
    });
  }, [studentExams, filterType, historySearch]);

  const totalNets = studentExams.map(ex => ex.totalNet);
  const maxNet = totalNets.length > 0 ? Math.max(...totalNets) : 0;
  const avgNet = totalNets.length > 0 ? (totalNets.reduce((a, b) => a + b, 0) / totalNets.length).toFixed(2) : '0,00';
  const latestNet = studentExams[0]?.totalNet || 0;

  // Active Exam & Previous Exam
  const activeExam = useMemo(() => {
    if (studentExams.length === 0) return null;
    return studentExams.find(e => e.id === selectedExamId) || studentExams[0];
  }, [studentExams, selectedExamId]);

  const activeExamIndex = useMemo(() => {
    if (!activeExam) return -1;
    return studentExams.findIndex(e => e.id === activeExam.id);
  }, [studentExams, activeExam]);

  const previousExam = useMemo(() => {
    if (activeExamIndex === -1 || activeExamIndex >= studentExams.length - 1) return null;
    return studentExams[activeExamIndex + 1];
  }, [studentExams, activeExamIndex]);

  // ---------------------------------------------------------------------------
  // ANALYSIS COMPUTATIONS
  // ---------------------------------------------------------------------------
  const netAnalysis = useMemo(() => {
    if (!activeExam) return null;

    const netChange = previousExam ? activeExam.totalNet - previousExam.totalNet : null;
    const maxScores: Record<string, number> = {
      ...(EXAM_SUBJECT_MAX[activeExam.type] || {}),
      'Fen': 20,
      'Sosyal Bilgiler': 10,
      'SOSYAL BİLGİLER': 10,
      'Tarih': 10,
      'Din K.ve A.B.': 10,
      'Din Kültürü': 10
    };

    const subjectList = Object.entries(activeExam.scores || {}).map(([subject, net]) => {
      const detailed = activeExam.detailedScores?.[subject] as { d: number; y: number; b?: number; net: number } | undefined;
      const detailedSum = detailed && typeof detailed.b === 'number' ? detailed.d + detailed.y + detailed.b : 0;
      const outcomeSum = (activeExam.outcomes || [])
        .filter(o => o.subject.toLocaleLowerCase('tr-TR') === subject.toLocaleLowerCase('tr-TR'))
        .reduce((acc, o) => acc + (o.totalQuestions || 0), 0);
      const maxQ = detailedSum > 0 ? detailedSum : (outcomeSum > 0 ? outcomeSum : (maxScores[subject] || 20));
      const d = detailed?.d ?? net;
      const y = detailed?.y ?? 0;
      const b = detailed?.b !== undefined ? detailed.b : Math.max(0, maxQ - (d + y));
      const successRate = maxQ > 0 ? Math.round((net / maxQ) * 100) : 0;

      return {
        subject,
        net,
        d,
        y,
        b,
        maxQ,
        successRate: Math.max(0, Math.min(100, successRate))
      };
    });

    const totalMaxExamQuestions = subjectList.length > 0
      ? subjectList.reduce((acc, s) => acc + s.maxQ, 0)
      : (activeExam.type === 'LGS' ? 90 : 120);
    const totalD = subjectList.reduce((acc, s) => acc + s.d, 0);
    const totalY = subjectList.reduce((acc, s) => acc + s.y, 0);
    const totalB = subjectList.reduce((acc, s) => acc + s.b, 0);
    const overallSuccessPercent = totalMaxExamQuestions > 0
      ? Math.max(0, Math.min(100, Math.round((activeExam.totalNet / totalMaxExamQuestions) * 100)))
      : 0;

    return {
      totalNet: activeExam.totalNet,
      netChange,
      totalMaxExamQuestions,
      totalD,
      totalY,
      totalB,
      overallSuccessPercent,
      subjectList
    };
  }, [activeExam, previousExam]);

  const topicAnalysis = useMemo(() => {
    if (!activeExam) return { topics: [] as string[], bySubject: {} as Record<string, string[]> };

    const topics = activeExam.mistakeTopics || [];
    const subjectTopicMap: Record<string, string[]> = { ...(activeExam.topicMistakesBySubject || {}) };

    topics.forEach(t => {
      let found = false;
      for (const [, tList] of Object.entries(subjectTopicMap)) {
        if (tList.includes(t)) {
          found = true;
          break;
        }
      }
      if (!found) {
        const defaultSub = Object.keys(activeExam.scores || {})[0] || 'Genel';
        subjectTopicMap[defaultSub] = [...(subjectTopicMap[defaultSub] || []), t];
      }
    });

    return { topics, bySubject: subjectTopicMap };
  }, [activeExam]);

  const weakAreas = useMemo(() => {
    if (!activeExam || !netAnalysis) return { critical: [], moderate: [], strong: [] };

    const critical: Array<{ title: string; subject: string; reason: string }> = [];
    const moderate: Array<{ title: string; subject: string; reason: string }> = [];
    const strong: Array<{ title: string; subject: string; net: number; successRate: number }> = [];

    netAnalysis.subjectList.forEach(sub => {
      if (sub.successRate < 50) {
        critical.push({
          title: `${sub.subject} — Genel Net Kaybı`,
          subject: sub.subject,
          reason: `Başarı %${sub.successRate} (${formatTrDecimal(sub.net, 2)}/${sub.maxQ} Net, ${sub.d} D · ${sub.y} Y). Konu tekrarı gerektiriyor.`
        });
      } else if (sub.successRate < 70) {
        moderate.push({
          title: `${sub.subject} — Pekiştirme Alanı`,
          subject: sub.subject,
          reason: `Başarı %${sub.successRate} (${formatTrDecimal(sub.net, 2)}/${sub.maxQ} Net, ${sub.d} D · ${sub.y} Y). Soru bankası pratiği ile yükseltilebilir.`
        });
      } else {
        strong.push({
          title: sub.subject,
          subject: sub.subject,
          net: sub.net,
          successRate: sub.successRate
        });
      }
    });

    if (activeExam.outcomes && activeExam.outcomes.length > 0) {
      activeExam.outcomes.forEach(o => {
        if (o.successPercent < 50) {
          critical.push({
            title: `${o.subject}: ${o.outcome}`,
            subject: o.subject,
            reason: `Kazanım Başarısı %${o.successPercent} (${o.totalQuestions} S · ${o.correct} D · ${o.wrong} Y).`
          });
        } else if (o.successPercent < 70) {
          moderate.push({
            title: `${o.subject}: ${o.outcome}`,
            subject: o.subject,
            reason: `Kazanım Başarısı %${o.successPercent} (${o.totalQuestions} S · ${o.correct} D · ${o.wrong} Y).`
          });
        }
      });
    } else {
      (activeExam.mistakeTopics || []).forEach(topic => {
        critical.push({
          title: topic,
          subject: 'Hata Yapılan Konu',
          reason: 'Denemede yanlış veya boş bırakılan konu. Haftalık planda tekrar edilmelidir.'
        });
      });
    }

    return { critical, moderate, strong };
  }, [activeExam, netAnalysis]);

  const criticalOutcomesCount = useMemo(() => {
    if (!activeExam) return 0;
    if (activeExam.outcomes && activeExam.outcomes.length > 0) {
      return activeExam.outcomes.filter(o => o.successPercent < 50).length;
    }
    return weakAreas.critical.length;
  }, [activeExam, weakAreas.critical.length]);

  // Generated remediation study plan tasks
  const defaultGeneratedPlanTasks: PusulaPlanItem[] = useMemo(() => {
    if (!activeExam) return [];

    const tasks: PusulaPlanItem[] = [];
    const weakOutcomes = (activeExam.outcomes || []).filter(o => o.successPercent < 60);
    const topics = activeExam.mistakeTopics || [];
    const weakSubjects = netAnalysis?.subjectList.filter(s => s.successRate < 60) || [];

    let dayIdx = 0;

    if (weakOutcomes.length > 0) {
      weakOutcomes.slice(0, 10).forEach((o, idx) => {
        const day = DAYS[dayIdx % DAYS.length];
        dayIdx++;
        tasks.push({
          id: `plan-gen-outcome-${activeExam.id}-${idx}`,
          day,
          subject: o.subject,
          topic: `${o.outcome} (Kazanım Telafisi)`,
          targetCount: o.successPercent === 0 ? 40 : 25,
          type: 'study',
          completed: false,
          notes: `${activeExam.name} kazanım analizi: S:${o.totalQuestions} D:${o.correct} Y:${o.wrong} (B%:${o.successPercent})`
        });
      });
    } else {
      topics.forEach((topic, idx) => {
        const day = DAYS[dayIdx % DAYS.length];
        dayIdx++;
        tasks.push({
          id: `plan-gen-topic-${activeExam.id}-${idx}`,
          day,
          subject: 'Eksik Konu Telafisi',
          topic: `${topic} - Konu Tekrarı ve Soru Çözümü`,
          targetCount: 35,
          type: 'study',
          completed: false,
          notes: `${activeExam.name} denemesinde tespit edilen zayıf alan telafisi.`
        });
      });
    }

    weakSubjects.forEach((sub, idx) => {
      const day = DAYS[dayIdx % DAYS.length];
      dayIdx++;
      tasks.push({
        id: `plan-gen-sub-${activeExam.id}-${idx}`,
        day,
        subject: sub.subject,
        topic: `${sub.subject} - Soru Bankası Tarama`,
        targetCount: 40,
        type: 'study',
        completed: false,
        notes: `Net hedefi: %${sub.successRate} → %75 seviyesine çıkarma.`
      });
    });

    if (tasks.length < 5) {
      tasks.push({
        id: `plan-gen-routine-${activeExam.id}-1`,
        day: 'Çarşamba',
        subject: 'Günlük Rutin',
        topic: 'Paragraf & Problem Çözümü',
        targetCount: 30,
        type: 'routine',
        completed: false
      });
      tasks.push({
        id: `plan-gen-routine-${activeExam.id}-2`,
        day: 'Cumartesi',
        subject: weakSubjects[0]?.subject || 'Matematik',
        topic: `${weakSubjects[0]?.subject || 'Matematik'} Branş Denemesi + Yanlış Analizi`,
        targetCount: 40,
        type: 'exam',
        completed: false
      });
    }

    return tasks;
  }, [activeExam, netAnalysis]);

  const [editablePlanTasks, setEditablePlanTasks] = useState<PusulaPlanItem[]>([]);

  React.useEffect(() => {
    setEditablePlanTasks(defaultGeneratedPlanTasks);
  }, [defaultGeneratedPlanTasks]);

  const handleUpdateGeneratedTask = (id: string, patch: Partial<PusulaPlanItem>) => {
    setEditablePlanTasks(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleDeleteGeneratedTask = (id: string) => {
    setEditablePlanTasks(prev => prev.filter(t => t.id !== id));
  };

  const handleAddCustomGeneratedTask = () => {
    const nextDay = DAYS[editablePlanTasks.length % DAYS.length];
    const defaultSub = netAnalysis?.subjectList?.[0]?.subject || 'Türkçe';
    const newTask: PusulaPlanItem = {
      id: `plan-gen-custom-${Date.now()}`,
      day: nextDay,
      subject: defaultSub,
      topic: `${defaultSub} Konu Tekrarı ve Soru Çözümü`,
      targetCount: 30,
      type: 'study',
      completed: false,
      notes: 'Öğretmen tarafından eklendi'
    };
    setEditablePlanTasks(prev => [...prev, newTask]);
  };

  const handleResetGeneratedTasks = () => {
    setEditablePlanTasks(defaultGeneratedPlanTasks);
  };

  // Generated Feedback Text
  const generatedFeedback = useMemo(() => {
    if (!activeExam || !netAnalysis) return '';

    const studentName = profile.studentName || 'Öğrencimiz';
    const examTitle = activeExam.name;
    const net = activeExam.totalNet;
    const strongList = weakAreas.strong.map(s => s.subject).join(', ') || 'belirli derslerdeki';
    const weakList = activeExam.mistakeTopics && activeExam.mistakeTopics.length > 0
      ? activeExam.mistakeTopics.slice(0, 3).join(', ')
      : (weakAreas.critical[0]?.title || 'bazı kritik soru tiplerinde');

    if (feedbackTone === 'motive') {
      return `Sevgili ${studentName},\n\n` +
        `Tebrikler! ${examTitle} denemesinde elde ettiğin ${net} Net ile çalışmalarının karşılığını almaya devam ediyorsun. ` +
        `Özellikle ${strongList} derslerindeki başarın ve disiplinli yaklaşımın çok sevindirici.\n\n` +
        `Bu denemede belirlediğimiz ${weakList} konularındaki eksiklerini bu hafta hazırladığımız telafi programıyla tamamlayacağız. ` +
        `Kendine güven, potansiyelin çok yüksek ve her geçen hafta hedefine bir adım daha yaklaşıyorsun!`;
    }
    if (feedbackTone === 'discipline') {
      return `Sayın ${studentName},\n\n` +
        `${examTitle} deneme sınavı sonuçların incelenmiştir. Toplam netin: ${net} Net.\n` +
        `Analiz sonucunda ${strongList} derslerinde hedeflenen performans yakalanmış olsa da, ` +
        `${weakList} konularında soru kayıpları tespit edilmiştir.\n\n` +
        `Hedefine ulaşabilmek için bu haftaki çalışma planında yer alan eksik konu tekrarlarını ve günlük soru hedeflerini eksiksiz tamamlaman kritik önem taşımaktadır. Disiplini elden bırakmıyoruz.`;
    }
    return `Sevgili ${studentName},\n\n` +
      `${examTitle} Deneme Analiz Özeti ve Eylem Planı:\n` +
      `• Mevcut Net: ${net} Net\n` +
      `• Güçlü Alanlar: ${strongList}\n` +
      `• Telafi Edilecek Öncelikli Konular: ${weakList}\n\n` +
      `Bu hafta odaklanacağımız 3 ana adım:\n` +
      `1. ${weakList} konularında video/özet tekrarı yapmak.\n` +
      `2. Haftalık plana eklenen hedef soruları çözüp yapamadığın soruların çözümünü öğrenmek.\n` +
      `3. Hafta sonu yapılacak branş denemesiyle net artışını teyit etmek. Başarılar dilerim.`;
  }, [activeExam, netAnalysis, weakAreas, profile.studentName, feedbackTone]);

  const currentFeedback = customFeedbackText || generatedFeedback;

  const handleApplyTasksToWeeklyPlan = () => {
    if (editablePlanTasks.length === 0) return;
    const existingPlan = profile.weeklyPlan || [];
    const tasksToTransfer = editablePlanTasks.map((t, idx) => ({
      ...t,
      id: `plan-transfer-${Date.now()}-${idx}`,
      sourceExamId: activeExam?.id,
      sourceExamName: activeExam?.name
    }));
    onUpdateProfile({ weeklyPlan: [...existingPlan, ...tasksToTransfer] });
    setPlanAddedToast(true);
    setTimeout(() => setPlanAddedToast(false), 3000);
  };

  const handleSaveFeedbackAsCoachingNote = () => {
    if (!activeExam) return;

    const newNote: PusulaCoachingNote = {
      id: `note-exam-${activeExam.id}-${Date.now()}`,
      date: activeExam.date || new Date().toISOString().split('T')[0],
      title: `${activeExam.name} (${activeExam.type}) - Deneme Analizi & Geri Bildirim`,
      sessionType: 'Deneme Değerlendirmesi',
      summary: currentFeedback,
      actionItems: editablePlanTasks.map(t => `${t.day} (${t.subject}): ${t.topic} (${t.targetCount || 0} Soru)`),
      sourceExamId: activeExam.id,
      sourceExamName: activeExam.name
    };

    onUpdateProfile({ coachingNotes: [newNote, ...(profile.coachingNotes || [])] });
    setNoteSavedToast(true);
    setTimeout(() => setNoteSavedToast(false), 3000);
  };

  const handleCopyFeedback = () => {
    navigator.clipboard.writeText(currentFeedback);
    setCopiedFeedback(true);
    setTimeout(() => setCopiedFeedback(false), 2000);
  };

  const handlePrintDiagnostic = () => {
    window.print();
  };

  const handlePlanOutcome = (outcome: PusulaExamOutcome) => {
    const nextDay = DAYS[Math.floor(Math.random() * 5)];
    const newTask: PusulaPlanItem = {
      id: `task-outcome-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      day: nextDay,
      subject: outcome.subject,
      topic: outcome.outcome,
      resource: 'Kazanım Pekiştirme & Soru Bankası',
      targetCount: outcome.successPercent < 40 ? 40 : 25,
      targetMinutes: 45,
      completed: false,
      type: 'study',
      notes: `Deneme Analizinden${activeExam?.name ? ` (${activeExam.name})` : ''}: %${outcome.successPercent} başarı (D:${outcome.correct}, Y:${outcome.wrong}). Eksik konu telafisi.`,
      sourceExamId: activeExam?.id,
      sourceExamName: activeExam?.name
    };
    onUpdateProfile({ weeklyPlan: [...(profile.weeklyPlan || []), newTask] });
    setPlanAddedToast(true);
    setTimeout(() => setPlanAddedToast(false), 3000);
  };

  // Helpers for Score & Goal KPI computation
  const activeScoreMeta = useMemo(() => {
    if (!activeExam) return null;
    const hasOfficialScore = activeExam.score !== undefined && Number(activeExam.score) > 0;
    const displayScore = hasOfficialScore
      ? Number(activeExam.score)
      : activeExam.type === 'LGS'
        ? estimateLgsScore(activeExam)
        : null;

    const prevScore = previousExam
      ? (previousExam.score !== undefined && Number(previousExam.score) > 0
          ? Number(previousExam.score)
          : previousExam.type === 'LGS'
            ? estimateLgsScore(previousExam)
            : null)
      : null;

    const scoreDelta = displayScore !== null && prevScore !== null ? displayScore - prevScore : null;
    return { hasOfficialScore, displayScore, scoreDelta };
  }, [activeExam, previousExam]);

  const goalMeta = useMemo(() => {
    let headlineText = cleanTargetScoreOrNet || 'Hedef Belirlenmedi';
    let detailText = cleanTargetSchool || 'Hedef okul belirlenmedi';
    let reached = false;

    if (cleanTargetScoreOrNet && activeExam && netAnalysis) {
      const numMatch = cleanTargetScoreOrNet.match(/-?\d+(?:[.,]\d+)?/);
      const lowerTarget = cleanTargetScoreOrNet.toLocaleLowerCase('tr-TR');
      const hasPuanWord = lowerTarget.includes('puan') || lowerTarget.includes('lgs');
      const hasNetWord = lowerTarget.includes('net');

      if (numMatch) {
        const targetVal = parseFloat(numMatch[0].replace(',', '.'));
        if (!Number.isNaN(targetVal) && targetVal > 0) {
          if (hasPuanWord || (!hasNetWord && targetVal > 120)) {
            const currentScore = activeScoreMeta?.displayScore ?? null;
            if (currentScore !== null) {
              const diffScore = targetVal - currentScore;
              reached = diffScore <= 0;
              headlineText = reached ? 'Hedefe Ulaşıldı' : `${formatTrDecimal(diffScore, 1)} Puan Kaldı`;
              detailText = `Hedef: ${cleanTargetScoreOrNet}${cleanTargetSchool ? ` · ${cleanTargetSchool}` : ''}`;
            }
          } else {
            const diffNet = targetVal - netAnalysis.totalNet;
            reached = diffNet <= 0;
            headlineText = reached ? 'Hedefe Ulaşıldı' : `${formatTrDecimal(diffNet, 2)} Net Kaldı`;
            detailText = `Hedef: ${targetVal} Net${cleanTargetSchool ? ` · ${cleanTargetSchool}` : ''}`;
          }
        }
      }
    }

    return { headlineText, detailText, reached };
  }, [cleanTargetScoreOrNet, cleanTargetSchool, activeExam, netAnalysis, activeScoreMeta]);

  // ---------------------------------------------------------------------------
  // GİRDİ–ÇIKTI ODAKLI DEĞERLENDİRME (İlk 2 Deneme Ort. vs Son 2 Deneme Ort.)
  // ---------------------------------------------------------------------------
  const inputOutputEvaluation = useMemo(() => {
    const parseDateMs = (dateStr?: string | null): number => {
      if (!dateStr) return 0;
      const trimmed = String(dateStr).trim();
      const dmy = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
      if (dmy) {
        const t = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
        return Number.isNaN(t) ? 0 : t;
      }
      const parsed = new Date(trimmed).getTime();
      return Number.isNaN(parsed) ? 0 : parsed;
    };

    const getExamScoreVal = (ex: PusulaExam): number | null => {
      if (ex.score !== undefined && Number(ex.score) > 0) return Number(ex.score);
      if (ex.type === 'LGS') return estimateLgsScore(ex);
      return null;
    };

    const totalCount = studentExams.length;
    if (totalCount < 2) {
      return {
        hasEnough: false as const,
        totalCount
      };
    }

    // Sort chronologically (oldest -> newest); tie-break using reverse index since studentExams is newest-first
    const chronological = studentExams
      .map((ex, origIdx) => ({ ex, origIdx, ts: parseDateMs(ex.date) }))
      .sort((a, b) => {
        if (a.ts > 0 && b.ts > 0 && a.ts !== b.ts) return a.ts - b.ts;
        return (totalCount - 1 - a.origIdx) - (totalCount - 1 - b.origIdx);
      })
      .map(item => item.ex);

    const isTwoExamMode = chronological.length === 2;
    const effectiveSlice = Math.min(ioCount, Math.max(1, Math.floor(chronological.length / 2) || 1));
    const inputExams = isTwoExamMode ? [chronological[0]] : chronological.slice(0, effectiveSlice);
    const outputExams = isTwoExamMode ? [chronological[1]] : chronological.slice(-effectiveSlice);

    const avgOf = (nums: number[]): number =>
      nums.length > 0 ? nums.reduce((acc, n) => acc + n, 0) / nums.length : 0;

    const inputAvgNet = Number(avgOf(inputExams.map(e => Number(e.totalNet || 0))).toFixed(2));
    const outputAvgNet = Number(avgOf(outputExams.map(e => Number(e.totalNet || 0))).toFixed(2));
    const netDelta = Number((outputAvgNet - inputAvgNet).toFixed(2));

    const inputScores = inputExams.map(getExamScoreVal).filter((v): v is number => v !== null);
    const outputScores = outputExams.map(getExamScoreVal).filter((v): v is number => v !== null);
    const inputAvgScore = inputScores.length > 0 ? Number(avgOf(inputScores).toFixed(2)) : null;
    const outputAvgScore = outputScores.length > 0 ? Number(avgOf(outputScores).toFixed(2)) : null;
    const scoreDelta =
      inputAvgScore !== null && outputAvgScore !== null
        ? Number((outputAvgScore - inputAvgScore).toFixed(2))
        : null;

    let tone: 'strong_up' | 'up' | 'steady' | 'down' = 'steady';
    let commentary = '';

    if (netDelta >= 5) {
      tone = 'strong_up';
      commentary =
        scoreDelta !== null
          ? `Sene başından bugüne +${formatTrDecimal(netDelta, 2)} net ve +${formatTrDecimal(scoreDelta, 2)} puan artışla çok güçlü bir yükseliş ivmesi yakalandı.`
          : `Sene başından bugüne +${formatTrDecimal(netDelta, 2)} net artışla çok güçlü bir akademik gelişim sağlandı.`;
    } else if (netDelta >= 0.75) {
      tone = 'up';
      commentary =
        scoreDelta !== null
          ? `Girdi–çıktı ortalamasında +${formatTrDecimal(netDelta, 2)} net (${scoreDelta >= 0 ? '+' : ''}${formatTrDecimal(scoreDelta, 2)} puan) ile istikrarlı bir gelişim görülüyor.`
          : `Girdi–çıktı ortalamasında +${formatTrDecimal(netDelta, 2)} net ile istikrarlı bir yükseliş görülüyor.`;
    } else if (netDelta > -0.75) {
      tone = 'steady';
      commentary =
        'Net ortalaması sene başı düzeyinde dengeli seyrediyor; eksik kazanımlara odaklanarak sıçrama sağlanabilir.';
    } else {
      tone = 'down';
      commentary =
        scoreDelta !== null
          ? `Sene başı ortalamasına göre ${formatTrDecimal(netDelta, 2)} net (${formatTrDecimal(scoreDelta, 2)} puan) gerileme var; zorlanılan ders ve kazanımlarda telafi planı önerilir.`
          : `Sene başı ortalamasına göre ${formatTrDecimal(netDelta, 2)} net gerileme var; eksik kazanımlara yönelik tekrar planı önerilir.`;
    }

    return {
      hasEnough: true as const,
      totalCount,
      isTwoExamMode,
      inputExams,
      outputExams,
      inputAvgNet,
      outputAvgNet,
      netDelta,
      inputAvgScore,
      outputAvgScore,
      scoreDelta,
      tone,
      commentary,
      usedCount: effectiveSlice
    };
  }, [studentExams, ioCount]);

  // ---------------------------------------------------------------------------
  // ŞUBE ORTALAMASI KARŞILAŞTIRMASI (Şube Karnesi Net Ortalaması ile Birebir)
  // ---------------------------------------------------------------------------
  const branchNetComparison = useMemo(() => {
    if (!activeExam) return null;
    const rawBranch = activeClass || profile.className || '';
    const normTargetBranch = normalizeBranchStr(rawBranch || 'Genel');
    if (!normTargetBranch) return null;

    // Deduplicate profiles by (branch + clean student name), mirroring PusulaBranchReportSection
    const byStudent = new Map<string, PusulaStudentProfile>();
    const mergeProf = (p: PusulaStudentProfile | null | undefined) => {
      if (!p || !p.studentName) return;
      const cleanName = p.studentName.replace(/^\d+\s*[-–.]+\s*/, '').trim();
      const sKey = `${normalizeBranchStr(p.className || 'Genel')}_${normalizeBranchStr(cleanName)}`;
      const existing = byStudent.get(sKey);
      if (!existing) {
        byStudent.set(sKey, p);
      } else {
        const exMap = new Map<string, PusulaExam>();
        (existing.exams || []).forEach(e => {
          if (e) exMap.set(`${(e.name || '').trim()}__${(e.date || '').trim()}`, e);
        });
        (p.exams || []).forEach(e => {
          if (e) exMap.set(`${(e.name || '').trim()}__${(e.date || '').trim()}`, e);
        });
        byStudent.set(sKey, { ...existing, ...p, exams: Array.from(exMap.values()) });
      }
    };

    Object.values(allProfiles || {}).forEach(mergeProf);
    mergeProf(profile);

    const targetExamNameNorm = normalizeBranchStr(activeExam.name || '');
    let totalNetSum = 0;
    let participantCount = 0;

    byStudent.forEach(p => {
      if (normalizeBranchStr(p.className || 'Genel') !== normTargetBranch) return;
      const matchingExam = (p.exams || []).find(
        e => e?.name === activeExam.name || normalizeBranchStr(e?.name || '') === targetExamNameNorm
      );
      if (matchingExam) {
        totalNetSum += Number(matchingExam.totalNet || 0);
        participantCount += 1;
      }
    });

    if (participantCount < 2) return null;

    const branchAvgNet = Number((totalNetSum / participantCount).toFixed(2));
    const studentNet = Number(activeExam.totalNet || 0);
    const diffFromBranchAvg = Number((studentNet - branchAvgNet).toFixed(2));
    const isBelowBranchAvg = diffFromBranchAvg < -0.005;
    const belowByNet = Number(Math.abs(diffFromBranchAvg).toFixed(2));
    const displayBranch = rawBranch ? rawBranch.replace('_', '-') : 'Şube';

    return {
      branchName: displayBranch,
      participantCount,
      branchAvgNet,
      studentNet,
      diffFromBranchAvg,
      isBelowBranchAvg,
      belowByNet
    };
  }, [activeExam, activeClass, profile, allProfiles]);

  const jumpToOutcomes = (filter: OutcomeStatusFilter = 'all') => {
    setOutcomeStatusInit(filter);
    setAnalysisSubTab('outcomes');
  };

  // Navigation items for Top-Level Workspace Tabs
  const workspaceTabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'student',
      label: 'Öğrenci Analizi',
      icon: <BarChart3 size={15} />
    },
    {
      id: 'history',
      label: 'Deneme Geçmişi',
      icon: <History size={15} />,
      count: studentExams.length
    },
    ...(!readOnly
      ? [
          {
            id: 'branch' as const,
            label: 'Şube Karnesi',
            icon: <Users size={15} />
          },
          {
            id: 'institution' as const,
            label: 'Kurum Denemeleri',
            icon: <Building2 size={15} />,
            count: globalExamsList.length
          }
        ]
      : [])
  ];

  const rankEntries = activeExam
    ? [
        activeExam.rankInClass ? { label: 'Sınıf Sırası', value: String(activeExam.rankInClass) } : null,
        activeExam.rankInSchool ? { label: 'Kurum Sırası', value: String(activeExam.rankInSchool) } : null,
        activeExam.rankInDistrict ? { label: 'İlçe Sırası', value: String(activeExam.rankInDistrict) } : null,
        activeExam.rankInProvince ? { label: 'İl Sırası', value: String(activeExam.rankInProvince) } : null,
        activeExam.rankGeneral ? { label: 'Genel Sıra', value: String(activeExam.rankGeneral) } : null
      ].filter((x): x is { label: string; value: string } => x !== null)
    : [];

  return (
    <div className="space-y-5">
      {/* =================================================================== */}
      {/* TOP WORKSPACE HEADER & 4-TAB NAVIGATION                             */}
      {/* =================================================================== */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden print:hidden">
        {(canEditGoalEffective || onBackToAllStudents || (!readOnly && workspaceTab === 'institution')) && (
          <div className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Left: Hedef Belirle + Tüm Öğrencilere Dön */}
            <div className="flex items-center gap-3.5 flex-wrap">
              {canEditGoalEffective && (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenGoalModal) {
                      onOpenGoalModal();
                    } else {
                      openInlineGoalEditor();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-black transition-all cursor-pointer whitespace-nowrap shrink-0"
                  title="Seçili öğrenci için hedef okul/net belirle"
                >
                  <Target size={15} className="text-blue-600" />
                  {cleanTargetScoreOrNet || cleanTargetSchool ? 'Hedefi Düzenle' : 'Hedef Belirle'}
                </button>
              )}
              {onBackToAllStudents && (
                <button
                  type="button"
                  onClick={onBackToAllStudents}
                  className="inline-flex items-center gap-1 text-xs font-bold text-purple-700 hover:text-purple-900 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  ← Tüm Öğrencilere Dön
                </button>
              )}
            </div>

            {/* Right: Okul / Sınıf / Öğrenci Karnesi Ekle + Manuel Deneme Ekle (ONLY on Kurum Denemeleri tab) */}
            {!readOnly && workspaceTab === 'institution' && (
              <div className="flex items-center gap-2.5 flex-wrap">
                {onOpenPdfModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenPdfModal('okul')}
                      className="min-h-[40px] px-4 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-[13px] font-bold transition-all shadow-sm shadow-purple-600/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                      title="Tüm okul genel deneme listesi PDF'ini yükleyin"
                    >
                      <Plus size={15} />
                      Okul Karnesi Ekle
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPdfModal('sinif')}
                      className="min-h-[40px] px-4 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-[13px] font-bold transition-all shadow-sm shadow-purple-600/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                      title="Sınıf deneme listesi PDF'ini yükleyin"
                    >
                      <Plus size={15} />
                      Sınıf Karnesi Ekle
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPdfModal('ogrenci')}
                      className="min-h-[40px] px-4 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-[13px] font-bold transition-all shadow-sm shadow-purple-600/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                      title="Öğrencinin bireysel karne PDF'ini yükleyin"
                    >
                      <Plus size={15} />
                      Öğrenci Karnesi Ekle
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-[13px] font-bold transition-all shadow-sm shadow-purple-600/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                >
                  <Plus size={15} />
                  Manuel Deneme Ekle
                </button>
              </div>
            )}
          </div>
        )}

        {/* Top-Level Workspace Tabs */}
        <div className={`px-5 sm:px-6 py-3 bg-white flex items-center gap-2.5 overflow-x-auto ${(canEditGoalEffective || onBackToAllStudents || (!readOnly && workspaceTab === 'institution')) ? 'border-t border-gray-100' : ''}`}>
          {workspaceTabs.map(tab => {
            const isActive = workspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setWorkspaceTab(tab.id)}
                className={`relative min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${
                  isActive
                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm shadow-purple-600/20'
                    : 'bg-white text-gray-800 border-gray-200 shadow-2xs hover:border-purple-300 hover:bg-purple-50/70 hover:text-purple-800'
                }`}
              >
                <span className={isActive ? 'text-white' : 'text-purple-600'}>{tab.icon}</span>
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-800'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {deleteActionError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start justify-between gap-3 print:hidden">
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 text-rose-600 mt-0.5" />
            <span>{deleteActionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setDeleteActionError(null)}
            className="text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
            aria-label="Hata mesajını kapat"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: ÖĞRENCİ ANALİZİ                                              */}
      {/* =================================================================== */}
      {workspaceTab === 'student' && (
        <div className="space-y-5">
          {!activeExam ? (
            <div className="space-y-4">
              {/* Compact Goal Strip when no exams yet */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                {isEditingGoalCard ? (
                  <form onSubmit={handleSaveInlineGoal} className="w-full grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-4 space-y-1">
                      <label className="text-[11px] font-bold text-gray-600">Hedef Net veya Puan</label>
                      <input
                        type="text"
                        autoFocus
                        value={goalNetInput}
                        onChange={(e) => setGoalNetInput(e.target.value)}
                        placeholder="Örn: 75 Net veya 460 Puan"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 outline-none focus:bg-white focus:border-purple-500"
                      />
                    </div>
                    <div className="sm:col-span-5 space-y-1">
                      <label className="text-[11px] font-bold text-gray-600">Hedef Okul / Bölüm</label>
                      <input
                        type="text"
                        value={goalSchoolInput}
                        onChange={(e) => setGoalSchoolInput(e.target.value)}
                        placeholder="Örn: Bolu Fen Lisesi"
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 outline-none focus:bg-white focus:border-purple-500"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center gap-2 justify-end">
                      <button
                        type="submit"
                        disabled={savingGoal}
                        className="min-h-[36px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check size={14} /> Kaydet
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingGoalCard(false)}
                        className="min-h-[36px] px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                      >
                        Vazgeç
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <div className="text-xs font-bold text-purple-700 flex items-center gap-1.5">
                        <Target size={14} /> Öğrenci Hedefi
                      </div>
                      <div className="text-base font-black text-gray-900 mt-1">
                        {cleanTargetScoreOrNet || 'Hedef Belirlenmedi'}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {cleanTargetSchool || 'Hedef okul veya bölüm girilmemiş'}
                      </div>
                    </div>
                    {canEditGoalEffective && (
                      <button
                        type="button"
                        onClick={openInlineGoalEditor}
                        className="min-h-[36px] px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                      >
                        <Pencil size={13} />
                        {cleanTargetScoreOrNet || cleanTargetSchool ? 'Hedefi Düzenle' : 'Hedef Belirle'}
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Clean Empty State */}
              <div className="bg-white rounded-2xl border border-dashed border-gray-300 py-14 px-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
                  <Award size={24} />
                </div>
                <h3 className="text-base font-black text-gray-900">Henüz Kayıtlı Deneme Bulunmuyor</h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                  {readOnly
                    ? 'Öğretmeniniz deneme sınavı sonuçlarınızı sisteme girdiğinde ders netleriniz, kazanım analiziniz ve çalışma önerileriniz burada görünecektir.'
                    : 'Deneme sonucu veya PDF karne eklemek için Kurum Denemeleri sekmesini kullanabilirsiniz.'}
                </p>
                {!readOnly && (
                  <div className="flex items-center justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setWorkspaceTab('institution')}
                      className="min-h-[38px] px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Building2 size={15} /> Kurum Denemeleri Sekmesine Git
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* ----------------------------------------------------------- */}
              {/* A. EXAM SWITCHER BAR (Top-Level Quick Exam Navigation)      */}
              {/* ----------------------------------------------------------- */}
              <div className="bg-white rounded-2xl border border-gray-200 px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <div className="flex items-center gap-1 print:hidden">
                    <button
                      type="button"
                      disabled={activeExamIndex <= 0}
                      onClick={() => {
                        if (activeExamIndex > 0) {
                          setSelectedExamId(studentExams[activeExamIndex - 1].id);
                          setConfirmDeleteExamId(null);
                        }
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-gray-600 cursor-pointer"
                      title="Daha yeni deneme"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={activeExamIndex < 0 || activeExamIndex >= studentExams.length - 1}
                      onClick={() => {
                        if (activeExamIndex >= 0 && activeExamIndex < studentExams.length - 1) {
                          setSelectedExamId(studentExams[activeExamIndex + 1].id);
                          setConfirmDeleteExamId(null);
                        }
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-gray-600 cursor-pointer"
                      title="Daha eski deneme"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* Direct Exam Selector Dropdown */}
                  <div className="flex-1 min-w-[220px] sm:max-w-md print:hidden">
                    <select
                      aria-label="İncelenecek Deneme Seçin"
                      value={activeExam.id}
                      onChange={(e) => {
                        setSelectedExamId(e.target.value);
                        setConfirmDeleteExamId(null);
                        setCustomFeedbackText('');
                      }}
                      className="w-full min-h-[38px] bg-purple-50/70 hover:bg-purple-50 border border-purple-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-black text-purple-950 outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                    >
                      {studentExams.map(ex => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({ex.date}) — {formatTrDecimal(ex.totalNet, 2)} Net
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Print-only Exam Header */}
                  <div className="hidden print:block">
                    <div className="text-lg font-black text-gray-900">{activeExam.name}</div>
                    <div className="text-xs text-gray-600">
                      {profile.studentName} · {profile.className} · {activeExam.type} · {activeExam.date}
                    </div>
                  </div>

                  {/* Quiet Inline Metadata */}
                  <div className="text-xs text-gray-500 font-semibold flex items-center gap-1.5 flex-wrap print:hidden">
                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-bold text-[11px]">
                      {activeExam.type}
                    </span>
                    <span className="tabular-nums">{activeExam.date}</span>
                    {activeExam.outcomes && activeExam.outcomes.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-700 font-bold tabular-nums">
                          {activeExam.outcomes.length} kazanım
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Right Exam Utility Actions */}
                <div className="flex items-center gap-2 shrink-0 print:hidden">
                  <PrintButton
                    onClick={handlePrintDiagnostic}
                    title="Deneme analizini yazdır"
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold"
                  />

                  {!readOnly && (
                    confirmDeleteExamId === activeExam.id ? (
                      (() => {
                        const instCount = getInstitutionCountForExamName(activeExam.name);
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5">
                            <span className="text-[11px] font-bold text-rose-700">Sil:</span>
                            {onDeleteExamGlobally ? (
                              <button
                                type="button"
                                disabled={isDeletingExamFromAll}
                                onClick={() => handleDeleteExamFromInstitution(activeExam.name, activeExam.id)}
                                className="min-h-[28px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                title="Bu denemeyi ve uzantılarını tüm öğrencilerden ve öğrenci ekranlarından kalıcı olarak siler"
                              >
                                {isDeletingExamFromAll
                                  ? 'Siliniyor...'
                                  : instCount > 1
                                    ? `Tüm Kurumdan Sil (${instCount})`
                                    : 'Her Yerden Sil'}
                              </button>
                            ) : null}
                            {(!onDeleteExamGlobally || instCount > 1) && (
                              <button
                                type="button"
                                disabled={isDeletingExamFromAll}
                                onClick={() => handleDeleteExam(activeExam.id)}
                                className="min-h-[28px] px-2.5 py-1 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                title="Yalnızca bu öğrencinin profilinden siler"
                              >
                                {instCount > 1 ? 'Sadece Bu Öğrenciden' : 'Evet, Sil'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isDeletingExamFromAll}
                              onClick={() => setConfirmDeleteExamId(null)}
                              className="min-h-[28px] px-2 py-1 rounded-lg bg-white border border-gray-200 text-gray-600 text-[11px] font-bold cursor-pointer"
                            >
                              İptal
                            </button>
                          </div>
                        );
                      })()
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteExamId(activeExam.id)}
                        className="min-w-[36px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors flex items-center justify-center cursor-pointer"
                        title="Denemeyi öğrenciden veya tüm kurumdan sil"
                      >
                        <Trash2 size={15} />
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* ----------------------------------------------------------- */}
              {/* B. SINGLE CONSOLIDATED 4-KPI SUMMARY STRIP                  */}
              {/* ----------------------------------------------------------- */}
              {netAnalysis && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {/* KPI 1: Toplam Net */}
                  <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-1">
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Toplam Net</div>
                    <div className="text-2xl font-black text-gray-900 tabular-nums">
                      {formatTrDecimal(netAnalysis.totalNet, 2)}
                      <span className="text-sm font-semibold text-gray-400 ml-1">
                        / {netAnalysis.totalMaxExamQuestions}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 font-medium tabular-nums">
                      <span className="text-emerald-700 font-semibold">{netAnalysis.totalD} D</span> ·{' '}
                      <span className="text-rose-700 font-semibold">{netAnalysis.totalY} Y</span> ·{' '}
                      <span>{netAnalysis.totalB} B</span> ·{' '}
                      <span className="text-purple-700 font-bold">%{netAnalysis.overallSuccessPercent}</span>
                    </div>
                  </div>

                  {/* KPI 2: Sınav Puanı */}
                  <div
                    className={`rounded-2xl border p-4 space-y-1 ${
                      isLowScore220OrBelow(activeScoreMeta?.displayScore)
                        ? 'bg-rose-50/40 border-rose-200'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Sınav Puanı</div>
                      {isLowScore220OrBelow(activeScoreMeta?.displayScore) && (
                        <span
                          title={lowScoreWarning}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black"
                        >
                          <AlertTriangle size={11} /> ≤{lowScoreThreshold}
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-2xl font-black tabular-nums ${
                        isLowScore220OrBelow(activeScoreMeta?.displayScore) ? 'text-rose-700' : 'text-purple-700'
                      }`}
                    >
                      {activeScoreMeta && activeScoreMeta.displayScore !== null ? (
                        <>
                          {formatTrDecimal(activeScoreMeta.displayScore, 3)}
                          {activeExam.type === 'LGS' && (
                            <span className="text-sm font-semibold text-gray-400 ml-1">/ 500</span>
                          )}
                        </>
                      ) : (
                        <span className="text-lg text-gray-400">Girilmedi</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 font-medium truncate tabular-nums">
                      {activeScoreMeta?.hasOfficialScore
                        ? (!isStudent || showRankings) && (activeExam.rankInClass || activeExam.rankInSchool)
                          ? [
                              activeExam.rankInClass ? `Sınıf: ${activeExam.rankInClass}` : null,
                              activeExam.rankInSchool ? `Kurum: ${activeExam.rankInSchool}` : null
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : 'Resmi sınav puanı'
                        : activeExam.type === 'LGS'
                          ? 'Netlerden tahmini LGS puanı'
                          : 'Puan bilgisi bulunmuyor'}
                    </div>
                  </div>

                  {/* KPI 3: Önceki Deneme Değişimi */}
                  <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-1">
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      Önceki Denemeye Göre
                    </div>
                    {netAnalysis.netChange !== null ? (
                      <div
                        className={`text-2xl font-black tabular-nums flex items-center gap-1 ${
                          netAnalysis.netChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {netAnalysis.netChange >= 0 ? (
                          <ArrowUpRight size={22} />
                        ) : (
                          <ArrowDownRight size={22} />
                        )}
                        <span>
                          {netAnalysis.netChange >= 0 ? '+' : ''}
                          {formatTrDecimal(netAnalysis.netChange, 2)} Net
                        </span>
                      </div>
                    ) : (
                      <div className="text-xl font-black text-gray-400">İlk Deneme</div>
                    )}
                    <div className="text-xs text-gray-500 font-medium truncate tabular-nums">
                      {previousExam
                        ? `Önceki: ${previousExam.name} (${formatTrDecimal(previousExam.totalNet, 2)} Net)`
                        : 'Karşılaştırma için önceki deneme yok'}
                    </div>
                  </div>

                  {/* KPI 4: Hedef & Kalan (with inline edit) */}
                  <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                        <span>Hedef Durumu</span>
                        {goalSavedToast && (
                          <span className="text-[10px] font-bold text-emerald-700 normal-case">
                            Kaydedildi
                          </span>
                        )}
                      </div>
                      {canEditGoalEffective && !isEditingGoalCard && (
                        <button
                          type="button"
                          onClick={openInlineGoalEditor}
                          className="min-h-[26px] px-2 py-0.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer print:hidden"
                          title="Hedef net ve okul bilgisini düzenle"
                        >
                          <Pencil size={11} />
                          {cleanTargetScoreOrNet || cleanTargetSchool ? 'Düzenle' : 'Belirle'}
                        </button>
                      )}
                    </div>

                    {isEditingGoalCard ? (
                      <form onSubmit={handleSaveInlineGoal} className="space-y-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={goalNetInput}
                          onChange={(e) => setGoalNetInput(e.target.value)}
                          placeholder="Örn: 75 Net veya 450 Puan"
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-gray-900 outline-none focus:bg-white focus:border-purple-500"
                        />
                        <input
                          type="text"
                          value={goalSchoolInput}
                          onChange={(e) => setGoalSchoolInput(e.target.value)}
                          placeholder="Hedef Okul / Bölüm"
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-gray-900 outline-none focus:bg-white focus:border-purple-500"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="submit"
                            disabled={savingGoal}
                            className="flex-1 py-1 px-2 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check size={12} /> {savingGoal ? 'Kaydediliyor...' : 'Kaydet'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingGoalCard(false)}
                            className="py-1 px-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 text-[11px] font-bold cursor-pointer"
                          >
                            İptal
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div
                        onClick={canEditGoalEffective ? openInlineGoalEditor : undefined}
                        className={canEditGoalEffective ? 'cursor-pointer group' : ''}
                      >
                        <div
                          className={`text-2xl font-black tabular-nums truncate ${
                            goalMeta.reached
                              ? 'text-emerald-600'
                              : cleanTargetScoreOrNet
                                ? 'text-indigo-700 group-hover:text-purple-700'
                                : 'text-gray-400 text-lg'
                          }`}
                        >
                          {goalMeta.headlineText}
                        </div>
                        <div className="text-xs text-gray-500 font-medium truncate">
                          {goalMeta.detailText}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ----------------------------------------------------------- */}
              {/* B1.5. 220 PUAN VE ALTI SINAV UYARISI                        */}
              {/* ----------------------------------------------------------- */}
              {isLowScore220OrBelow(activeScoreMeta?.displayScore) && (
                <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50/90 via-amber-50/40 to-white p-4 sm:p-4.5 flex items-start gap-3 shadow-2xs">
                  <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 border border-rose-200/80 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle size={18} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200/80">
                        {lowScoreThreshold} Puan ve Altı Uyarısı
                      </span>
                      {activeScoreMeta?.displayScore !== null && (
                        <span className="text-[11px] font-bold text-rose-700 tabular-nums">
                          Sınav Puanı: {formatTrDecimal(activeScoreMeta.displayScore, 3)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-gray-900 leading-snug">
                      {lowScoreWarning}
                    </p>
                  </div>
                </div>
              )}

              {/* ----------------------------------------------------------- */}
              {/* B2. ŞUBE ORTALAMASI ALTI ÖĞRENCİ UYARISI                    */}
              {/* ----------------------------------------------------------- */}
              {branchNetComparison?.isBelowBranchAvg && (
                <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/90 via-rose-50/40 to-white p-4 sm:p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-2xs">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 border border-amber-200/80 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle size={18} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200/70">
                          Şube Ortalaması Altı
                        </span>
                        <span className="text-[11px] font-bold text-gray-500 tabular-nums">
                          {branchNetComparison.branchName} Ortalaması: {formatTrDecimal(branchNetComparison.branchAvgNet, 2)} Net ({branchNetComparison.participantCount} öğrenci)
                        </span>
                      </div>
                      <p className="text-sm font-black text-gray-900 leading-snug tabular-nums">
                        {isStudent || readOnly ? (
                          <>
                            Şube ortalamasının{' '}
                            <span className="text-rose-700">
                              {formatTrDecimal(branchNetComparison.belowByNet, 2)} net
                            </span>{' '}
                            altındasın — eksik kazanımlara odaklan.
                          </>
                        ) : (
                          <>
                            Öğrenci şube ortalamasının{' '}
                            <span className="text-rose-700">
                              {formatTrDecimal(branchNetComparison.belowByNet, 2)} net
                            </span>{' '}
                            altında — eksik kazanımlara odaklanılması önerilir.
                          </>
                        )}
                      </p>
                      <p className="text-xs font-medium text-gray-600 tabular-nums">
                        {isStudent || readOnly ? 'Senin Netin' : 'Öğrenci Neti'}:{' '}
                        <strong className="text-gray-900">{formatTrDecimal(branchNetComparison.studentNet, 2)} Net</strong>
                        {' · '}Fark:{' '}
                        <strong className="text-rose-700">-{formatTrDecimal(branchNetComparison.belowByNet, 2)} Net</strong>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => jumpToOutcomes(criticalOutcomesCount > 0 ? 'critical' : 'all')}
                    className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer print:hidden"
                  >
                    Eksik Kazanımlara Git
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}

              {/* ----------------------------------------------------------- */}
              {/* B3. GİRDİ–ÇIKTI ODAKLI DEĞERLENDİRME KARTI                  */}
              {/* ----------------------------------------------------------- */}
              <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-3.5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 border border-purple-100 flex items-center justify-center shrink-0">
                      <BarChart3 size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-gray-900 leading-tight">
                        Girdi–Çıktı Odaklı Değerlendirme
                      </h3>
                      <p className="text-[11px] font-medium text-gray-500">
                        Sene başı ilk {ioCount} deneme ortalaması (Girdi) ile en güncel son {ioCount} deneme ortalaması (Çıktı) kıyaslaması
                      </p>
                    </div>
                  </div>
                  <span className="self-start sm:self-center text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-100 tabular-nums shrink-0">
                    {inputOutputEvaluation.hasEnough
                      ? inputOutputEvaluation.isTwoExamMode
                        ? '2 Deneme (1. → 2.)'
                        : `${inputOutputEvaluation.totalCount} Deneme (İlk ${inputOutputEvaluation.usedCount} → Son ${inputOutputEvaluation.usedCount} Ort.)`
                      : `${inputOutputEvaluation.totalCount} Deneme Kayıtlı`}
                  </span>
                </div>

                {!inputOutputEvaluation.hasEnough ? (
                  <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 px-4 py-3 text-xs font-semibold text-gray-500 flex items-center gap-2">
                    <Zap size={14} className="text-purple-500 shrink-0" />
                    <span>
                      Girdi–Çıktı karşılaştırması için en az 2 deneme sonucu gereklidir (şu an {inputOutputEvaluation.totalCount} deneme kayıtlı).
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {/* Girdi */}
                      <div className="rounded-xl border border-gray-200/80 bg-gray-50/60 p-3.5 space-y-1">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                          Girdi ({inputOutputEvaluation.isTwoExamMode ? '1. Deneme' : `İlk ${inputOutputEvaluation.usedCount} Deneme Ort.`})
                        </div>
                        <div className="flex items-baseline gap-2.5 tabular-nums flex-wrap">
                          <span className="text-xl font-black text-gray-900">
                            {formatTrDecimal(inputOutputEvaluation.inputAvgNet, 2)} Net
                          </span>
                          {inputOutputEvaluation.inputAvgScore !== null && (
                            <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-100 px-2 py-0.5 rounded-md">
                              {formatTrDecimal(inputOutputEvaluation.inputAvgScore, 2)} Puan
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500 truncate" title={inputOutputEvaluation.inputExams.map(e => e.name).join(' · ')}>
                          {inputOutputEvaluation.inputExams.map(e => e.name).join(' · ')}
                        </div>
                      </div>

                      {/* Çıktı */}
                      <div className="rounded-xl border border-purple-200/70 bg-purple-50/30 p-3.5 space-y-1">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700">
                          Çıktı ({inputOutputEvaluation.isTwoExamMode ? '2. Deneme' : `Son ${inputOutputEvaluation.usedCount} Deneme Ort.`})
                        </div>
                        <div className="flex items-baseline gap-2.5 tabular-nums flex-wrap">
                          <span className="text-xl font-black text-purple-950">
                            {formatTrDecimal(inputOutputEvaluation.outputAvgNet, 2)} Net
                          </span>
                          {inputOutputEvaluation.outputAvgScore !== null && (
                            <span className="text-xs font-bold text-purple-800 bg-white border border-purple-200 px-2 py-0.5 rounded-md">
                              {formatTrDecimal(inputOutputEvaluation.outputAvgScore, 2)} Puan
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500 truncate" title={inputOutputEvaluation.outputExams.map(e => e.name).join(' · ')}>
                          {inputOutputEvaluation.outputExams.map(e => e.name).join(' · ')}
                        </div>
                      </div>

                      {/* Net & Puan Değişimi */}
                      <div
                        className={`rounded-xl border p-3.5 space-y-1 ${
                          inputOutputEvaluation.netDelta > 0.005
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : inputOutputEvaluation.netDelta < -0.005
                              ? 'border-rose-200 bg-rose-50/50'
                              : 'border-gray-200 bg-gray-50/60'
                        }`}
                      >
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                          Net &amp; Puan Değişimi
                        </div>
                        <div className="flex items-center gap-2 flex-wrap tabular-nums">
                          <span
                            className={`text-xl font-black inline-flex items-center gap-0.5 ${
                              inputOutputEvaluation.netDelta > 0.005
                                ? 'text-emerald-700'
                                : inputOutputEvaluation.netDelta < -0.005
                                  ? 'text-rose-700'
                                  : 'text-gray-700'
                            }`}
                          >
                            {inputOutputEvaluation.netDelta >= 0 ? (
                              <ArrowUpRight size={20} />
                            ) : (
                              <ArrowDownRight size={20} />
                            )}
                            {inputOutputEvaluation.netDelta >= 0 ? '+' : ''}
                            {formatTrDecimal(inputOutputEvaluation.netDelta, 2)} Net
                          </span>
                          {inputOutputEvaluation.scoreDelta !== null && (
                            <span
                              className={`text-xs font-black px-2 py-0.5 rounded-md border ${
                                inputOutputEvaluation.scoreDelta >= 0
                                  ? 'bg-emerald-100/80 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-100/80 text-rose-800 border-rose-200'
                              }`}
                            >
                              {inputOutputEvaluation.scoreDelta >= 0 ? '+' : ''}
                              {formatTrDecimal(inputOutputEvaluation.scoreDelta, 2)} Puan
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-gray-500">
                          {inputOutputEvaluation.isTwoExamMode
                            ? '3+ denemede ilk 2 ve son 2 ortalaması alınır'
                            : 'Girdi ortalamasından çıktı ortalamasına net fark'}
                        </div>
                      </div>
                    </div>

                    {/* Kısa Gelişim Yorumu */}
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed border flex items-start gap-2 ${
                        inputOutputEvaluation.tone === 'strong_up' || inputOutputEvaluation.tone === 'up'
                          ? 'bg-emerald-50/50 border-emerald-200/70 text-emerald-900'
                          : inputOutputEvaluation.tone === 'down'
                            ? 'bg-rose-50/50 border-rose-200/70 text-rose-900'
                            : 'bg-gray-50 border-gray-200/80 text-gray-700'
                      }`}
                    >
                      {inputOutputEvaluation.tone === 'down' ? (
                        <AlertTriangle size={14} className="text-rose-600 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 size={14} className={inputOutputEvaluation.tone === 'steady' ? 'text-purple-600 shrink-0 mt-0.5' : 'text-emerald-600 shrink-0 mt-0.5'} />
                      )}
                      <span>{inputOutputEvaluation.commentary}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* ----------------------------------------------------------- */}
              {/* C. 4 CLEAN INNER ANALYSIS SUB-TABS CONTAINER                */}
              {/* ----------------------------------------------------------- */}
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                {/* Inner Segmented Sub-Tab Navigation */}
                <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap print:hidden">
                  <div className="flex items-center gap-2 overflow-x-auto max-w-full py-0.5">
                    {(
                      [
                        { id: 'nets', label: 'Netler', icon: <BarChart3 size={15} /> },
                        {
                          id: 'outcomes',
                          label: 'Kazanımlar & Zayıf Alan',
                          icon: <Target size={15} />,
                          badge: criticalOutcomesCount > 0 ? criticalOutcomesCount : undefined,
                          badgeTone: 'rose' as const
                        },
                        {
                          id: 'plan',
                          label: 'Çalışma Planı',
                          icon: <CalendarDays size={15} />,
                          badge: editablePlanTasks.length > 0 ? editablePlanTasks.length : undefined,
                          badgeTone: 'purple' as const
                        },
                        { id: 'feedback', label: 'Geri Bildirim', icon: <MessageSquare size={15} /> }
                      ] as const
                    ).map(tab => {
                      const isActive = analysisSubTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAnalysisSubTab(tab.id)}
                          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${
                            isActive
                              ? 'bg-purple-600 text-white border-purple-600 shadow-sm shadow-purple-600/20'
                              : 'bg-white text-gray-800 border-gray-200 shadow-2xs hover:border-purple-300 hover:bg-purple-50 hover:text-purple-800'
                          }`}
                        >
                          <span className={isActive ? 'text-white' : 'text-purple-600'}>{tab.icon}</span>
                          <span>{tab.label}</span>
                          {'badge' in tab && tab.badge !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                                isActive
                                  ? 'bg-white/25 text-white'
                                  : tab.badgeTone === 'rose'
                                    ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                    : 'bg-purple-100 text-purple-800 border border-purple-200'
                              }`}
                            >
                              {tab.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Global Plan Added Notification inside Analysis Container */}
                {planAddedToast && (
                  <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 print:hidden">
                    <CheckCircle2 size={15} className="shrink-0" />
                    <span>Görevler öğrencinin Haftalık Çalışma Planına başarıyla aktarıldı.</span>
                  </div>
                )}

                <div className="p-4 sm:p-6">
                  {/* ------------------------------------------------------- */}
                  {/* INNER TAB 1: NETLER (Unified Subject Table + Summary)   */}
                  {/* ------------------------------------------------------- */}
                  {analysisSubTab === 'nets' && netAnalysis && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      {/* Left: Single Authoritative Subject Net Table */}
                      <div className="lg:col-span-8 border border-gray-200 print:border-2 print:border-gray-900 rounded-2xl print:rounded-none overflow-hidden bg-white">
                        <div className="px-4 py-3 bg-gray-50/90 border-b border-gray-200 flex items-center justify-between gap-2">
                          <h3 className="text-xs font-black text-gray-900 uppercase tracking-wider">
                            Ders Bazlı Performans Tablosu
                          </h3>
                          <span className="text-[11px] font-bold text-purple-700">
                            {activeExam.type} · {netAnalysis.subjectList.length} Ders
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-gray-200 bg-white text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                                <th className="py-2.5 px-4">Ders</th>
                                <th className="py-2.5 px-2.5 text-center">Soru</th>
                                <th className="py-2.5 px-2.5 text-center text-emerald-700">Doğru</th>
                                <th className="py-2.5 px-2.5 text-center text-rose-700">Yanlış</th>
                                <th className="py-2.5 px-2.5 text-center text-gray-500">Boş</th>
                                <th className="py-2.5 px-3 text-right text-purple-800">Net</th>
                                <th className="py-2.5 px-4 text-right min-w-[140px]">Başarı</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {netAnalysis.subjectList.map(sub => {
                                const barColor =
                                  sub.successRate >= 70
                                    ? 'bg-emerald-500'
                                    : sub.successRate >= 50
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500';
                                const pctColor =
                                  sub.successRate >= 70
                                    ? 'text-emerald-700'
                                    : sub.successRate >= 50
                                      ? 'text-amber-700'
                                      : 'text-rose-700';

                                return (
                                  <tr key={sub.subject} className="hover:bg-purple-50/30 transition-colors">
                                    <td className="py-3 px-4 font-bold text-gray-900 whitespace-nowrap">
                                      {sub.subject}
                                    </td>
                                    <td className="py-3 px-2.5 text-center font-semibold text-gray-600 tabular-nums">
                                      {sub.maxQ}
                                    </td>
                                    <td className="py-3 px-2.5 text-center font-bold text-emerald-700 tabular-nums">
                                      {sub.d}
                                    </td>
                                    <td className="py-3 px-2.5 text-center font-bold text-rose-700 tabular-nums">
                                      {sub.y}
                                    </td>
                                    <td className="py-3 px-2.5 text-center font-medium text-gray-500 tabular-nums">
                                      {sub.b}
                                    </td>
                                    <td className="py-3 px-3 text-right font-black text-purple-900 tabular-nums">
                                      {formatTrDecimal(sub.net, 2)}
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center justify-end gap-2.5">
                                        <div className="w-20 bg-gray-100 h-2 rounded-full overflow-hidden hidden sm:block">
                                          <div
                                            className={`h-full rounded-full ${barColor}`}
                                            style={{ width: `${sub.successRate}%` }}
                                          />
                                        </div>
                                        <span className={`font-black tabular-nums w-9 text-right ${pctColor}`}>
                                          %{sub.successRate}
                                        </span>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-gray-200 bg-gray-50/90 font-black text-gray-900">
                                <td className="py-3 px-4 uppercase text-[11px] tracking-wider">Toplam</td>
                                <td className="py-3 px-2.5 text-center tabular-nums">
                                  {netAnalysis.totalMaxExamQuestions}
                                </td>
                                <td className="py-3 px-2.5 text-center text-emerald-700 tabular-nums">
                                  {netAnalysis.totalD}
                                </td>
                                <td className="py-3 px-2.5 text-center text-rose-700 tabular-nums">
                                  {netAnalysis.totalY}
                                </td>
                                <td className="py-3 px-2.5 text-center text-gray-600 tabular-nums">
                                  {netAnalysis.totalB}
                                </td>
                                <td className="py-3 px-3 text-right text-purple-900 tabular-nums">
                                  {formatTrDecimal(netAnalysis.totalNet, 2)}
                                </td>
                                <td className="py-3 px-4 text-right text-purple-900 tabular-nums">
                                  %{netAnalysis.overallSuccessPercent}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>

                      {/* Right: Compact Priority Focus & Rankings Sidebar */}
                      <div className="lg:col-span-4 space-y-4">
                        {/* Priority Focus Summary */}
                        <div className="rounded-2xl border border-gray-200 bg-gray-50/50 p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">
                              Hızlı Değerlendirme
                            </h4>
                            <span className="text-[11px] font-semibold text-gray-400">
                              {netAnalysis.subjectList.length} ders
                            </span>
                          </div>

                          <div className="space-y-2 text-xs">
                            {/* Weakest subjects */}
                            {netAnalysis.subjectList.filter(s => s.successRate < 50).length > 0 && (
                              <div className="p-3 rounded-xl bg-white border border-rose-200/80 space-y-1">
                                <div className="font-bold text-rose-700 flex items-center gap-1.5">
                                  <AlertTriangle size={13} /> Öncelikli Destek (&lt;%50)
                                </div>
                                <div className="text-gray-700 font-medium">
                                  {netAnalysis.subjectList
                                    .filter(s => s.successRate < 50)
                                    .map(s => `${s.subject} (%${s.successRate})`)
                                    .join(', ')}
                                </div>
                              </div>
                            )}

                            {/* Moderate subjects */}
                            {netAnalysis.subjectList.filter(s => s.successRate >= 50 && s.successRate < 70).length > 0 && (
                              <div className="p-3 rounded-xl bg-white border border-amber-200/80 space-y-1">
                                <div className="font-bold text-amber-700 flex items-center gap-1.5">
                                  <Zap size={13} /> Geliştirilebilir (%50–69)
                                </div>
                                <div className="text-gray-700 font-medium">
                                  {netAnalysis.subjectList
                                    .filter(s => s.successRate >= 50 && s.successRate < 70)
                                    .map(s => `${s.subject} (%${s.successRate})`)
                                    .join(', ')}
                                </div>
                              </div>
                            )}

                            {/* Strong subjects */}
                            {netAnalysis.subjectList.filter(s => s.successRate >= 70).length > 0 && (
                              <div className="p-3 rounded-xl bg-white border border-emerald-200/80 space-y-1">
                                <div className="font-bold text-emerald-700 flex items-center gap-1.5">
                                  <ShieldCheck size={13} /> Güçlü Dersler (≥%70)
                                </div>
                                <div className="text-gray-700 font-medium">
                                  {netAnalysis.subjectList
                                    .filter(s => s.successRate >= 70)
                                    .map(s => `${s.subject} (%${s.successRate})`)
                                    .join(', ')}
                                </div>
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => jumpToOutcomes(criticalOutcomesCount > 0 ? 'critical' : 'all')}
                            className="w-full min-h-[38px] px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer print:hidden"
                          >
                            <Target size={14} />
                            {criticalOutcomesCount > 0
                              ? `Eksik Kazanımları İncele (${criticalOutcomesCount})`
                              : 'Kazanım & Zayıf Alan Analizine Git'}
                          </button>
                        </div>

                        {/* Rankings Block (only if document provided ranks) */}
                        {rankEntries.length > 0 && (
                          <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-2.5">
                            <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">
                              Sıralama Bilgileri
                            </h4>
                            <div className="grid grid-cols-2 gap-2">
                              {rankEntries.map(r => (
                                <div key={r.label} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                                  <div className="text-[11px] font-semibold text-gray-500">{r.label}</div>
                                  <div className="text-sm font-black text-gray-900 tabular-nums mt-0.5">
                                    {r.value}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ------------------------------------------------------- */}
                  {/* INNER TAB 2: KAZANIMLAR & ZAYIF ALAN                    */}
                  {/* ------------------------------------------------------- */}
                  {analysisSubTab === 'outcomes' && (
                    <div className="space-y-6">
                      {activeExam.outcomes && activeExam.outcomes.length > 0 ? (
                        <>
                          <PusulaExamOutcomesTable
                            outcomes={activeExam.outcomes}
                            onAddToWeeklyPlan={!readOnly ? handlePlanOutcome : undefined}
                            readOnly={readOnly}
                            title="Derslere Göre Kazanım Analizi"
                            showSummaryCards={true}
                            initialStatusFilter={outcomeStatusInit}
                          />

                          {/* Supplementary manual mistake topics if any */}
                          {topicAnalysis.topics.length > 0 && (
                            <div className="pt-5 border-t border-gray-100 space-y-3">
                              <h4 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-2">
                                <AlertTriangle size={14} className="text-amber-600" />
                                Ek Belirtilen Hatalı Konular
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {Object.entries(topicAnalysis.bySubject).map(([sub, topics]) => {
                                  if (!topics || topics.length === 0) return null;
                                  return (
                                    <div key={sub} className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-2">
                                      <div className="text-xs font-black text-purple-900">{sub}</div>
                                      <ul className="space-y-1 text-xs text-gray-700 font-medium list-disc list-inside">
                                        {topics.map((t, idx) => (
                                          <li key={idx}>{t}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-5">
                          {/* Info banner when question-level outcomes aren't uploaded yet */}
                          <div className="bg-purple-50/70 p-4 rounded-2xl border border-purple-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <Target className="text-purple-600 shrink-0 mt-0.5" size={18} />
                              <div>
                                <h4 className="text-xs sm:text-sm font-black text-purple-950">
                                  Ders Bazlı Zayıf Alan Özeti
                                </h4>
                                <p className="text-xs text-purple-800/80 mt-0.5">
                                  Bu deneme için soru bazlı kazanım dökümü bulunmuyor; aşağıdaki öncelik matrisi ders netlerine göre otomatik oluşturuldu.
                                </p>
                              </div>
                            </div>
                            {onOpenPdfModal && !readOnly && (
                              <button
                                type="button"
                                onClick={() => onOpenPdfModal('okul', activeExam.name)}
                                className="min-h-[36px] px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                              >
                                <FileText size={14} /> Kazanım PDF&apos;i Aktar
                              </button>
                            )}
                          </div>

                          {/* Clean 3-Column Priority Matrix */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-white p-4 rounded-2xl border border-rose-200 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-rose-800 flex items-center gap-1.5">
                                  <Flame size={15} className="text-rose-600" />
                                  Kritik Alanlar (&lt;%50)
                                </span>
                                <span className="text-xs font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md tabular-nums">
                                  {weakAreas.critical.length}
                                </span>
                              </div>
                              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                {weakAreas.critical.length === 0 ? (
                                  <div className="text-xs text-gray-400 p-3 bg-gray-50 rounded-xl">
                                    Kritik zayıf alan tespit edilmedi.
                                  </div>
                                ) : (
                                  weakAreas.critical.map((item, idx) => (
                                    <div key={idx} className="p-3 rounded-xl bg-rose-50/50 border border-rose-100 space-y-0.5">
                                      <div className="text-xs font-bold text-gray-900">{item.title}</div>
                                      <div className="text-[11px] text-gray-600">{item.reason}</div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>

                            <div className="bg-white p-4 rounded-2xl border border-amber-200 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                                  <Zap size={15} className="text-amber-600" />
                                  Pekiştirme (%50–69)
                                </span>
                                <span className="text-xs font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md tabular-nums">
                                  {weakAreas.moderate.length}
                                </span>
                              </div>
                              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                {weakAreas.moderate.length === 0 ? (
                                  <div className="text-xs text-gray-400 p-3 bg-gray-50 rounded-xl">
                                    Orta seviye alan bulunmuyor.
                                  </div>
                                ) : (
                                  weakAreas.moderate.map((item, idx) => (
                                    <div key={idx} className="p-3 rounded-xl bg-amber-50/50 border border-amber-100 space-y-0.5">
                                      <div className="text-xs font-bold text-gray-900">{item.title}</div>
                                      <div className="text-[11px] text-gray-600">{item.reason}</div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>

                            <div className="bg-white p-4 rounded-2xl border border-emerald-200 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-emerald-800 flex items-center gap-1.5">
                                  <ShieldCheck size={15} className="text-emerald-600" />
                                  Güçlü Alanlar (≥%70)
                                </span>
                                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md tabular-nums">
                                  {weakAreas.strong.length}
                                </span>
                              </div>
                              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                {weakAreas.strong.length === 0 ? (
                                  <div className="text-xs text-gray-400 p-3 bg-gray-50 rounded-xl">
                                    Henüz %70 ve üzeri ders oluşmadı.
                                  </div>
                                ) : (
                                  weakAreas.strong.map((item, idx) => (
                                    <div
                                      key={idx}
                                      className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 flex items-center justify-between gap-2"
                                    >
                                      <span className="text-xs font-bold text-gray-900">{item.subject}</span>
                                      <span className="text-xs font-black text-emerald-700 tabular-nums">
                                        {formatTrDecimal(item.net, 2)} Net (%{item.successRate})
                                      </span>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ------------------------------------------------------- */}
                  {/* INNER TAB 3: ÇALIŞMA PLANI                              */}
                  {/* ------------------------------------------------------- */}
                  {analysisSubTab === 'plan' && (
                    <div className="space-y-5">
                      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-purple-50/70 p-4 rounded-2xl border border-purple-200">
                        <div>
                          <h4 className="text-sm font-black text-purple-950 flex items-center gap-2">
                            <CalendarDays size={16} className="text-purple-600" />
                            Deneme Telafi Çalışma Planı
                          </h4>
                          <p className="text-xs text-purple-800/80 mt-0.5">
                            {readOnly
                              ? 'Bu denemedeki eksik kazanımlara göre önerilen haftalık telafi görevleri.'
                              : 'Görevlerin gün, ders, konu ve soru hedeflerini düzenleyip öğrencinin haftalık planına aktarabilirsiniz.'}
                          </p>
                        </div>

                        {!readOnly && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={handleResetGeneratedTasks}
                              className="min-h-[36px] px-3 py-1.5 bg-white hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                              title="Otomatik önerilen görevlere sıfırla"
                            >
                              <RefreshCw size={13} /> Sıfırla
                            </button>
                            <button
                              type="button"
                              onClick={handleAddCustomGeneratedTask}
                              className="min-h-[36px] px-3 py-1.5 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Plus size={14} /> Görev Ekle
                            </button>
                            <button
                              type="button"
                              onClick={handleApplyTasksToWeeklyPlan}
                              disabled={editablePlanTasks.length === 0}
                              className="min-h-[36px] px-4 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                            >
                              <Zap size={14} />
                              Haftalık Plana Aktar ({editablePlanTasks.length})
                            </button>
                          </div>
                        )}
                      </div>

                      <datalist id="pusula-plan-subjects-list">
                        {Array.from(
                          new Set([
                            ...(netAnalysis?.subjectList.map(s => s.subject) || []),
                            'Türkçe',
                            'Matematik',
                            'Fen Bilimleri',
                            'Sosyal Bilgiler',
                            'İnkılap Tarihi',
                            'İngilizce',
                            'Din Kültürü ve Ahlak Bilgisi',
                            'Paragraf & Rutin',
                            'Branş Denemesi',
                            'Genel Tekrar'
                          ])
                        ).map(subName => (
                          <option key={subName} value={subName} />
                        ))}
                      </datalist>

                      {editablePlanTasks.length === 0 ? (
                        <div className="p-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 space-y-2">
                          <div className="text-sm font-bold text-gray-700">Listede görev bulunmuyor</div>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={handleAddCustomGeneratedTask}
                              className="mt-1 px-3.5 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer"
                            >
                              + Yeni Görev Ekle
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {editablePlanTasks.map(task => (
                            <div
                              key={task.id}
                              className="bg-white p-4 rounded-2xl border border-gray-200 space-y-3 hover:border-purple-300 transition-colors flex flex-col justify-between"
                            >
                              {!readOnly ? (
                                <>
                                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                                    <select
                                      value={task.day}
                                      onChange={(e) => handleUpdateGeneratedTask(task.id, { day: e.target.value as any })}
                                      className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 text-purple-900 border border-purple-200 outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                                      title="Günü Değiştir"
                                    >
                                      {DAYS.map(d => (
                                        <option key={d} value={d}>
                                          {d}
                                        </option>
                                      ))}
                                    </select>

                                    <div className="flex items-center gap-1.5">
                                      <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-1.5 py-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateGeneratedTask(task.id, {
                                              targetCount: Math.max(0, (task.targetCount || 0) - 5)
                                            })
                                          }
                                          className="w-6 h-6 rounded bg-white hover:bg-purple-50 text-gray-700 font-bold text-xs flex items-center justify-center border border-gray-200 cursor-pointer"
                                          title="5 Soru Azalt"
                                        >
                                          -
                                        </button>
                                        <input
                                          type="number"
                                          min={0}
                                          max={500}
                                          step={5}
                                          value={task.targetCount ?? 0}
                                          onChange={(e) =>
                                            handleUpdateGeneratedTask(task.id, {
                                              targetCount: Math.max(0, parseInt(e.target.value, 10) || 0)
                                            })
                                          }
                                          className="w-11 text-center font-bold text-xs text-gray-900 bg-white border border-gray-200 rounded py-0.5 tabular-nums outline-none focus:border-purple-500"
                                        />
                                        <span className="text-[11px] font-semibold text-gray-500">Soru</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateGeneratedTask(task.id, {
                                              targetCount: (task.targetCount || 0) + 5
                                            })
                                          }
                                          className="w-6 h-6 rounded bg-white hover:bg-purple-50 text-gray-700 font-bold text-xs flex items-center justify-center border border-gray-200 cursor-pointer"
                                          title="5 Soru Artır"
                                        >
                                          +
                                        </button>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteGeneratedTask(task.id)}
                                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                        title="Görevi kaldır"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-bold text-gray-500">Ders</label>
                                    <input
                                      type="text"
                                      list="pusula-plan-subjects-list"
                                      value={task.subject}
                                      onChange={(e) => handleUpdateGeneratedTask(task.id, { subject: e.target.value })}
                                      placeholder="Ders seçin veya yazın"
                                      className="w-full bg-gray-50 focus:bg-white border border-gray-200 focus:border-purple-500 rounded-xl px-3 py-1.5 text-xs font-bold text-purple-900 outline-none"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-bold text-gray-500">Konu / Kazanım</label>
                                    <textarea
                                      rows={2}
                                      value={task.topic}
                                      onChange={(e) => handleUpdateGeneratedTask(task.id, { topic: e.target.value })}
                                      placeholder="Konu veya kazanım açıklaması"
                                      className="w-full bg-gray-50 focus:bg-white border border-gray-200 focus:border-purple-500 rounded-xl px-3 py-2 text-xs font-medium text-gray-900 leading-snug outline-none resize-none"
                                    />
                                  </div>

                                  {task.notes && (
                                    <div className="text-[11px] text-gray-500 pt-1.5 border-t border-gray-100">
                                      {task.notes}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="text-xs font-bold text-purple-700">
                                      {task.day} · {task.subject}
                                    </div>
                                    <span className="text-xs font-bold text-gray-600 tabular-nums">
                                      {task.targetCount} Soru
                                    </span>
                                  </div>
                                  <div className="text-xs font-bold text-gray-900">{task.topic}</div>
                                  {task.notes && <div className="text-[11px] text-gray-500">{task.notes}</div>}
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ------------------------------------------------------- */}
                  {/* INNER TAB 4: GERİ BİLDİRİM                              */}
                  {/* ------------------------------------------------------- */}
                  {analysisSubTab === 'feedback' && (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-black text-gray-900 flex items-center gap-2">
                            <MessageSquare size={16} className="text-purple-600" />
                            Öğrenci &amp; Veli Değerlendirme Metni
                          </h4>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Deneme sonuçlarına göre otomatik oluşturulan geri bildirim metnini düzenleyip paylaşabilirsiniz.
                          </p>
                        </div>

                        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-bold">
                          {(
                            [
                              { id: 'motive', label: 'Motive Edici' },
                              { id: 'discipline', label: 'Hedef Odaklı' },
                              { id: 'solution', label: 'Telafi Planı' }
                            ] as const
                          ).map(tone => (
                            <button
                              key={tone.id}
                              type="button"
                              onClick={() => {
                                setFeedbackTone(tone.id);
                                setCustomFeedbackText('');
                              }}
                              className={`min-h-[32px] px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                                feedbackTone === tone.id
                                  ? 'bg-white text-purple-800 shadow-2xs font-bold'
                                  : 'text-gray-600 hover:text-gray-900'
                              }`}
                            >
                              {tone.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <textarea
                        rows={7}
                        value={currentFeedback}
                        onChange={(e) => setCustomFeedbackText(e.target.value)}
                        readOnly={readOnly}
                        className="w-full bg-gray-50 border border-gray-200 p-4 rounded-2xl text-xs sm:text-sm font-medium text-gray-800 leading-relaxed outline-none focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={handleCopyFeedback}
                            className="min-h-[38px] px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedFeedback ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                            {copiedFeedback ? 'Kopyalandı' : 'Metni Kopyala'}
                          </button>

                          {!readOnly && (
                            <button
                              type="button"
                              onClick={handleSaveFeedbackAsCoachingNote}
                              className="min-h-[38px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <FileCheck size={15} />
                              Koçluk Notlarına Kaydet
                            </button>
                          )}
                        </div>

                        {noteSavedToast && (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                            <CheckCircle2 size={15} /> Koçluk görüşme notlarına kaydedildi.
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: DENEME GEÇMİŞİ                                               */}
      {/* =================================================================== */}
      {workspaceTab === 'history' && (
        <div className="space-y-5">
          {/* Student Overall Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Kayıtlı Deneme</div>
              <div className="text-2xl font-black text-gray-900 mt-1 tabular-nums">{studentExams.length}</div>
              <div className="text-xs text-gray-500 mt-0.5">Toplam sınav kaydı</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">En Yüksek Net</div>
              <div className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
                {formatTrDecimal(maxNet, 2)} Net
              </div>
              <div className="text-xs text-gray-500 mt-0.5">Kişisel en iyi sonuç</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Ortalama Net</div>
              <div className="text-2xl font-black text-indigo-600 mt-1 tabular-nums">
                {String(avgNet).replace('.', ',')} Net
              </div>
              <div className="text-xs text-gray-500 mt-0.5">Tüm denemeler ortalaması</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200">
              <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Son Deneme Neti</div>
              <div className="text-2xl font-black text-purple-700 mt-1 tabular-nums">
                {formatTrDecimal(latestNet, 2)} Net
              </div>
              <div className="text-xs text-gray-500 mt-0.5 tabular-nums">{studentExams[0]?.date || '-'}</div>
            </div>
          </div>

          {/* Exam History Table Card */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-gray-900">Kayıtlı Denemeler</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Ayrıntılı inceleme için herhangi bir deneme satırına tıklayın.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {availableExamTypes.length > 2 && (
                  <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5">
                    <SlidersHorizontal size={13} className="text-gray-400" />
                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer"
                    >
                      {availableExamTypes.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="relative w-full sm:w-56">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Deneme ara..."
                    className="w-full bg-gray-50 border border-gray-200 pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-purple-500"
                  />
                </div>
              </div>
            </div>

            {filteredExams.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Award size={22} />}
                  title="Kayıtlı deneme bulunamadı"
                  description={
                    historySearch || filterType !== 'Hepsi'
                      ? 'Arama veya sınav türü filtresini temizleyerek tüm denemeleri görebilirsiniz.'
                      : 'Henüz bu öğrenci için kayıtlı deneme sınavı eklenmemiş.'
                  }
                  actionLabel={!readOnly && !historySearch && filterType === 'Hepsi' ? 'Kurum Denemelerine Git' : undefined}
                  onAction={!readOnly && !historySearch && filterType === 'Hepsi' ? () => setWorkspaceTab('institution') : undefined}
                  actionIcon={<Building2 size={14} />}
                  accent="purple"
                  compact
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Deneme</th>
                      <th className="py-3 px-3 whitespace-nowrap">Tarih</th>
                      <th className="py-3 px-3">Ders Netleri</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Toplam Net</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredExams.map(ex => {
                      const isSelected = selectedExamId === ex.id;
                      const hasOutcomes = Boolean(ex.outcomes && ex.outcomes.length > 0);
                      const isExpanded = expandedTableExamId === ex.id;

                      return (
                        <React.Fragment key={ex.id}>
                          <tr
                            onClick={() => {
                              setSelectedExamId(ex.id);
                              setAnalysisSubTab('nets');
                              setWorkspaceTab('student');
                            }}
                            className={`transition-colors cursor-pointer ${
                              isSelected ? 'bg-purple-50/40' : 'hover:bg-gray-50/80'
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-gray-900 text-xs sm:text-sm">{ex.name}</span>
                                <span className="text-[11px] font-semibold text-gray-500">{ex.type}</span>
                                {isSelected && (
                                  <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">
                                    Aktif
                                  </span>
                                )}
                                {isLowScore220OrBelow(ex.score) && (
                                  <span
                                    title={lowScoreWarning}
                                    className="inline-flex items-center gap-1 text-[10px] font-black text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded"
                                  >
                                    <AlertTriangle size={10} /> ≤{lowScoreThreshold} Puan
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-500 mt-0.5 tabular-nums">
                                {[
                                  ex.score && ex.score > 0 ? `Puan: ${formatTrDecimal(ex.score, 3)}` : null,
                                  (!isStudent || showRankings) && ex.rankInClass ? `Sınıf: ${ex.rankInClass}` : null,
                                  (!isStudent || showRankings) && ex.rankInSchool ? `Kurum: ${ex.rankInSchool}` : null,
                                  hasOutcomes ? `${ex.outcomes!.length} kazanım` : null
                                ]
                                  .filter(Boolean)
                                  .join(' · ') || 'Ders net özeti kayıtlı'}
                              </div>
                              {isLowScore220OrBelow(ex.score) && (
                                <p className="text-[11px] font-medium text-rose-700 mt-1 max-w-xl leading-snug">
                                  {lowScoreWarning}
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-3 text-gray-600 font-medium whitespace-nowrap tabular-nums">
                              {ex.date || '-'}
                            </td>

                            <td className="py-3.5 px-3">
                              <div className="text-xs text-gray-700 leading-relaxed max-w-md tabular-nums">
                                {Object.entries(ex.scores || {})
                                  .map(([sub, val]) => `${sub}: ${formatTrDecimal(Number(val), 2)}`)
                                  .join(' · ') || '-'}
                              </div>
                            </td>

                            <td className="py-3.5 px-3 text-right whitespace-nowrap">
                              <span className="font-black text-sm text-purple-800 tabular-nums">
                                {formatTrDecimal(ex.totalNet, 2)} Net
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center gap-1.5">
                                {hasOutcomes && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTableExamId(prev => (prev === ex.id ? null : ex.id))
                                    }
                                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                                      isExpanded
                                        ? 'bg-purple-600 text-white border-purple-600'
                                        : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
                                    }`}
                                    title="Kazanım detayını satır içinde aç/kapat"
                                  >
                                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                    Kazanım
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedExamId(ex.id);
                                    setAnalysisSubTab('nets');
                                    setWorkspaceTab('student');
                                  }}
                                  className="min-h-[34px] px-3 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold transition-colors cursor-pointer"
                                >
                                  İncele
                                </button>

                                {!readOnly && (
                                  confirmDeleteExamId === ex.id ? (
                                    (() => {
                                      const instCount = getInstitutionCountForExamName(ex.name);
                                      return (
                                        <div className="inline-flex flex-wrap items-center justify-end gap-1">
                                          {onDeleteExamGlobally ? (
                                            <button
                                              type="button"
                                              disabled={isDeletingExamFromAll}
                                              onClick={() => handleDeleteExamFromInstitution(ex.name, ex.id)}
                                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                              title="Bu denemeyi ve uzantılarını tüm öğrencilerden ve öğrenci ekranlarından kalıcı olarak siler"
                                            >
                                              {isDeletingExamFromAll
                                                ? '...'
                                                : instCount > 1
                                                  ? `Tüm Kurum (${instCount})`
                                                  : 'Her Yerden Sil'}
                                            </button>
                                          ) : null}
                                          {(!onDeleteExamGlobally || instCount > 1) && (
                                            <button
                                              type="button"
                                              disabled={isDeletingExamFromAll}
                                              onClick={() => handleDeleteExam(ex.id)}
                                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white border border-rose-300 hover:bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                            >
                                              {instCount > 1 ? 'Bu Öğr.' : 'Sil'}
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            disabled={isDeletingExamFromAll}
                                            onClick={() => setConfirmDeleteExamId(null)}
                                            className="min-h-[32px] px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 text-[11px] font-bold cursor-pointer"
                                          >
                                            İptal
                                          </button>
                                        </div>
                                      );
                                    })()
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteExamId(ex.id)}
                                      className="min-w-[34px] min-h-[34px] flex items-center justify-center text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                      title="Bu denemeyi öğrenciden veya tüm kurumdan sil"
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  )
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Optional On-Demand Outcomes Expansion */}
                          {hasOutcomes && isExpanded && (
                            <tr className="bg-gray-50/70">
                              <td colSpan={5} className="p-4 sm:p-5 border-b border-purple-100">
                                <PusulaExamOutcomesTable
                                  outcomes={ex.outcomes!}
                                  onAddToWeeklyPlan={!readOnly ? handlePlanOutcome : undefined}
                                  readOnly={readOnly}
                                  title={`${ex.name} — Kazanım Dökümü`}
                                  showSummaryCards={false}
                                  compact={false}
                                />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: ŞUBE KARNESİ (Staff/Admin Only)                              */}
      {/* =================================================================== */}
      {!readOnly && workspaceTab === 'branch' && (
        <PusulaBranchReportSection
          profile={profile}
          classes={classes}
          allProfiles={allProfiles}
          activeClass={activeClass || profile.className}
          activeSchoolId={activeSchoolId}
          schoolInfo={schoolInfo}
          readOnly={readOnly}
          lowScoreThreshold={lowScoreThreshold}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 4: KURUM DENEMELERİ (Staff/Admin Only)                          */}
      {/* =================================================================== */}
      {!readOnly && workspaceTab === 'institution' && (
        <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden print:hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                <Building2 size={16} className="text-purple-600" />
                Kurum Genelindeki Deneme Sınavları
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Kuruma yüklenen tüm denemeleri görüntüleyebilir, hatalı yüklemeleri tüm öğrencilerden tek seferde kaldırabilirsiniz.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              {onDeleteAllExamsGlobally && globalExamsList.length > 0 && (
                confirmDeleteAllExams ? (
                  <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1">
                    <span className="text-[11px] font-bold text-rose-800">
                      Tüm {globalExamsList.length} deneme ve uzantıları silinsin mi?
                    </span>
                    <button
                      type="button"
                      disabled={isDeletingAllExams}
                      onClick={handleConfirmDeleteAllExams}
                      className="min-h-[28px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isDeletingAllExams ? 'Temizleniyor...' : 'Evet, Hepsini Sil'}
                    </button>
                    <button
                      type="button"
                      disabled={isDeletingAllExams}
                      onClick={() => setConfirmDeleteAllExams(false)}
                      className="min-h-[28px] px-2 py-1 rounded-lg bg-white border border-gray-200 text-gray-600 text-[11px] font-bold cursor-pointer"
                    >
                      İptal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAllExams(true)}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    title="Kurumdaki tüm denemeleri ve ilişkili uzantılarını tüm öğrenci ekranlarından tek seferde siler"
                  >
                    <Trash2 size={14} />
                    Tüm Denemeleri Temizle
                  </button>
                )
              )}

              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  value={institutionSearch}
                  onChange={(e) => setInstitutionSearch(e.target.value)}
                  placeholder="Deneme veya şube ara..."
                  className="w-full bg-gray-50 border border-gray-200 pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-purple-500"
                />
              </div>
            </div>
          </div>

          {filteredGlobalExams.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Building2 size={22} />}
                title="Kurum denemesi bulunamadı"
                description={
                  institutionSearch
                    ? 'Farklı bir arama kelimesi deneyerek diğer denemeleri görüntüleyebilirsiniz.'
                    : 'Henüz kurum genelinde eklenmiş deneme sınavı bulunmuyor.'
                }
                accent="purple"
                compact
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Deneme Adı</th>
                    <th className="py-3 px-3 whitespace-nowrap">Tarih</th>
                    <th className="py-3 px-3">Katılım &amp; Şubeler</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Ort. Net / Puan</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Toplu İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredGlobalExams.map(item => {
                    const isConfirming = confirmDeleteGlobalKey === item.key;
                    const isDeleting = deletingGlobalKey === item.key;

                    return (
                      <tr key={item.key} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-900 text-xs sm:text-sm">{item.name}</div>
                          <div className="text-[11px] font-semibold text-purple-700 mt-0.5">{item.type}</div>
                        </td>
                        <td className="py-3.5 px-3 text-gray-600 font-medium whitespace-nowrap tabular-nums">
                          {item.date || '-'}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-gray-900 tabular-nums">
                            {item.studentCount} Öğrenci
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            {item.branches.join(' · ') || '-'}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums">
                          <div className="font-black text-purple-900">{formatTrDecimal(item.avgNet, 2)} Net</div>
                          {item.type === 'LGS' && (
                            <div className="text-[11px] font-semibold text-indigo-700 mt-0.5">
                              {formatTrDecimal(item.avgScore, 3)} Puan
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1">
                              <span className="text-[11px] font-bold text-rose-700">
                                {item.studentCount} öğrenciden silinsin mi?
                              </span>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleConfirmDeleteGlobalExam(item)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {isDeleting ? 'Siliniyor...' : 'Tümünden Sil'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteGlobalKey(null)}
                                className="min-h-[30px] px-2 py-1 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-gray-600 text-[11px] font-bold cursor-pointer"
                              >
                                İptal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGlobalKey(item.key)}
                              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                              title="Bu denemeyi tüm öğrencilerden kalıcı olarak sil"
                            >
                              <Trash2 size={14} />
                              Tümünden Sil
                            </button>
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

        {/* Kurum Denemeleri Otomatik Analiz Notu & Yol Haritası */}
        <PusulaInstitutionRoadmapCard
          allProfiles={allProfiles}
          profile={profile}
          schoolInfo={schoolInfo}
        />
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: MANUEL YENİ DENEME EKLE                                      */}
      {/* =================================================================== */}
      {showModal && (
        <ModalBackdrop onClose={handleClose} className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-7 space-y-5 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                  <Award size={20} className="text-purple-600" />
                  Manuel Deneme Sınavı Ekle
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Ders netlerini ve isteğe bağlı olarak kazanım bazlı soru/doğru/yanlış verilerini girin.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onOpenPdfModal && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenPdfModal('ogrenci');
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText size={14} className="text-purple-600" /> PDF Yükle
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-w-[36px] min-h-[36px] rounded-xl bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center cursor-pointer"
                  aria-label="Kapat"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveExam} className="space-y-5">
              {examFormError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
                  <AlertTriangle size={15} />
                  {examFormError}
                </div>
              )}

              {/* Exam Type, Name, Date */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-xs font-bold text-gray-700">Sınav Türü</label>
                  <select
                    value={examType}
                    onChange={(e) => {
                      const nextType = e.target.value as any;
                      setExamType(nextType);
                      setScoresInput({});
                      const subs = getSubjectsForType(nextType);
                      setOutcomeSubject(subs[0] || 'Türkçe');
                      setSelectedSubjectForTopic(subs[0] || 'Türkçe');
                    }}
                    className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none focus:bg-white focus:border-purple-500"
                  >
                    <option value="LGS">LGS (5-6-7-8)</option>
                    <option value="TYT">TYT</option>
                    <option value="AYT">AYT</option>
                    <option value="KPSS">KPSS</option>
                    <option value="AGS">AGS</option>
                  </select>
                </div>
                <div className="sm:col-span-6 space-y-1">
                  <label className="text-xs font-bold text-gray-700">Deneme Adı / Yayın</label>
                  <input
                    type="text"
                    required
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder="Örn: Özdebir LGS Deneme 1"
                    className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-xs font-bold text-gray-700">Sınav Tarihi</label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                  />
                </div>
              </div>

              {/* Subject Scores Grid */}
              <div className="space-y-2">
                <label className="text-xs font-black text-gray-700 uppercase tracking-wider">
                  Ders Netleri (Doğru - Yanlış / {examType === 'LGS' ? '3' : '4'})
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                  {currentSubjects.map(sub => {
                    const current = scoresInput[sub] || { d: '', y: '', net: '' };
                    return (
                      <div key={sub} className="bg-white p-3 rounded-xl border border-gray-200 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-gray-800">{sub}</span>
                          <span className="text-xs font-black text-purple-700 tabular-nums">
                            {current.net || '0'} Net
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            step="1"
                            min="0"
                            placeholder="Doğru (D)"
                            value={current.d}
                            onChange={(e) => handleScoreChange(sub, 'd', e.target.value)}
                            className="bg-gray-50 border border-gray-200 p-1.5 rounded-lg text-xs font-semibold outline-none text-center tabular-nums focus:bg-white focus:border-purple-500"
                          />
                          <input
                            type="number"
                            step="1"
                            min="0"
                            placeholder="Yanlış (Y)"
                            value={current.y}
                            onChange={(e) => handleScoreChange(sub, 'y', e.target.value)}
                            className="bg-gray-50 border border-gray-200 p-1.5 rounded-lg text-xs font-semibold outline-none text-center tabular-nums focus:bg-white focus:border-purple-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Manual Outcomes Builder */}
              <div className="space-y-3 bg-purple-50/40 p-4 rounded-2xl border border-purple-200/80">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-black text-purple-950 uppercase tracking-wider flex items-center gap-1.5">
                      <Target size={14} className="text-purple-600" />
                      Kazanım Detayı Ekle (Opsiyonel)
                    </label>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Derslerin kazanımlarına göre soru (S), doğru (D) ve yanlış (Y) bilgisi ekleyebilirsiniz.
                    </p>
                  </div>
                  {manualOutcomes.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-md bg-purple-600 text-white text-[11px] font-bold tabular-nums">
                      {manualOutcomes.length} Kazanım
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] font-bold text-gray-600">Ders</label>
                    <select
                      value={outcomeSubject}
                      onChange={(e) => setOutcomeSubject(e.target.value)}
                      className="w-full bg-white border border-gray-200 p-2 rounded-xl text-xs font-bold outline-none"
                    >
                      {currentSubjects.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[11px] font-bold text-gray-600">Kazanım / Konu</label>
                    <input
                      type="text"
                      value={outcomeText}
                      onChange={(e) => setOutcomeText(e.target.value)}
                      placeholder="Örn: Metnin ana fikrini belirleme"
                      className="w-full bg-white border border-gray-200 p-2 rounded-xl text-xs font-medium outline-none focus:border-purple-500"
                    />
                  </div>
                  <div className="sm:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-gray-600 text-center block">S</label>
                    <input
                      type="number"
                      min="1"
                      value={outcomeS}
                      onChange={(e) => setOutcomeS(e.target.value)}
                      className="w-full bg-white border border-gray-200 p-2 rounded-xl text-xs font-bold text-center tabular-nums outline-none"
                    />
                  </div>
                  <div className="sm:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-emerald-700 text-center block">D</label>
                    <input
                      type="number"
                      min="0"
                      value={outcomeD}
                      onChange={(e) => setOutcomeD(e.target.value)}
                      className="w-full bg-white border border-gray-200 p-2 rounded-xl text-xs font-bold text-emerald-700 text-center tabular-nums outline-none"
                    />
                  </div>
                  <div className="sm:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-rose-700 text-center block">Y</label>
                    <input
                      type="number"
                      min="0"
                      value={outcomeY}
                      onChange={(e) => setOutcomeY(e.target.value)}
                      className="w-full bg-white border border-gray-200 p-2 rounded-xl text-xs font-bold text-rose-700 text-center tabular-nums outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddManualOutcome}
                      className="w-full min-h-[34px] py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors"
                    >
                      + Ekle
                    </button>
                  </div>
                </div>

                {manualOutcomes.length > 0 && (
                  <div className="border border-gray-200 rounded-xl overflow-x-auto bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 border-b border-gray-200 font-bold text-[11px] text-gray-600 uppercase">
                        <tr>
                          <th className="py-2 px-3">Ders</th>
                          <th className="py-2 px-3">Kazanım</th>
                          <th className="py-2 px-2 text-center">S</th>
                          <th className="py-2 px-2 text-center text-emerald-700">D</th>
                          <th className="py-2 px-2 text-center text-rose-700">Y</th>
                          <th className="py-2 px-2 text-center">B%</th>
                          <th className="py-2 px-2 text-center">Sil</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {manualOutcomes.map((item, i) => (
                          <tr key={i}>
                            <td className="py-1.5 px-3 font-bold text-purple-900">{item.subject}</td>
                            <td className="py-1.5 px-3 text-gray-800">{item.outcome}</td>
                            <td className="py-1.5 px-2 text-center font-semibold tabular-nums">{item.totalQuestions}</td>
                            <td className="py-1.5 px-2 text-center font-bold text-emerald-700 tabular-nums">{item.correct}</td>
                            <td className="py-1.5 px-2 text-center font-bold text-rose-700 tabular-nums">{item.wrong}</td>
                            <td className="py-1.5 px-2 text-center font-bold tabular-nums">%{item.successPercent}</td>
                            <td className="py-1.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => setManualOutcomes(prev => prev.filter((_, idx) => idx !== i))}
                                className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center text-gray-400 hover:text-rose-600 cursor-pointer"
                                aria-label="Kazanımı sil"
                              >
                                <X size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Mistake Topics Input */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700">
                  Hata Yapılan Ek Konular (Opsiyonel)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedSubjectForTopic}
                    onChange={(e) => setSelectedSubjectForTopic(e.target.value)}
                    className="sm:w-40 bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-bold outline-none"
                  >
                    {currentSubjects.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={mistakeTopicInput}
                    onChange={(e) => setMistakeTopicInput(e.target.value)}
                    placeholder="Örn: Paragrafta Anlam, Üslü Sayılar..."
                    className="flex-1 bg-gray-50 border border-gray-200 p-2.5 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-purple-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMistakeTopic();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddMistakeTopic}
                    className="min-h-[38px] px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Ekle
                  </button>
                </div>

                {selectedMistakes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedMistakes.map((m, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold"
                      >
                        {m}
                        <button
                          type="button"
                          onClick={() => setSelectedMistakes(selectedMistakes.filter((_, i) => i !== idx))}
                          className="hover:text-rose-600 cursor-pointer"
                          aria-label="Konuyu kaldır"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[38px] px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                >
                  Kaydet ve Analizi Aç
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};

// ============================================================================
// ŞUBE ANALİZİ & ŞUBE KARNESİ BİLEŞENİ
// ============================================================================
interface PusulaBranchReportSectionProps {
  profile: PusulaStudentProfile;
  classes: Record<string, string[]>;
  allProfiles: Record<string, PusulaStudentProfile>;
  activeClass?: string | null;
  activeSchoolId?: string;
  schoolInfo?: any;
  readOnly?: boolean;
  lowScoreThreshold?: number;
}

const LGS_BRANCH_COLUMNS = [
  { key: 'tur', groupLabel: 'Sözel (TÜR)', title: 'Türkçe', matchKeys: ['türkçe', 'turkce', 'tür', 'tur'] },
  { key: 'sos', groupLabel: 'Sözel (SOS)', title: 'Sosyal Bilgiler', matchKeys: ['sosyal', 'inkılap', 'inkilap', 'tarih', 'sos'] },
  { key: 'din', groupLabel: 'Sözel (DİN)', title: 'Din K. ve A.B.', matchKeys: ['din', 'dkab'] },
  { key: 'ing', groupLabel: 'Sözel (İNG)', title: 'İngilizce', matchKeys: ['ingilizce', 'yabancı', 'ing'] },
  { key: 'mat', groupLabel: 'Sayısal (MAT)', title: 'Matematik', matchKeys: ['matematik', 'mat'] },
  { key: 'fen', groupLabel: 'Sayısal (FEN)', title: 'Fen Bilimleri', matchKeys: ['fen'] }
];

const normalizeBranchStr = (str: string) =>
  (str || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();

const formatTrDecimal = (val: number | undefined | null, digits = 2): string => {
  if (val === undefined || val === null || Number.isNaN(val)) return '0,00';
  return Number(val).toFixed(digits).replace('.', ',');
};

const getSubjectNetFromExam = (exam: PusulaExam, _colKey: string, matchKeys: string[]): number => {
  const scores = exam.scores || {};
  for (const [subName, netVal] of Object.entries(scores)) {
    const low = subName.toLocaleLowerCase('tr-TR');
    if (matchKeys.some(mk => low.includes(mk))) {
      return Number(netVal || 0);
    }
  }
  return 0;
};

const estimateLgsScore = (exam: PusulaExam): number => {
  if (exam.score && Number(exam.score) > 0) return Number(exam.score);
  const tur = getSubjectNetFromExam(exam, 'tur', LGS_BRANCH_COLUMNS[0].matchKeys);
  const sos = getSubjectNetFromExam(exam, 'sos', LGS_BRANCH_COLUMNS[1].matchKeys);
  const din = getSubjectNetFromExam(exam, 'din', LGS_BRANCH_COLUMNS[2].matchKeys);
  const ing = getSubjectNetFromExam(exam, 'ing', LGS_BRANCH_COLUMNS[3].matchKeys);
  const mat = getSubjectNetFromExam(exam, 'mat', LGS_BRANCH_COLUMNS[4].matchKeys);
  const fen = getSubjectNetFromExam(exam, 'fen', LGS_BRANCH_COLUMNS[5].matchKeys);
  const raw = 194.75 + tur * 4.34 + mat * 4.25 + fen * 4.12 + sos * 1.66 + din * 1.89 + ing * 1.5;
  return Math.max(100, Math.min(500, Number(raw.toFixed(3))));
};

const PusulaBranchReportSection: React.FC<PusulaBranchReportSectionProps> = ({
  profile,
  classes,
  allProfiles,
  activeClass,
  schoolInfo,
  lowScoreThreshold = DEFAULT_LOW_SCORE_THRESHOLD
}) => {
  const lowScoreWarning = makeLowScoreWarning(lowScoreThreshold);
  const isLowScore220OrBelow = (score: number | null | undefined): boolean =>
    isScoreAtOrBelowThreshold(score, lowScoreThreshold);
  const branchList = useMemo(() => {
    const map = new Map<string, string>();
    Object.keys(classes || {}).forEach(c => {
      const n = normalizeBranchStr(c);
      if (n && !map.has(n)) map.set(n, c);
    });
    Object.values(allProfiles || {}).forEach(p => {
      if (p?.className) {
        const n = normalizeBranchStr(p.className);
        if (n && !map.has(n)) map.set(n, p.className);
      }
    });
    if (profile?.className) {
      const n = normalizeBranchStr(profile.className);
      if (n && !map.has(n)) map.set(n, profile.className);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
  }, [classes, allProfiles, profile?.className]);

  const [selectedBranch, setSelectedBranch] = useState<string>(() => {
    const init = activeClass || profile?.className || branchList[0] || '6-A';
    const matched = branchList.find(b => normalizeBranchStr(b) === normalizeBranchStr(init));
    return matched || init;
  });

  const prevActiveClassRef = React.useRef<string | null | undefined>(activeClass);
  React.useEffect(() => {
    if (activeClass && activeClass !== prevActiveClassRef.current) {
      prevActiveClassRef.current = activeClass;
      const matched = branchList.find(b => normalizeBranchStr(b) === normalizeBranchStr(activeClass));
      if (matched) setSelectedBranch(matched);
    }
  }, [activeClass, branchList]);

  const mergedProfilesList = useMemo(() => {
    const byStudent = new Map<string, PusulaStudentProfile>();
    const addProf = (p: PusulaStudentProfile | null | undefined) => {
      if (!p || !p.studentName) return;
      const cleanName = p.studentName.replace(/^\d+\s*[-–.]+\s*/, '').trim();
      const key = `${normalizeBranchStr(p.className || '')}_${normalizeBranchStr(cleanName)}`;
      const existing = byStudent.get(key);
      if (!existing) {
        byStudent.set(key, p);
      } else {
        const examMap = new Map<string, PusulaExam>();
        (existing.exams || []).forEach(e => {
          if (e) examMap.set(e.name, e);
        });
        (p.exams || []).forEach(e => {
          if (e) examMap.set(e.name, e);
        });
        byStudent.set(key, { ...existing, ...p, exams: Array.from(examMap.values()) });
      }
    };
    Object.values(allProfiles || {}).forEach(addProf);
    addProf(profile);
    return Array.from(byStudent.values());
  }, [allProfiles, profile]);

  const allExamNames = useMemo(() => {
    const examMetaMap = new Map<string, { name: string; date: string; count: number }>();
    mergedProfilesList.forEach(p => {
      (p.exams || []).forEach(ex => {
        if (!ex?.name) return;
        const cur = examMetaMap.get(ex.name);
        if (!cur) {
          examMetaMap.set(ex.name, { name: ex.name, date: ex.date || '', count: 1 });
        } else {
          cur.count += 1;
          if (ex.date && (!cur.date || ex.date > cur.date)) cur.date = ex.date;
        }
      });
    });
    return Array.from(examMetaMap.values())
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map(x => x.name);
  }, [mergedProfilesList]);

  const [selectedExamName, setSelectedExamName] = useState<string>(() => allExamNames[0] || '');
  const [compareExamName, setCompareExamName] = useState<string>(() => allExamNames[1] || '');

  React.useEffect(() => {
    if (allExamNames.length === 0) {
      if (selectedExamName !== '') setSelectedExamName('');
      if (compareExamName !== '') setCompareExamName('');
      return;
    }
    if (!selectedExamName || !allExamNames.includes(selectedExamName)) {
      setSelectedExamName(allExamNames[0]);
      setCompareExamName(allExamNames[1] || '');
    } else if (compareExamName && (!allExamNames.includes(compareExamName) || compareExamName === selectedExamName)) {
      const nextOther = allExamNames.find(n => n !== selectedExamName) || '';
      setCompareExamName(nextOther);
    }
  }, [allExamNames, selectedExamName, compareExamName]);

  const handleSelectActiveExam = (examName: string) => {
    setSelectedExamName(examName);
    const idx = allExamNames.indexOf(examName);
    if (idx >= 0 && idx + 1 < allExamNames.length) {
      setCompareExamName(allExamNames[idx + 1]);
    } else if (allExamNames.length > 1) {
      const other = allExamNames.find(n => n !== examName) || '';
      setCompareExamName(other);
    } else {
      setCompareExamName('');
    }
  };

  const computeExamBranchStats = (targetExamName: string) => {
    if (!targetExamName) return null;

    const normSelBranch = normalizeBranchStr(selectedBranch);
    const branchRows: Array<{
      studentName: string;
      subjects: Record<string, number>;
      totalNet: number;
      score: number;
    }> = [];

    mergedProfilesList.forEach(p => {
      if (normalizeBranchStr(p.className || 'Genel') !== normSelBranch) return;
      const ex = (p.exams || []).find(e => e.name === targetExamName);
      if (ex) {
        const subNets: Record<string, number> = {};
        LGS_BRANCH_COLUMNS.forEach(col => {
          subNets[col.key] = getSubjectNetFromExam(ex, col.key, col.matchKeys);
        });
        branchRows.push({
          studentName: p.studentName,
          subjects: subNets,
          totalNet: Number(ex.totalNet || 0),
          score: estimateLgsScore(ex)
        });
      }
    });

    branchRows.sort((a, b) => b.score - a.score || b.totalNet - a.totalNet);

    const count = branchRows.length;
    if (count === 0) {
      return {
        branchName: selectedBranch,
        studentCount: 0,
        subjects: { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 } as Record<string, number>,
        totalNet: 0,
        score: 0,
        rows: branchRows
      };
    }

    const sums: Record<string, number> = { tur: 0, sos: 0, din: 0, ing: 0, mat: 0, fen: 0 };
    let totalNetSum = 0;
    let scoreSum = 0;

    branchRows.forEach(row => {
      LGS_BRANCH_COLUMNS.forEach(col => {
        sums[col.key] += row.subjects[col.key] || 0;
      });
      totalNetSum += row.totalNet;
      scoreSum += row.score;
    });

    const avgs: Record<string, number> = {};
    LGS_BRANCH_COLUMNS.forEach(col => {
      avgs[col.key] = Number((sums[col.key] / count).toFixed(2));
    });

    return {
      branchName: selectedBranch,
      studentCount: count,
      subjects: avgs,
      totalNet: Number((totalNetSum / count).toFixed(2)),
      score: Number((scoreSum / count).toFixed(3)),
      rows: branchRows
    };
  };

  const currentStats = useMemo(
    () => computeExamBranchStats(selectedExamName),
    [selectedExamName, selectedBranch, mergedProfilesList]
  );

  const previousStats = useMemo(
    () => (compareExamName ? computeExamBranchStats(compareExamName) : null),
    [compareExamName, selectedBranch, mergedProfilesList]
  );

  // Student-level comparison filter & sorting controls
  const [changeFilter, setChangeFilter] = useState<'all' | 'up' | 'down' | 'same' | 'no_prev'>('all');
  const [metricScope, setMetricScope] = useState<string>('totalNet'); // 'totalNet' | 'score' | subject key ('tur','sos','din','ing','mat','fen')
  const [sortMode, setSortMode] = useState<'rank' | 'most_up' | 'most_down' | 'current_desc'>('rank');
  const [minDeltaThreshold, setMinDeltaThreshold] = useState<number>(0);
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [showSubjectDeltas, setShowSubjectDeltas] = useState<boolean>(true);

  const hasComparisonActive = Boolean(compareExamName && previousStats);

  // Reset comparison-only filters cleanly if comparison exam is cleared
  React.useEffect(() => {
    if (!hasComparisonActive) {
      if (changeFilter !== 'all') setChangeFilter('all');
      if (sortMode === 'most_up' || sortMode === 'most_down') setSortMode('rank');
      if (minDeltaThreshold !== 0) setMinDeltaThreshold(0);
    }
  }, [hasComparisonActive, changeFilter, sortMode, minDeltaThreshold]);

  // Reset threshold when switching between Net and LGS Puan scales
  const handleChangeMetricScope = (nextScope: string) => {
    const wasScore = metricScope === 'score';
    const willBeScore = nextScope === 'score';
    setMetricScope(nextScope);
    if (wasScore !== willBeScore) {
      setMinDeltaThreshold(0);
    }
  };

  const getStudentMatchKey = (name: string) =>
    normalizeBranchStr(String(name || '').replace(/^\d+\s*[-–.]+\s*/, '').trim());

  const activeMetricMeta = useMemo(() => {
    if (metricScope === 'totalNet') {
      return { key: 'totalNet', label: 'Toplam Net', unit: 'Net', decimals: 2 };
    }
    if (metricScope === 'score') {
      return { key: 'score', label: 'LGS Puan', unit: 'Puan', decimals: 3 };
    }
    const foundCol = LGS_BRANCH_COLUMNS.find(c => c.key === metricScope);
    return {
      key: foundCol?.key || 'totalNet',
      label: foundCol?.title || 'Toplam Net',
      unit: 'Net',
      decimals: 2
    };
  }, [metricScope]);

  const enrichedStudentRows = useMemo(() => {
    if (!currentStats) return [];
    const prevByStudent = new Map<string, (typeof currentStats.rows)[number]>();
    if (previousStats) {
      previousStats.rows.forEach(r => {
        prevByStudent.set(getStudentMatchKey(r.studentName), r);
      });
    }

    return currentStats.rows.map((row, idx) => {
      const prevRow = prevByStudent.get(getStudentMatchKey(row.studentName)) || null;
      const subjectDiffs: Record<string, number | null> = {};
      LGS_BRANCH_COLUMNS.forEach(col => {
        subjectDiffs[col.key] = prevRow
          ? Number(((row.subjects[col.key] || 0) - (prevRow.subjects[col.key] || 0)).toFixed(2))
          : null;
      });
      const totalNetDiff = prevRow ? Number((row.totalNet - prevRow.totalNet).toFixed(2)) : null;
      const scoreDiff = prevRow ? Number((row.score - prevRow.score).toFixed(3)) : null;

      let activeDiff: number | null = null;
      let activeCurrentValue = row.totalNet;
      if (metricScope === 'totalNet') {
        activeDiff = totalNetDiff;
        activeCurrentValue = row.totalNet;
      } else if (metricScope === 'score') {
        activeDiff = scoreDiff;
        activeCurrentValue = row.score;
      } else {
        activeDiff = subjectDiffs[metricScope] ?? null;
        activeCurrentValue = row.subjects[metricScope] || 0;
      }

      return {
        ...row,
        originalRank: idx + 1,
        prevRow,
        hasComparison: Boolean(prevRow),
        subjectDiffs,
        totalNetDiff,
        scoreDiff,
        activeDiff,
        activeCurrentValue
      };
    });
  }, [currentStats, previousStats, metricScope]);

  const comparisonHighlights = useMemo(() => {
    const compared = enrichedStudentRows.filter(r => r.hasComparison && r.activeDiff !== null);
    const upRows = compared.filter(r => (r.activeDiff ?? 0) > 0.0005);
    const downRows = compared.filter(r => (r.activeDiff ?? 0) < -0.0005);
    const sameRows = compared.filter(r => Math.abs(r.activeDiff ?? 0) <= 0.0005);
    const noPrevCount = enrichedStudentRows.length - compared.length;

    const topRaiser = upRows.length > 0
      ? [...upRows].sort((a, b) => (b.activeDiff ?? 0) - (a.activeDiff ?? 0))[0]
      : null;
    const topDropper = downRows.length > 0
      ? [...downRows].sort((a, b) => (a.activeDiff ?? 0) - (b.activeDiff ?? 0))[0]
      : null;

    return {
      totalCount: enrichedStudentRows.length,
      comparedCount: compared.length,
      upCount: upRows.length,
      downCount: downRows.length,
      sameCount: sameRows.length,
      noPrevCount,
      topRaiser,
      topDropper
    };
  }, [enrichedStudentRows]);

  const filteredAndSortedRows = useMemo(() => {
    const query = studentSearch.trim().toLocaleLowerCase('tr-TR');

    const filtered = enrichedStudentRows.filter(row => {
      if (query && !row.studentName.toLocaleLowerCase('tr-TR').includes(query)) {
        return false;
      }

      if (hasComparisonActive) {
        const diff = row.activeDiff;
        if (changeFilter === 'up' && (diff === null || diff <= 0.0005)) return false;
        if (changeFilter === 'down' && (diff === null || diff >= -0.0005)) return false;
        if (changeFilter === 'same' && (diff === null || Math.abs(diff) > 0.0005)) return false;
        if (changeFilter === 'no_prev' && row.hasComparison) return false;

        if (minDeltaThreshold > 0) {
          if (diff === null) return false;
          if (changeFilter === 'up' && diff < minDeltaThreshold) return false;
          if (changeFilter === 'down' && Math.abs(diff) < minDeltaThreshold) return false;
          if (changeFilter === 'all' && Math.abs(diff) < minDeltaThreshold) return false;
        }
      }

      return true;
    });

    const sorted = [...filtered];
    if (sortMode === 'most_up' && hasComparisonActive) {
      sorted.sort((a, b) => {
        if (a.activeDiff === null && b.activeDiff === null) return a.originalRank - b.originalRank;
        if (a.activeDiff === null) return 1;
        if (b.activeDiff === null) return -1;
        return b.activeDiff - a.activeDiff || a.originalRank - b.originalRank;
      });
    } else if (sortMode === 'most_down' && hasComparisonActive) {
      sorted.sort((a, b) => {
        if (a.activeDiff === null && b.activeDiff === null) return a.originalRank - b.originalRank;
        if (a.activeDiff === null) return 1;
        if (b.activeDiff === null) return -1;
        return a.activeDiff - b.activeDiff || a.originalRank - b.originalRank;
      });
    } else if (sortMode === 'current_desc') {
      sorted.sort((a, b) => b.activeCurrentValue - a.activeCurrentValue || a.originalRank - b.originalRank);
    } else {
      sorted.sort((a, b) => a.originalRank - b.originalRank);
    }

    return sorted;
  }, [enrichedStudentRows, studentSearch, hasComparisonActive, changeFilter, minDeltaThreshold, sortMode]);

  const hasActiveFilters =
    changeFilter !== 'all' ||
    metricScope !== 'totalNet' ||
    sortMode !== 'rank' ||
    minDeltaThreshold !== 0 ||
    studentSearch.trim() !== '';

  const resetComparisonFilters = () => {
    setChangeFilter('all');
    setMetricScope('totalNet');
    setSortMode('rank');
    setMinDeltaThreshold(0);
    setStudentSearch('');
  };

  const provinceName = (schoolInfo?.province || schoolInfo?.city || 'BOLU').toLocaleUpperCase('tr-TR');
  const districtName = (schoolInfo?.district || 'GÖYNÜK').toLocaleUpperCase('tr-TR');
  const schoolTitle = (schoolInfo?.name || 'GÖYNÜK İMAM HATİP ORTAOKULU').toLocaleUpperCase('tr-TR');
  const displayBranchTitle = (selectedBranch || '6-A').replace('_', '-').toLocaleUpperCase('tr-TR');

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-4 print:hidden">
        <div>
          <h3 className="text-base sm:text-lg font-black text-gray-900">
            {displayBranchTitle} Şube Karnesi
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Şubenin ders ortalama netleri, LGS puanı, önceki sınav kıyası ve öğrenci sıralaması.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
            <span className="text-[11px] font-bold text-gray-500">Şube:</span>
            <select
              value={selectedBranch}
              onChange={e => setSelectedBranch(e.target.value)}
              className="bg-transparent text-xs font-bold text-purple-900 outline-none cursor-pointer"
            >
              {branchList.map(b => (
                <option key={b} value={b}>{b.replace('_', '-')}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200 rounded-xl px-3 py-1.5">
            <span className="text-[11px] font-bold text-purple-700">Sınav:</span>
            <select
              value={selectedExamName}
              onChange={e => handleSelectActiveExam(e.target.value)}
              className="bg-transparent text-xs font-bold text-purple-950 outline-none cursor-pointer max-w-[200px]"
            >
              {allExamNames.length === 0 ? (
                <option value="">Kayıtlı Sınav Yok</option>
              ) : (
                allExamNames.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))
              )}
            </select>
          </div>

          {allExamNames.length > 1 && (
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
              <span className="text-[11px] font-bold text-gray-500">Kıyasla:</span>
              <select
                value={compareExamName}
                onChange={e => setCompareExamName(e.target.value)}
                className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer max-w-[180px]"
              >
                <option value="">Kıyaslama Yok</option>
                {allExamNames
                  .filter(n => n !== selectedExamName)
                  .map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
              </select>
            </div>
          )}

          <PrintButton
            onClick={() => window.print()}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
          />
        </div>
      </div>

      {!selectedExamName || !currentStats ? (
        <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-500 text-xs font-medium">
          Şube analizi görüntülenecek kayıtlı deneme sınavı bulunamadı.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Official Branch Summary Table */}
          <div className="overflow-x-auto">
            <div className="min-w-[820px] border border-gray-300 print:border-2 print:border-gray-900 rounded-2xl print:rounded-none overflow-hidden bg-white text-gray-900">
              <div className="border-b border-gray-200 print:border-b-2 print:border-gray-900 bg-gray-50 py-2.5 px-4 text-center font-black text-base tracking-wide uppercase">
                {displayBranchTitle} ŞUBE KARNESİ
              </div>

              <div className="grid grid-cols-12 border-b border-gray-200 print:border-gray-900 text-center text-[11px] font-bold uppercase text-gray-500 bg-white">
                <div className="col-span-2 border-r border-gray-200 print:border-gray-900 py-1.5 px-2">İL</div>
                <div className="col-span-2 border-r border-gray-200 print:border-gray-900 py-1.5 px-2">İLÇE</div>
                <div className="col-span-4 border-r border-gray-200 print:border-gray-900 py-1.5 px-2">OKUL</div>
                <div className="col-span-4 py-1.5 px-2">SINAV</div>
              </div>
              <div className="grid grid-cols-12 border-b border-gray-300 print:border-b-2 print:border-gray-900 text-center text-xs font-black uppercase bg-gray-50/40">
                <div className="col-span-2 border-r border-gray-200 print:border-gray-900 py-2 px-2">{provinceName}</div>
                <div className="col-span-2 border-r border-gray-200 print:border-gray-900 py-2 px-2">{districtName}</div>
                <div className="col-span-4 border-r border-gray-200 print:border-gray-900 py-2 px-2">{schoolTitle}</div>
                <div className="col-span-4 py-2 px-2 truncate" title={selectedExamName}>{selectedExamName}</div>
              </div>

              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="border-b border-gray-200 print:border-gray-900 bg-white text-gray-500">
                    <th className="w-24 border-r border-gray-200 print:border-gray-900 py-2 px-2 font-bold">Şube</th>
                    {LGS_BRANCH_COLUMNS.map(col => (
                      <th key={col.key} className="border-r border-gray-200 print:border-gray-900 py-2 px-2 font-bold text-gray-800">
                        <div>{col.title}</div>
                        <div className="text-[10px] font-medium text-gray-400">Net</div>
                      </th>
                    ))}
                    <th className="border-r border-gray-200 print:border-gray-900 py-2 px-2 font-bold text-purple-900">
                      <div>Toplam</div>
                      <div className="text-[10px] font-medium text-purple-600">Net</div>
                    </th>
                    <th className="py-2 px-2 font-bold text-indigo-900">
                      <div>LGS</div>
                      <div className="text-[10px] font-medium text-indigo-600">Puan</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-bold text-sm">
                    <td className="border-r border-gray-200 print:border-gray-900 py-3 px-2 text-center leading-tight">
                      <div className="font-black text-xs">{displayBranchTitle}</div>
                      <div className="text-[11px] font-medium text-gray-500 tabular-nums">
                        {currentStats.studentCount} öğrenci
                      </div>
                    </td>
                    {LGS_BRANCH_COLUMNS.map(col => (
                      <td key={col.key} className="border-r border-gray-200 print:border-gray-900 py-3 px-2 font-bold tabular-nums">
                        {formatTrDecimal(currentStats.subjects[col.key], 2)}
                      </td>
                    ))}
                    <td className="border-r border-gray-200 print:border-gray-900 py-3 px-2 font-black text-purple-900 tabular-nums">
                      {formatTrDecimal(currentStats.totalNet, 2)}
                    </td>
                    <td className="py-3 px-2 font-black text-indigo-900 tabular-nums">
                      {formatTrDecimal(currentStats.score, 3)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Previous Exam Comparison Table */}
          {compareExamName && previousStats && (
            <div className="rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-4 bg-gray-50/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-gray-900 flex items-center gap-2">
                    <RefreshCw size={15} className="text-purple-600" />
                    Önceki Sınava Göre Şube Değişimi
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {selectedExamName} ile {compareExamName} arasındaki şube ortalama farkları
                  </p>
                </div>
                {(() => {
                  const netDiff = currentStats.totalNet - previousStats.totalNet;
                  const scoreDiff = currentStats.score - previousStats.score;
                  const isPositive = netDiff >= 0;
                  return (
                    <div
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border tabular-nums ${
                        isPositive
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      Net: {netDiff >= 0 ? '+' : ''}{formatTrDecimal(netDiff, 2)} · Puan:{' '}
                      {scoreDiff >= 0 ? '+' : ''}{formatTrDecimal(scoreDiff, 3)}
                    </div>
                  );
                })()}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs bg-white rounded-xl overflow-hidden border border-gray-200">
                  <thead className="bg-purple-700 text-white font-bold">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Sınav</th>
                      {LGS_BRANCH_COLUMNS.map(col => (
                        <th key={col.key} className="py-2.5 px-2">{col.title}</th>
                      ))}
                      <th className="py-2.5 px-3">Toplam Net</th>
                      <th className="py-2.5 px-3">LGS Puan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums">
                    <tr className="bg-gray-50/70 font-medium text-gray-600">
                      <td className="py-2.5 px-3 text-left font-bold text-gray-700">
                        Önceki: {compareExamName} ({previousStats.studentCount})
                      </td>
                      {LGS_BRANCH_COLUMNS.map(col => (
                        <td key={col.key} className="py-2.5 px-2">
                          {formatTrDecimal(previousStats.subjects[col.key], 2)}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 font-bold">{formatTrDecimal(previousStats.totalNet, 2)}</td>
                      <td className="py-2.5 px-3 font-bold">{formatTrDecimal(previousStats.score, 3)}</td>
                    </tr>
                    <tr className="font-bold text-gray-900 bg-white">
                      <td className="py-2.5 px-3 text-left text-purple-950">
                        Aktif: {selectedExamName} ({currentStats.studentCount})
                      </td>
                      {LGS_BRANCH_COLUMNS.map(col => (
                        <td key={col.key} className="py-2.5 px-2">
                          {formatTrDecimal(currentStats.subjects[col.key], 2)}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 font-black text-purple-900">
                        {formatTrDecimal(currentStats.totalNet, 2)}
                      </td>
                      <td className="py-2.5 px-3 font-black text-indigo-900">
                        {formatTrDecimal(currentStats.score, 3)}
                      </td>
                    </tr>
                    <tr className="font-bold bg-purple-50/40">
                      <td className="py-2.5 px-3 text-left text-purple-900">Fark</td>
                      {LGS_BRANCH_COLUMNS.map(col => {
                        const diff = (currentStats.subjects[col.key] || 0) - (previousStats.subjects[col.key] || 0);
                        return (
                          <td
                            key={col.key}
                            className={`py-2.5 px-2 ${diff >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}
                          >
                            {diff >= 0 ? '+' : ''}
                            {formatTrDecimal(diff, 2)}
                          </td>
                        );
                      })}
                      {(() => {
                        const totDiff = currentStats.totalNet - previousStats.totalNet;
                        const scrDiff = currentStats.score - previousStats.score;
                        return (
                          <>
                            <td className={`py-2.5 px-3 ${totDiff >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {totDiff >= 0 ? '+' : ''}{formatTrDecimal(totDiff, 2)}
                            </td>
                            <td className={`py-2.5 px-3 ${scrDiff >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {scrDiff >= 0 ? '+' : ''}{formatTrDecimal(scrDiff, 3)}
                            </td>
                          </>
                        );
                      })()}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Branch Ranked Student List with Previous-Exam Comparison Filters */}
          {currentStats.rows.length > 0 && (
            <div className="space-y-4">
              {/* Section Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-gray-900 uppercase tracking-wider flex items-center gap-2">
                    <span>
                      {displayBranchTitle} Öğrenci Sıralaması ve Gelişim Analizi ({filteredAndSortedRows.length}
                      {filteredAndSortedRows.length !== currentStats.rows.length ? ` / ${currentStats.rows.length}` : ''} Öğrenci)
                    </span>
                  </h4>
                  {hasComparisonActive && (
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      <strong>{compareExamName}</strong> sınavına göre <strong>{activeMetricMeta.label}</strong> değişimi baz alınıyor.
                    </p>
                  )}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetComparisonFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold transition-colors cursor-pointer self-start sm:self-center print:hidden"
                  >
                    <X size={13} />
                    <span>Filtreleri Temizle</span>
                  </button>
                )}
              </div>

              {/* Quick Highlight Summary Cards (Visible when previous exam comparison is active) */}
              {hasComparisonActive && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
                  {/* Yükseltenler */}
                  <button
                    type="button"
                    onClick={() => {
                      setChangeFilter(prev => (prev === 'up' ? 'all' : 'up'));
                      setSortMode('most_up');
                    }}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      changeFilter === 'up'
                        ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-500/20'
                        : 'bg-white border-gray-200 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-emerald-700">Yükseltenler</span>
                      <ArrowUpRight size={15} className="text-emerald-600" />
                    </div>
                    <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-xl font-black text-emerald-800">{comparisonHighlights.upCount}</span>
                      <span className="text-[11px] font-semibold text-gray-500">
                        / {comparisonHighlights.comparedCount} öğrenci
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-500 mt-0.5 truncate">
                      {activeMetricMeta.label} artıranlar
                    </div>
                  </button>

                  {/* Düşürenler */}
                  <button
                    type="button"
                    onClick={() => {
                      setChangeFilter(prev => (prev === 'down' ? 'all' : 'down'));
                      setSortMode('most_down');
                    }}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      changeFilter === 'down'
                        ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-500/20'
                        : 'bg-white border-gray-200 hover:border-rose-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-rose-700">Düşürenler</span>
                      <ArrowDownRight size={15} className="text-rose-600" />
                    </div>
                    <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-xl font-black text-rose-800">{comparisonHighlights.downCount}</span>
                      <span className="text-[11px] font-semibold text-gray-500">
                        / {comparisonHighlights.comparedCount} öğrenci
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-500 mt-0.5 truncate">
                      {activeMetricMeta.label} düşenler
                    </div>
                  </button>

                  {/* En Çok Yükselten */}
                  <button
                    type="button"
                    onClick={() => {
                      setChangeFilter('up');
                      setSortMode('most_up');
                    }}
                    className="text-left p-3.5 rounded-2xl border border-gray-200 bg-white hover:border-purple-300 transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-purple-700">En Çok Yükselten</span>
                      <Award size={15} className="text-purple-600" />
                    </div>
                    {comparisonHighlights.topRaiser ? (
                      <>
                        <div className="mt-1 font-black text-xs text-gray-900 truncate" title={comparisonHighlights.topRaiser.studentName}>
                          {comparisonHighlights.topRaiser.studentName}
                        </div>
                        <div className="text-xs font-black text-emerald-700 tabular-nums mt-0.5">
                          +{formatTrDecimal(comparisonHighlights.topRaiser.activeDiff ?? 0, activeMetricMeta.decimals)} {activeMetricMeta.unit}
                        </div>
                      </>
                    ) : (
                      <div className="mt-1.5 text-xs font-semibold text-gray-400">Yükseliş yok</div>
                    )}
                  </button>

                  {/* En Çok Düşüren */}
                  <button
                    type="button"
                    onClick={() => {
                      setChangeFilter('down');
                      setSortMode('most_down');
                    }}
                    className="text-left p-3.5 rounded-2xl border border-gray-200 bg-white hover:border-rose-300 transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-rose-700">En Çok Düşüren</span>
                      <AlertTriangle size={15} className="text-rose-500" />
                    </div>
                    {comparisonHighlights.topDropper ? (
                      <>
                        <div className="mt-1 font-black text-xs text-gray-900 truncate" title={comparisonHighlights.topDropper.studentName}>
                          {comparisonHighlights.topDropper.studentName}
                        </div>
                        <div className="text-xs font-black text-rose-700 tabular-nums mt-0.5">
                          {formatTrDecimal(comparisonHighlights.topDropper.activeDiff ?? 0, activeMetricMeta.decimals)} {activeMetricMeta.unit}
                        </div>
                      </>
                    ) : (
                      <div className="mt-1.5 text-xs font-semibold text-gray-400">Düşüş yok</div>
                    )}
                  </button>
                </div>
              )}

              {/* Filter & Sorting Toolbar */}
              <div className="bg-gray-50/80 border border-gray-200 rounded-2xl p-3.5 space-y-3 print:hidden">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Direction Segmented Filter */}
                  {hasComparisonActive && (
                    <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-gray-200">
                      {[
                        { id: 'all', label: `Tümü (${comparisonHighlights.totalCount})` },
                        { id: 'up', label: `Yükseltenler (${comparisonHighlights.upCount})` },
                        { id: 'down', label: `Düşürenler (${comparisonHighlights.downCount})` },
                        { id: 'same', label: `Sabit (${comparisonHighlights.sameCount})` },
                        ...(comparisonHighlights.noPrevCount > 0
                          ? [{ id: 'no_prev', label: `Önceki Yok (${comparisonHighlights.noPrevCount})` }]
                          : [])
                      ].map(opt => {
                        const isActive = changeFilter === opt.id;
                        const activeStyle =
                          opt.id === 'up'
                            ? 'bg-emerald-600 text-white'
                            : opt.id === 'down'
                            ? 'bg-rose-600 text-white'
                            : 'bg-purple-600 text-white';
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setChangeFilter(opt.id as typeof changeFilter)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              isActive ? `${activeStyle} shadow-2xs` : 'text-gray-600 hover:bg-gray-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Metric / Subject Selector */}
                  <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5">
                    <SlidersHorizontal size={13} className="text-purple-600 shrink-0" />
                    <span className="text-[11px] font-bold text-gray-500">Kriter:</span>
                    <select
                      value={metricScope}
                      onChange={e => handleChangeMetricScope(e.target.value)}
                      className="bg-transparent text-xs font-bold text-purple-950 outline-none cursor-pointer"
                    >
                      <option value="totalNet">Toplam Net</option>
                      <option value="score">LGS Puan</option>
                      <optgroup label="Derslere Göre Net Değişimi">
                        {LGS_BRANCH_COLUMNS.map(col => (
                          <option key={col.key} value={col.key}>{col.title}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  {/* Sort Order Selector */}
                  <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-bold text-gray-500">Sırala:</span>
                    <select
                      value={sortMode}
                      onChange={e => setSortMode(e.target.value as typeof sortMode)}
                      className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer"
                    >
                      <option value="rank">LGS Puan Sırası</option>
                      {hasComparisonActive && (
                        <>
                          <option value="most_up">En Çok Yükselten ({activeMetricMeta.label})</option>
                          <option value="most_down">En Çok Düşüren ({activeMetricMeta.label})</option>
                        </>
                      )}
                      <option value="current_desc">En Yüksek {activeMetricMeta.label}</option>
                    </select>
                  </div>

                  {/* Minimum Change Threshold */}
                  {hasComparisonActive && changeFilter !== 'same' && changeFilter !== 'no_prev' && (
                    <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5">
                      <span className="text-[11px] font-bold text-gray-500">Min. Fark:</span>
                      <select
                        value={minDeltaThreshold}
                        onChange={e => setMinDeltaThreshold(Number(e.target.value))}
                        className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer"
                      >
                        <option value={0}>Tümü</option>
                        {metricScope === 'score' ? (
                          <>
                            <option value={5}>±5+ Puan</option>
                            <option value={10}>±10+ Puan</option>
                            <option value={20}>±20+ Puan</option>
                            <option value={30}>±30+ Puan</option>
                          </>
                        ) : (
                          <>
                            <option value={1}>±1+ Net</option>
                            <option value={2}>±2+ Net</option>
                            <option value={3}>±3+ Net</option>
                            <option value={5}>±5+ Net</option>
                          </>
                        )}
                      </select>
                    </div>
                  )}
                </div>

                {/* Second Row: Student Search & Subject Delta Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200/70">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search size={13} className="text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={e => setStudentSearch(e.target.value)}
                      placeholder="Şube içinde öğrenci ara..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-medium text-gray-800 outline-none focus:border-purple-500"
                    />
                    {studentSearch && (
                      <button
                        type="button"
                        onClick={() => setStudentSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {hasComparisonActive && (
                    <label className="inline-flex items-center gap-2 text-[11px] font-bold text-gray-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showSubjectDeltas}
                        onChange={e => setShowSubjectDeltas(e.target.checked)}
                        className="rounded border-gray-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                      />
                      <span>Ders sütunlarında önceki sınava göre net farklarını göster</span>
                    </label>
                  )}
                </div>
              </div>

              {/* 220 Puan ve Altı Şube Düzeyi Uyarısı */}
              {(() => {
                const lowScoreCount = filteredAndSortedRows.filter(r => isLowScore220OrBelow(r.score)).length;
                if (lowScoreCount === 0) return null;
                return (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 border border-rose-200/80 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle size={16} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200">
                          {lowScoreThreshold} Puan ve Altı ({lowScoreCount} Öğrenci)
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-rose-950 leading-relaxed">
                        {lowScoreWarning}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Ranked & Filtered Student Table */}
              <div className="border border-gray-200 rounded-2xl overflow-x-auto bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      <th className="py-2.5 px-3 text-center w-12">#</th>
                      <th className="py-2.5 px-3">Öğrenci</th>
                      {LGS_BRANCH_COLUMNS.map(col => (
                        <th
                          key={col.key}
                          onClick={() => handleChangeMetricScope(col.key)}
                          title={`${col.title} dersine göre filtrele`}
                          className={`py-2.5 px-2 text-center cursor-pointer transition-colors hover:text-purple-800 ${
                            metricScope === col.key ? 'bg-purple-50 text-purple-900' : ''
                          }`}
                        >
                          {col.title}
                        </th>
                      ))}
                      <th
                        onClick={() => handleChangeMetricScope('totalNet')}
                        title="Toplam nete göre filtrele"
                        className={`py-2.5 px-3 text-right cursor-pointer transition-colors ${
                          metricScope === 'totalNet' ? 'bg-purple-50 text-purple-900' : 'text-purple-800'
                        }`}
                      >
                        Toplam Net
                      </th>
                      <th
                        onClick={() => handleChangeMetricScope('score')}
                        title="LGS puanına göre filtrele"
                        className={`py-2.5 px-3 text-right cursor-pointer transition-colors ${
                          metricScope === 'score' ? 'bg-indigo-50 text-indigo-900' : 'text-indigo-800'
                        }`}
                      >
                        Puan
                      </th>
                      {hasComparisonActive && (
                        <th className="py-2.5 px-3 text-right text-purple-900 whitespace-nowrap">
                          Değişim ({activeMetricMeta.label})
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums">
                    {filteredAndSortedRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={LGS_BRANCH_COLUMNS.length + (hasComparisonActive ? 5 : 4)}
                          className="py-10 px-4 text-center text-xs text-gray-500 font-medium"
                        >
                          Seçili filtre kriterlerine uyan öğrenci bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      filteredAndSortedRows.map((row, idx) => {
                        const isLowScore = isLowScore220OrBelow(row.score);
                        return (
                        <tr
                          key={`${row.studentName}_${row.originalRank}`}
                          className={
                            isLowScore
                              ? 'bg-rose-50/40 hover:bg-rose-50/70'
                              : 'even:bg-gray-50/40 hover:bg-purple-50/30'
                          }
                        >
                          <td className="py-2.5 px-3 text-center">
                            <div className="font-bold text-gray-600">{idx + 1}</div>
                            {sortMode !== 'rank' && (
                              <div className="text-[10px] font-medium text-gray-400" title="LGS puan sırası">
                                ({row.originalRank}.)
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-gray-900 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span>{row.studentName}</span>
                              {isLowScore && (
                                <span
                                  title={lowScoreWarning}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black"
                                >
                                  <AlertTriangle size={10} /> ≤{lowScoreThreshold}
                                </span>
                              )}
                            </div>
                          </td>
                          {LGS_BRANCH_COLUMNS.map(col => {
                            const sDiff = row.subjectDiffs[col.key];
                            const isSelectedCol = metricScope === col.key;
                            return (
                              <td
                                key={col.key}
                                className={`py-2.5 px-2 text-center ${
                                  isSelectedCol ? 'bg-purple-50/50 font-bold text-purple-950' : 'text-gray-700 font-medium'
                                }`}
                              >
                                <div>{formatTrDecimal(row.subjects[col.key], 2)}</div>
                                {hasComparisonActive && showSubjectDeltas && sDiff !== null && (
                                  <div
                                    className={`text-[10px] font-bold leading-tight mt-0.5 ${
                                      sDiff > 0.0005
                                        ? 'text-emerald-600'
                                        : sDiff < -0.0005
                                        ? 'text-rose-600'
                                        : 'text-gray-400'
                                    }`}
                                  >
                                    {sDiff > 0.0005 ? '+' : ''}
                                    {formatTrDecimal(sDiff, 2)}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                          <td className={`py-2.5 px-3 text-right ${metricScope === 'totalNet' ? 'bg-purple-50/50' : ''}`}>
                            <div className="font-black text-purple-900">{formatTrDecimal(row.totalNet, 2)}</div>
                            {hasComparisonActive && showSubjectDeltas && row.totalNetDiff !== null && (
                              <div
                                className={`text-[10px] font-bold leading-tight mt-0.5 ${
                                  row.totalNetDiff > 0.0005
                                    ? 'text-emerald-600'
                                    : row.totalNetDiff < -0.0005
                                    ? 'text-rose-600'
                                    : 'text-gray-400'
                                }`}
                              >
                                {row.totalNetDiff > 0.0005 ? '+' : ''}
                                {formatTrDecimal(row.totalNetDiff, 2)}
                              </div>
                            )}
                          </td>
                          <td className={`py-2.5 px-3 text-right ${metricScope === 'score' ? 'bg-indigo-50/50' : ''}`}>
                            <div
                              title={isLowScore ? lowScoreWarning : undefined}
                              className={`font-black ${isLowScore ? 'text-rose-700' : 'text-indigo-900'}`}
                            >
                              {formatTrDecimal(row.score, 3)}
                            </div>
                            {hasComparisonActive && showSubjectDeltas && row.scoreDiff !== null && (
                              <div
                                className={`text-[10px] font-bold leading-tight mt-0.5 ${
                                  row.scoreDiff > 0.0005
                                    ? 'text-emerald-600'
                                    : row.scoreDiff < -0.0005
                                    ? 'text-rose-600'
                                    : 'text-gray-400'
                                }`}
                              >
                                {row.scoreDiff > 0.0005 ? '+' : ''}
                                {formatTrDecimal(row.scoreDiff, 3)}
                              </div>
                            )}
                          </td>
                          {hasComparisonActive && (
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {row.activeDiff === null ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-gray-100 text-gray-500 text-[10px] font-bold">
                                  Önceki Yok
                                </span>
                              ) : Math.abs(row.activeDiff) <= 0.0005 ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 text-[11px] font-bold">
                                  0,00 {activeMetricMeta.unit}
                                </span>
                              ) : row.activeDiff > 0 ? (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-black">
                                  <ArrowUpRight size={12} />
                                  +{formatTrDecimal(row.activeDiff, activeMetricMeta.decimals)} {activeMetricMeta.unit}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-black">
                                  <ArrowDownRight size={12} />
                                  {formatTrDecimal(row.activeDiff, activeMetricMeta.decimals)} {activeMetricMeta.unit}
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
