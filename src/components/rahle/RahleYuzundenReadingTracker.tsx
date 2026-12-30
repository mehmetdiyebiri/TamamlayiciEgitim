import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  Edit3,
  Plus,
  Settings2,
  Trash2,
  TrendingUp,
  X
} from 'lucide-react';
import {
  RahleStudentProfile,
  RahleYuzundenDailyReading
} from '../../types/rahle';
import {
  CUZ_PER_HATIM,
  PAGES_PER_CUZ,
  PAGES_PER_HATIM,
  calculateYuzundenHatimStats
} from '../../utils/rahleData';
import { ConfirmModal } from '../ui/Modals';

interface RahleYuzundenReadingTrackerProps {
  profile: RahleStudentProfile;
  onUpdateProfile: (updatedFields: Partial<RahleStudentProfile>) => void;
  isStudent?: boolean;
}

const QUICK_PAGE_PRESETS = [40, 60, 70, 80, 100];

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const RahleYuzundenReadingTracker: React.FC<RahleYuzundenReadingTrackerProps> = ({
  profile,
  onUpdateProfile,
  isStudent = false
}) => {
  const readings = useMemo(
    () => profile.yuzundenDailyReadings || [],
    [profile.yuzundenDailyReadings]
  );
  const priorHatims = Math.max(0, Math.floor(Number(profile.yuzundenPriorHatims) || 0));

  const stats = useMemo(
    () => calculateYuzundenHatimStats(readings, priorHatims),
    [readings, priorHatims]
  );

  // Entry form state
  const [dateInput, setDateInput] = useState<string>(() => getTodayIso());
  const [pagesInput, setPagesInput] = useState<string>('60');
  const [noteInput, setNoteInput] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Prior completed hatims inline editor
  const [showPriorEditor, setShowPriorEditor] = useState(false);
  const [priorDraft, setPriorDraft] = useState<string>(String(priorHatims));

  // Build chronological rows with running totals so each row shows hatim completion milestone
  const enrichedRows = useMemo(() => {
    const asc = [...readings].sort((a, b) => {
      const byDate = (a.date || '').localeCompare(b.date || '');
      if (byDate !== 0) return byDate;
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

    let runningPages = 0;
    const withRunning = asc.map((item) => {
      const prevHatims = priorHatims + Math.floor(runningPages / PAGES_PER_HATIM);
      const pages = Math.max(0, Math.round(Number(item.pagesRead) || 0));
      runningPages += pages;
      const newHatims = priorHatims + Math.floor(runningPages / PAGES_PER_HATIM);
      const completedHatimJustNow = newHatims > prevHatims ? newHatims : null;
      const activeHatim = newHatims + 1;
      const activeCuz = Math.min(CUZ_PER_HATIM, Math.floor((runningPages % PAGES_PER_HATIM) / PAGES_PER_CUZ) + 1);
      return {
        ...item,
        runningPages,
        completedHatimJustNow,
        activeHatim,
        activeCuz
      };
    });

    return withRunning.reverse();
  }, [readings, priorHatims]);

  const showTempFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(null), 2600);
  };

  const handleSubmitReading = (e: React.FormEvent) => {
    e.preventDefault();
    if (isStudent) return;

    const parsedPages = Math.round(Number(pagesInput));
    if (!Number.isFinite(parsedPages) || parsedPages <= 0 || parsedPages > 3000) {
      return;
    }

    const cleanDate = dateInput || getTodayIso();
    const cleanNote = noteInput.trim();
    const nowIso = new Date().toISOString();

    let nextReadings: RahleYuzundenDailyReading[];
    if (editingId) {
      nextReadings = readings.map((r) =>
        r.id === editingId
          ? {
              ...r,
              date: cleanDate,
              pagesRead: parsedPages,
              note: cleanNote || undefined
            }
          : r
      );
      setEditingId(null);
      showTempFeedback('Okuma kaydı güncellendi.');
    } else {
      const entry: RahleYuzundenDailyReading = {
        id: `yuz_read_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: cleanDate,
        pagesRead: parsedPages,
        ...(cleanNote ? { note: cleanNote } : {}),
        createdAt: nowIso
      };
      nextReadings = [...readings, entry];
      showTempFeedback(`${parsedPages} sayfa yüzünden okuma kaydedildi.`);
    }

    onUpdateProfile({ yuzundenDailyReadings: nextReadings });
    setNoteInput('');
  };

  const handleStartEdit = (rec: RahleYuzundenDailyReading) => {
    if (isStudent) return;
    setEditingId(rec.id);
    setDateInput(rec.date || getTodayIso());
    setPagesInput(String(rec.pagesRead));
    setNoteInput(rec.note || '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setDateInput(getTodayIso());
    setPagesInput('60');
    setNoteInput('');
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetId || isStudent) return;
    const nextReadings = readings.filter((r) => r.id !== deleteTargetId);
    onUpdateProfile({ yuzundenDailyReadings: nextReadings });
    if (editingId === deleteTargetId) {
      handleCancelEdit();
    }
    setDeleteTargetId(null);
  };

  const handleSavePriorHatims = () => {
    if (isStudent) return;
    const val = Math.max(0, Math.min(99, Math.floor(Number(priorDraft) || 0)));
    onUpdateProfile({ yuzundenPriorHatims: val });
    setShowPriorEditor(false);
    showTempFeedback(`Önceki tamamlanan hatim sayısı ${val} olarak kaydedildi.`);
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-xs space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
        <div>
          <h2 className="text-base sm:text-lg font-black text-gray-900 flex items-center gap-2">
            <BookOpen size={18} className="text-amber-600 shrink-0" />
            <span>Günlük / Dönemlik Yüzünden Okuma &amp; Hatim Takibi</span>
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Günlük (örn. 60–80 sayfa) veya dönemlik okunan sayfa kayıtları girildikçe sistem her 30 cüzde (600 sayfa) otomatik olarak 1 hatim tamamlar ve sonraki hatme geçer.
          </p>
        </div>

        {!isStudent && (
          <div className="flex items-center gap-2 shrink-0">
            {feedbackMsg && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                {feedbackMsg}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setPriorDraft(String(priorHatims));
                setShowPriorEditor((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              title="Dijital takipten önce tamamlanan hatim sayısını ayarla"
            >
              <Settings2 size={13} />
              <span>Önceki Hatim ({priorHatims})</span>
            </button>
          </div>
        )}
      </div>

      {/* Optional Prior Hatim Inline Editor */}
      {showPriorEditor && !isStudent && (
        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-amber-950 font-medium">
            <strong className="font-bold">Önceki Tamamlanan Hatim Sayısı:</strong> Öğrenci bu sisteme geçmeden önce bitirdiği hatimler varsa buradan ekleyebilirsiniz. Sistem yeni girdiği her 600 sayfayı buna otomatik ekler.
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={99}
              value={priorDraft}
              onChange={(e) => setPriorDraft(e.target.value)}
              className="w-20 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-black text-gray-900 text-xs tabular-nums"
            />
            <button
              type="button"
              onClick={handleSavePriorHatims}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
            >
              Kaydet
            </button>
            <button
              type="button"
              onClick={() => setShowPriorEditor(false)}
              className="p-1.5 rounded-lg text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 4 Compact KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl p-4 bg-emerald-50/50 border border-emerald-200/80">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
            <span>Tamamlanan Hatim</span>
            <Award size={15} className="text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-black text-gray-900">{stats.completedHatims}</span>
            <span className="text-xs font-bold text-emerald-800">Hatim</span>
          </div>
          <div className="mt-1 text-[11px] text-gray-600 tabular-nums">
            {stats.autoCompletedHatims} sistemde · {stats.priorHatims} önceki
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-amber-50/50 border border-amber-200/80">
          <div className="flex items-center justify-between text-xs font-bold text-amber-900">
            <span>Kaçıncı Hatmi Okuyor</span>
            <BookOpen size={15} className="text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-black text-gray-900">{stats.currentHatimNumber}. Hatim</span>
          </div>
          <div className="mt-1 text-[11px] text-amber-900 font-semibold tabular-nums">
            {stats.currentCuzNumber}. Cüzde · {stats.pagesInCurrentHatim} / {PAGES_PER_HATIM} sayfa (%{stats.currentHatimPct})
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gray-50/80 border border-gray-200">
          <div className="flex items-center justify-between text-xs font-bold text-gray-600">
            <span>Günlük Ortalama</span>
            <TrendingUp size={15} className="text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-black text-gray-900">{stats.averageDailyPages}</span>
            <span className="text-xs font-bold text-gray-500">Sayfa / gün</span>
          </div>
          <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
            Son 7 gün: {stats.last7DaysPages} sayfa · {stats.readingDaysCount} gün
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gray-50/80 border border-gray-200">
          <div className="flex items-center justify-between text-xs font-bold text-gray-600">
            <span>Toplam Yüzünden</span>
            <Calendar size={15} className="text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-black text-gray-900">{stats.totalPagesRead}</span>
            <span className="text-xs font-bold text-gray-500">Sayfa</span>
          </div>
          <div className="mt-1 text-[11px] text-gray-500 tabular-nums">
            {stats.totalCuzDecimal} Cüz okundu ({stats.remainingPagesForNextHatim} syf kaldı)
          </div>
        </div>
      </div>

      {/* Active Hatim 30-Cüz Progress Strip */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-gray-800 tabular-nums">
            {stats.currentHatimNumber}. Hatim İlerlemesi:{' '}
            <span className="text-amber-800">
              {stats.completedCuzInCurrentHatim} / {CUZ_PER_HATIM} Cüz Tamamlandı
            </span>
            <span className="text-gray-400 mx-1.5">·</span>
            <span className="text-gray-600">
              {stats.pagesInCurrentHatim} / {PAGES_PER_HATIM} Sayfa
            </span>
          </div>
          <div className="text-[11px] font-semibold text-gray-500 tabular-nums">
            {stats.currentHatimNumber}. Hatmin bitmesine{' '}
            <strong className="text-gray-900">{stats.remainingPagesForNextHatim} sayfa</strong> kaldı
          </div>
        </div>

        <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-amber-600 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, stats.currentHatimPct)}%` }}
          />
        </div>

        {/* 30 Cüz Visual Cells */}
        <div className="grid grid-cols-10 sm:grid-cols-[repeat(15,minmax(0,1fr))] lg:grid-cols-[repeat(30,minmax(0,1fr))] gap-1">
          {Array.from({ length: CUZ_PER_HATIM }, (_, idx) => {
            const cuzNum = idx + 1;
            const isCompleted = cuzNum <= stats.completedCuzInCurrentHatim;
            const isActive =
              cuzNum === stats.currentCuzNumber && stats.pagesInCurrentHatim > 0 && !isCompleted;

            return (
              <div
                key={cuzNum}
                title={
                  isCompleted
                    ? `${cuzNum}. Cüz Tamamlandı (20/20 sayfa)`
                    : isActive
                    ? `${cuzNum}. Cüz Devam Ediyor (${stats.pagesInCurrentCuz}/20 sayfa)`
                    : `${cuzNum}. Cüz Bekliyor`
                }
                className={`h-7 rounded-md border text-[10px] font-bold flex items-center justify-center tabular-nums transition-colors ${
                  isCompleted
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : isActive
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}
              >
                {cuzNum}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Daily Reading Entry Form (Teachers Only) */}
      {!isStudent && (
        <form
          onSubmit={handleSubmitReading}
          className="pt-4 border-t border-gray-100 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-gray-800">
              {editingId ? 'Yüzünden Okuma Kaydını Düzenle' : 'Günlük / Dönemlik Yüzünden Okunan Sayfa Girişi'}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-gray-500">Hızlı seçim:</span>
              {QUICK_PAGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPagesInput(String(preset))}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer tabular-nums ${
                    Number(pagesInput) === preset
                      ? 'bg-amber-600 border-amber-600 text-white'
                      : 'bg-white border-gray-200 text-gray-700 hover:border-amber-300 hover:bg-amber-50'
                  }`}
                >
                  {preset} syf
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                Okuma Tarihi
              </label>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-900 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                Okunan Sayfa (Günlük / Dönemlik)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  max={3000}
                  value={pagesInput}
                  onChange={(e) => setPagesInput(e.target.value)}
                  required
                  placeholder="Örn: 60 - 80"
                  className="w-full px-3 py-2 pr-14 rounded-xl border border-gray-200 bg-white text-xs font-black text-gray-900 tabular-nums focus:outline-none focus:border-amber-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-gray-400">
                  sayfa
                </span>
              </div>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                Not / Okunan Cüz Aralığı (İsteğe Bağlı)
              </label>
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Örn: 11-14. cüzler seri okundu"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {editingId ? <Check size={14} /> : <Plus size={14} />}
                <span>{editingId ? 'Güncelle' : 'Kaydet'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-100 cursor-pointer"
                  title="Düzenlemeyi İptal Et"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {/* Reading History Log Table */}
      <div className="pt-2 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-black text-gray-800">
            Yüzünden Okuma Kayıt Geçmişi ({enrichedRows.length})
          </h3>
          {enrichedRows.length > 0 && (
            <span className="text-[11px] text-gray-500 tabular-nums">
              1 Cüz = 20 Sayfa · 1 Hatim = 30 Cüz (600 Sayfa)
            </span>
          )}
        </div>

        {enrichedRows.length === 0 ? (
          <div className="py-6 px-4 rounded-2xl bg-gray-50 border border-dashed border-gray-200 text-center text-xs text-gray-500">
            Henüz günlük yüzünden okuma kaydı girilmedi. Yukarıdan günlük okunan sayfa sayısını (örn. 60–80 sayfa) girerek hatim takibini başlatabilirsiniz.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-gray-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-500">
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Tarih</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Okunan Sayfa</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Cüz Karşılığı</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Hatim Durumu</th>
                  <th className="py-2.5 px-3">Not</th>
                  {!isStudent && (
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">İşlem</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {enrichedRows.map((row) => {
                  const cuzVal = Math.round((row.pagesRead / PAGES_PER_CUZ) * 10) / 10;
                  return (
                    <tr key={row.id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="py-2.5 px-3.5 font-bold text-gray-900 tabular-nums whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-2.5 px-3 text-right font-black text-amber-800 tabular-nums whitespace-nowrap">
                        {row.pagesRead} sayfa
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-gray-600 tabular-nums whitespace-nowrap">
                        {cuzVal} cüz
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.completedHatimJustNow ? (
                          <span className="font-black text-emerald-700">
                            {row.completedHatimJustNow}. Hatim Tamamlandı
                          </span>
                        ) : (
                          <span className="font-semibold text-gray-600 tabular-nums">
                            {row.activeHatim}. Hatim · {row.activeCuz}. Cüz
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-gray-600 max-w-xs truncate">
                        {row.note || <span className="text-gray-300">-</span>}
                      </td>
                      {!isStudent && (
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(row)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                              title="Düzenle"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetId(row.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Sil"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTargetId)}
        message="Bu günlük yüzünden okuma kaydını silmek istediğinize emin misiniz? Toplam sayfa ve hatim hesaplaması otomatik güncellenecektir."
        confirmText="Evet, Sil"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
