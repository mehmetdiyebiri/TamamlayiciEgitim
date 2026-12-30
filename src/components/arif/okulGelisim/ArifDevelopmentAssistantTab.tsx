import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  AssistantMessage,
  RecurringProblemCluster,
  TenQuestionDecisionResult,
} from '../../../types/okulGelisimPhase2';
import { maskSensitivePii } from '../../../utils/piiSanitizer';
import { StrategyDraftPreset } from './StrategicPlanningTab';

interface ArifDevelopmentAssistantTabProps {
  schoolName: string;
  schoolType: string;
  academicYear: string;
  aiEnabled: boolean;
  institutionalContext: string;
  knownStudentNames: string[];
  recurringProblems: RecurringProblemCluster[];
  isAdmin: boolean;
  onConvertDecisionToStrategy?: (preset: StrategyDraftPreset) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const TEN_STEP_LABELS: Array<{ key: keyof TenQuestionDecisionResult; number: number; label: string }> = [
  { key: 'q1_sorunNedir', number: 1, label: 'Sorun nedir?' },
  { key: 'q2_neZamandirDevamEdiyor', number: 2, label: 'Ne zamandır devam ediyor?' },
  { key: 'q3_hangiGruplariEtkiliyor', number: 3, label: 'Hangi grupları etkiliyor?' },
  { key: 'q4_verilerNeGosteriyor', number: 4, label: 'Okul verileri ne gösteriyor?' },
  { key: 'q5_olasiNedenler', number: 5, label: 'Olası nedenler neler?' },
  { key: 'q6_dahaOnceNeYapildi', number: 6, label: 'Daha önce ne yapıldı?' },
  { key: 'q7_uygulanabilirCozum', number: 7, label: 'Uygulanabilir somut çözüm nedir?' },
  { key: 'q8_basariGostergesi', number: 8, label: 'Başarı göstergesi ne olacak?' },
  { key: 'q9_sorumlu', number: 9, label: 'Sorumlu kim / hangi kurul?' },
  { key: 'q10_takvimVeIzleme', number: 10, label: 'Uygulama ve izleme takvimi nedir?' },
];

export const ArifDevelopmentAssistantTab: React.FC<ArifDevelopmentAssistantTabProps> = ({
  schoolName,
  schoolType,
  academicYear,
  aiEnabled,
  institutionalContext,
  knownStudentNames,
  recurringProblems,
  isAdmin,
  onConvertDecisionToStrategy,
  onToast,
}) => {
  const [mode, setMode] = useState<'qa' | 'ten_question_decision'>('ten_question_decision');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showContextPreview, setShowContextPreview] = useState(false);

  const quickPrompts = useMemo(() => {
    const prompts: string[] = [];
    if (recurringProblems.length > 0) {
      prompts.push(
        `${recurringProblems[0].themeLabel} alanında tekrarlayan sorunlar için 10 soruluk karar analizi ve somut eylem önerisi hazırla.`
      );
    }
    prompts.push(
      'Son yıllardaki 7 ana göstergeye göre okulumuzun en acil 3 kurumsal gelişim önceliği nelerdir?',
      'Zümre raporlarındaki ortak kazanım eksiklikleri ve materyal ihtiyaçları için gelecek yıl eylem planı öner.',
      'Yıllık Çalışma Programındaki görev dengesini ve eksik rapor başlıklarını iyileştirmek için somut adımlar nelerdir?'
    );
    return prompts.slice(0, 4);
  }, [recurringProblems]);

  const handleSubmit = async (customPrompt?: string) => {
    if (!aiEnabled || isLoading) return;
    const rawQ = (customPrompt ?? question).trim();
    if (!rawQ) return;

    // Mask any accidentally typed student name, T.C., phone, or email BEFORE leaving the browser
    const sanitizedQuestion = maskSensitivePii(rawQ, knownStudentNames);
    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      mode,
      text: sanitizedQuestion,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setQuestion('');
    setIsLoading(true);

    try {
      const resp = await fetch('/api/okul-gelisim/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          question: sanitizedQuestion,
          institutionalContext,
          schoolName,
          schoolType,
          academicYear,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'ARİF Gelişim Asistanı şu anda yanıt veremiyor.');
      }

      const assistantMsg: AssistantMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        mode,
        text: data.answer || '',
        decisionPlan: data.decisionPlan || undefined,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('ARİF Gelişim Asistanı error:', err);
      const errMsg = err?.message || 'Asistan yanıtı alınırken bir hata oluştu.';
      onToast(errMsg, 'error');
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          mode,
          text: `Yanıt alınamadı: ${errMsg}`,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConvertDecision = (plan: TenQuestionDecisionResult) => {
    if (!onConvertDecisionToStrategy) return;
    onConvertDecisionToStrategy({
      title: plan.title,
      indicatorKey: plan.recommendedIndicatorKey || 'kurumsalGelisim',
      relatedSectionId: plan.recommendedSectionId || 'sec_2_akademik',
      sorunNedir: plan.q1_sorunNedir,
      neZamandirDevamEdiyor: plan.q2_neZamandirDevamEdiyor,
      hangiGruplariEtkiliyor: plan.q3_hangiGruplariEtkiliyor,
      olasiNedenler: `${plan.q5_olasiNedenler}${plan.q4_verilerNeGosteriyor ? `\n(Veri Dayanağı: ${plan.q4_verilerNeGosteriyor})` : ''}`,
      dahaOnceNeYapildi: plan.q6_dahaOnceNeYapildi,
      uygulanabilirCozum: plan.q7_uygulanabilirCozum,
      basariGostergesi: plan.q8_basariGostergesi,
      sorumlu: plan.q9_sorumlu,
      takvim: plan.q10_takvimVeIzleme,
      source: 'from_assistant',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & KVKK Anonymization Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bot size={18} className="text-blue-600" />
              ARİF Gelişim Asistanı — Kurumsal Karar Destek ({academicYear})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Yalnızca {schoolName} okulunun toplulaştırılmış kurumsal verilerine dayanarak soru-cevap
              ve 10 soruluk karar mantığına uygun somut eylem önerileri üretir.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowContextPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Eye size={14} />
            Anonim Veri Özetini {showContextPreview ? 'Gizle' : 'İncele'}
            {showContextPreview ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* Privacy / PII Shield Strip */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-950">
          <ShieldCheck size={16} className="text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">KVKK ve Kişisel Veri Koruması Aktif:</span> Asistana hiçbir
            bireysel öğrenci adı, T.C. kimlik numarası, veli iletişim bilgisi veya kişisel öğrenci
            kaydı gönderilmez. Yalnızca toplulaştırılmış okul göstergeleri, yıllık rapor özetleri ve
            zümre ihtiyaçları anonimleştirilerek işlenir.
          </div>
        </div>

        {showContextPreview && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
              Asistana Sağlanan Anonimleştirilmiş Kurumsal Bağlam ({institutionalContext.length} karakter)
            </div>
            <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-mono max-h-60 overflow-y-auto leading-relaxed">
              {institutionalContext}
            </pre>
          </div>
        )}
      </div>

      {/* Disabled AI Guard */}
      {!aiEnabled ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2.5">
          <Lock size={28} className="mx-auto text-slate-400" />
          <div className="text-sm font-bold text-slate-800">
            Bu kurum için Yapay Zekâ Asistanı şu anda kapalı
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            ARİF Gelişim Asistanı yalnızca okulun yapay zekâ özelliği açık olduğunda etkinleşir.
            Kurum yöneticisi Yönetim Panelinden yapay zekâ desteğini etkinleştirdiğinde bu sekme
            otomatik olarak kullanılabilir hale gelir.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {/* Mode Selector Bar */}
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('ten_question_decision')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'ten_question_decision'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Compass size={14} /> 10 Soruluk Karar Mantığı Analizi
              </button>
              <button
                type="button"
                onClick={() => setMode('qa')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'qa'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare size={14} /> Serbest Kurumsal Soru-Cevap
              </button>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 size={13} /> Oturumu Temizle
              </button>
            )}
          </div>

          {/* Conversation / Analysis Workspace */}
          <div className="p-5 space-y-5">
            {/* Quick-start suggestions */}
            {messages.length === 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-700">
                  Okul verilerinize özel hızlı analiz önerileri:
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {quickPrompts.map((promptText, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSubmit(promptText)}
                      disabled={isLoading}
                      className="text-left rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-blue-50/50 hover:border-blue-200 p-3 text-xs text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Message Thread */}
            {messages.length > 0 && (
              <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'user' ? (
                      <div className="max-w-2xl rounded-xl bg-blue-600 text-white px-4 py-3 text-xs leading-relaxed">
                        <div className="text-[10px] font-semibold text-blue-100 mb-1">
                          {msg.mode === 'ten_question_decision'
                            ? '10 Soruluk Karar Mantığı Talebi'
                            : 'Kurumsal Soru'}
                        </div>
                        <div className="whitespace-pre-wrap">{msg.text}</div>
                      </div>
                    ) : msg.decisionPlan ? (
                      <div className="w-full rounded-xl border border-slate-200 bg-slate-50/40 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-semibold text-blue-700">
                              10 Soruluk Kurumsal Karar Mantığı Çıktısı
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              {msg.decisionPlan.title}
                            </div>
                          </div>
                          {isAdmin && onConvertDecisionToStrategy && (
                            <button
                              type="button"
                              onClick={() => handleConvertDecision(msg.decisionPlan!)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                            >
                              Stratejik Eylem Planına Aktar <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                          {TEN_STEP_LABELS.map((step) => {
                            const val = msg.decisionPlan?.[step.key];
                            return (
                              <div
                                key={step.key}
                                className="rounded-lg border border-slate-200/80 bg-white p-3 space-y-1"
                              >
                                <div className="text-[11px] font-bold text-slate-800">
                                  {step.number}. {step.label}
                                </div>
                                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                                  {typeof val === 'string' && val.trim() ? val : 'Veri bekleniyor'}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="max-w-3xl rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                    <Loader2 size={14} className="animate-spin text-blue-600" />
                    Kurumsal veriler inceleniyor ve eylem önerisi hazırlanıyor...
                  </div>
                )}
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
              className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100"
            >
              <textarea
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={
                  mode === 'ten_question_decision'
                    ? '10 soruluk karar mantığıyla analiz edilecek kurumsal sorunu veya hedefi yazın...'
                    : 'Okulunuzun yıllık verileri, zümre ihtiyaçları veya gelişim trendleri hakkında soru sorun...'
                }
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-blue-500 resize-none"
              />
              <button
                type="submit"
                disabled={isLoading || !question.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                {mode === 'ten_question_decision' ? 'Analiz Üret' : 'Sor'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
