import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  HelpCircle,
  Send,
  Plus,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Lightbulb,
  AlertTriangle,
  FileText,
  Paperclip,
  ExternalLink,
  Download,
  Trash2,
  Clock,
  Sparkles,
  Award,
  Layers,
} from 'lucide-react';
import {
  BloomLevel,
  PusulaCustomTopicBundle,
  PusulaTopicProgress,
  PusulaTopicStudyPack,
} from '../../types/pusula';
import { BLOOM_META } from '../../data/pusulaTopicContent';

export type TopicWorkspaceTab = 'study' | 'questions';

interface PusulaTopicWorkspaceProps {
  category: string;
  subject: string;
  topicName: string;
  studyPack: PusulaTopicStudyPack;
  customBundle?: PusulaCustomTopicBundle;
  activeTab: TopicWorkspaceTab;
  onChangeTab: (tab: TopicWorkspaceTab) => void;
  readOnly?: boolean;
  canStudentSelfTrack?: boolean;
  topicStatus?: PusulaTopicProgress['status'];
  lastTestCorrect?: number;
  lastTestTotal?: number;
  isAssignedToCurrentStudent?: boolean;
  assignedNote?: string;
  assignedDueDate?: string;
  onToggleStudentComplete?: () => void;
  onSaveStudentTestResult?: (correct: number, total: number, addQuestionsToCounter: boolean) => void;
  onOpenSendModal?: (defaultTab: TopicWorkspaceTab) => void;
  onOpenUploadModal?: (defaultMode: 'note' | 'file' | 'question') => void;
  onDeleteCustomItem?: (
    kind: 'note' | 'attachment' | 'mcq' | 'bloom',
    itemId: string
  ) => void;
  onAddSolvedQuestions?: (count: number) => void;
  onClose: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const PusulaTopicWorkspace: React.FC<PusulaTopicWorkspaceProps> = ({
  category,
  subject,
  topicName,
  studyPack,
  customBundle,
  activeTab,
  onChangeTab,
  readOnly = false,
  canStudentSelfTrack = false,
  topicStatus = 'unstarted',
  lastTestCorrect,
  lastTestTotal,
  isAssignedToCurrentStudent = false,
  assignedNote,
  assignedDueDate,
  onToggleStudentComplete,
  onSaveStudentTestResult,
  onOpenSendModal,
  onOpenUploadModal,
  onDeleteCustomItem,
  onAddSolvedQuestions,
  onClose,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealedMcqExplanations, setRevealedMcqExplanations] = useState<Record<string, boolean>>({});
  const [openBloomSolutions, setOpenBloomSolutions] = useState<Record<string, boolean>>({});
  const [bloomFilter, setBloomFilter] = useState<'all' | BloomLevel>('all');
  const [loggedToCounter, setLoggedToCounter] = useState(false);
  const [studentResultSaved, setStudentResultSaved] = useState(false);

  const customNotes = customBundle?.notes || [];
  const customAttachments = customBundle?.attachments || [];
  const allMcqs = useMemo(
    () => [...studyPack.mcqTest, ...(customBundle?.customMcqs || [])],
    [studyPack.mcqTest, customBundle?.customMcqs]
  );
  const allBlooms = useMemo(
    () => [...studyPack.bloomQuestions, ...(customBundle?.customBlooms || [])],
    [studyPack.bloomQuestions, customBundle?.customBlooms]
  );

  const filteredBlooms = useMemo(() => {
    if (bloomFilter === 'all') return allBlooms;
    return allBlooms.filter((q) => q.level === bloomFilter);
  }, [allBlooms, bloomFilter]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = allMcqs.reduce((acc, q) => {
    return selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc;
  }, 0);

  const allBloomsOpen =
    filteredBlooms.length > 0 && filteredBlooms.every((q) => Boolean(openBloomSolutions[q.id]));

  const toggleAllBloomSolutions = () => {
    const nextVal = !allBloomsOpen;
    const nextState: Record<string, boolean> = { ...openBloomSolutions };
    filteredBlooms.forEach((q) => {
      nextState[q.id] = nextVal;
    });
    setOpenBloomSolutions(nextState);
  };

  const resetMcqTest = () => {
    setSelectedAnswers({});
    setRevealedMcqExplanations({});
    setLoggedToCounter(false);
    setStudentResultSaved(false);
  };

  const handleSelectMcqOption = (questionId: string, optIdx: number) => {
    const nextAnswers = { ...selectedAnswers, [questionId]: optIdx };
    setSelectedAnswers(nextAnswers);

    // When a student finishes answering every MCQ question in this topic, auto-persist score to Firestore
    if (
      canStudentSelfTrack &&
      onSaveStudentTestResult &&
      allMcqs.length > 0 &&
      Object.keys(nextAnswers).length === allMcqs.length
    ) {
      const nextCorrect = allMcqs.reduce(
        (acc, item) => (nextAnswers[item.id] === item.correctIndex ? acc + 1 : acc),
        0
      );
      const shouldIncrementQuestions = !loggedToCounter;
      onSaveStudentTestResult(nextCorrect, allMcqs.length, shouldIncrementQuestions);
      setLoggedToCounter(true);
      setStudentResultSaved(true);
    }
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const customStudyCount = customNotes.length + customAttachments.length;

  return (
    <div className="mt-4 pt-4 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
      {/* Assigned Banner (if teacher assigned this topic to student) */}
      {isAssignedToCurrentStudent && (
        <div className="px-4 py-3 rounded-2xl bg-purple-50 border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-purple-900 font-bold">
            <Award size={15} className="text-purple-600 shrink-0" />
            <span>
              Öğretmen Çalışma Ödevi{assignedDueDate ? ` · Son Tarih: ${assignedDueDate}` : ''}
            </span>
          </div>
          {assignedNote && (
            <p className="text-purple-800/90 font-medium w-full sm:w-auto">
              Not: {assignedNote}
            </p>
          )}
        </div>
      )}

      {/* Workspace Tab Header + Teacher Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/90 p-2 rounded-2xl border border-slate-200/80">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onChangeTab('study')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'study'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/70'
            }`}
          >
            <BookOpen size={14} />
            <span>Konu Çalışma</span>
            {customStudyCount > 0 && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-black tabular-nums ${
                  activeTab === 'study'
                    ? 'bg-purple-800 text-purple-100'
                    : 'bg-purple-100 text-purple-700'
                }`}
              >
                +{customStudyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeTab('questions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'questions'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/70'
            }`}
          >
            <HelpCircle size={14} />
            <span>Sorularla Çalışma</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-black tabular-nums ${
                activeTab === 'questions'
                  ? 'bg-purple-800 text-purple-100'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {allMcqs.length + allBlooms.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canStudentSelfTrack && onToggleStudentComplete && (
            <button
              type="button"
              onClick={onToggleStudentComplete}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs border ${
                topicStatus === 'completed'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                  : 'bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-300'
              }`}
            >
              <CheckCircle2 size={14} />
              <span>{topicStatus === 'completed' ? 'Tamamladım ✓' : 'Çalıştım / Tamamladım'}</span>
            </button>
          )}
          {!readOnly && onOpenUploadModal && (
            <button
              type="button"
              onClick={() =>
                onOpenUploadModal(activeTab === 'questions' ? 'question' : 'note')
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-purple-50 text-slate-700 hover:text-purple-800 border border-slate-200 hover:border-purple-300 text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus size={14} className="text-purple-600" />
              <span>Özel İçerik / Soru Ekle</span>
            </button>
          )}
          {!readOnly && onOpenSendModal && (
            <button
              type="button"
              onClick={() => onOpenSendModal(activeTab)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
            >
              <Send size={13} />
              <span>Ödev Gönder</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center px-2.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 text-xs font-bold transition-colors cursor-pointer"
            title="Çalışma alanını kapat"
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>

      {/* ================= TAB 1: KONU ÇALIŞMA ================= */}
      {activeTab === 'study' && (
        <div className="space-y-4">
          {/* Summary Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-purple-50/70 via-white to-slate-50/70 border border-purple-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                  <BookOpen size={14} />
                </span>
                <div>
                  <h5 className="text-sm font-black text-slate-900">Konu Özeti</h5>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {category} · {subject} · {topicName}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-purple-200/80 text-[11px] font-bold text-purple-800 tabular-nums">
                <Clock size={12} className="text-purple-600" />
                Önerilen Süre: ~{studyPack.studyMinutes} dk
              </span>
            </div>
            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700 font-medium">
              {studyPack.summary}
            </p>
          </div>

          {/* Core Concepts Grid */}
          <div className="space-y-2.5">
            <h5 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers size={14} className="text-purple-600" />
              Temel Kavramlar & Kurallar
            </h5>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {studyPack.keyConcepts.map((item, i) => (
                <div
                  key={`${item.term}_${i}`}
                  className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-1"
                >
                  <div className="text-xs font-black text-purple-900">{item.term}</div>
                  <p className="text-xs text-slate-600 leading-relaxed font-medium">
                    {item.definition}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Worked Examples */}
          <div className="space-y-2.5">
            <h5 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Lightbulb size={14} className="text-blue-600" />
              Çözümlü Örnekler
            </h5>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {studyPack.examples.map((ex, i) => (
                <div
                  key={`${ex.title}_${i}`}
                  className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2.5"
                >
                  <div className="text-xs font-black text-slate-900">{ex.title}</div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs font-semibold text-slate-800 leading-relaxed">
                    {ex.problem}
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-xs text-emerald-950 leading-relaxed whitespace-pre-line font-medium">
                    <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-700 mb-1">
                      Çözüm Adımları
                    </span>
                    {ex.solution}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Watch-outs & Exam Tips */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
            <h5 className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-amber-600" />
              Dikkat Noktaları & Sınav İpuçları
            </h5>
            <ul className="space-y-1.5">
              {studyPack.watchOuts.map((tip, idx) => (
                <li
                  key={idx}
                  className="text-xs text-amber-950/90 font-medium leading-relaxed flex items-start gap-2"
                >
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Teacher Custom Notes & Uploaded Files */}
          {(customNotes.length > 0 || customAttachments.length > 0) && (
            <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-xs font-black uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-indigo-600" />
                  Öğretmen Özel Notları & Materyalleri ({customStudyCount})
                </h5>
                {!readOnly && onOpenUploadModal && (
                  <button
                    type="button"
                    onClick={() => onOpenUploadModal('note')}
                    className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                  >
                    + Yeni Ekle
                  </button>
                )}
              </div>

              {customNotes.length > 0 && (
                <div className="space-y-2">
                  {customNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3.5 rounded-xl bg-white border border-indigo-100 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                            <FileText size={13} className="text-indigo-600" />
                            <span>{note.title}</span>
                          </div>
                          <div className="text-[10px] font-semibold text-slate-400">
                            {note.createdBy} · {new Date(note.createdAt).toLocaleDateString('tr-TR')}
                          </div>
                        </div>
                        {!readOnly && onDeleteCustomItem && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomItem('note', note.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Notu sil"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed font-medium">
                        {note.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {customAttachments.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {customAttachments.map((att) => (
                    <div
                      key={att.id}
                      className="p-3 rounded-xl bg-white border border-indigo-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                          <Paperclip size={14} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{att.title}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {att.fileName || att.externalUrl}
                            {att.fileSize ? ` · ${formatBytes(att.fileSize)}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {att.dataUrl && (
                          <a
                            href={att.dataUrl}
                            download={att.fileName || `${att.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold transition-colors"
                          >
                            <Download size={12} />
                            <span>İndir</span>
                          </a>
                        )}
                        {att.externalUrl && (
                          <a
                            href={att.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold transition-colors"
                          >
                            <ExternalLink size={12} />
                            <span>Aç</span>
                          </a>
                        )}
                        {!readOnly && onDeleteCustomItem && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomItem('attachment', att.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Materyali sil"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Transition to Sorularla Çalışma */}
          <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-400">
              Konu tekrarını tamamladıktan sonra çözümlü test ve basamaklı sorularla pekiştirebilirsiniz.
            </span>
            <button
              type="button"
              onClick={() => onChangeTab('questions')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <HelpCircle size={14} />
              <span>Sorularla Çalışmaya Geç →</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= TAB 2: SORULARLA ÇALIŞMA ================= */}
      {activeTab === 'questions' && (
        <div className="space-y-6">
          {/* SECTION A: Çözümlü Pekiştirme Testi */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div>
                <h5 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-purple-600" />
                  <span>Çözümlü Pekiştirme Testi</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/70 tabular-nums">
                    {allMcqs.length} Soru
                  </span>
                </h5>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Şıkkı işaretleyerek anında kontrol edebilir ve çözüm açıklamasını inceleyebilirsiniz.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {typeof lastTestTotal === 'number' && lastTestTotal > 0 && answeredCount === 0 && (
                  <span className="px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-800 tabular-nums">
                    Son Kayıtlı Sonuç: {lastTestCorrect ?? 0} / {lastTestTotal} Doğru
                  </span>
                )}
                {answeredCount > 0 && (
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800 tabular-nums">
                    Skor: {correctCount} / {answeredCount}
                  </span>
                )}
                {!readOnly && answeredCount === allMcqs.length && allMcqs.length > 0 && onAddSolvedQuestions && !loggedToCounter && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddSolvedQuestions(allMcqs.length);
                      setLoggedToCounter(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Plus size={13} />
                    <span>+{allMcqs.length} Çözülen Soruya Ekle</span>
                  </button>
                )}
                {answeredCount > 0 && (
                  <button
                    type="button"
                    onClick={resetMcqTest}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                  >
                    <RotateCcw size={12} />
                    <span>Sıfırla</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {allMcqs.map((q, qIdx) => {
                const chosen = selectedAnswers[q.id];
                const isAnswered = chosen !== undefined;
                const isCorrect = chosen === q.correctIndex;
                const showExp = isAnswered || Boolean(revealedMcqExplanations[q.id]);

                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-800 text-xs font-black flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                          {qIdx + 1}
                        </span>
                        <div className="space-y-1">
                          <p className="text-xs sm:text-[13px] font-bold text-slate-900 leading-relaxed">
                            {q.question}
                          </p>
                          {q.isCustom && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Öğretmen Sorusu{q.createdBy ? ` · ${q.createdBy}` : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedMcqExplanations((prev) => ({
                              ...prev,
                              [q.id]: !prev[q.id],
                            }))
                          }
                          className="text-[11px] font-bold text-purple-700 hover:text-purple-900 px-2 py-1 rounded-lg hover:bg-purple-50 cursor-pointer"
                        >
                          {showExp ? 'Çözümü Gizle' : 'Çözümü Gör'}
                        </button>
                        {!readOnly && q.isCustom && onDeleteCustomItem && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomItem('mcq', q.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Özel soruyu sil"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-0 sm:pl-8">
                      {q.options.map((opt, optIdx) => {
                        const isThisChosen = chosen === optIdx;
                        const isThisCorrect = optIdx === q.correctIndex;
                        let btnStyle =
                          'bg-white border-slate-200 text-slate-700 hover:border-purple-300 hover:bg-purple-50/40';
                        if (isAnswered) {
                          if (isThisCorrect) {
                            btnStyle = 'bg-emerald-50 border-emerald-400 text-emerald-900';
                          } else if (isThisChosen && !isThisCorrect) {
                            btnStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                          } else {
                            btnStyle = 'bg-white/70 border-slate-200/70 text-slate-400';
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleSelectMcqOption(q.id, optIdx)}
                            className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all flex items-start gap-2 cursor-pointer ${btnStyle}`}
                          >
                            <span className="font-black shrink-0">{OPTION_LETTERS[optIdx]})</span>
                            <span className="flex-1 leading-snug">{opt}</span>
                            {isAnswered && isThisCorrect && (
                              <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                            )}
                            {isAnswered && isThisChosen && !isThisCorrect && (
                              <XCircle size={14} className="text-rose-600 shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {showExp && (
                      <div
                        className={`ml-0 sm:ml-8 p-3 rounded-xl border text-xs leading-relaxed font-medium ${
                          isAnswered
                            ? isCorrect
                              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                              : 'bg-amber-50/80 border-amber-200 text-amber-950'
                            : 'bg-white border-purple-200 text-slate-700'
                        }`}
                      >
                        <span className="font-black mr-1.5">
                          Doğru Cevap ({OPTION_LETTERS[q.correctIndex]}):
                        </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Student Test Completion Confirmation Banner */}
            {canStudentSelfTrack && studentResultSaved && answeredCount === allMcqs.length && allMcqs.length > 0 && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                  <div className="text-xs">
                    <div className="font-black text-emerald-950 tabular-nums">
                      Pekiştirme testi tamamlandı: {correctCount} / {allMcqs.length} Doğru
                    </div>
                    <div className="text-emerald-800/90 font-medium">
                      Sonucunuz kaydedildi ve öğretmeninizin takip ekranına anlık yansıtıldı.
                    </div>
                  </div>
                </div>
                {onToggleStudentComplete && topicStatus !== 'completed' && (
                  <button
                    type="button"
                    onClick={onToggleStudentComplete}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    <CheckCircle2 size={14} />
                    <span>Konuyu Tamamladım İşaretle</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* SECTION B: Basamaklı Düşünme Soruları (Bloom Taksonomisi) */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div>
                <h5 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Sparkles size={16} className="text-purple-600" />
                  <span>Basamaklı Sorular (Kavrama · Analiz · Sentez · Değerlendirme)</span>
                </h5>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Üst düzey düşünme becerilerini geliştiren açık uçlu sorular ve açılır-kapanır çözüm anahtarı.
                </p>
              </div>

              <button
                type="button"
                onClick={toggleAllBloomSolutions}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer self-start sm:self-auto"
              >
                {allBloomsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                <span>{allBloomsOpen ? 'Tüm Çözümleri Kapat' : 'Tüm Çözümleri Aç'}</span>
              </button>
            </div>

            {/* Bloom Level Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setBloomFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  bloomFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tümü ({allBlooms.length})
              </button>
              {(['kavrama', 'analiz', 'sentez', 'degerlendirme'] as BloomLevel[]).map((lvl) => {
                const count = allBlooms.filter((q) => q.level === lvl).length;
                const meta = BLOOM_META[lvl];
                const active = bloomFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBloomFilter(lvl)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : `${meta.badgeBg} ${meta.badgeText} ${meta.border} hover:opacity-85`
                    }`}
                  >
                    {meta.label} ({count})
                  </button>
                );
              })}
            </div>

            {/* Bloom Question Cards */}
            <div className="space-y-3">
              {filteredBlooms.map((bq, idx) => {
                const meta = BLOOM_META[bq.level];
                const isOpen = Boolean(openBloomSolutions[bq.id]);
                return (
                  <div
                    key={bq.id}
                    className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${meta.badgeBg} ${meta.badgeText} ${meta.border}`}
                        >
                          {idx + 1}. {meta.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {meta.shortDesc}
                        </span>
                        {bq.isCustom && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Öğretmen Sorusu{bq.createdBy ? ` · ${bq.createdBy}` : ''}
                          </span>
                        )}
                      </div>
                      {!readOnly && bq.isCustom && onDeleteCustomItem && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomItem('bloom', bq.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Özel soruyu sil"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>

                    <p className="text-xs sm:text-[13px] font-bold text-slate-900 leading-relaxed">
                      {bq.question}
                    </p>

                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenBloomSolutions((prev) => ({
                            ...prev,
                            [bq.id]: !prev[bq.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200/80 text-xs font-bold transition-colors cursor-pointer"
                      >
                        {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        <span>{isOpen ? 'Çözüm / Cevap Anahtarını Gizle' : 'Çözüm / Cevap Anahtarını Göster'}</span>
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 animate-in fade-in duration-150">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                            Örnek Çözüm & Cevap Anahtarı
                          </div>
                          <p className="text-xs text-emerald-950 whitespace-pre-line leading-relaxed font-medium">
                            {bq.solution}
                          </p>
                          {bq.rubricHint && (
                            <p className="text-[11px] text-emerald-800/90 pt-1.5 border-t border-emerald-200/70 font-semibold">
                              Değerlendirme Ölçütü: {bq.rubricHint}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
