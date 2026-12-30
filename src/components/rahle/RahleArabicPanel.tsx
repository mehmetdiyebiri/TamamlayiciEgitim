import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardList,
  FlipHorizontal2,
  GraduationCap,
  HelpCircle,
  Languages,
  Layers,
  Lightbulb,
  Link2,
  PenLine,
  Play,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import {
  ArabicEntryType,
  ArabicStudentProgressRecord,
  ArabicStudyEntry,
  ArabicStudyMode,
  ArabicStudyReport,
  ArabicStudySet,
} from '../../types/rahleArabic';
import { ARABIC_STUDY_MODE_META } from '../../data/rahleArabicPresets';
import {
  buildStudySetFromGrammarTopic,
  RAHLE_ARABIC_GRAMMAR_TOPICS,
} from '../../data/rahleArabicGrammarData';
import { buildMergedArabicPresets, RahleContentSettings } from '../../utils/rahleContentSettingsService';
import {
  createEmptyArabicProgress,
  deleteTeacherArabicSet,
  doesArabicSetApplyToStudent,
  findArabicStudentProgress,
  normalizeArabicKey,
  saveStudentArabicStudySession,
  saveTeacherArabicSet,
  subscribeSchoolArabicProgress,
  subscribeSchoolArabicSets,
  subscribeSingleStudentArabicProgress,
} from '../../utils/rahleArabicService';
import { ConfirmModal } from '../ui/Modals';
import { RahleAiAssistantModal } from './RahleAiAssistantModal';
import { RahleArabicGrammarTab } from './RahleArabicGrammarTab';
import { RahleArabicStudyEngine } from './RahleArabicStudyEngine';

interface RahleArabicPanelProps {
  schoolId: string;
  isStudent: boolean;
  studentId?: string;
  studentName: string;
  className: string;
  teacherName?: string;
  classes: Record<string, string[]>;
  selectedClass: string | null;
  selectedStudent: string | null;
  onSelectStudent?: (student: string) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  aiEnabled?: boolean;
  rahleContentSettings?: Partial<RahleContentSettings> | null;
}

const STUDY_MODE_BUTTONS: {
  mode: ArabicStudyMode;
  label: string;
  icon: React.ReactNode;
}[] = [
  { mode: 'eslestirme', label: 'Eşleştirme', icon: <Link2 size={13} /> },
  { mode: 'bosluk', label: 'Boşluk Doldurma', icon: <PenLine size={13} /> },
  { mode: 'coktan_secmeli', label: 'Çoktan Seçmeli', icon: <HelpCircle size={13} /> },
  { mode: 'flashcard', label: 'Hafıza Kartı', icon: <FlipHorizontal2 size={13} /> },
  { mode: 'akilli_tekrar', label: 'Akıllı Tekrar', icon: <Brain size={13} /> },
];

const ReportAnalysisCard: React.FC<{
  report: ArabicStudyReport;
  onAskAi?: (word: { arabic: string; turkish?: string }) => void;
}> = ({ report, onAskAi }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h5 className="text-sm font-bold text-slate-900 truncate">{report.setTitle}</h5>
            <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
              {ARABIC_STUDY_MODE_META[report.mode]?.shortLabel || report.mode}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {report.completedAt
              ? new Date(report.completedAt).toLocaleString('tr-TR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : ''}
          </div>
        </div>
        <span
          className={`px-3 py-1 rounded-xl text-xs font-bold tabular-nums self-start sm:self-center ${
            report.successPercent >= 80
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : report.successPercent >= 55
              ? 'bg-amber-50 text-amber-800 border border-amber-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          Başarı: %{report.successPercent}
        </span>
      </div>

      {/* Exact 4 Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="text-[10px] font-semibold text-slate-500 uppercase">Toplam Kelime</div>
          <div className="text-base font-bold text-slate-900 tabular-nums mt-0.5">{report.totalWords}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
          <div className="text-[10px] font-semibold text-emerald-700 uppercase">Doğru</div>
          <div className="text-base font-bold text-emerald-700 tabular-nums mt-0.5">{report.correctCount}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200/70">
          <div className="text-[10px] font-semibold text-rose-700 uppercase">Yanlış</div>
          <div className="text-base font-bold text-rose-700 tabular-nums mt-0.5">{report.wrongCount}</div>
        </div>
        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
          <div className="text-[10px] font-semibold text-amber-800 uppercase">Başarı</div>
          <div className="text-base font-bold text-amber-700 tabular-nums mt-0.5">%{report.successPercent}</div>
        </div>
      </div>

      {/* Most Confused */}
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
          En Çok Karıştırılanlar
        </div>
        {report.mostConfused && report.mostConfused.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {report.mostConfused.map((w, idx) => (
              <React.Fragment key={`${w.arabic}-${idx}`}>
                {onAskAi ? (
                  <button
                    type="button"
                    onClick={() => onAskAi({ arabic: w.arabic, turkish: w.turkish })}
                    className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:border-amber-400 hover:bg-amber-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span dir="rtl" lang="ar" className="font-arabic text-lg font-bold text-slate-900">
                      {w.arabic}
                    </span>
                    <span className="text-[11px] text-slate-600">{w.turkish.split(',')[0]}</span>
                    <Sparkles size={11} className="text-amber-600" />
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 inline-flex items-center gap-1.5">
                    <span dir="rtl" lang="ar" className="font-arabic text-lg font-bold text-slate-900">
                      {w.arabic}
                    </span>
                    <span className="text-[11px] text-slate-600">{w.turkish.split(',')[0]}</span>
                  </span>
                )}
                {idx < report.mostConfused.length - 1 && (
                  <span className="text-slate-400 font-bold text-xs">-</span>
                )}
              </React.Fragment>
            ))}
          </div>
        ) : (
          <p className="text-xs text-emerald-700 font-medium">Karıştırılan kelime yok.</p>
        )}
      </div>

      {/* Recommendation */}
      <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-2.5">
        <Lightbulb size={16} className="text-amber-600 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
          <span className="font-bold">Öneri: </span>
          {report.recommendation}
        </p>
      </div>
    </div>
  );
};

export const RahleArabicPanel: React.FC<RahleArabicPanelProps> = ({
  schoolId,
  isStudent,
  studentId,
  studentName,
  className,
  teacherName = 'Hoca',
  classes,
  selectedClass,
  selectedStudent,
  onSelectStudent,
  showToast,
  aiEnabled = true,
  rahleContentSettings,
}) => {
  const safeSchoolId = schoolId || 'default';
  const presetSets = useMemo(
    () => buildMergedArabicPresets(rahleContentSettings?.arabicPresets),
    [rahleContentSettings?.arabicPresets]
  );

  // Shared Firestore state
  const [teacherSets, setTeacherSets] = useState<ArabicStudySet[]>([]);
  const [allStudentProgress, setAllStudentProgress] = useState<
    Record<string, ArabicStudentProgressRecord>
  >({});
  const [studentRecord, setStudentRecord] = useState<ArabicStudentProgressRecord>(() =>
    createEmptyArabicProgress(studentName, className, studentId)
  );

  useEffect(() => {
    const unsubSets = subscribeSchoolArabicSets(safeSchoolId, setTeacherSets);
    return () => unsubSets();
  }, [safeSchoolId]);

  useEffect(() => {
    if (isStudent) {
      const unsubStu = subscribeSingleStudentArabicProgress(
        safeSchoolId,
        studentName,
        className,
        studentId,
        setStudentRecord
      );
      return () => unsubStu();
    } else {
      const unsubAll = subscribeSchoolArabicProgress(safeSchoolId, setAllStudentProgress);
      return () => unsubAll();
    }
  }, [safeSchoolId, isStudent, studentName, className, studentId]);

  // ===========================================================================
  // STUDENT STATE
  // ===========================================================================
  const [studentSubTab, setStudentSubTab] = useState<'lists' | 'grammar' | 'smart' | 'reports'>('lists');
  const [presetLevelFilter, setPresetLevelFilter] = useState<'all' | 'temel' | 'orta' | 'ileri' | 'gunluk'>('all');
  const [presetSearch, setPresetSearch] = useState('');
  const [activeStudy, setActiveStudy] = useState<{
    set: ArabicStudySet;
    mode: ArabicStudyMode;
  } | null>(null);

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalTab, setAiModalTab] = useState<'analyze' | 'personal_pack'>('analyze');
  const [aiInitialWord, setAiInitialWord] = useState<{
    arabic: string;
    turkish?: string;
    contextSentence?: string;
  } | null>(null);

  const assignedTeacherSets = useMemo(() => {
    return teacherSets.filter((set) => doesArabicSetApplyToStudent(set, studentName, className));
  }, [teacherSets, studentName, className]);

  const allStudentAvailableEntries = useMemo<ArabicStudyEntry[]>(() => {
    const seen = new Set<string>();
    const list: ArabicStudyEntry[] = [];
    const sources = [
      ...assignedTeacherSets,
      ...(studentRecord.personalPacks || []),
      ...presetSets,
    ];
    sources.forEach((set) => {
      (set.items || []).forEach((it) => {
        const key = normalizeArabicKey(it.arabic) || it.id;
        if (!seen.has(key)) {
          seen.add(key);
          list.push(it);
        }
      });
    });
    return list;
  }, [assignedTeacherSets, studentRecord.personalPacks, presetSets]);

  const studentStruggledWords = useMemo(() => {
    return Object.values(studentRecord.wordStats || {})
      .filter((w) => (Number(w.wrongCount) || 0) > 0)
      .sort((a, b) => (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0));
  }, [studentRecord.wordStats]);

  const totalQuran500Words = useMemo(() => {
    return presetSets
      .filter((s) => s.packCategory === 'kuran500')
      .reduce((acc, s) => acc + (s.items?.length || 0), 0);
  }, [presetSets]);

  const filteredPresetSets = useMemo(() => {
    const q = presetSearch.trim().toLocaleLowerCase('tr-TR');
    const qNormAr = normalizeArabicKey(presetSearch.trim());
    return presetSets.filter((set) => {
      if (presetLevelFilter === 'gunluk') {
        if (set.packCategory !== 'gunluk') return false;
      } else if (presetLevelFilter !== 'all') {
        if (set.packCategory === 'gunluk' || set.level !== presetLevelFilter) return false;
      }
      if (!q) return true;
      if (
        set.title.toLocaleLowerCase('tr-TR').includes(q) ||
        (set.description || '').toLocaleLowerCase('tr-TR').includes(q)
      ) {
        return true;
      }
      return (set.items || []).some((it) => {
        const matchTr = it.turkish.toLocaleLowerCase('tr-TR').includes(q);
        const matchTrans = (it.transliteration || '').toLocaleLowerCase('tr-TR').includes(q);
        const matchRoot = (it.root || '').includes(presetSearch.trim());
        const matchAr = qNormAr.length > 0 && normalizeArabicKey(it.arabic).includes(qNormAr);
        return matchTr || matchTrans || matchRoot || matchAr;
      });
    });
  }, [presetSets, presetLevelFilter, presetSearch]);

  const matchingPresetWords = useMemo(() => {
    const q = presetSearch.trim().toLocaleLowerCase('tr-TR');
    const qNormAr = normalizeArabicKey(presetSearch.trim());
    if (q.length < 2 && qNormAr.length < 2) return [];
    const hits: { entry: ArabicStudyEntry; set: ArabicStudySet }[] = [];
    for (const set of presetSets) {
      for (const it of set.items || []) {
        const matchTr = q.length >= 2 && it.turkish.toLocaleLowerCase('tr-TR').includes(q);
        const matchTrans = q.length >= 2 && (it.transliteration || '').toLocaleLowerCase('tr-TR').includes(q);
        const matchRoot = (it.root || '').includes(presetSearch.trim());
        const matchAr = qNormAr.length >= 2 && normalizeArabicKey(it.arabic).includes(qNormAr);
        if (matchTr || matchTrans || matchRoot || matchAr) {
          hits.push({ entry: it, set });
          if (hits.length >= 12) return hits;
        }
      }
    }
    return hits;
  }, [presetSets, presetSearch]);

  const openAiForWord = (word: { arabic: string; turkish?: string; contextSentence?: string }) => {
    if (!aiEnabled) {
      showToast?.('Bu kurumda Rahle AI özellikleri yönetici tarafından kapatılmıştır.', 'info');
      return;
    }
    setAiInitialWord(word);
    setAiModalTab('analyze');
    setAiModalOpen(true);
  };

  const openAiPersonalPack = () => {
    if (!aiEnabled) {
      showToast?.('Bu kurumda Rahle AI özellikleri yönetici tarafından kapatılmıştır.', 'info');
      return;
    }
    setAiInitialWord(null);
    setAiModalTab('personal_pack');
    setAiModalOpen(true);
  };

  const handleCompleteStudentSession = async (
    report: ArabicStudyReport,
    wordOutcomes: { entry: ArabicStudyEntry; correctDelta: number; wrongDelta: number }[]
  ) => {
    try {
      const updated = await saveStudentArabicStudySession(
        safeSchoolId,
        studentRecord,
        report,
        wordOutcomes
      );
      setStudentRecord(updated);
      showToast?.('Çalışma sonuç raporun kaydedildi.', 'success');
    } catch (err) {
      console.error('[RahleArabic] Failed saving session:', err);
      showToast?.('Rapor kaydedilirken bir sorun oluştu.', 'error');
    }
  };

  const launchSmartReviewFromMistakes = () => {
    if (studentStruggledWords.length === 0) {
      showToast?.('Henüz tekrar gerektiren hatalı kelimen yok!', 'info');
      return;
    }
    const items: ArabicStudyEntry[] = studentStruggledWords.slice(0, 15).map((w, idx) => {
      const existing = allStudentAvailableEntries.find(
        (e) => normalizeArabicKey(e.arabic) === normalizeArabicKey(w.arabic)
      );
      return (
        existing || {
          id: `smart-${idx}-${w.entryId}`,
          entryType: 'kelime',
          arabic: w.arabic,
          turkish: w.turkish,
        }
      );
    });
    const dynamicSet: ArabicStudySet = {
      id: 'smart-review-dynamic',
      title: 'Akıllı Tekrar — En Çok Karıştırdığım Kelimeler',
      description: 'Önceki çalışmalarında zorlandığın kelimelerden oluşturuldu.',
      targetType: 'student',
      targetClasses: [],
      targetStudent: studentName,
      items,
      createdBy: 'Akıllı Tekrar',
      createdAt: new Date().toISOString(),
    };
    setActiveStudy({ set: dynamicSet, mode: 'akilli_tekrar' });
  };

  // ===========================================================================
  // TEACHER STATE
  // ===========================================================================
  const [teacherSubTab, setTeacherSubTab] = useState<'assign' | 'grammar' | 'reports'>('assign');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [targetType, setTargetType] = useState<'all' | 'class' | 'student'>('all');
  const [targetClasses, setTargetClasses] = useState<string[]>([]);
  const [targetStudent, setTargetStudent] = useState('');
  const [draftItems, setDraftItems] = useState<ArabicStudyEntry[]>([]);

  // Single item form
  const [entryType, setEntryType] = useState<ArabicEntryType>('kelime');
  const [entryArabic, setEntryArabic] = useState('');
  const [entryTurkish, setEntryTurkish] = useState('');
  const [entryTranslit, setEntryTranslit] = useState('');
  const [entryRoot, setEntryRoot] = useState('');
  const [entryExampleAr, setEntryExampleAr] = useState('');
  const [entryExampleTr, setEntryExampleTr] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [savingSet, setSavingSet] = useState(false);
  const [setToDelete, setSetToDelete] = useState<ArabicStudySet | null>(null);

  // Teacher report filter
  const [reportClassFilter, setReportClassFilter] = useState<string>('ALL');
  const [reportSearch, setReportSearch] = useState('');
  const [inspectedStudentName, setInspectedStudentName] = useState<string | null>(
    selectedStudent || null
  );

  useEffect(() => {
    if (selectedStudent) setInspectedStudentName(selectedStudent);
  }, [selectedStudent]);

  const classNamesList = useMemo(() => {
    return Object.keys(classes || {}).filter((c) => c !== 'Hafızlık Havuzu');
  }, [classes]);

  const allStudentsRoster = useMemo(() => {
    const seen = new Set<string>();
    const list: { name: string; className: string }[] = [];
    const ordered = [
      ...Object.entries(classes || {}).filter(([c]) => c !== 'Hafızlık Havuzu'),
      ...Object.entries(classes || {}).filter(([c]) => c === 'Hafızlık Havuzu'),
    ];
    ordered.forEach(([cls, stus]) => {
      (stus || []).forEach((s) => {
        if (!seen.has(s)) {
          seen.add(s);
          list.push({ name: s, className: cls });
        }
      });
    });
    // Also include any student in progressMap not in current roster
    Object.values(allStudentProgress).forEach((rec) => {
      if (rec?.studentName && !seen.has(rec.studentName)) {
        seen.add(rec.studentName);
        list.push({ name: rec.studentName, className: rec.className || 'Hafızlık Havuzu' });
      }
    });
    return list;
  }, [classes, allStudentProgress]);

  const handleLoadPresetToDraft = (presetId: string) => {
    if (presetId.startsWith('grammar:')) {
      const topicId = presetId.replace('grammar:', '');
      const topic = RAHLE_ARABIC_GRAMMAR_TOPICS.find((t) => t.id === topicId);
      if (!topic) return;
      const built = buildStudySetFromGrammarTopic(topic, { createdBy: teacherName });
      setDraftTitle(built.title);
      setDraftDescription(built.description || '');
      setDraftItems(
        built.items.map((it, idx) => ({
          ...it,
          id: `draft-${Date.now()}-${idx}`,
        }))
      );
      showToast?.(`"${topic.title}" kural listesi düzenlemeye yüklendi.`, 'info');
      return;
    }

    const found = presetSets.find((p) => p.id === presetId);
    if (!found) return;
    setDraftTitle(found.title);
    setDraftDescription(found.description || '');
    setDraftItems(
      found.items.map((it, idx) => ({
        ...it,
        id: `draft-${Date.now()}-${idx}`,
      }))
    );
    showToast?.(`"${found.title}" listesi düzenlemeye yüklendi (${found.items.length} kelime).`, 'info');
  };

  const handleAddSingleItem = () => {
    if (!entryArabic.trim() || !entryTurkish.trim()) {
      showToast?.('Arapça ifade ve Türkçe anlam alanlarını doldurun.', 'warning');
      return;
    }
    const newItem: ArabicStudyEntry = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entryType,
      arabic: entryArabic.trim(),
      turkish: entryTurkish.trim(),
      ...(entryTranslit.trim() ? { transliteration: entryTranslit.trim() } : {}),
      ...(entryRoot.trim() ? { root: entryRoot.trim() } : {}),
      ...(entryExampleAr.trim() ? { exampleArabic: entryExampleAr.trim() } : {}),
      ...(entryExampleTr.trim() ? { exampleTurkish: entryExampleTr.trim() } : {}),
    };
    setDraftItems((prev) => [...prev, newItem]);
    setEntryArabic('');
    setEntryTurkish('');
    setEntryTranslit('');
    setEntryRoot('');
    setEntryExampleAr('');
    setEntryExampleTr('');
  };

  const handleParseBulkText = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: ArabicStudyEntry[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split(/\s*[-:=–—|]\s*/);
      if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
        const ar = parts[0].trim();
        const tr = parts.slice(1).join(' - ').trim();
        parsed.push({
          id: `bulk-${Date.now()}-${idx}`,
          entryType: ar.split(/\s+/).length >= 3 ? 'cumle' : 'kelime',
          arabic: ar,
          turkish: tr,
        });
      }
    });
    if (parsed.length === 0) {
      showToast?.('Her satıra "Arapça - Türkçe" biçiminde yazın (ör. عِلْم - İlim).', 'warning');
      return;
    }
    setDraftItems((prev) => [...prev, ...parsed]);
    setBulkText('');
    setShowBulkPaste(false);
    showToast?.(`${parsed.length} öğe listeye eklendi.`, 'success');
  };

  const handlePublishTeacherSet = async () => {
    if (!draftTitle.trim()) {
      showToast?.('Lütfen çalışma başlığı girin.', 'warning');
      return;
    }
    if (draftItems.length < 2) {
      showToast?.('En az 2 Arapça kelime veya cümle eklemelisiniz.', 'warning');
      return;
    }
    if (targetType === 'class' && targetClasses.length === 0) {
      showToast?.('Lütfen en az bir sınıf seçin.', 'warning');
      return;
    }
    if (targetType === 'student' && !targetStudent) {
      showToast?.('Lütfen hedef öğrenciyi seçin.', 'warning');
      return;
    }

    setSavingSet(true);
    try {
      const newSet: ArabicStudySet = {
        id: `ar-set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: draftTitle.trim(),
        description: draftDescription.trim() || undefined,
        targetType,
        targetClasses: targetType === 'class' ? targetClasses : [],
        targetStudent: targetType === 'student' ? targetStudent : undefined,
        items: draftItems,
        createdBy: teacherName || 'Hoca',
        createdAt: new Date().toISOString(),
      };
      await saveTeacherArabicSet(safeSchoolId, newSet);
      setDraftTitle('');
      setDraftDescription('');
      setDraftItems([]);
      showToast?.('Arapça çalışma listesi öğrencilere gönderildi!', 'success');
    } catch (err) {
      console.error('[RahleArabic] Publish set error:', err);
      showToast?.('Çalışma gönderilirken bir hata oluştu.', 'error');
    } finally {
      setSavingSet(false);
    }
  };

  const teacherStudentRows = useMemo(() => {
    return allStudentsRoster
      .map((stu) => {
        const rec = findArabicStudentProgress(allStudentProgress, stu.name);
        const topConfused = Object.values(rec?.wordStats || {})
          .filter((w) => (Number(w.wrongCount) || 0) > 0)
          .sort((a, b) => (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0))
          .slice(0, 3);
        const latestReport = rec?.reports?.[0] || null;
        return {
          name: stu.name,
          className: stu.className,
          record: rec,
          totalSessions: rec?.totalSessions || 0,
          bestSuccessPercent: rec?.bestSuccessPercent || 0,
          topConfused,
          latestReport,
        };
      })
      .filter((row) => {
        const matchCls =
          reportClassFilter === 'ALL' ||
          row.className === reportClassFilter ||
          (classes[reportClassFilter] || []).includes(row.name);
        const matchSearch =
          !reportSearch.trim() ||
          row.name.toLocaleLowerCase('tr-TR').includes(reportSearch.trim().toLocaleLowerCase('tr-TR'));
        return matchCls && matchSearch;
      })
      .sort((a, b) => b.totalSessions - a.totalSessions || a.name.localeCompare(b.name, 'tr'));
  }, [allStudentsRoster, allStudentProgress, reportClassFilter, reportSearch, classes]);

  const teacherReportKpis = useMemo(() => {
    const activeStudents = teacherStudentRows.filter((r) => r.totalSessions > 0);
    const totalSessions = activeStudents.reduce((acc, r) => acc + r.totalSessions, 0);
    const allReports = activeStudents.flatMap((r) => r.record?.reports || []);
    const avgSuccess =
      allReports.length > 0
        ? Math.round(allReports.reduce((acc, rep) => acc + (rep.successPercent || 0), 0) / allReports.length)
        : 0;
    return {
      sentSetsCount: teacherSets.length,
      participatingStudents: activeStudents.length,
      totalSessions,
      avgSuccess,
    };
  }, [teacherStudentRows, teacherSets.length]);

  const inspectedStudentRow = useMemo(() => {
    if (!inspectedStudentName) return null;
    return teacherStudentRows.find((r) => r.name === inspectedStudentName) || null;
  }, [teacherStudentRows, inspectedStudentName]);

  // ===========================================================================
  // RENDER: STUDENT VIEW
  // ===========================================================================
  if (isStudent) {
    return (
      <div className="space-y-5 animate-in fade-in duration-300">
        {activeStudy ? (
          <RahleArabicStudyEngine
            studySet={activeStudy.set}
            initialMode={activeStudy.mode}
            studentRecord={studentRecord}
            onCompleteSession={handleCompleteStudentSession}
            onAskAi={openAiForWord}
            onOpenPersonalPackGenerator={openAiPersonalPack}
            onExit={() => setActiveStudy(null)}
          />
        ) : (
          <>
            {/* Student Header Banner */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
                  <Languages size={14} className="text-amber-700" />
                  <span>RAHLE • ARAPÇA KELİME, CÜMLE &amp; RAHLE AI</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Arapça Kelime ve Cümle Çalışma Merkezi
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
                  Her çalışma listesi otomatik olarak 5 etkileşimli etkinliğe dönüşür. İstediğin Arapça
                  kelimeye tıklayarak <strong className="text-amber-800">Rahle AI</strong> ile kök, Kur&apos;an
                  ayet örnekleri ve kişisel çalışma paketi oluşturabilirsin.
                </p>
              </div>

              {aiEnabled ? (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAiInitialWord(null);
                      setAiModalTab('analyze');
                      setAiModalOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <Sparkles size={16} />
                    <span>Rahle AI Asistanı</span>
                  </button>
                  <button
                    type="button"
                    onClick={openAiPersonalPack}
                    className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Wand2 size={15} />
                    <span>Kişisel Paket Oluştur</span>
                  </button>
                </div>
              ) : (
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600 shrink-0">
                  Bu kurumda Rahle AI özellikleri kapalıdır.
                </div>
              )}
            </div>

            {/* Student KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tamamlanan Oturum
                </div>
                <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                  {studentRecord.totalSessions || 0}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  En İyi Başarı
                </div>
                <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
                  %{studentRecord.bestSuccessPercent || 0}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tekrar Gerektiren
                </div>
                <div className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
                  {studentStruggledWords.length}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Kişisel AI Paketim
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
                  {(studentRecord.personalPacks || []).length}
                </div>
              </div>
            </div>

            {/* Student Sub-tab Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-1.5 inline-flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setStudentSubTab('lists')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  studentSubTab === 'lists'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <BookOpen size={15} />
                <span>Çalışma Listelerim</span>
              </button>
              <button
                type="button"
                onClick={() => setStudentSubTab('grammar')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  studentSubTab === 'grammar'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <GraduationCap size={15} />
                <span>Arapça Kurallar (Temel &amp; İleri)</span>
              </button>
              <button
                type="button"
                onClick={() => setStudentSubTab('smart')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  studentSubTab === 'smart'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Brain size={15} />
                <span>Akıllı Tekrar &amp; Karıştırılanlar</span>
                {studentStruggledWords.length > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                      studentSubTab === 'smart'
                        ? 'bg-amber-700 text-white'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {studentStruggledWords.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setStudentSubTab('reports')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  studentSubTab === 'reports'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <BarChart3 size={15} />
                <span>Sonuç Raporlarım ({(studentRecord.reports || []).length})</span>
              </button>
            </div>

            {/* STUDENT SUB-TAB 1: STUDY LISTS */}
            {studentSubTab === 'lists' && (
              <div className="space-y-6">
                {/* 1. Teacher Assigned Sets */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-amber-800 flex items-center gap-2">
                      <ClipboardList size={15} />
                      <span>Hocamın Gönderdiği Çalışmalar ({assignedTeacherSets.length})</span>
                    </h3>
                  </div>

                  {assignedTeacherSets.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs sm:text-sm text-slate-500">
                      Hocan tarafından sana veya sınıfına atanmış özel bir Arapça listesi henüz yok.
                      Aşağıdaki hazır Kur&apos;an ve Arapça listeleriyle hemen çalışmaya başlayabilirsin.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {assignedTeacherSets.map((set) => (
                        <StudentStudySetCard
                          key={set.id}
                          set={set}
                          badgeLabel="Hoca Ödevi"
                          badgeClass="bg-amber-100 text-amber-900 border-amber-200"
                          onLaunch={(mode) => setActiveStudy({ set, mode })}
                          onClickWord={openAiForWord}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* 2. Personal AI Packs */}
                {(studentRecord.personalPacks || []).length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-2">
                      <Wand2 size={15} />
                      <span>Rahle AI Kişisel Paketlerim ({studentRecord.personalPacks.length})</span>
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {studentRecord.personalPacks.map((pack) => (
                        <StudentStudySetCard
                          key={pack.id}
                          set={pack}
                          badgeLabel="Rahle AI Paketi"
                          badgeClass="bg-emerald-50 text-emerald-800 border-emerald-200"
                          onLaunch={(mode) => setActiveStudy({ set: pack, mode })}
                          onClickWord={openAiForWord}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* 3. Built-in Preset Lists (Kur'an'ın En Sık 500 Kelimesi + Günlük Cümleler) */}
                <section className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                          <Layers size={15} className="text-amber-600" />
                          <span>
                            Kur&apos;an&apos;ın En Sık {totalQuran500Words || 500} Kelimesi &amp; Hazır Paketler ({filteredPresetSets.length})
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Harekeli Arapça, Türkçe anlam, kök ve Kur&apos;an&apos;da geçiş sıklığıyla 10 tematik paket — tüm 5 modda çalışabilirsin.
                        </p>
                      </div>
                      <div className="relative w-full lg:w-72">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={presetSearch}
                          onChange={(e) => setPresetSearch(e.target.value)}
                          placeholder="500 kelimede ara (Arapça, Türkçe, kök)..."
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs font-medium"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'all' as const, label: `Tümü (${presetSets.length})` },
                        { id: 'temel' as const, label: 'Temel Paketler' },
                        { id: 'orta' as const, label: 'Orta Paketler' },
                        { id: 'ileri' as const, label: 'İleri Paketler' },
                        { id: 'gunluk' as const, label: 'Günlük Cümleler' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setPresetLevelFilter(f.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            presetLevelFilter === f.id
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-900 border border-slate-200/80'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {matchingPresetWords.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                          Eşleşen Kelimeler ({matchingPresetWords.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {matchingPresetWords.map(({ entry, set }) => (
                            <button
                              key={`${set.id}-${entry.id}`}
                              type="button"
                              onClick={() =>
                                openAiForWord({
                                  arabic: entry.arabic,
                                  turkish: entry.turkish,
                                  contextSentence: entry.exampleArabic,
                                })
                              }
                              className="px-3 py-1.5 rounded-xl bg-amber-50/80 hover:bg-amber-100 border border-amber-200 text-left inline-flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <span dir="rtl" lang="ar" className="font-arabic text-lg font-bold text-slate-900">
                                {entry.arabic}
                              </span>
                              <span className="text-xs font-semibold text-slate-700">{entry.turkish}</span>
                              {entry.frequency && entry.frequency > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-amber-200 text-amber-800 tabular-nums">
                                  {entry.frequency}×
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {filteredPresetSets.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs sm:text-sm text-slate-500">
                      Arama kriterine uygun hazır kelime paketi bulunamadı.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {filteredPresetSets.map((set) => (
                        <StudentStudySetCard
                          key={set.id}
                          set={set}
                          badgeLabel={
                            set.packCategory === 'kuran500'
                              ? "Kur'an 500"
                              : set.packCategory === 'gunluk'
                              ? 'Günlük İfade'
                              : 'Hazır Liste'
                          }
                          badgeClass={
                            set.packCategory === 'kuran500'
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }
                          onLaunch={(mode) => setActiveStudy({ set, mode })}
                          onClickWord={openAiForWord}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* STUDENT SUB-TAB: ARAPCA KURALLAR (TEMEL & ILERI) */}
            {studentSubTab === 'grammar' && (
              <RahleArabicGrammarTab
                isStudent={true}
                onLaunchGrammarSet={(set, mode) => setActiveStudy({ set, mode })}
                onAskAi={openAiForWord}
                aiEnabled={aiEnabled}
              />
            )}

            {/* STUDENT SUB-TAB 2: SMART REVIEW & STRUGGLED WORDS */}
            {studentSubTab === 'smart' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Akıllı Tekrar Önerisi &amp; Zorlandığın Kelimeler
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Yanlış yaptığın kelimeler burada birikir. Tek tıkla akıllı tekrar başlatabilir veya
                      Rahle AI ile kişisel çalışma paketi oluşturabilirsin.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={studentStruggledWords.length === 0}
                      onClick={launchSmartReviewFromMistakes}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Play size={14} />
                      <span>Akıllı Tekrar Başlat</span>
                    </button>
                    <button
                      type="button"
                      onClick={openAiPersonalPack}
                      className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wand2 size={14} />
                      <span>AI Kişisel Paket</span>
                    </button>
                  </div>
                </div>

                {studentStruggledWords.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 text-center space-y-2">
                    <CheckCircle2 size={28} className="text-emerald-600 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-900">Harika gidiyorsun!</h4>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Şu an tekrar gerektiren hatalı kelimen bulunmuyor. Çalışma listelerinden yeni etkinlikler
                      çözdükçe karıştırdığın kelimeler burada otomatik olarak önceliklendirilir.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {studentStruggledWords.map((w) => (
                      <div
                        key={w.entryId + w.arabic}
                        className="p-4 rounded-xl border border-rose-200/80 bg-rose-50/30 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-2xl font-bold text-slate-900 leading-normal"
                          >
                            {w.arabic}
                          </div>
                          <div className="text-xs font-semibold text-slate-700 truncate">{w.turkish}</div>
                          <div className="flex items-center gap-2 mt-1.5 text-[11px] tabular-nums">
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                              {w.wrongCount} yanlış
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                              {w.correctCount} doğru
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openAiForWord({ arabic: w.arabic, turkish: w.turkish })}
                          className="px-3 py-2 rounded-xl bg-white border border-amber-200 text-amber-800 hover:bg-amber-50 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Sparkles size={13} />
                          <span>Rahle AI</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STUDENT SUB-TAB 3: REPORTS */}
            {studentSubTab === 'reports' && (
              <div className="space-y-4">
                {(studentRecord.reports || []).length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                    <Award size={28} className="text-amber-500 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-800">Henüz çalışma raporun oluşmadı</h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Herhangi bir Arapça listesini 5 moddan biriyle tamamladığında sonuç analizin, en çok
                      karıştırdığın kelimeler ve sana özel öneriler burada görünecek.
                    </p>
                  </div>
                ) : (
                  studentRecord.reports.map((rep) => (
                    <ReportAnalysisCard key={rep.id} report={rep} onAskAi={openAiForWord} />
                  ))
                )}
              </div>
            )}
          </>
        )}

        {/* RAHLE AI ASSISTANT MODAL */}
        {aiEnabled && (
          <RahleAiAssistantModal
            isOpen={aiModalOpen}
            onClose={() => setAiModalOpen(false)}
            initialTab={aiModalTab}
            initialWord={aiInitialWord}
            availableEntries={allStudentAvailableEntries}
            studentRecord={studentRecord}
            schoolId={safeSchoolId}
            onPackCreated={(pack, updated) => {
              setStudentRecord(updated);
              showToast?.(`"${pack.title}" kişisel çalışma paketin kaydedildi!`, 'success');
            }}
            onLaunchPersonalPack={(pack) => {
              setActiveStudy({ set: pack, mode: 'flashcard' });
            }}
          />
        )}
      </div>
    );
  }

  // ===========================================================================
  // RENDER: TEACHER / ADMIN VIEW
  // ===========================================================================
  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Teacher Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
            <Languages size={14} className="text-amber-700" />
            <span>RAHLE • ARAPÇA KELİME &amp; CÜMLE YÖNETİMİ</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Arapça Kelime ve Cümle Çalışmaları
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
            Sınıfınıza veya seçili öğrenciye Arapça kelime/cümle listesi gönderin; öğrenci ekranında otomatik
            olarak 5 etkileşimli etkinliğe dönüşsün ve sonuç raporlarını anlık takip edin.
          </p>
        </div>

        <div className="bg-slate-100/80 p-1.5 rounded-2xl inline-flex flex-wrap items-center gap-1 self-start lg:self-center shrink-0">
          <button
            type="button"
            onClick={() => setTeacherSubTab('assign')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              teacherSubTab === 'assign'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send size={14} />
            <span>Çalışma Oluştur &amp; Gönder</span>
          </button>
          <button
            type="button"
            onClick={() => setTeacherSubTab('grammar')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              teacherSubTab === 'grammar'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap size={14} />
            <span>Arapça Kurallar (Temel &amp; İleri)</span>
          </button>
          <button
            type="button"
            onClick={() => setTeacherSubTab('reports')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              teacherSubTab === 'reports'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 size={14} />
            <span>Öğrenci Sonuç Raporları</span>
          </button>
        </div>
      </div>

      {/* TEACHER TAB 1: CREATE & ASSIGN */}
      {teacherSubTab === 'assign' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Builder Form (7 cols) */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Yeni Arapça Çalışma Listesi</h3>
                <p className="text-xs text-slate-500">
                  Manuel ekleyin, toplu yapıştırın veya Kur&apos;an 500 / Kural paketlerinden yükleyip düzenleyin.
                </p>
              </div>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleLoadPresetToDraft(e.target.value);
                }}
                className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-bold outline-none cursor-pointer max-w-xs"
              >
                <option value="">Hazır Paketten / Kuraldan Yükle...</option>
                <optgroup label="Kur'an'ın En Sık 500 Kelimesi (10 Paket)">
                  {presetSets
                    .filter((p) => p.packCategory === 'kuran500')
                    .map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.title} ({preset.items.length})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Günlük Cümleler & Diğer Listeler">
                  {presetSets
                    .filter((p) => p.packCategory !== 'kuran500')
                    .map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.title} ({preset.items.length})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Arapça Kurallar (Temel & İleri)">
                  {RAHLE_ARABIC_GRAMMAR_TOPICS.map((topic) => (
                    <option key={topic.id} value={`grammar:${topic.id}`}>
                      [{topic.level === 'temel' ? 'Temel' : 'İleri'}] {topic.title} ({topic.practiceItems.length})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Title, Description & Target */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-bold text-slate-700">Çalışma Başlığı *</label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Ör. 3. Hafta Kur'an Kavramları veya Günlük Dua Cümleleri"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-bold text-slate-700">Açıklama / Hoca Notu (İsteğe bağlı)</label>
                <input
                  type="text"
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Ör. Cuma dersine kadar Hafıza Kartı ve Çoktan Seçmeli modlarını tamamlayın."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm"
                />
              </div>
            </div>

            {/* Target Selector */}
            <div className="space-y-2.5 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-xs font-bold text-slate-700">Hedef Kitle</div>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Tüm Hafızlık Havuzu' },
                  { id: 'class', label: 'Belirli Sınıflar' },
                  { id: 'student', label: 'Tek Öğrenci' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetType(opt.id as any)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      targetType === opt.id
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-amber-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {targetType === 'class' && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {classNamesList.length === 0 ? (
                    <span className="text-xs text-slate-500">Tanımlı Rahle sınıfı bulunamadı.</span>
                  ) : (
                    classNamesList.map((cls) => {
                      const active = targetClasses.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() =>
                            setTargetClasses((prev) =>
                              prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
                            )
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                            active
                              ? 'bg-amber-100 border-amber-400 text-amber-900'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {cls.replace('_', '')}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {targetType === 'student' && (
                <select
                  value={targetStudent}
                  onChange={(e) => setTargetStudent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-amber-500"
                >
                  <option value="">Öğrenci seçin...</option>
                  {allStudentsRoster.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.className.replace('_', '')})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Add Word / Sentence Row */}
            <div className="space-y-3 p-4 rounded-xl bg-amber-50/40 border border-amber-200/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-900">Kelime / Cümle Ekle</span>
                  <div className="inline-flex rounded-lg bg-white border border-amber-200 p-0.5">
                    {(['kelime', 'cumle'] as ArabicEntryType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setEntryType(t)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                          entryType === t ? 'bg-amber-600 text-white' : 'text-slate-600'
                        }`}
                      >
                        {t === 'kelime' ? 'Kelime' : 'Cümle'}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBulkPaste((v) => !v)}
                  className="text-xs font-bold text-amber-700 hover:text-amber-900 underline cursor-pointer"
                >
                  {showBulkPaste ? 'Tekli Girişe Dön' : 'Toplu Yapıştır'}
                </button>
              </div>

              {showBulkPaste ? (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`Her satıra "Arapça - Türkçe" şeklinde yazın:\nعِلْم - İlim, bilgi\nرَحْمَة - Merhamet\nنِعْمَة - Nimet`}
                    className="w-full p-3 rounded-xl border border-amber-200 bg-white text-sm outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleParseBulkText}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Satırları Listeye Ekle</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      dir="rtl"
                      lang="ar"
                      value={entryArabic}
                      onChange={(e) => setEntryArabic(e.target.value)}
                      placeholder="Arapça (ör. رَحْمَة)"
                      className="font-arabic text-lg px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none"
                    />
                    <input
                      type="text"
                      value={entryTurkish}
                      onChange={(e) => setEntryTurkish(e.target.value)}
                      placeholder="Türkçe anlam (ör. Merhamet)"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={entryTranslit}
                      onChange={(e) => setEntryTranslit(e.target.value)}
                      placeholder="Okunuş (isteğe bağlı, ör. Rahme)"
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs"
                    />
                    <input
                      type="text"
                      dir="rtl"
                      lang="ar"
                      value={entryRoot}
                      onChange={(e) => setEntryRoot(e.target.value)}
                      placeholder="Kök (isteğe bağlı, ör. ر - ح - م)"
                      className="font-arabic text-base px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      dir="rtl"
                      lang="ar"
                      value={entryExampleAr}
                      onChange={(e) => setEntryExampleAr(e.target.value)}
                      placeholder="Örnek ayet/cümle Arapça (isteğe bağlı)"
                      className="font-arabic text-base px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none"
                    />
                    <input
                      type="text"
                      value={entryExampleTr}
                      onChange={(e) => setEntryExampleTr(e.target.value)}
                      placeholder="Örnek Türkçe meal/çeviri (isteğe bağlı)"
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSingleItem}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Listeye Ekle</span>
                  </button>
                </div>
              )}
            </div>

            {/* Draft Items List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 tabular-nums">
                  Listedeki Öğeler ({draftItems.length})
                </span>
                {draftItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftItems([])}
                    className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Listeyi Temizle
                  </button>
                )}
              </div>

              {draftItems.length === 0 ? (
                <div className="p-5 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  Henüz kelime eklenmedi. Yukarıdan ekleyin veya hazır listeden yükleyin.
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                  {draftItems.map((it, idx) => (
                    <div
                      key={it.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl font-bold text-slate-900 shrink-0"
                        >
                          {it.arabic}
                        </span>
                        <span className="text-xs font-semibold text-slate-600 truncate">{it.turkish}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDraftItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                        title="Kaldır"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Publish Button */}
            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                disabled={savingSet || draftItems.length < 2 || !draftTitle.trim()}
                onClick={handlePublishTeacherSet}
                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <Send size={15} />
                <span>{savingSet ? 'Gönderiliyor...' : 'Çalışmayı Öğrencilere Gönder'}</span>
              </button>
            </div>
          </div>

          {/* Right: Sent Lists (5 cols) */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Gönderilen Çalışmalar ({teacherSets.length})
              </h3>
            </div>

            {teacherSets.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center space-y-2">
                <BookOpen size={26} className="text-amber-500 mx-auto" />
                <p className="text-xs text-slate-500">
                  Henüz gönderilmiş bir Arapça çalışması yok. Soldaki panelden ilk listenizi oluşturup
                  öğrencilerinize gönderebilirsiniz.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
                {teacherSets.map((set) => {
                  const targetLabel =
                    set.targetType === 'all'
                      ? 'Tüm Hafızlık Havuzu'
                      : set.targetType === 'student'
                      ? `Öğrenci: ${set.targetStudent || '-'}`
                      : `Sınıflar: ${(set.targetClasses || []).map((c) => c.replace('_', '')).join(', ')}`;
                  return (
                    <div
                      key={set.id}
                      className="p-4 rounded-xl border border-slate-200 hover:border-amber-300 bg-slate-50/40 space-y-2.5 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 truncate">{set.title}</h4>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                              {targetLabel}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[10px] font-semibold tabular-nums">
                              {set.items.length} öğe
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSetToDelete(set)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Çalışmayı Sil"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {set.items.slice(0, 6).map((it) => (
                          <span
                            key={it.id}
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-base px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-800"
                          >
                            {it.arabic}
                          </span>
                        ))}
                        {set.items.length > 6 && (
                          <span className="text-[11px] font-semibold text-slate-400 self-center">
                            +{set.items.length - 6} daha
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : teacherSubTab === 'grammar' ? (
        /* TEACHER TAB: ARAPCA KURALLAR (TEMEL & ILERI) */
        <RahleArabicGrammarTab
          isStudent={false}
          classes={classes}
          allStudentsRoster={allStudentsRoster}
          teacherName={teacherName}
          onAssignGrammarSet={async (set) => {
            try {
              await saveTeacherArabicSet(safeSchoolId, set);
              showToast?.(`"${set.title}" öğrencilere gönderildi!`, 'success');
            } catch (err) {
              console.error('[RahleArabic] Assign grammar set error:', err);
              showToast?.('Kural çalışması gönderilirken bir hata oluştu.', 'error');
            }
          }}
          aiEnabled={aiEnabled}
        />
      ) : (
        /* TEACHER TAB 2: STUDENT RESULT REPORTS */
        <div className="space-y-5">
          {/* Teacher KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Gönderilen Çalışma
              </div>
              <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                {teacherReportKpis.sentSetsCount}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Katılan Öğrenci
              </div>
              <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
                {teacherReportKpis.participatingStudents}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Ortalama Başarı
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
                %{teacherReportKpis.avgSuccess}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Toplam Oturum
              </div>
              <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                {teacherReportKpis.totalSessions}
              </div>
            </div>
          </div>

          {/* Filter & Table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={reportSearch}
                    onChange={(e) => setReportSearch(e.target.value)}
                    placeholder="Öğrenci ara..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs font-medium"
                  />
                </div>
                <select
                  value={reportClassFilter}
                  onChange={(e) => setReportClassFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 outline-none focus:border-amber-500"
                >
                  <option value="ALL">Tüm Sınıflar</option>
                  {classNamesList.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls.replace('_', '')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Öğrenci</th>
                      <th className="py-2.5 px-2">Oturum</th>
                      <th className="py-2.5 px-2">En İyi</th>
                      <th className="py-2.5 px-2">En Çok Karıştırılan</th>
                      <th className="py-2.5 pl-2 text-right">Detay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {teacherStudentRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          Filtreye uygun öğrenci bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      teacherStudentRows.map((row) => {
                        const isSelected = inspectedStudentName === row.name;
                        return (
                          <tr
                            key={row.name}
                            onClick={() => {
                              setInspectedStudentName(row.name);
                              onSelectStudent?.(row.name);
                            }}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 pr-3">
                              <div className="font-bold text-slate-900">{row.name}</div>
                              <div className="text-[10px] text-slate-500">
                                {row.className.replace('_', '')}
                              </div>
                            </td>
                            <td className="py-3 px-2 font-semibold text-slate-700 tabular-nums">
                              {row.totalSessions}
                            </td>
                            <td className="py-3 px-2 tabular-nums">
                              {row.totalSessions > 0 ? (
                                <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                                  %{row.bestSuccessPercent}
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className="py-3 px-2">
                              {row.topConfused.length > 0 ? (
                                <span
                                  dir="rtl"
                                  lang="ar"
                                  className="font-arabic text-base font-bold text-rose-800"
                                >
                                  {row.topConfused.map((w) => w.arabic).join(' - ')}
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className="py-3 pl-2 text-right">
                              <button
                                type="button"
                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-amber-300 text-amber-800 font-bold text-[11px] cursor-pointer"
                              >
                                Raporu Gör
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Selected Student Detailed Reports */}
            <div className="xl:col-span-5 space-y-3">
              {!inspectedStudentRow ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                  <Users size={26} className="text-amber-500 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800">Öğrenci Raporu Seçin</h4>
                  <p className="text-xs text-slate-500">
                    Sol tablodan bir öğrenciye tıklayarak tamamladığı Arapça çalışma raporlarını ve
                    karıştırdığı kelimeleri inceleyebilirsiniz.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-white rounded-2xl border border-amber-200 p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Öğrenci Rapor Detayı
                      </div>
                      <h4 className="text-base font-bold text-slate-900">
                        {inspectedStudentRow.name}{' '}
                        <span className="text-xs font-semibold text-slate-500">
                          ({inspectedStudentRow.className.replace('_', '')})
                        </span>
                      </h4>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-lg font-black text-amber-700">
                        {inspectedStudentRow.totalSessions} oturum
                      </div>
                      <div className="text-[11px] text-slate-500">
                        En iyi %{inspectedStudentRow.bestSuccessPercent}
                      </div>
                    </div>
                  </div>

                  {!inspectedStudentRow.record ||
                  (inspectedStudentRow.record.reports || []).length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                      Bu öğrenci henüz bir Arapça çalışma oturumu tamamlamamış.
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
                      {inspectedStudentRow.record.reports.map((rep) => (
                        <ReportAnalysisCard key={rep.id} report={rep} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(setToDelete)}
        message={`"${setToDelete?.title || ''}" Arapça çalışma listesini silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        onConfirm={async () => {
          if (!setToDelete) return;
          await deleteTeacherArabicSet(safeSchoolId, setToDelete.id);
          showToast?.('Çalışma listesi silindi.', 'info');
          setSetToDelete(null);
        }}
        onCancel={() => setSetToDelete(null)}
      />
    </div>
  );
};

// =============================================================================
// STUDENT STUDY SET CARD
// =============================================================================

const StudentStudySetCard: React.FC<{
  set: ArabicStudySet;
  badgeLabel: string;
  badgeClass: string;
  onLaunch: (mode: ArabicStudyMode) => void;
  onClickWord: (word: { arabic: string; turkish?: string; contextSentence?: string }) => void;
}> = ({ set, badgeLabel, badgeClass, onLaunch, onClickWord }) => {
  const [expanded, setExpanded] = useState(false);
  const visibleItems = expanded ? set.items : set.items.slice(0, 8);
  const levelMeta =
    set.level === 'temel'
      ? { label: 'Temel', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : set.level === 'orta'
      ? { label: 'Orta', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
      : set.level === 'ileri'
      ? { label: 'İleri', cls: 'bg-slate-100 text-slate-700 border-slate-300' }
      : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 hover:border-amber-300 p-5 shadow-2xs transition-all flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badgeClass}`}>
                {badgeLabel}
              </span>
              {levelMeta && (
                <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${levelMeta.cls}`}>
                  {levelMeta.label}
                </span>
              )}
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {set.items.length} kelime/cümle
              </span>
            </div>
            <h4 className="text-base font-bold text-slate-900 leading-snug">{set.title}</h4>
            {(set.description || set.aiAdvice) && (
              <p className="text-xs text-slate-500 leading-relaxed">{set.aiAdvice || set.description}</p>
            )}
          </div>
        </div>

        {/* Clickable Arabic Preview Chips (Click any word -> Rahle AI!) */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
            <Sparkles size={11} className="text-amber-500" />
            <span>Kök, sıklık ve Kur&apos;an ayet örneği için herhangi bir kelimeye tıkla:</span>
          </div>
          <div className={`flex flex-wrap gap-1.5 ${expanded ? 'max-h-56 overflow-y-auto pr-1' : ''}`}>
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onClickWord({
                    arabic: item.arabic,
                    turkish: item.turkish,
                    contextSentence: item.exampleArabic,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-amber-50/70 hover:bg-amber-100 border border-amber-200/80 text-amber-950 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                title={`${item.turkish}${item.root ? ` • Kök: ${item.root}` : ''}${
                  item.frequency ? ` • Kur'an'da ~${item.frequency}×` : ''
                } — Rahle AI ile incele`}
              >
                <span dir="rtl" lang="ar" className="font-arabic text-base font-bold leading-none">
                  {item.arabic}
                </span>
                {expanded && (
                  <span className="text-[10px] text-slate-600 max-w-[110px] truncate">{item.turkish}</span>
                )}
                {item.frequency && item.frequency > 0 && (
                  <span className="text-[9px] font-bold text-amber-700/80 tabular-nums">
                    {item.frequency}×
                  </span>
                )}
              </button>
            ))}
            {set.items.length > 8 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-[11px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50/60 border border-amber-200/70 rounded-lg px-2 py-1 self-center cursor-pointer"
              >
                {expanded ? 'Daralt' : `+${set.items.length - 8} kelimeyi gör`}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5 Automatic Study Mode Launchers */}
      <div className="pt-3 border-t border-slate-100 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          5 Otomatik Çalışma Modu
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STUDY_MODE_BUTTONS.map((btn) => (
            <button
              key={btn.mode}
              type="button"
              onClick={() => onLaunch(btn.mode)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                btn.mode === 'eslestirme'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900'
              }`}
            >
              {btn.icon}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
