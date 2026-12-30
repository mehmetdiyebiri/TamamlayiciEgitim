import React, { useState, useRef, useMemo } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  X,
  Users,
  User,
  School,
  Layers,
  Loader2,
  ArrowRight,
  Calendar,
  Award,
  Check,
  ClipboardPaste,
  Target,
  Filter,
  Trash2
} from 'lucide-react';
import { PusulaExam, PusulaStudentProfile, PusulaExamOutcome } from '../../types/pusula';
import { PusulaExamOutcomesTable } from './PusulaExamOutcomesTable';
import { ModalBackdrop } from '../ui/Modals';
import {
  extractStructuredTextFromPdf,
  parseSonucBelgesiBlocksClient,
  parseExamTextClientFallback,
  matchParsedStudentsToRoster,
  normalizeCompactKey,
  normalizeExamNameKey,
  RosterStudentEntry
} from '../../utils/examPdfParser';

export type PdfImportMode = 'okul' | 'sinif' | 'ogrenci';

export interface ParsedStudentExam {
  id: string;
  studentName: string;
  rawStudentName?: string;
  matchedStudentName: string;
  className: string;
  matchedClassName: string;
  studentNo?: string;
  totalNet: number;
  score?: number;
  ranking?: string;
  rankInClass?: string;
  rankInSchool?: string;
  rankInDistrict?: string;
  rankInProvince?: string;
  rankGeneral?: string;
  scores: Record<string, number>;
  detailedScores?: Record<string, { d: number; y: number; b?: number; net: number }>;
  outcomes?: PusulaExamOutcome[];
  weakTopics?: string[];
  topicMistakesBySubject?: Record<string, string[]>;
  selected: boolean;
  matchStatus: 'matched' | 'fuzzy' | 'unmatched' | 'new';
  matchConfidence: number;
  matchReason: string;
  classWasCorrected: boolean;
}

type PreviewFilter = 'all' | 'matched' | 'fuzzy' | 'corrected' | 'unmatched';

interface PusulaPdfExamImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: PdfImportMode;
  initialUpdateExamName?: string | null;
  classes?: Record<string, string[]>;
  profiles: Record<string, PusulaStudentProfile>;
  activeClass?: string;
  activeStudent?: string;
  onSaveBatchExams: (
    items: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      studentNo?: string;
      exam: PusulaExam;
    }>
  ) => void | Promise<void>;
  onUpdateBatchExamOutcomes?: (
    targetExamName: string,
    items: Array<{
      studentKey: string;
      studentName: string;
      className: string;
      studentNo?: string;
      outcomes: PusulaExamOutcome[];
      mistakeTopics: string[];
      topicMistakesBySubject: Record<string, string[]>;
    }>
  ) => void | Promise<void>;
  onDeleteExamGlobally?: (examName: string, examDate?: string) => Promise<void> | void;
  aiEnabled?: boolean;
  allowDemoData?: boolean;
}

export const PusulaPdfExamImportModal: React.FC<PusulaPdfExamImportModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'okul',
  initialUpdateExamName = null,
  classes = {},
  profiles = {},
  activeClass,
  activeStudent: _activeStudent,
  onSaveBatchExams,
  onUpdateBatchExamOutcomes,
  onDeleteExamGlobally,
  aiEnabled = true,
  allowDemoData = false
}) => {
  const [mode, setMode] = useState<PdfImportMode>(initialMode);
  const [activeTab, setActiveTab] = useState<'upload' | 'paste'>('upload');
  const [pastedText, setPastedText] = useState('');

  // File state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const examNameInputRef = useRef<HTMLInputElement>(null);

  // Parsing & saving state
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [examNameTouched, setExamNameTouched] = useState(false);

  // Parsed exam state (manual exam name is strictly required and never overwritten by PDF text)
  const [step, setStep] = useState<'input' | 'preview' | 'success'>('input');
  const [examName, setExamName] = useState('');
  const [detectedPdfTitle, setDetectedPdfTitle] = useState('');
  const [examType, setExamType] = useState<'LGS' | 'TYT' | 'AYT' | 'KPSS' | 'AGS'>('LGS');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [parsedStudents, setParsedStudents] = useState<ParsedStudentExam[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<PreviewFilter>('all');
  const [savedCount, setSavedCount] = useState(0);
  const [viewingOutcomesStudent, setViewingOutcomesStudent] = useState<ParsedStudentExam | null>(null);
  const [outcomeUpdateExamName, setOutcomeUpdateExamName] = useState<string | null>(null);
  const [confirmingGlobalDeleteName, setConfirmingGlobalDeleteName] = useState<string | null>(null);
  const [isDeletingExistingExam, setIsDeletingExistingExam] = useState(false);

  // Reset on open
  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep('input');
      setExamName(initialUpdateExamName || '');
      setOutcomeUpdateExamName(initialUpdateExamName || null);
      setConfirmingGlobalDeleteName(null);
      setIsDeletingExistingExam(false);
      setDetectedPdfTitle('');
      setExamDate(new Date().toISOString().split('T')[0]);
      setParseError(null);
      setSaveError(null);
      setExamNameTouched(false);
      setSelectedFile(null);
      setPastedText('');
      setParsedStudents([]);
      setSearchTerm('');
      setStatusFilter('all');
      setViewingOutcomesStudent(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [isOpen, initialMode, initialUpdateExamName]);

  // Extract optional leading student number from system student strings like "39 - ALİ KAAN TERLİ"
  const extractStudentParts = (raw: string) => {
    const trimmed = (raw || '').trim();
    const m = trimmed.match(/^(\d+)\s*[-–.]+\s*(.+)$/);
    if (m) {
      return { no: m[1].trim(), nameOnly: m[2].trim() };
    }
    return { no: '', nameOnly: trimmed };
  };

  // Collect all existing exam names and unique-student outcome stats in the school for duplicate prevention
  const existingExamStatsMap = useMemo(() => {
    const map = new Map<
      string,
      { name: string; studentKeys: Set<string>; withoutOutcomesKeys: Set<string> }
    >();
    Object.values(profiles || {}).forEach(prof => {
      if (!prof || !prof.studentName) return;
      const parts = extractStudentParts(prof.studentName);
      const stKey = `${normalizeCompactKey(prof.className || '')}_${normalizeCompactKey(parts.nameOnly)}`;
      (prof.exams || []).forEach(ex => {
        const raw = (ex?.name || '').trim();
        if (!raw) return;
        const norm = normalizeExamNameKey(raw);
        if (!norm) return;
        let entry = map.get(norm);
        if (!entry) {
          entry = { name: raw, studentKeys: new Set(), withoutOutcomesKeys: new Set() };
          map.set(norm, entry);
        }
        entry.studentKeys.add(stKey);
        if (!ex.outcomes || ex.outcomes.length === 0) {
          entry.withoutOutcomesKeys.add(stKey);
        }
      });
    });

    const result = new Map<string, { name: string; total: number; withoutOutcomes: number }>();
    map.forEach((val, key) => {
      result.set(key, {
        name: val.name,
        total: val.studentKeys.size,
        withoutOutcomes: val.withoutOutcomesKeys.size
      });
    });
    return result;
  }, [profiles]);

  const trimmedExamName = examName.trim();
  const duplicateExamInfo = useMemo(() => {
    if (!trimmedExamName) return null;
    return existingExamStatsMap.get(normalizeExamNameKey(trimmedExamName)) || null;
  }, [trimmedExamName, existingExamStatsMap]);

  const isOutcomeUpdateMode = Boolean(
    outcomeUpdateExamName &&
      onUpdateBatchExamOutcomes &&
      trimmedExamName &&
      normalizeExamNameKey(outcomeUpdateExamName) === normalizeExamNameKey(trimmedExamName)
  );
  const duplicateExamName =
    !isOutcomeUpdateMode && !isSaving && step !== 'success'
      ? duplicateExamInfo?.name || null
      : null;

  const handleGlobalDeleteDuplicateExam = async (targetName: string) => {
    if (!onDeleteExamGlobally || isDeletingExistingExam) return;
    setIsDeletingExistingExam(true);
    setParseError(null);
    setSaveError(null);
    try {
      await Promise.resolve(onDeleteExamGlobally(targetName));
      setConfirmingGlobalDeleteName(null);
      setOutcomeUpdateExamName(null);
    } catch (err: any) {
      setParseError(err?.message || 'Kayıtlı deneme silinirken bir hata oluştu.');
    } finally {
      setIsDeletingExistingExam(false);
    }
  };

  // List of all registered students in the school (excluding Hafızlık Havuzu)
  const allRegisteredStudents: RosterStudentEntry[] = useMemo(() => {
    const list: RosterStudentEntry[] = [];
    const seen = new Set<string>();
    const sortedClasses = Object.keys(classes || {})
      .filter(cName => cName !== 'Hafızlık Havuzu')
      .sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));

    sortedClasses.forEach(cName => {
      const stList = classes[cName] || [];
      stList.forEach(name => {
        const parts = extractStudentParts(name);
        const key = `${cName}_${name}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            name,
            nameOnly: parts.nameOnly,
            studentNo: parts.no,
            className: cName,
            key
          });
        }
      });
    });
    return list;
  }, [classes]);

  // Group registered students by class for clean optgroup dropdowns
  const studentsGroupedByClass = useMemo(() => {
    const groups: Array<{ className: string; students: RosterStudentEntry[] }> = [];
    const map = new Map<string, RosterStudentEntry[]>();
    allRegisteredStudents.forEach(st => {
      if (!map.has(st.className)) map.set(st.className, []);
      map.get(st.className)!.push(st);
    });
    map.forEach((students, className) => {
      groups.push({ className, students });
    });
    return groups;
  }, [allRegisteredStudents]);

  // Resolve class key to match existing school class naming (e.g. "6-A" -> "6A" if "6A" exists in classes)
  const resolveClassKey = (rawClass: string) => {
    if (!rawClass) return activeClass || '6-A';
    if (classes[rawClass]) return rawClass;
    const normRaw = normalizeCompactKey(rawClass);
    const existingKey = Object.keys(classes).find(k => normalizeCompactKey(k) === normRaw);
    return existingKey || rawClass;
  };

  // Validate mandatory manual exam name & duplicate exam check before parsing
  const validateExamNameBeforeParse = (): boolean => {
    setExamNameTouched(true);
    if (!trimmedExamName) {
      setParseError('Lütfen devam etmeden önce Deneme Adı alanını manuel olarak doldurun.');
      examNameInputRef.current?.focus();
      return false;
    }
    if (duplicateExamName) {
      setParseError(
        `"${duplicateExamName}" adıyla sistemde zaten kayıtlı bir deneme bulunuyor. Mükerrer kaydı önlemek için lütfen farklı bir deneme adı girin.`
      );
      examNameInputRef.current?.focus();
      return false;
    }
    return true;
  };

  // Handle parsing results from client or server parser
  const handleProcessParsedData = (data: {
    examName?: string;
    examType?: string;
    examDate?: string;
    students: any[];
  }) => {
    if (!data.students || data.students.length === 0) {
      setParseError(
        'PDF belgesinde öğrenci ve deneme net verisi bulunamadı. Lütfen belgenin geçerli bir karne veya deneme sınavı sonuç listesi olduğunu kontrol edin.'
      );
      setIsParsing(false);
      return;
    }

    // Never overwrite the user's mandatory manual examName; only record PDF header as informational reference
    if (data.examName) {
      setDetectedPdfTitle(data.examName);
    }
    if (data.examType && ['LGS', 'TYT', 'AYT', 'KPSS', 'AGS'].includes(data.examType)) {
      setExamType(data.examType as any);
    }
    if (data.examDate && !examDate) {
      setExamDate(data.examDate);
    }

    const hasRoster = allRegisteredStudents.length > 0;
    const matchResults = hasRoster
      ? matchParsedStudentsToRoster(
          data.students.map((st, idx) => ({
            studentName: st.studentName || `Öğrenci ${idx + 1}`,
            rawStudentName: st.rawStudentName || st.studentName || `Öğrenci ${idx + 1}`,
            className: st.className || '',
            studentNo: st.studentNo ? String(st.studentNo) : ''
          })),
          allRegisteredStudents
        )
      : [];

    const nowTs = Date.now();
    const mappedStudents: ParsedStudentExam[] = data.students.map((st, idx) => {
      const rawName = st.studentName || `Öğrenci ${idx + 1}`;
      const origRawName = st.rawStudentName || rawName;
      const rawClass = st.className || activeClass || '';
      const stNo = st.studentNo ? String(st.studentNo) : '';

      if (!hasRoster) {
        const resolvedClass = resolveClassKey(rawClass);
        return {
          id: `st-${idx}-${nowTs}`,
          studentName: rawName,
          rawStudentName: origRawName,
          matchedStudentName: rawName,
          className: rawClass || resolvedClass,
          matchedClassName: resolvedClass,
          studentNo: stNo,
          totalNet: typeof st.totalNet === 'number' ? st.totalNet : parseFloat(st.totalNet) || 0,
          score: typeof st.score === 'number' ? st.score : parseFloat(st.score) || 0,
          ranking: st.ranking || '',
          rankInClass: st.rankInClass || '',
          rankInSchool: st.rankInSchool || '',
          rankInDistrict: st.rankInDistrict || '',
          rankInProvince: st.rankInProvince || '',
          rankGeneral: st.rankGeneral || '',
          scores: st.scores || {},
          detailedScores: st.detailedScores || {},
          outcomes: st.outcomes || [],
          weakTopics: st.weakTopics || [],
          topicMistakesBySubject: st.topicMistakesBySubject || {},
          selected: true,
          matchStatus: 'new',
          matchConfidence: 100,
          matchReason: 'Yeni Profil',
          classWasCorrected: false
        };
      }

      const mr = matchResults[idx];
      const matched = mr?.match || null;
      const status = mr?.status || 'unmatched';

      return {
        id: `st-${idx}-${nowTs}`,
        studentName: rawName,
        rawStudentName: origRawName,
        matchedStudentName: matched ? matched.name : '',
        className: rawClass || 'Belirsiz',
        matchedClassName: matched ? matched.className : '',
        studentNo: stNo,
        totalNet: typeof st.totalNet === 'number' ? st.totalNet : parseFloat(st.totalNet) || 0,
        score: typeof st.score === 'number' ? st.score : parseFloat(st.score) || 0,
        ranking: st.ranking || '',
        rankInClass: st.rankInClass || '',
        rankInSchool: st.rankInSchool || '',
        rankInDistrict: st.rankInDistrict || '',
        rankInProvince: st.rankInProvince || '',
        rankGeneral: st.rankGeneral || '',
        scores: st.scores || {},
        detailedScores: st.detailedScores || {},
        outcomes: st.outcomes || [],
        weakTopics: st.weakTopics || [],
        topicMistakesBySubject: st.topicMistakesBySubject || {},
        selected: status !== 'unmatched',
        matchStatus: status,
        matchConfidence: mr?.confidence ?? 0,
        matchReason: mr?.reason || 'Eşleşme bulunamadı',
        classWasCorrected: Boolean(mr?.classWasCorrected)
      };
    });

    setParsedStudents(mappedStudents);
    setStatusFilter('all');
    setSearchTerm('');
    setSaveError(null);
    setIsParsing(false);
    setStep('preview');
  };

  // Upload / parse PDF (client-side PDF extraction first for speed & Vercel static compatibility, with server API fallback)
  const handleUploadAndParse = async (file: File) => {
    if (!validateExamNameBeforeParse()) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
    setIsParsing(true);
    setParseError(null);

    let extractedClientText = '';
    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        extractedClientText = await extractStructuredTextFromPdf(file);
      } else {
        extractedClientText = await file.text();
      }

      if (extractedClientText.trim()) {
        const clientStructured = parseSonucBelgesiBlocksClient(extractedClientText);
        if (clientStructured && clientStructured.students.length > 0) {
          handleProcessParsedData(clientStructured);
          return;
        }
      }
    } catch (clientExtractErr) {
      console.warn('Client PDF text extraction note:', clientExtractErr);
    }

    if (aiEnabled) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('mode', mode);

        const res = await fetch('/api/parse-exam-pdf', {
          method: 'POST',
          body: formData
        });

        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.students) && json.students.length > 0) {
            handleProcessParsedData(json);
            return;
          }
        }
      } catch (err) {
        console.warn('Server parse endpoint unavailable, using client fallback:', err);
      }
    }

    if (extractedClientText.trim()) {
      const fallbackData = parseExamTextClientFallback(extractedClientText);
      if (fallbackData && Array.isArray(fallbackData.students) && fallbackData.students.length > 0) {
        handleProcessParsedData(fallbackData);
        return;
      }
    }

    setParseError(
      aiEnabled
        ? 'PDF belgesinden öğrenci verisi ayrıştırılamadı. Lütfen geçerli bir sınav sonuç belgesi yükleyin.'
        : 'Bu kurumda yapay zekâ PDF ayrıştırma kapalıdır. Standart "Sonuç Belgesi" formatı dışındaki PDF dosyaları okunamadı.'
    );
    setIsParsing(false);
  };

  // Handle pasted text parse
  const handleParsePastedText = async () => {
    if (!validateExamNameBeforeParse()) return;
    if (!pastedText.trim()) {
      setParseError('Lütfen metin veya tablo verisi yapıştırın.');
      return;
    }

    setIsParsing(true);
    setParseError(null);

    const directStructured = parseSonucBelgesiBlocksClient(pastedText);
    if (directStructured && directStructured.students.length > 0) {
      handleProcessParsedData(directStructured);
      return;
    }

    if (aiEnabled) {
      try {
        const res = await fetch('/api/parse-exam-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: pastedText, mode })
        });

        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.students) && json.students.length > 0) {
            handleProcessParsedData(json);
            return;
          }
        }
      } catch (err) {
        console.warn('Server text parse unavailable, using client fallback:', err);
      }
    }

    const fallbackData = parseExamTextClientFallback(pastedText);
    if (fallbackData && Array.isArray(fallbackData.students) && fallbackData.students.length > 0) {
      handleProcessParsedData(fallbackData);
      return;
    }

    setParseError('Yapıştırılan metinden öğrenci deneme verisi ayrıştırılamadı.');
    setIsParsing(false);
  };

  // Helper: Create sample outcomes for demo fallback
  const getSampleOutcomesList = (studentName: string): PusulaExamOutcome[] => {
    const isAliKaan = studentName.toLowerCase().includes('ali kaan');
    return [
      { subject: 'Türkçe', outcome: 'Metinden hareketle söz varlığını geliştirmeye yönelik çözümleme yapabilme', totalQuestions: 2, correct: 2, wrong: 0, empty: 0, successPercent: 100 },
      { subject: 'Türkçe', outcome: 'Metnin yüzey anlamını belirleyebilme', totalQuestions: 7, correct: isAliKaan ? 3 : 6, wrong: isAliKaan ? 4 : 1, empty: 0, successPercent: isAliKaan ? 43 : 86 },
      { subject: 'Sosyal Bilgiler', outcome: 'Sosyal rollerin zaman içerisindeki değişimini inceler.', totalQuestions: 4, correct: 2, wrong: 2, empty: 0, successPercent: 50 },
      { subject: 'Din Kültürü', outcome: 'Peygamberlerin insanlara rehber olarak gönderilmesi hakkında bilgi toplayabilme', totalQuestions: 5, correct: 4, wrong: 1, empty: 0, successPercent: 80 },
      { subject: 'Matematik', outcome: 'Bir doğal sayının asal olma durumunu ve asal çarpanlarını çözümleyebilme', totalQuestions: 4, correct: 1, wrong: 2, empty: 1, successPercent: 25 },
      { subject: 'Fen', outcome: 'Güneş sistemindeki gezegenleri niteliklerine göre sınıflandırabilme', totalQuestions: 5, correct: 2, wrong: 3, empty: 0, successPercent: 40 }
    ];
  };

  // Demo / Örnek PDF Verisi Yükle (gated by Demo Data Security Lock)
  const handleLoadDemoData = async () => {
    if (!allowDemoData) return;
    if (!validateExamNameBeforeParse()) return;

    setIsParsing(true);
    setParseError(null);

    try {
      const pdfRes = await fetch('/assets/aistudio/deneme-okul-karne_68ce319f.pdf');
      if (pdfRes.ok) {
        const blob = await pdfRes.blob();
        const file = new File([blob], 'deneme-okul-karne.pdf', { type: 'application/pdf' });
        setSelectedFile(file);

        const extractedText = await extractStructuredTextFromPdf(file);
        const structured = parseSonucBelgesiBlocksClient(extractedText);
        if (structured && structured.students.length > 0) {
          handleProcessParsedData(structured);
          return;
        }
      }
    } catch (e) {
      console.warn('Attached PDF auto-load fallback:', e);
    }

    setTimeout(() => {
      const sampleList: any[] = [];
      let rank = 1;

      Object.entries(classes).forEach(([cName, stList]) => {
        if (cName === 'Hafızlık Havuzu') return;
        (stList || []).slice(0, 6).forEach(stName => {
          const sampleOutcomes = getSampleOutcomesList(stName);
          const turkD = Math.floor(15 + Math.random() * 5);
          const turkY = 20 - turkD;
          const turkNet = Math.round((turkD - turkY / 3) * 100) / 100;
          const matD = Math.floor(12 + Math.random() * 6);
          const matY = 20 - matD;
          const matNet = Math.round((matD - matY / 3) * 100) / 100;
          const fenD = Math.floor(14 + Math.random() * 5);
          const fenY = 20 - fenD;
          const fenNet = Math.round((fenD - fenY / 3) * 100) / 100;
          const inkD = Math.floor(7 + Math.random() * 3);
          const inkY = 10 - inkD;
          const inkNet = Math.round((inkD - inkY / 3) * 100) / 100;
          const dinD = Math.floor(8 + Math.random() * 2);
          const dinY = 10 - dinD;
          const dinNet = Math.round((dinD - dinY / 3) * 100) / 100;
          const ingD = Math.floor(7 + Math.random() * 3);
          const ingY = 10 - ingD;
          const ingNet = Math.round((ingD - ingY / 3) * 100) / 100;
          const totalNet = Math.round((turkNet + matNet + fenNet + inkNet + dinNet + ingNet) * 100) / 100;
          const score = Math.round((200 + totalNet * 3.3) * 100) / 100;

          sampleList.push({
            studentName: stName.toUpperCase(),
            className: cName,
            studentNo: '',
            totalNet,
            score,
            rankInClass: `${rank} / 18`,
            rankInSchool: `${rank} / 45`,
            scores: {
              Türkçe: turkNet,
              Matematik: matNet,
              Fen: fenNet,
              'Sosyal Bilgiler': inkNet,
              'Din Kültürü': dinNet,
              İngilizce: ingNet
            },
            detailedScores: {
              Türkçe: { d: turkD, y: turkY, b: 0, net: turkNet },
              Matematik: { d: matD, y: matY, b: 0, net: matNet },
              Fen: { d: fenD, y: fenY, b: 0, net: fenNet },
              'Sosyal Bilgiler': { d: inkD, y: inkY, b: 0, net: inkNet },
              'Din Kültürü': { d: dinD, y: dinY, b: 0, net: dinNet },
              İngilizce: { d: ingD, y: ingY, b: 0, net: ingNet }
            },
            outcomes: sampleOutcomes,
            weakTopics: sampleOutcomes.filter(o => o.successPercent < 50).map(o => o.outcome)
          });
          rank++;
        });
      });

      handleProcessParsedData({
        examType: 'LGS',
        examDate: new Date().toISOString().split('T')[0],
        students: sampleList
      });
    }, 300);
  };

  // Toggle selection for all currently visible rows or entire list
  const toggleSelectAll = (checked: boolean) => {
    setParsedStudents(prev =>
      prev.map(s => {
        if (checked && s.matchStatus === 'unmatched' && allRegisteredStudents.length > 0) {
          return s;
        }
        return { ...s, selected: checked };
      })
    );
  };

  // Toggle individual
  const toggleSelectStudent = (id: string) => {
    setParsedStudents(prev => prev.map(s => (s.id === id ? { ...s, selected: !s.selected } : s)));
  };

  // Change mapping from dropdown
  const handleUpdateStudentTarget = (id: string, newTargetKey: string) => {
    if (!newTargetKey) {
      setParsedStudents(prev =>
        prev.map(s =>
          s.id === id
            ? {
                ...s,
                matchedStudentName: '',
                matchedClassName: '',
                matchStatus: 'unmatched',
                matchConfidence: 0,
                matchReason: 'Eşleştirme kaldırıldı',
                classWasCorrected: false,
                selected: false
              }
            : s
        )
      );
      return;
    }

    const targetItem = allRegisteredStudents.find(s => s.key === newTargetKey);
    if (!targetItem) return;

    setParsedStudents(prev =>
      prev.map(s => {
        if (s.id !== id) return s;
        const classChanged =
          normalizeCompactKey(s.className) !== normalizeCompactKey(targetItem.className);
        return {
          ...s,
          matchedStudentName: targetItem.name,
          matchedClassName: targetItem.className,
          matchStatus: 'matched',
          matchConfidence: 100,
          matchReason: 'Manuel Seçildi',
          classWasCorrected: classChanged,
          selected: true
        };
      })
    );
    setSaveError(null);
  };

  // Detect duplicate target profiles among selected rows
  const duplicateTargetKeys = useMemo(() => {
    const counts = new Map<string, number>();
    parsedStudents.forEach(st => {
      if (!st.selected || !st.matchedStudentName || !st.matchedClassName) return;
      const key = `${st.matchedClassName}_${st.matchedStudentName}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const dupes = new Set<string>();
    counts.forEach((cnt, key) => {
      if (cnt > 1) dupes.add(key);
    });
    return dupes;
  }, [parsedStudents]);

  // Commit and Save to Student Profiles
  const handleCommitExams = async () => {
    setSaveError(null);

    if (!trimmedExamName) {
      setSaveError('Deneme adı zorunludur. Lütfen kaydetmeden önce geçerli bir deneme adı girin.');
      return;
    }

    if (duplicateExamName) {
      setSaveError(
        `"${duplicateExamName}" adıyla sistemde zaten kayıtlı bir deneme bulunmaktadır. Mükerrer kaydı önlemek için lütfen farklı bir deneme adı girin.`
      );
      return;
    }

    const selectedList = parsedStudents.filter(s => s.selected);
    if (selectedList.length === 0 || isSaving) return;

    const hasRoster = allRegisteredStudents.length > 0;
    const unmatchedSelected = selectedList.filter(
      s => hasRoster && (!s.matchedStudentName || !s.matchedClassName || s.matchStatus === 'unmatched')
    );
    if (unmatchedSelected.length > 0) {
      setSaveError(
        `Seçili ${unmatchedSelected.length} kayıt sınıf listesindeki bir öğrenciyle eşleştirilmedi. Lütfen ilgili satırlardan hedef öğrenciyi seçin veya seçim işaretini kaldırın.`
      );
      setStatusFilter('unmatched');
      return;
    }

    if (duplicateTargetKeys.size > 0) {
      setSaveError(
        `Birden fazla satır aynı öğrenci profiline (${duplicateTargetKeys.size} çakışma) eşleştirilmiş. Lütfen çakışan satırları kontrol edip düzeltin.`
      );
      return;
    }

    setIsSaving(true);
    try {
      const nowTs = Date.now();
      const finalExamName = trimmedExamName;

      if (isOutcomeUpdateMode && onUpdateBatchExamOutcomes) {
        const outcomeItems = selectedList
          .filter(st => st.outcomes && st.outcomes.length > 0)
          .map(st => {
            const finalStudentName = st.matchedStudentName || st.studentName;
            const finalClassName = st.matchedClassName || st.className;
            return {
              studentKey: `${finalClassName}_${finalStudentName}`,
              studentName: finalStudentName,
              className: finalClassName,
              studentNo: st.studentNo || '',
              outcomes: st.outcomes || [],
              mistakeTopics: st.weakTopics || [],
              topicMistakesBySubject: st.topicMistakesBySubject || {}
            };
          });

        if (outcomeItems.length === 0) {
          setSaveError(
            'Yüklenen PDF belgesinde aktarılacak soru bazlı kazanım dökümü bulunamadı.'
          );
          setIsSaving(false);
          return;
        }

        await Promise.resolve(onUpdateBatchExamOutcomes(finalExamName, outcomeItems));
        setSavedCount(outcomeItems.length);
        setStep('success');
        return;
      }

      const itemsToSave = selectedList.map((st, idx) => {
        const finalStudentName = st.matchedStudentName || st.studentName;
        const finalClassName = st.matchedClassName || st.className;
        const studentKey = `${finalClassName}_${finalStudentName}`;

        const examPayload: PusulaExam = {
          id: `exam-pdf-${nowTs}-${idx}`,
          name: finalExamName,
          date: examDate || new Date().toISOString().split('T')[0],
          type: examType,
          totalNet: typeof st.totalNet === 'number' ? st.totalNet : 0,
          score: typeof st.score === 'number' ? st.score : 0,
          rankInClass: st.rankInClass || '',
          rankInSchool: st.rankInSchool || '',
          rankInDistrict: st.rankInDistrict || '',
          rankInProvince: st.rankInProvince || '',
          rankGeneral: st.rankGeneral || '',
          scores: st.scores || {},
          detailedScores: st.detailedScores || {},
          outcomes: st.outcomes || [],
          mistakeTopics: st.weakTopics || [],
          topicMistakesBySubject: st.topicMistakesBySubject || {},
          feedbackText: `${finalExamName} deneme sınavında ${st.totalNet} net${st.score ? ` (${st.score} puan)` : ''} ile sınavını tamamladı.${st.outcomes && st.outcomes.length > 0 ? ` ${st.outcomes.length} adet ders kazanım analizi profiline kaydedildi.` : ''}`,
          generatedPlanItems: []
        };

        return {
          studentKey,
          studentName: finalStudentName,
          className: finalClassName,
          studentNo: st.studentNo || '',
          exam: examPayload
        };
      });

      await Promise.resolve(onSaveBatchExams(itemsToSave));
      setSavedCount(itemsToSave.length);
      setStep('success');
    } catch (err: any) {
      console.error('Batch exam commit error:', err);
      setSaveError(
        err?.message || 'Deneme sonuçları kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Summary counters
  const matchedCount = useMemo(
    () => parsedStudents.filter(s => s.matchStatus === 'matched').length,
    [parsedStudents]
  );
  const fuzzyCount = useMemo(
    () => parsedStudents.filter(s => s.matchStatus === 'fuzzy').length,
    [parsedStudents]
  );
  const unmatchedCount = useMemo(
    () => parsedStudents.filter(s => s.matchStatus === 'unmatched').length,
    [parsedStudents]
  );
  const correctedClassCount = useMemo(
    () => parsedStudents.filter(s => s.classWasCorrected).length,
    [parsedStudents]
  );

  // Filtered preview students
  const filteredPreviewStudents = useMemo(() => {
    return parsedStudents.filter(s => {
      if (statusFilter === 'matched' && s.matchStatus !== 'matched') return false;
      if (statusFilter === 'fuzzy' && s.matchStatus !== 'fuzzy') return false;
      if (statusFilter === 'corrected' && !s.classWasCorrected) return false;
      if (statusFilter === 'unmatched' && s.matchStatus !== 'unmatched') return false;

      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLocaleLowerCase('tr-TR');
      return (
        s.studentName.toLocaleLowerCase('tr-TR').includes(q) ||
        (s.rawStudentName && s.rawStudentName.toLocaleLowerCase('tr-TR').includes(q)) ||
        (s.matchedStudentName && s.matchedStudentName.toLocaleLowerCase('tr-TR').includes(q)) ||
        s.className.toLocaleLowerCase('tr-TR').includes(q) ||
        (s.matchedClassName && s.matchedClassName.toLocaleLowerCase('tr-TR').includes(q)) ||
        (s.studentNo && s.studentNo.includes(q))
      );
    });
  }, [parsedStudents, searchTerm, statusFilter]);

  const selectedCount = parsedStudents.filter(s => s.selected).length;
  const selectableTotal = parsedStudents.filter(
    s => !(s.matchStatus === 'unmatched' && allRegisteredStudents.length > 0)
  ).length;
  const avgTotalNet =
    parsedStudents.length > 0
      ? (parsedStudents.reduce((a, b) => a + b.totalNet, 0) / parsedStudents.length).toFixed(1)
      : '0';
  const maxTotalNet =
    parsedStudents.length > 0
      ? Math.max(...parsedStudents.map(s => s.totalNet)).toFixed(1)
      : '0';

  const canProceedWithExamName = Boolean(trimmedExamName) && !duplicateExamName;

  if (!isOpen) return null;

  return (
    <ModalBackdrop
      onClose={onClose}
      disabled={isSaving || isParsing || isDeletingExistingExam || Boolean(viewingOutcomesStudent)}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-purple-50 via-white to-indigo-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-600/20 shrink-0">
              <FileText size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black text-gray-900 flex items-center gap-2 flex-wrap">
                PDF Deneme & Karne Yükleyici
                <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800">
                  Otomatik Net Aktarımı
                </span>
              </h2>
              <p className="text-xs font-semibold text-gray-500">
                Deneme sonuç PDF'inden tüm öğrencilerin ders netlerini ve kazanımlarını okuyup sınıf listeleriyle eşleştirerek profillerine ekleyin.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSaving}
            className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 'input' && (
            <div className="space-y-5">
              {/* Mode Selection Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('okul')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    mode === 'okul'
                      ? 'border-purple-600 bg-purple-50/70 shadow-sm ring-2 ring-purple-500/20'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                      <School size={16} />
                    </span>
                    {mode === 'okul' && <CheckCircle2 size={18} className="text-purple-600" />}
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-gray-900">Okul Karnesi (Toplu)</h3>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      Bütün okul veya birden fazla sınıfın toplu karne / sonuç belgesi PDF'i
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('sinif')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    mode === 'sinif'
                      ? 'border-purple-600 bg-purple-50/70 shadow-sm ring-2 ring-purple-500/20'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                      <Users size={16} />
                    </span>
                    {mode === 'sinif' && <CheckCircle2 size={18} className="text-purple-600" />}
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-gray-900">Sınıf Karnesi</h3>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      Belirli bir şubenin (Örn: 8/A) toplu deneme sonuç listesi PDF'i
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('ogrenci')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    mode === 'ogrenci'
                      ? 'border-purple-600 bg-purple-50/70 shadow-sm ring-2 ring-purple-500/20'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                      <User size={16} />
                    </span>
                    {mode === 'ogrenci' && <CheckCircle2 size={18} className="text-purple-600" />}
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-gray-900">Öğrenci Karnesi</h3>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      Tek bir öğrenciye ait ayrıntılı bireysel deneme karne / sonuç belgesi PDF'i
                    </p>
                  </div>
                </button>
              </div>

              {/* Mandatory Manual Exam Info Bar */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border transition-colors space-y-3 ${
                  duplicateExamName || (examNameTouched && !trimmedExamName)
                    ? 'bg-rose-50/60 border-rose-300'
                    : 'bg-purple-50/50 border-purple-200/80'
                }`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-6 space-y-1">
                    <label className="text-xs font-black text-gray-800 flex items-center gap-1.5">
                      <Award size={14} className="text-purple-600" />
                      Deneme Adı <span className="text-rose-600">*</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 ml-1">
                        Zorunlu
                      </span>
                    </label>
                    <input
                      ref={examNameInputRef}
                      type="text"
                      required
                      value={examName}
                      onChange={e => {
                        setExamName(e.target.value);
                        setParseError(null);
                      }}
                      onBlur={() => setExamNameTouched(true)}
                      placeholder="Örn: Model SD-2 Kurumsal Deneme Sınavı"
                      className={`w-full bg-white border rounded-xl px-3.5 py-2.5 text-xs font-bold text-gray-900 outline-none transition-all ${
                        duplicateExamName || (examNameTouched && !trimmedExamName)
                          ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                          : 'border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/15'
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                      <Layers size={14} className="text-purple-600" /> Sınav Türü
                    </label>
                    <select
                      value={examType}
                      onChange={e => setExamType(e.target.value as any)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-gray-800 outline-none focus:border-purple-500 cursor-pointer"
                    >
                      <option value="LGS">LGS (5, 6, 7, 8. Sınıf)</option>
                      <option value="TYT">TYT (YKS 1. Oturum)</option>
                      <option value="AYT">AYT (YKS 2. Oturum)</option>
                      <option value="KPSS">KPSS</option>
                      <option value="AGS">AGS</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                      <Calendar size={14} className="text-purple-600" /> Sınav Tarihi
                    </label>
                    <input
                      type="date"
                      value={examDate}
                      onChange={e => setExamDate(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold text-gray-800 outline-none focus:border-purple-500 cursor-pointer"
                    />
                  </div>
                </div>

                {isOutcomeUpdateMode ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5">
                    <div className="flex items-start gap-2">
                      <Target size={16} className="shrink-0 mt-0.5 text-indigo-600" />
                      <span>
                        <strong>Kazanım Güncelleme Modu:</strong> Yüklenen PDF&apos;teki soru bazlı kazanım dökümleri mevcut{' '}
                        <strong>&quot;{trimmedExamName}&quot;</strong> denemesine eklenecek (mükerrer deneme oluşturulmaz).
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOutcomeUpdateExamName(null);
                        setExamName('');
                      }}
                      className="text-[11px] font-bold text-indigo-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Yeni Deneme Moduna Dön
                    </button>
                  </div>
                ) : duplicateExamName ? (
                  <div className="flex flex-col gap-2.5 text-xs font-bold text-rose-700 bg-rose-100/70 border border-rose-200 rounded-xl px-3.5 py-2.5">
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                      <span>
                        Sistemde <strong>&quot;{duplicateExamName}&quot;</strong> adıyla hâlâ{' '}
                        <strong>{duplicateExamInfo?.total || 1} öğrencide</strong> kayıtlı deneme bulunmaktadır. (Tek öğrenciden silindiyse diğer öğrencilerde kalmış olabilir.)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      {onUpdateBatchExamOutcomes && duplicateExamInfo && duplicateExamInfo.withoutOutcomes > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOutcomeUpdateExamName(duplicateExamInfo.name);
                            setExamName(duplicateExamInfo.name);
                            setConfirmingGlobalDeleteName(null);
                            setParseError(null);
                          }}
                          className="min-h-[32px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                        >
                          Eksik Kazanımları Bu Denemeye Ekle
                        </button>
                      )}
                      {onDeleteExamGlobally && duplicateExamInfo && (
                        confirmingGlobalDeleteName === duplicateExamInfo.name ? (
                          <div className="inline-flex items-center gap-1.5 bg-white border border-rose-300 rounded-lg px-2 py-1">
                            <span className="text-[11px] text-rose-800">
                              {duplicateExamInfo.total} öğrenciden silinsin mi?
                            </span>
                            <button
                              type="button"
                              disabled={isDeletingExistingExam}
                              onClick={() => handleGlobalDeleteDuplicateExam(duplicateExamInfo.name)}
                              className="min-h-[26px] px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              {isDeletingExistingExam ? 'Siliniyor...' : 'Evet, Tümünü Sil'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeletingExistingExam}
                              onClick={() => setConfirmingGlobalDeleteName(null)}
                              className="min-h-[26px] px-2 py-1 rounded-md bg-gray-100 text-gray-700 text-[11px] font-bold cursor-pointer"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingGlobalDeleteName(duplicateExamInfo.name)}
                            className="min-h-[32px] px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Trash2 size={13} />
                            Tüm Kurumdan Sil ({duplicateExamInfo.total} Öğrenci)
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ) : examNameTouched && !trimmedExamName ? (
                  <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1.5">
                    <AlertCircle size={14} /> PDF yüklemeden önce deneme adını manuel olarak girmelisiniz.
                  </p>
                ) : (
                  <p className="text-[11px] font-medium text-purple-900/70">
                    Girdiğiniz deneme adı tüm öğrencilerin karne kayıtlarına birebir işlenir ve PDF başlığı tarafından değiştirilmez.
                  </p>
                )}
              </div>

              {/* Source tabs: File Upload vs Text Paste */}
              <div className="flex border-b border-gray-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className={`px-4 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition-colors flex items-center gap-2 ${
                    activeTab === 'upload'
                      ? 'border-purple-600 text-purple-700'
                      : 'border-transparent text-gray-400 hover:text-gray-700'
                  }`}
                >
                  <Upload size={14} /> PDF Dosyası Yükle
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('paste')}
                  className={`px-4 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition-colors flex items-center gap-2 ${
                    activeTab === 'paste'
                      ? 'border-purple-600 text-purple-700'
                      : 'border-transparent text-gray-400 hover:text-gray-700'
                  }`}
                >
                  <ClipboardPaste size={14} /> Metin / Tablo Yapıştır
                </button>
              </div>

              {parseError && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-3">
                  <AlertCircle size={18} className="shrink-0 text-rose-600" />
                  <span className="flex-1">{parseError}</span>
                </div>
              )}

              {activeTab === 'upload' ? (
                <div className="space-y-4">
                  {/* Dropzone */}
                  <div
                    onDragOver={e => {
                      e.preventDefault();
                      if (canProceedWithExamName) setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={e => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (!validateExamNameBeforeParse()) return;
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        handleUploadAndParse(e.dataTransfer.files[0]);
                      }
                    }}
                    onClick={() => {
                      if (!validateExamNameBeforeParse()) return;
                      fileInputRef.current?.click();
                    }}
                    className={`border-2 border-dashed rounded-3xl p-8 sm:p-10 text-center transition-all ${
                      !canProceedWithExamName
                        ? 'border-gray-200 bg-gray-50/80 opacity-75 cursor-not-allowed'
                        : isDragging
                          ? 'border-purple-600 bg-purple-50/50 scale-[0.99] cursor-pointer'
                          : 'border-gray-200 hover:border-purple-400 bg-gray-50/50 hover:bg-purple-50/20 cursor-pointer'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={e => {
                        if (e.target.files && e.target.files[0]) {
                          handleUploadAndParse(e.target.files[0]);
                          e.target.value = '';
                        }
                      }}
                    />

                    {isParsing ? (
                      <div className="space-y-4 py-4">
                        <Loader2 size={40} className="animate-spin text-purple-600 mx-auto" />
                        <div>
                          <h4 className="font-black text-gray-900 text-base">PDF Ayrıştırılıyor...</h4>
                          <p className="text-xs text-gray-500 font-semibold mt-1">
                            Tüm sayfalar, ders netleri, kazanımlar ve sınıf listesi eşleşmeleri hazırlanıyor...
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3.5">
                        <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 mx-auto flex items-center justify-center shadow-inner">
                          <Upload size={26} />
                        </div>
                        <div>
                          <h4 className="font-black text-gray-900 text-base">
                            {!trimmedExamName
                              ? 'Önce yukarıdan Deneme Adını girin'
                              : duplicateExamName
                                ? 'Mükerrer deneme adı — lütfen değiştirin'
                                : selectedFile
                                  ? selectedFile.name
                                  : 'PDF Deneme Dosyasını Buraya Sürükleyin'}
                          </h4>
                          <p className="text-xs text-gray-500 font-medium mt-1">
                            {canProceedWithExamName
                              ? 'veya cihazınızdan seçmek için tıklayın (.pdf formatında — 100+ sayfalık okul karneleri desteklenir)'
                              : 'Geçerli ve benzersiz bir deneme adı girdikten sonra PDF yükleyebilirsiniz.'}
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold">
                          Özdebir, Model, Töder, Kafa Dengi, Hız, Nartest ve tüm okul karne formatları desteklenir
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Fast Action / Demo Data Button (only visible for demo/deneme schools or Super Admin enabled) */}
                  {allowDemoData && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-purple-50/60 rounded-2xl border border-purple-100">
                      <div className="flex items-center gap-2.5">
                        <Sparkles size={18} className="text-purple-600 shrink-0" />
                        <span className="text-xs font-bold text-purple-900">
                          Denemek için elinizde hazır PDF yok mu?
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleLoadDemoData}
                        disabled={isParsing || !canProceedWithExamName}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Sparkles size={14} />
                        Örnek Karne PDF Verisiyle Test Et
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      Deneme Sonuç Tablosu veya PDF Metnini Yapıştırın:
                    </label>
                    <textarea
                      rows={8}
                      value={pastedText}
                      onChange={e => setPastedText(e.target.value)}
                      placeholder="Örnek:
1 45 HAMZA ÖZMEN 5A 18 2 17.33 16 3 15.0 19 1 18.67 ...
2 41 EMİR EKREM AKGÜN 7A 17 3 16.0 15 4 13.67 ..."
                      className="w-full font-mono text-xs p-4 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-purple-500 outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3">
                    {allowDemoData && (
                      <button
                        type="button"
                        onClick={handleLoadDemoData}
                        disabled={isParsing || !canProceedWithExamName}
                        className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 cursor-pointer disabled:opacity-50"
                      >
                        Örnek Metin Doldur
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleParsePastedText}
                      disabled={isParsing || !pastedText.trim() || !canProceedWithExamName}
                      className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                    >
                      {isParsing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                      Metni Ayrıştır ve İlerle
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Exam Metadata Config */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                  duplicateExamName || !trimmedExamName
                    ? 'bg-rose-50/60 border-rose-300'
                    : 'bg-purple-50/60 border-purple-100'
                }`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                      <Award size={14} className="text-purple-600" /> Deneme Adı{' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isSaving}
                      value={examName}
                      onChange={e => {
                        setExamName(e.target.value);
                        setSaveError(null);
                      }}
                      placeholder="Deneme adını girin..."
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-xs font-bold text-gray-800 outline-none disabled:opacity-60 ${
                        duplicateExamName || !trimmedExamName
                          ? 'border-rose-400 focus:border-rose-500'
                          : 'border-gray-200 focus:border-purple-500'
                      }`}
                    />
                    {detectedPdfTitle && (
                      <p className="text-[10px] text-gray-500 font-medium truncate">
                        PDF başlığı: {detectedPdfTitle}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                      <Layers size={14} className="text-purple-600" /> Sınav Türü:
                    </label>
                    <select
                      value={examType}
                      disabled={isSaving}
                      onChange={e => setExamType(e.target.value as any)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-purple-500 cursor-pointer disabled:opacity-60"
                    >
                      <option value="LGS">LGS (Ortaokul 5, 6, 7, 8. Sınıf)</option>
                      <option value="TYT">TYT (YKS 1. Oturum)</option>
                      <option value="AYT">AYT (YKS 2. Oturum)</option>
                      <option value="KPSS">KPSS</option>
                      <option value="AGS">AGS</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                      <Calendar size={14} className="text-purple-600" /> Sınav Tarihi:
                    </label>
                    <input
                      type="date"
                      disabled={isSaving}
                      value={examDate}
                      onChange={e => setExamDate(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-purple-500 cursor-pointer disabled:opacity-60"
                    />
                  </div>
                </div>

                {isSaving ? (
                  <div className="flex items-center gap-2.5 text-xs font-bold text-purple-800 bg-purple-100/70 border border-purple-200 rounded-xl px-3.5 py-2.5">
                    <Loader2 size={16} className="shrink-0 animate-spin text-purple-600" />
                    <span>
                      <strong>{selectedCount} öğrencinin</strong> deneme sonuçları ve soru bazlı kazanımları kaydediliyor, lütfen bekleyin...
                    </span>
                  </div>
                ) : isOutcomeUpdateMode ? (
                  <div className="flex items-start gap-2 text-xs font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2">
                    <Target size={16} className="shrink-0 mt-0.5 text-indigo-600" />
                    <span>
                      <strong>Kazanım Güncelleme Modu:</strong> Seçili öğrencilerin soru bazlı kazanım dökümleri mevcut{' '}
                      <strong>&quot;{trimmedExamName}&quot;</strong> denemesine eklenecek.
                    </span>
                  </div>
                ) : duplicateExamName ? (
                  <div className="flex flex-col gap-2 text-xs font-bold text-rose-700 bg-rose-100/70 border border-rose-200 rounded-xl px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                      <span>
                        Sistemde <strong>&quot;{duplicateExamName}&quot;</strong> adıyla hâlâ{' '}
                        <strong>{duplicateExamInfo?.total || 1} öğrencide</strong> kayıtlı deneme bulunmaktadır.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      {onUpdateBatchExamOutcomes && duplicateExamInfo && duplicateExamInfo.withoutOutcomes > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOutcomeUpdateExamName(duplicateExamInfo.name);
                            setExamName(duplicateExamInfo.name);
                            setConfirmingGlobalDeleteName(null);
                            setSaveError(null);
                          }}
                          className="min-h-[30px] px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                        >
                          Eksik Kazanımları Bu Denemeye Ekle
                        </button>
                      )}
                      {onDeleteExamGlobally && duplicateExamInfo && (
                        confirmingGlobalDeleteName === duplicateExamInfo.name ? (
                          <div className="inline-flex items-center gap-1.5 bg-white border border-rose-300 rounded-lg px-2 py-1">
                            <span className="text-[11px] text-rose-800">
                              {duplicateExamInfo.total} öğrenciden silinsin mi?
                            </span>
                            <button
                              type="button"
                              disabled={isDeletingExistingExam}
                              onClick={() => handleGlobalDeleteDuplicateExam(duplicateExamInfo.name)}
                              className="min-h-[26px] px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              {isDeletingExistingExam ? 'Siliniyor...' : 'Evet, Tümünü Sil'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeletingExistingExam}
                              onClick={() => setConfirmingGlobalDeleteName(null)}
                              className="min-h-[26px] px-2 py-1 rounded-md bg-gray-100 text-gray-700 text-[11px] font-bold cursor-pointer"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingGlobalDeleteName(duplicateExamInfo.name)}
                            className="min-h-[30px] px-3 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Trash2 size={13} />
                            Tüm Kurumdan Sil ({duplicateExamInfo.total} Öğrenci)
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Save error banner */}
              {saveError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2.5">
                  <AlertCircle size={18} className="shrink-0 text-rose-600 mt-0.5" />
                  <span className="flex-1">{saveError}</span>
                </div>
              )}

              {/* Matching Guidance Banner when there are suggestions or unmatched students */}
              {(fuzzyCount > 0 || unmatchedCount > 0 || duplicateTargetKeys.size > 0) && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={16} className="shrink-0 text-amber-600 mt-0.5" />
                    <span>
                      {fuzzyCount > 0 && (
                        <>
                          <strong>{fuzzyCount} öğrenci</strong> için en yakın sınıf listesi eşleştirmesi önerildi.{' '}
                        </>
                      )}
                      {unmatchedCount > 0 && (
                        <>
                          <strong>{unmatchedCount} öğrenci</strong> otomatik eşleştirilemedi — açılır listeden seçebilirsiniz.{' '}
                        </>
                      )}
                      {duplicateTargetKeys.size > 0 && (
                        <>
                          <strong>{duplicateTargetKeys.size} hedef çakışması</strong> var; aynı öğrenci birden fazla satırda seçili.
                        </>
                      )}
                    </span>
                  </div>
                  {(fuzzyCount > 0 || unmatchedCount > 0) && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter(unmatchedCount > 0 ? 'unmatched' : 'fuzzy')}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Kontrol Gerektirenleri Göster
                    </button>
                  )}
                </div>
              )}

              {/* Filter & Stats Bar */}
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold text-gray-400 mr-1 flex items-center gap-1">
                    <Filter size={12} /> Filtre:
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      statusFilter === 'all'
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    Tümü ({parsedStudents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('matched')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      statusFilter === 'matched'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    Eşleşti ({matchedCount})
                  </button>
                  {fuzzyCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter('fuzzy')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        statusFilter === 'fuzzy'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      Öneri / Kontrol Et ({fuzzyCount})
                    </button>
                  )}
                  {correctedClassCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter('corrected')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        statusFilter === 'corrected'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                      }`}
                    >
                      Sınıfı Düzeltilen ({correctedClassCount})
                    </button>
                  )}
                  {unmatchedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter('unmatched')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        statusFilter === 'unmatched'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      Eşleşmeyen ({unmatchedCount})
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-gray-500">
                    <span>
                      Seçili: <strong className="text-emerald-700">{selectedCount}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Ort: <strong className="text-blue-700">{avgTotalNet}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Max: <strong className="text-purple-700">{maxTotalNet}</strong>
                    </span>
                  </div>
                  <input
                    type="text"
                    placeholder="Öğrenci, sınıf veya no ara..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500 w-44 sm:w-52"
                  />
                </div>
              </div>

              {/* Students Preview Table */}
              <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="max-h-[380px] overflow-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                    <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-black sticky top-0 z-10 uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={selectableTotal > 0 && selectedCount >= selectableTotal}
                            onChange={e => toggleSelectAll(e.target.checked)}
                            className="rounded text-purple-600 focus:ring-purple-400 cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-3">PDF Sınıf</th>
                        <th className="py-3 px-3">PDF Öğrenci Adı</th>
                        <th className="py-3 px-3">Eşleşen Sistem Profili</th>
                        <th className="py-3 px-3 text-center">Ders Netleri</th>
                        <th className="py-3 px-3 text-center">Kazanım</th>
                        <th className="py-3 px-3 text-right">Net</th>
                        <th className="py-3 px-3 text-right">Puan</th>
                        <th className="py-3 px-3 text-center">Durum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredPreviewStudents.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-xs font-semibold text-gray-400">
                            Seçili filtre veya arama kriterine uyan öğrenci kaydı bulunamadı.
                          </td>
                        </tr>
                      ) : (
                        filteredPreviewStudents.map(st => {
                          const targetKey =
                            st.matchedClassName && st.matchedStudentName
                              ? `${st.matchedClassName}_${st.matchedStudentName}`
                              : '';
                          const isDuplicateTarget = Boolean(
                            st.selected && targetKey && duplicateTargetKeys.has(targetKey)
                          );

                          return (
                            <tr
                              key={st.id}
                              className={`hover:bg-purple-50/40 transition-colors ${
                                isDuplicateTarget
                                  ? 'bg-rose-50/50'
                                  : st.matchStatus === 'unmatched'
                                    ? 'bg-rose-50/30'
                                    : st.matchStatus === 'fuzzy'
                                      ? 'bg-amber-50/30'
                                      : ''
                              } ${!st.selected ? 'opacity-50' : ''}`}
                            >
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={st.selected}
                                  onChange={() => toggleSelectStudent(st.id)}
                                  className="rounded text-purple-600 focus:ring-purple-400 cursor-pointer"
                                />
                              </td>
                              <td className="py-3 px-3 font-bold text-gray-800 whitespace-nowrap">
                                {st.classWasCorrected && st.matchedClassName ? (
                                  <div className="flex items-center gap-1">
                                    <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 font-mono text-[10px] line-through">
                                      {st.className}
                                    </span>
                                    <ArrowRight size={11} className="text-indigo-500 shrink-0" />
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[11px] border border-indigo-200">
                                      {st.matchedClassName.replace('_', '')}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-mono text-[11px]">
                                    {st.className}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-bold text-gray-900">
                                  {st.rawStudentName || st.studentName}
                                  {st.studentNo && (
                                    <span className="text-[10px] text-gray-400 ml-1.5 font-normal">
                                      #{st.studentNo}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                {allRegisteredStudents.length > 0 ? (
                                  <div className="space-y-1">
                                    <select
                                      value={targetKey}
                                      onChange={e => handleUpdateStudentTarget(st.id, e.target.value)}
                                      className={`bg-white border text-[11px] font-bold py-1.5 px-2 rounded-lg outline-none cursor-pointer w-full max-w-[240px] ${
                                        isDuplicateTarget || st.matchStatus === 'unmatched'
                                          ? 'border-rose-400 text-rose-800 focus:border-rose-500'
                                          : st.matchStatus === 'fuzzy'
                                            ? 'border-amber-400 text-gray-900 focus:border-amber-500'
                                            : 'border-gray-200 text-gray-800 focus:border-purple-500'
                                      }`}
                                    >
                                      <option value="">-- Sınıf listesinden öğrenci seçin --</option>
                                      {studentsGroupedByClass.map(group => (
                                        <optgroup
                                          key={group.className}
                                          label={`Sınıf ${group.className.replace('_', '')}`}
                                        >
                                          {group.students.map(s => (
                                            <option key={s.key} value={s.key}>
                                              {s.name} ({s.className.replace('_', '')})
                                            </option>
                                          ))}
                                        </optgroup>
                                      ))}
                                    </select>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[10px] font-semibold text-gray-500">
                                        {st.matchReason}
                                        {st.matchStatus === 'fuzzy' && st.matchConfidence > 0
                                          ? ` • %${st.matchConfidence}`
                                          : ''}
                                      </span>
                                      {isDuplicateTarget && (
                                        <span className="text-[10px] font-black text-rose-600">
                                          • Çakışma!
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-[11px] font-bold text-gray-700">
                                    {st.matchedStudentName} ({st.matchedClassName})
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <div className="flex items-center justify-center gap-1 flex-wrap">
                                  {Object.entries(st.scores)
                                    .slice(0, 4)
                                    .map(([subj, net]) => (
                                      <span
                                        key={subj}
                                        className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 font-semibold text-gray-700"
                                      >
                                        {subj.slice(0, 3)}: <strong className="text-purple-700">{net}</strong>
                                      </span>
                                    ))}
                                  {Object.keys(st.scores).length > 4 && (
                                    <span className="text-[10px] text-gray-400">
                                      +{Object.keys(st.scores).length - 4}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-center">
                                {st.outcomes && st.outcomes.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingOutcomesStudent(st)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-bold cursor-pointer transition-colors shadow-2xs"
                                    title="Derslere göre soru, doğru, yanlış ve başarı yüzdelerini incele"
                                  >
                                    <Target size={12} className="text-purple-600" />
                                    <span>{st.outcomes.length}</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-gray-400 font-medium">-</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-black text-purple-700 text-sm whitespace-nowrap">
                                {st.totalNet}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-gray-700 whitespace-nowrap">
                                {st.score && st.score > 0 ? st.score : '-'}
                              </td>
                              <td className="py-3 px-3 text-center whitespace-nowrap">
                                {st.matchStatus === 'matched' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <Check size={12} /> Eşleşti
                                  </span>
                                ) : st.matchStatus === 'fuzzy' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                    Öneri
                                  </span>
                                ) : st.matchStatus === 'unmatched' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                    Seçiniz
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                    Yeni Profil
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="py-12 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 size={36} />
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900">
                  {isOutcomeUpdateMode
                    ? 'Soru Bazlı Kazanım Dökümleri Güncellendi!'
                    : 'Deneme Sınavı Sonuçları Başarıyla Eklendi!'}
                </h3>
                <p className="text-xs text-gray-500 font-semibold mt-1">
                  Toplam <strong className="text-purple-700 font-bold">{savedCount}</strong> öğrencinin Pusula profilinde{' '}
                  <strong>&quot;{examName}&quot;</strong>{' '}
                  {isOutcomeUpdateMode ? 'denemesinin kazanım dökümleri kaydedildi.' : 'deneme sonuçları kaydedildi.'}
                </p>
              </div>
              <div className="pt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md shadow-purple-600/20 cursor-pointer"
                >
                  Tamamla ve Kapat
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {step === 'preview' && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setStep('input');
                setSaveError(null);
              }}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ← Geri / Farklı Dosya Seç
            </button>

            <button
              type="button"
              onClick={handleCommitExams}
              disabled={selectedCount === 0 || isSaving || !canProceedWithExamName}
              className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-all shadow-md shadow-purple-600/20 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              {isSaving
                ? isOutcomeUpdateMode
                  ? 'Kazanımlar Güncelleniyor...'
                  : 'Profillere Kaydediliyor...'
                : isOutcomeUpdateMode
                  ? `Seçilen ${selectedCount} Öğrencinin "${trimmedExamName}" Kazanımlarını Güncelle`
                  : `Seçilen ${selectedCount} Öğrencinin Profiline "${trimmedExamName || 'Deneme'}" Olarak Kaydet`}
            </button>
          </div>
        )}
      </div>

      {/* Outcomes Detail Modal for Preview */}
      {viewingOutcomesStudent && (
        <ModalBackdrop onClose={() => setViewingOutcomesStudent(null)} className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 border border-purple-200">
            <div className="px-6 py-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center font-black shrink-0">
                  <Target size={22} className="text-white" />
                </div>
                <div>
                  <h3 className="text-base font-black flex items-center gap-2 flex-wrap">
                    <span>{viewingOutcomesStudent.matchedStudentName || viewingOutcomesStudent.studentName}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/20 font-mono">
                      {viewingOutcomesStudent.matchedClassName || viewingOutcomesStudent.className}
                    </span>
                    {viewingOutcomesStudent.studentNo && (
                      <span className="text-xs text-purple-200 font-normal">
                        No: {viewingOutcomesStudent.studentNo}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-purple-200 font-medium">
                    Derslere Göre Kazanım Analizi (S: Soru, D: Doğru, Y: Yanlış, B%: Başarı Yüzdesi)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingOutcomesStudent(null)}
                className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/20 cursor-pointer transition-colors flex items-center justify-center"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {(viewingOutcomesStudent.score || viewingOutcomesStudent.rankInClass) && (
                <div className="flex flex-wrap items-center gap-2.5 p-3.5 bg-purple-50/70 rounded-2xl border border-purple-100 text-xs">
                  {viewingOutcomesStudent.score ? (
                    <span className="font-bold text-gray-800 flex items-center gap-1">
                      Puan: <strong className="text-purple-700 font-black text-sm">{viewingOutcomesStudent.score}</strong>
                    </span>
                  ) : null}
                  {viewingOutcomesStudent.rankInClass && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 font-bold text-purple-800 shadow-2xs">
                      Sınıf Sırası: {viewingOutcomesStudent.rankInClass}
                    </span>
                  )}
                  {viewingOutcomesStudent.rankInSchool && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 font-bold text-purple-800 shadow-2xs">
                      Kurum: {viewingOutcomesStudent.rankInSchool}
                    </span>
                  )}
                  {viewingOutcomesStudent.rankInDistrict && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 font-bold text-purple-800 shadow-2xs">
                      İlçe: {viewingOutcomesStudent.rankInDistrict}
                    </span>
                  )}
                  {viewingOutcomesStudent.rankInProvince && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 font-bold text-purple-800 shadow-2xs">
                      İl: {viewingOutcomesStudent.rankInProvince}
                    </span>
                  )}
                  {viewingOutcomesStudent.rankGeneral && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 font-bold text-purple-800 shadow-2xs">
                      Genel: {viewingOutcomesStudent.rankGeneral}
                    </span>
                  )}
                </div>
              )}

              {viewingOutcomesStudent.outcomes && viewingOutcomesStudent.outcomes.length > 0 ? (
                <PusulaExamOutcomesTable outcomes={viewingOutcomesStudent.outcomes} />
              ) : (
                <div className="text-center py-12 text-gray-400 text-xs font-semibold">
                  Bu öğrenci için ayrıştırılmış kazanım analizi verisi bulunamadı.
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-3">
              <span className="text-xs text-gray-500 font-medium">
                Öğrenci profiline kaydedildiğinde bu analiz "Deneme Analizi & Netler" sekmesinde yer alacaktır.
              </span>
              <button
                type="button"
                onClick={() => setViewingOutcomesStudent(null)}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs cursor-pointer shadow-xs shrink-0"
              >
                Kapat
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </ModalBackdrop>
  );
};
