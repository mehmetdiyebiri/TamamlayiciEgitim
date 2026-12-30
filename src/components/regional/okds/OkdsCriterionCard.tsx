import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileCheck2,
  FilePlus2,
  History,
  Link2,
  Loader2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  OKDS_DECISION_META,
  OKDS_EVIDENCE_STATUS_META,
  OKDS_LEVEL_RUBRIC,
  OkdsCommissionDecision,
  OkdsCriterionDef,
  OkdsCriterionEvaluation,
  OkdsEvidenceStatus,
  OkdsLevel,
  OkdsSupportNeed,
} from '../../../data/arifOkdsCriteria';
import { calculateCriterionScore } from '../../../utils/arifOkdsService';

interface OkdsCriterionCardProps {
  def: OkdsCriterionDef;
  entry: OkdsCriterionEvaluation;
  maxPoints: number;
  isLocked: boolean;
  isAppealMode: boolean;
  aiEnabled: boolean;
  isLoadingAi: boolean;
  onUpdateEntry: (updater: (prev: OkdsCriterionEvaluation) => OkdsCriterionEvaluation) => void;
  onRequestAiSuggestion: () => void;
  onRecordRevisionWithReason: (
    nextLevel: OkdsLevel | null,
    nextDecision: OkdsCommissionDecision,
    nextRationale: string,
    reason: string
  ) => void;
}

export const OkdsCriterionCard: React.FC<OkdsCriterionCardProps> = ({
  def,
  entry,
  maxPoints,
  isLocked,
  isAppealMode,
  aiEnabled,
  isLoadingAi,
  onUpdateEntry,
  onRequestAiSuggestion,
  onRecordRevisionWithReason,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocUrl, setNewDocUrl] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  const computedScore = calculateCriterionScore(entry.commissionLevel, maxPoints);

  // Control 2: Contradiction warning
  const hasContradictionWarning =
    entry.evidenceStatus === 'contradictory' ||
    (entry.evidenceStatus === 'missing' &&
      entry.commissionLevel !== null &&
      entry.commissionLevel >= 3);

  // Control 3: Exceptional score rationale required
  const needsExceptionalRationale =
    (entry.commissionLevel === 0 || entry.commissionLevel === 4) &&
    entry.commissionRationale.trim().length < 15;

  // Control 4: Large YoY deviation (|delta| >= 2)
  const yoyDelta =
    entry.commissionLevel !== null && entry.previousYearLevel !== null
      ? entry.commissionLevel - entry.previousYearLevel
      : null;
  const hasLargeYoYDeviation = yoyDelta !== null && Math.abs(yoyDelta) >= 2;

  const handleSelectLevel = (lvl: OkdsLevel) => {
    if (isLocked) return;
    if (isAppealMode && entry.commissionLevel !== null && entry.commissionLevel !== lvl) {
      onRecordRevisionWithReason(
        lvl,
        entry.decision,
        entry.commissionRationale,
        revisionNote.trim() || `İtiraz/düzeltme kapsamında düzey ${entry.commissionLevel} → ${lvl} güncellendi`
      );
      setRevisionNote('');
      return;
    }

    onUpdateEntry((prev) => {
      const nextDelta =
        prev.previousYearLevel !== null ? Math.abs(lvl - prev.previousYearLevel) : 0;
      // Control 4: automatically mark for review when YoY deviation >= 2
      const nextDecision: OkdsCommissionDecision =
        nextDelta >= 2 ? 'review' : prev.decision;
      return {
        ...prev,
        commissionLevel: lvl,
        computedScore: calculateCriterionScore(lvl, maxPoints),
        decision: nextDecision,
      };
    });
  };

  const handleAddEvidenceDoc = () => {
    const title = newDocTitle.trim();
    if (!title || isLocked) return;
    onUpdateEntry((prev) => ({
      ...prev,
      evidenceDocs: [
        ...(prev.evidenceDocs || []),
        {
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          title,
          ...(newDocUrl.trim() ? { refUrl: newDocUrl.trim() } : {}),
          addedAt: new Date().toISOString(),
        },
      ],
    }));
    setNewDocTitle('');
    setNewDocUrl('');
  };

  const handleRemoveEvidenceDoc = (docId: string) => {
    if (isLocked) return;
    onUpdateEntry((prev) => ({
      ...prev,
      evidenceDocs: (prev.evidenceDocs || []).filter((d) => d.id !== docId),
    }));
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Criterion Header */}
      <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 flex-1 min-w-[260px]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-bold text-slate-900">{def.code}</span>
            <span aria-hidden="true">·</span>
            <span>Azami {maxPoints} puan</span>
            {def.isSupportProfile && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-rose-700">
                  Ayrı Güçlük Destek Profili (400 puana eklenmez)
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${OKDS_EVIDENCE_STATUS_META[entry.evidenceStatus].textClass}`}>
              Kanıt: {OKDS_EVIDENCE_STATUS_META[entry.evidenceStatus].label}
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${OKDS_DECISION_META[entry.decision].textClass}`}>
              Karar: {OKDS_DECISION_META[entry.decision].label}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">{def.title}</h3>
          <p className="text-xs text-slate-600">{def.evaluationFocus}</p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-[11px] text-slate-500">Otomatik Kriter Puanı</div>
            <div className="text-base font-bold text-slate-900 tabular-nums">
              {computedScore !== null ? (
                <>
                  {computedScore} <span className="text-xs font-normal text-slate-500">/ {maxPoints}</span>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-400">Düzey Seçilmedi</span>
              )}
            </div>
            {entry.previousYearLevel !== null && (
              <div className="text-[11px] text-slate-500 tabular-nums">
                Önceki Yıl: Düzey {entry.previousYearLevel} ({entry.previousYearScore ?? '—'} p)
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            title={expanded ? 'Daralt' : 'Genişlet'}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      {/* Special Rule & Control Warnings Strip */}
      {(def.specialRuleNote ||
        hasContradictionWarning ||
        needsExceptionalRationale ||
        hasLargeYoYDeviation ||
        !entry.evidenceReviewed) && (
        <div className="px-5 py-2.5 bg-slate-50/40 border-b border-slate-200 space-y-1.5 text-xs">
          {def.specialRuleNote && (
            <div className="flex items-start gap-2 text-slate-700">
              <ShieldAlert size={14} className="text-blue-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900">Kriter Kuralı:</strong> {def.specialRuleNote}
              </span>
            </div>
          )}
          {!entry.evidenceReviewed && (
            <div className="flex items-start gap-2 text-amber-800">
              <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Kontrol 1:</strong> Kanıtlar incelenip &quot;Kanıtları İnceledim&quot; onayı
                verilmeden bu değerlendirme kesinleştirilemez.
              </span>
            </div>
          )}
          {hasContradictionWarning && (
            <div className="flex items-start gap-2 text-rose-800">
              <AlertOctagon size={14} className="text-rose-600 shrink-0 mt-0.5" />
              <span>
                <strong>Kontrol 2 (Kanıt–Beyan Çelişkisi):</strong> Kanıt durumu çelişkili veya eksik
                kanıtla yüksek düzey (3–4) işaretlenmiş; açıklama ve doğrulama gereklidir.
              </span>
            </div>
          )}
          {needsExceptionalRationale && (
            <div className="flex items-start gap-2 text-rose-800">
              <AlertOctagon size={14} className="text-rose-600 shrink-0 mt-0.5" />
              <span>
                <strong>Kontrol 3 (İstisnai Puan Gerekçesi):</strong> Düzey {entry.commissionLevel} için
                en az 15 karakterlik yazılı komisyon gerekçesi zorunludur.
              </span>
            </div>
          )}
          {hasLargeYoYDeviation && (
            <div className="flex items-start gap-2 text-amber-900">
              <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Kontrol 4 (Önceki Yıla Göre Büyük Sapma):</strong> Önceki yıl Düzey{' '}
                {entry.previousYearLevel} → Bu yıl Düzey {entry.commissionLevel} (
                {yoyDelta! > 0 ? `+${yoyDelta}` : yoyDelta} düzey fark). Kriter incelemeye işaretlendi;
                gerekçesini açıklayınız.
              </span>
            </div>
          )}
        </div>
      )}

      {expanded && (
        <div className="p-5 space-y-5">
          {/* Row 1: School Statement, Auto ARİF Data, Evidence Docs & Previous Year */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: School Statement + Auto ARİF Data */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Okul Öz Değerlendirme Beyanı
                </label>
                <textarea
                  rows={3}
                  disabled={isLocked}
                  value={entry.schoolStatement}
                  onChange={(e) =>
                    onUpdateEntry((prev) => ({ ...prev, schoolStatement: e.target.value }))
                  }
                  placeholder="Okulun bu kritere ilişkin beyanı, yürüttüğü çalışmalar ve açıklaması..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-50"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                  <Database size={13} className="text-blue-600" />
                  Otomatik Çekilen ARİF Verisi (Salt Okunur Nesnel Özet)
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {entry.autoArifDataSummary || 'Bu kriter için otomatik ARİF kaydı bulunmuyor.'}
                </p>
              </div>
            </div>

            {/* Right: Evidence Documents + Review Gate + Previous Year */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Kanıt Dokümanları ({entry.evidenceDocs?.length || 0})
                </span>
                <span className="text-[11px] text-slate-500">
                  Örnek: {def.evidenceExamples.slice(0, 2).join(', ')}
                </span>
              </div>

              {/* Evidence List */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-3 space-y-2">
                {(!entry.evidenceDocs || entry.evidenceDocs.length === 0) ? (
                  <p className="text-xs text-slate-400">
                    Henüz kanıt dokümanı eklenmedi. Belge başlığı veya bağlantı ekleyebilirsiniz.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {entry.evidenceDocs.map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-slate-800 truncate">{d.title}</div>
                          {d.refUrl && (
                            <a
                              href={d.refUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline truncate max-w-full"
                            >
                              <Link2 size={11} /> {d.refUrl}
                            </a>
                          )}
                        </div>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveEvidenceDoc(d.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Kanıtı kaldır"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {!isLocked && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/70">
                    <input
                      type="text"
                      value={newDocTitle}
                      onChange={(e) => setNewDocTitle(e.target.value)}
                      placeholder="Kanıt başlığı (örn: İSG Tutanak PDF)..."
                      className="flex-1 min-w-[140px] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      value={newDocUrl}
                      onChange={(e) => setNewDocUrl(e.target.value)}
                      placeholder="Belge no / URL (opsiyonel)"
                      className="w-40 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddEvidenceDoc}
                      disabled={!newDocTitle.trim()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      <FilePlus2 size={13} /> Ekle
                    </button>
                  </div>
                )}
              </div>

              {/* Mandatory Evidence Review Checkbox (Control 1) */}
              <label
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                  entry.evidenceReviewed
                    ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                    : 'border-amber-200 bg-amber-50/50 text-amber-950'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={isLocked}
                  checked={entry.evidenceReviewed}
                  onChange={(e) =>
                    onUpdateEntry((prev) => ({ ...prev, evidenceReviewed: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <FileCheck2 size={15} className={entry.evidenceReviewed ? 'text-emerald-700' : 'text-amber-700'} />
                <span className="font-semibold">
                  Komisyon olarak bu kritere ait beyan, ARİF verisi ve kanıt dokümanlarını inceledim.
                </span>
              </label>
            </div>
          </div>

          {/* Row 2: Commission Evaluation Box vs Separate AI Advisory Suggestion Box (Control 7) */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 pt-3 border-t border-slate-200">
            {/* COMMISSION EVALUATION BOX (2/3 width) */}
            <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">
                  Komisyon Değerlendirmesi (Resmi Karar Alanı)
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  Formül: (Düzey / 4) × {maxPoints} puan
                </div>
              </div>

              {/* 0–4 Level Selector Buttons */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                  {OKDS_LEVEL_RUBRIC.map((rub) => {
                    const isSelected = entry.commissionLevel === rub.level;
                    const previewPts = calculateCriterionScore(rub.level, maxPoints);
                    return (
                      <button
                        key={rub.level}
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleSelectLevel(rub.level)}
                        className={`text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          isSelected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                          <span>Düzey {rub.level}</span>
                          <span>{previewPts} p</span>
                        </div>
                        <div
                          className={`text-[10px] leading-snug mt-0.5 line-clamp-2 ${
                            isSelected ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {rub.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {entry.commissionLevel !== null && (
                  <p className="text-[11px] text-slate-500">
                    <strong>{OKDS_LEVEL_RUBRIC[entry.commissionLevel].shortLabel}:</strong>{' '}
                    {OKDS_LEVEL_RUBRIC[entry.commissionLevel].description}
                  </p>
                )}
              </div>

              {/* Status / Support / Decision Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Kanıt Durumu
                  </label>
                  <select
                    disabled={isLocked}
                    value={entry.evidenceStatus}
                    onChange={(e) =>
                      onUpdateEntry((prev) => ({
                        ...prev,
                        evidenceStatus: e.target.value as OkdsEvidenceStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-50"
                  >
                    <option value="verified">Doğrulandı</option>
                    <option value="missing">Eksik</option>
                    <option value="contradictory">Çelişkili</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Destek Gereksinimi
                  </label>
                  <select
                    disabled={isLocked}
                    value={entry.supportNeeded}
                    onChange={(e) =>
                      onUpdateEntry((prev) => ({
                        ...prev,
                        supportNeeded: e.target.value as OkdsSupportNeed,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-50"
                  >
                    <option value="no">Yok</option>
                    <option value="yes">Var (İlçe Desteği Gerekli)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Komisyon Kararı
                  </label>
                  <select
                    disabled={isLocked}
                    value={entry.decision}
                    onChange={(e) => {
                      const nextDec = e.target.value as OkdsCommissionDecision;
                      if (isAppealMode && entry.decision !== nextDec) {
                        onRecordRevisionWithReason(
                          entry.commissionLevel,
                          nextDec,
                          entry.commissionRationale,
                          revisionNote.trim() || `İtiraz/düzeltme kapsamında karar güncellendi`
                        );
                        setRevisionNote('');
                      } else {
                        onUpdateEntry((prev) => ({ ...prev, decision: nextDec }));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-50"
                  >
                    <option value="approved">Onay</option>
                    <option value="revision">Düzeltme</option>
                    <option value="review">İnceleme</option>
                  </select>
                </div>
              </div>

              {/* Special Flags for B7 (Safety) & D4 (Personal Data Breach) */}
              {def.code === 'B7' && (
                <label className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-xs text-rose-950 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={Boolean(entry.criticalSafetyDeficiency)}
                    onChange={(e) =>
                      onUpdateEntry((prev) => ({
                        ...prev,
                        criticalSafetyDeficiency: e.target.checked,
                        decision: e.target.checked ? 'revision' : prev.decision,
                      }))
                    }
                    className="w-4 h-4 mt-0.5 rounded accent-rose-600"
                  />
                  <span>
                    <strong>Kritik Güvenlik Eksikliği Tespit Edildi (B7):</strong> Yüksek puanla telafi
                    edilemez; kaydedildiğinde otomatik olarak <strong>Acil Düzeltici Faaliyet Kaydı</strong>{' '}
                    açılır.
                  </span>
                </label>
              )}

              {def.code === 'D4' && (
                <label className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-xs text-rose-950 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={Boolean(entry.personalDataBreachFlag)}
                    onChange={(e) =>
                      onUpdateEntry((prev) => ({
                        ...prev,
                        personalDataBreachFlag: e.target.checked,
                        decision: e.target.checked ? 'review' : prev.decision,
                      }))
                    }
                    className="w-4 h-4 mt-0.5 rounded accent-rose-600"
                  />
                  <span>
                    <strong>Kişisel Veri İhlali Tespit Edildi (D4):</strong> Kaydedildiğinde ayrı bir{' '}
                    <strong>Güvenlik Olayı Kaydı</strong> otomatik olarak açılır.
                  </span>
                </label>
              )}

              {/* Rationale, Development Need, Recommended Action */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Komisyon Gerekçesi{' '}
                    {(entry.commissionLevel === 0 || entry.commissionLevel === 4 || hasLargeYoYDeviation) && (
                      <span className="text-rose-600">(Zorunlu)</span>
                    )}
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLocked}
                    value={entry.commissionRationale}
                    onChange={(e) =>
                      onUpdateEntry((prev) => ({ ...prev, commissionRationale: e.target.value }))
                    }
                    placeholder="Komisyonun düzey ve karar gerekçesini nesnel kanıtlara dayandırarak yazın..."
                    className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-blue-500 disabled:bg-slate-50 ${
                      needsExceptionalRationale ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Gelişim İhtiyacı
                    </label>
                    <textarea
                      rows={2}
                      disabled={isLocked}
                      value={entry.developmentNeed}
                      onChange={(e) =>
                        onUpdateEntry((prev) => ({ ...prev, developmentNeed: e.target.value }))
                      }
                      placeholder="Tespit edilen kurumsal gelişim ihtiyacı..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Önerilen Eylem
                    </label>
                    <textarea
                      rows={2}
                      disabled={isLocked}
                      value={entry.recommendedAction}
                      onChange={(e) =>
                        onUpdateEntry((prev) => ({ ...prev, recommendedAction: e.target.value }))
                      }
                      placeholder="Okul veya ilçe destek eylemi önerisi..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                {isAppealMode && !isLocked && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 space-y-1.5">
                    <label className="block text-[11px] font-bold text-amber-900">
                      İtiraz / Düzeltme Gerekçe Notu (Eski karar silinmeden tarihçeye eklenir)
                    </label>
                    <input
                      type="text"
                      value={revisionNote}
                      onChange={(e) => setRevisionNote(e.target.value)}
                      placeholder="Değişiklik yapmadan önce kısa itiraz/revizyon notu yazabilirsiniz..."
                      className="w-full rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-amber-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* SEPARATE AI ADVISORY BOX (1/3 width — Control 7!) */}
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/30 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                      <Bot size={15} className="text-indigo-600" />
                      AI Danışma Önerisi (Ayrı Kutu)
                    </div>
                    <p className="text-[11px] text-indigo-800/80 mt-0.5">
                      Komisyon değerlendirmesinden bağımsızdır ve bağlayıcı değildir.
                    </p>
                  </div>
                </div>

                {entry.aiSuggestion ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-lg border border-indigo-200/70 bg-white px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-600 font-medium">AI Önerilen Düzey:</span>
                      <span className="font-bold text-indigo-700 tabular-nums">
                        {entry.aiSuggestion.suggestedLevel !== null
                          ? `Düzey ${entry.aiSuggestion.suggestedLevel} (${calculateCriterionScore(
                              entry.aiSuggestion.suggestedLevel,
                              maxPoints
                            )} p)`
                          : 'Belirtilmedi'}
                      </span>
                    </div>
                    <div className="rounded-lg border border-indigo-200/70 bg-white p-2.5 space-y-1">
                      <div className="text-[11px] font-bold text-slate-800">AI Ön Analiz Notu</div>
                      <p className="text-slate-700 leading-relaxed">{entry.aiSuggestion.rationale}</p>
                    </div>
                    <div className="rounded-lg border border-indigo-200/70 bg-white p-2.5 space-y-1">
                      <div className="text-[11px] font-bold text-slate-800">AI Eylem Önerisi</div>
                      <p className="text-slate-700 leading-relaxed">
                        {entry.aiSuggestion.suggestedAction}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-indigo-200 bg-white/70 p-4 text-xs text-slate-500 text-center">
                    {aiEnabled
                      ? 'Okul beyanı, kanıt başlıkları ve otomatik ARİF verilerine göre ayrı yapay zekâ danışma önerisi alabilirsiniz.'
                      : 'Yapay zekâ önerisi şu anda devre dışı.'}
                  </div>
                )}
              </div>

              {aiEnabled && !isLocked && (
                <button
                  type="button"
                  onClick={onRequestAiSuggestion}
                  disabled={isLoadingAi}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-300 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
                >
                  {isLoadingAi ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Öneri Hazırlanıyor...
                    </>
                  ) : (
                    <>
                      <Bot size={14} /> {entry.aiSuggestion ? 'AI Önerisini Yenile' : 'Ayrı AI Önerisi Al'}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Row 3: Immutable Decision & Appeal History (Control 6) */}
          {entry.history && entry.history.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
              >
                <History size={14} />
                Karar &amp; İtiraz Tarihçesi ({entry.history.length} önceki kayıt korundu)
                {showHistory ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {showHistory && (
                <div className="mt-2 space-y-1.5">
                  {[...entry.history].reverse().map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs space-y-0.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-bold text-slate-800">
                          {h.changedBy} · {h.changeType === 'appeal' ? 'İtiraz' : 'Düzeltme'}
                        </span>
                        <span className="tabular-nums">{h.changedAt.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                      <div className="text-slate-700 tabular-nums">
                        Önceki: <strong>Düzey {h.previousLevel ?? '—'}</strong> ({h.previousScore ?? '—'} p,{' '}
                        {OKDS_DECISION_META[h.previousDecision]?.label}) → Yeni:{' '}
                        <strong>Düzey {h.newLevel ?? '—'}</strong> ({OKDS_DECISION_META[h.newDecision]?.label})
                      </div>
                      {h.reason && <div className="text-slate-600">Gerekçe: {h.reason}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subtle Reviewed Check Indicator */}
          {entry.evidenceReviewed && entry.commissionLevel !== null && !needsExceptionalRationale && (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 size={13} /> Kriter temel kontrolleri tamamlandı.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
