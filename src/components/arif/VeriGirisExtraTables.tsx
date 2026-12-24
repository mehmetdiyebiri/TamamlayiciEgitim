import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  DownloadCloud,
  Loader2,
  Plus,
  RefreshCw,
  Target,
  Trash2,
} from 'lucide-react';
import { extractStudentNoAndName } from '../../lib/utils';
import {
  HaftalikOkumaDoc,
  HaftalikOkumaStudentRow,
  KATILIM_DUZEYI_OPTIONS,
  KatilimDuzeyiType,
  OGRENME_STILI_OPTIONS,
  OgretmenGorusStudentRow,
  OgretmenGorusleriDoc,
  OkumaKonusmaDoc,
  OkumaKonusmaStudentRow,
  REHBERLIK_ANKET_COLUMNS,
  RehberlikAnketDoc,
  RehberlikAnketFieldKey,
  RehberlikAnketStudentRow,
  computeHaftalikOkumaStats,
  getNextReadingWeekLabel,
  getStudentRowKey,
  isoToTrDotDate,
  parseReadingCellValue,
} from '../../utils/veriGirisService';

// ============================================================
// TABLO 5: OKUMA HIZI VE KONUŞMA ANALİZ TABLOSU
// ============================================================
interface OkumaKonusmaTableViewProps {
  docData: OkumaKonusmaDoc;
  classStudents: string[];
  filteredStudents: string[];
  isReadOnly: boolean;
  isSyncing: boolean;
  onUpdateMeasurementDate: (val: string) => void;
  onUpdateRow: (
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
  ) => void;
  onSyncFromModules: (overwrite: boolean) => void;
}

const createEmptyOkumaRow = (studentName: string): OkumaKonusmaStudentRow => ({
  studentName,
  wpm1Min: '',
  comprehensionPct: '',
  speechDurationSec: '',
  totalWords: '',
  uniqueWords: '',
  sentenceFluency: '',
  meaningIntegrity: '',
});

export const OkumaKonusmaTableView: React.FC<OkumaKonusmaTableViewProps> = ({
  docData,
  classStudents,
  filteredStudents,
  isReadOnly,
  isSyncing,
  onUpdateMeasurementDate,
  onUpdateRow,
  onSyncFromModules,
}) => {
  const [overwriteSync, setOverwriteSync] = useState(false);

  const avgStats = useMemo(() => {
    const calcAvg = (getter: (r: OkumaKonusmaStudentRow) => string) => {
      let sum = 0;
      let count = 0;
      classStudents.forEach((s) => {
        const row = docData.rows[getStudentRowKey(s)];
        if (!row) return;
        const n = Number(String(getter(row) || '').replace(',', '.'));
        if (!Number.isNaN(n) && String(getter(row) || '').trim() !== '') {
          sum += n;
          count += 1;
        }
      });
      return count > 0 ? (sum / count).toFixed(1) : '—';
    };

    return {
      wpm: calcAvg((r) => r.wpm1Min),
      comp: calcAvg((r) => r.comprehensionPct),
      dur: calcAvg((r) => r.speechDurationSec),
      tot: calcAvg((r) => r.totalWords),
      uniq: calcAvg((r) => r.uniqueWords),
    };
  }, [classStudents, docData.rows]);

  return (
    <div className="space-y-4">
      {/* Measurement Date + One-Click Sync Bar */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2.5 flex-wrap">
          <label className="text-xs font-extrabold text-gray-600 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar size={14} className="text-blue-600" />
            Ölçüm Tarihi:
          </label>
          <input
            type="text"
            disabled={isReadOnly}
            value={docData.measurementDate || ''}
            onChange={(e) => onUpdateMeasurementDate(e.target.value)}
            placeholder="Örn. Aralık başı / 15.12.2026"
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-800 w-56 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-50"
          />
          <span className="text-[11px] font-medium text-gray-400">
            Üst başlık, alt bilgi ve Excel/Yazdır çıktısında yer alır
          </span>
        </div>

        {!isReadOnly && (
          <div className="flex items-center gap-3 flex-wrap">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={overwriteSync}
                onChange={(e) => setOverwriteSync(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Dolu hücrelerin üzerine yaz
            </label>
            <button
              type="button"
              disabled={isSyncing || classStudents.length === 0}
              onClick={() => onSyncFromModules(overwriteSync)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
            >
              {isSyncing ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <RefreshCw size={14} />
              )}
              <span>Hızlı Okuma &amp; Portfolyodan Çek</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Table */}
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
                  <th className="sticky top-0 z-20 bg-blue-50/80 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-blue-900 min-w-[115px]">
                    1 Dakikadaki Hız
                    <div className="text-[10px] font-semibold text-blue-600/80">kelime/dk</div>
                  </th>
                  <th className="sticky top-0 z-20 bg-blue-50/80 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-blue-900 min-w-[100px]">
                    Anlama (%)
                  </th>
                  <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-gray-800 min-w-[120px]">
                    Konuşma Süresi (sn)
                  </th>
                  <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-gray-800 min-w-[110px]">
                    Toplam Kelime
                  </th>
                  <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-gray-800 min-w-[110px]">
                    Farklı Kelime
                  </th>
                  <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[145px]">
                    Cümle Düzgünlük
                  </th>
                  <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[145px]">
                    Anlam Bütünlük
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((rawName, idx) => {
                  const { no, name } = extractStudentNoAndName(rawName);
                  const rowKey = getStudentRowKey(rawName);
                  const row = docData.rows[rowKey] || createEmptyOkumaRow(rawName);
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

                      <td className="border-b border-r border-gray-200/80 px-2 py-1.5 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isReadOnly}
                          value={row.wpm1Min || ''}
                          onChange={(e) => onUpdateRow(rawName, { wpm1Min: e.target.value })}
                          placeholder="—"
                          className="w-20 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-center font-bold tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline font-bold tabular-nums">
                          {row.wpm1Min || '—'}
                        </span>
                      </td>

                      <td className="border-b border-r border-gray-200/80 px-2 py-1.5 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isReadOnly}
                          value={row.comprehensionPct || ''}
                          onChange={(e) =>
                            onUpdateRow(rawName, { comprehensionPct: e.target.value })
                          }
                          placeholder="%"
                          className="w-16 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-center font-bold tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline font-bold tabular-nums">
                          {row.comprehensionPct ? `%${row.comprehensionPct}` : '—'}
                        </span>
                      </td>

                      <td className="border-b border-r border-gray-200/80 px-2 py-1.5 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isReadOnly}
                          value={row.speechDurationSec || ''}
                          onChange={(e) =>
                            onUpdateRow(rawName, { speechDurationSec: e.target.value })
                          }
                          placeholder="sn"
                          className="w-20 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-center font-semibold tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline tabular-nums">
                          {row.speechDurationSec || '—'}
                        </span>
                      </td>

                      <td className="border-b border-r border-gray-200/80 px-2 py-1.5 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isReadOnly}
                          value={row.totalWords || ''}
                          onChange={(e) => onUpdateRow(rawName, { totalWords: e.target.value })}
                          placeholder="—"
                          className="w-20 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-center font-semibold tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline tabular-nums">
                          {row.totalWords || '—'}
                        </span>
                      </td>

                      <td className="border-b border-r border-gray-200/80 px-2 py-1.5 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={isReadOnly}
                          value={row.uniqueWords || ''}
                          onChange={(e) => onUpdateRow(rawName, { uniqueWords: e.target.value })}
                          placeholder="—"
                          className="w-20 px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-center font-semibold tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline tabular-nums">
                          {row.uniqueWords || '—'}
                        </span>
                      </td>

                      <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={row.sentenceFluency || ''}
                          onChange={(e) =>
                            onUpdateRow(rawName, { sentenceFluency: e.target.value })
                          }
                          placeholder="Örn. İyi / 4"
                          className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline text-gray-800">
                          {row.sentenceFluency || '—'}
                        </span>
                      </td>

                      <td className="border-b border-gray-200/80 px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={row.meaningIntegrity || ''}
                          onChange={(e) =>
                            onUpdateRow(rawName, { meaningIntegrity: e.target.value })
                          }
                          placeholder="Örn. Çok İyi / 5"
                          className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                        />
                        <span className="hidden print:inline text-gray-800">
                          {row.meaningIntegrity || '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr className="bg-blue-50/70 border-t-2 border-blue-200">
                  <td
                    colSpan={2}
                    className="sticky left-0 z-10 bg-blue-100/80 border-r-2 border-blue-200 px-3.5 py-2.5 font-extrabold text-blue-900"
                  >
                    Sınıf Ortalaması
                  </td>
                  <td className="border-r border-blue-200 px-2 py-2.5 text-center font-extrabold text-blue-900 tabular-nums">
                    {avgStats.wpm}
                  </td>
                  <td className="border-r border-blue-200 px-2 py-2.5 text-center font-extrabold text-blue-900 tabular-nums">
                    {avgStats.comp !== '—' ? `%${avgStats.comp}` : '—'}
                  </td>
                  <td className="border-r border-blue-200 px-2 py-2.5 text-center font-extrabold text-blue-900 tabular-nums">
                    {avgStats.dur}
                  </td>
                  <td className="border-r border-blue-200 px-2 py-2.5 text-center font-extrabold text-blue-900 tabular-nums">
                    {avgStats.tot}
                  </td>
                  <td className="border-r border-blue-200 px-2 py-2.5 text-center font-extrabold text-blue-900 tabular-nums">
                    {avgStats.uniq}
                  </td>
                  <td
                    colSpan={2}
                    className="px-3 py-2.5 text-xs font-bold text-blue-900"
                  >
                    Ölçüm Tarihi:{' '}
                    <span className="font-extrabold">
                      {docData.measurementDate || 'Belirtilmedi'}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// TABLO 6: ÖĞRETMEN GÖRÜŞLERİ TABLOSU
// ============================================================
interface OgretmenGorusleriTableViewProps {
  docData: OgretmenGorusleriDoc;
  classStudents: string[];
  filteredStudents: string[];
  isReadOnly: boolean;
  onUpdateRow: (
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
  ) => void;
}

const createEmptyOgretmenGorusRow = (studentName: string): OgretmenGorusStudentRow => ({
  studentName,
  ilgiAlani: '',
  basariliDers: '',
  sinifKatilim: '',
  sosyalGelisim: '',
  ogrenmeStili: '',
  gelisebilirAlani: '',
  ozguGucluk: '',
  onerilenEtkinlik: '',
  onerilenYontem: '',
});

const getKatilimBadgeClass = (val: KatilimDuzeyiType) => {
  if (val === 'Çok Yüksek') return 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold';
  if (val === 'Yüksek') return 'bg-blue-50 border-blue-300 text-blue-800 font-bold';
  if (val === 'Orta') return 'bg-amber-50 border-amber-300 text-amber-800 font-bold';
  if (val === 'Düşük') return 'bg-rose-50 border-rose-300 text-rose-700 font-bold';
  return 'bg-white border-gray-200 text-gray-500';
};

export const OgretmenGorusleriTableView: React.FC<OgretmenGorusleriTableViewProps> = ({
  docData,
  classStudents,
  filteredStudents,
  isReadOnly,
  onUpdateRow,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
      <datalist id="arif-ogrenme-stili-options">
        {OGRENME_STILI_OPTIONS.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>

      {classStudents.length === 0 ? (
        <div className="p-10 text-center text-gray-500 text-sm">
          Seçili şubede kayıtlı öğrenci bulunmuyor.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[68vh] print:max-h-none print:overflow-visible">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100">
                <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-700 w-[60px] min-w-[60px]">
                  No
                </th>
                <th className="sticky left-[60px] top-0 z-30 bg-gray-100 border-b-2 border-r-2 border-gray-200 px-3.5 py-3 text-left font-extrabold text-gray-800 min-w-[180px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                  Adı Soyadı
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[155px]">
                  İlgi Alanı
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[145px]">
                  Başarılı Ders
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-gray-800 min-w-[140px]">
                  Öğrencinin Sınıf Katılım Düzeyi
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[165px]">
                  Sosyal Gelişim
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[150px]">
                  Öğrenme Stili
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[170px]">
                  Gelişebilir Alanı
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[180px]">
                  Öğrenciye Özgü Güçlük
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[205px]">
                  Önerilen Etkinlik, Kulüp veya Ek Çalışma
                </th>
                <th className="sticky top-0 z-20 bg-gray-100 border-b-2 border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[215px]">
                  Eğitim-Öğretim Sürecini Artırmak İçin Önerilen Yöntem
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((rawName, idx) => {
                const { no, name } = extractStudentNoAndName(rawName);
                const rowKey = getStudentRowKey(rawName);
                const row = docData.rows[rowKey] || createEmptyOgretmenGorusRow(rawName);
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
                      className={`sticky left-[60px] z-10 ${stickyBg} border-b border-r-2 border-gray-200 px-3.5 py-2 font-bold text-gray-900 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]`}
                    >
                      {name || rawName}
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.ilgiAlani || ''}
                        onChange={(e) => onUpdateRow(rawName, { ilgiAlani: e.target.value })}
                        placeholder="İlgi alanı..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.ilgiAlani || '—'}</span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.basariliDers || ''}
                        onChange={(e) => onUpdateRow(rawName, { basariliDers: e.target.value })}
                        placeholder="Örn. Matematik, Fen..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.basariliDers || '—'}</span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5 text-center">
                      <select
                        disabled={isReadOnly}
                        value={row.sinifKatilim || ''}
                        onChange={(e) =>
                          onUpdateRow(rawName, {
                            sinifKatilim: e.target.value as KatilimDuzeyiType,
                          })
                        }
                        className={`w-full px-2 py-1.5 rounded-lg border text-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 print:hidden ${getKatilimBadgeClass(
                          row.sinifKatilim || ''
                        )}`}
                      >
                        {KATILIM_DUZEYI_OPTIONS.map((opt) => (
                          <option key={opt.value || 'empty'} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <span className="hidden print:inline font-bold">
                        {row.sinifKatilim || '—'}
                      </span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.sosyalGelisim || ''}
                        onChange={(e) => onUpdateRow(rawName, { sosyalGelisim: e.target.value })}
                        placeholder="İletişim, akran uyumu..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.sosyalGelisim || '—'}</span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        list="arif-ogrenme-stili-options"
                        disabled={isReadOnly}
                        value={row.ogrenmeStili || ''}
                        onChange={(e) => onUpdateRow(rawName, { ogrenmeStili: e.target.value })}
                        placeholder="Görsel / İşitsel..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.ogrenmeStili || '—'}</span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.gelisebilirAlani || ''}
                        onChange={(e) =>
                          onUpdateRow(rawName, { gelisebilirAlani: e.target.value })
                        }
                        placeholder="Gelişebilir alan..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.gelisebilirAlani || '—'}</span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.ozguGucluk || ''}
                        onChange={(e) => onUpdateRow(rawName, { ozguGucluk: e.target.value })}
                        placeholder="Varsa güçlük..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.ozguGucluk || '—'}</span>
                    </td>

                    <td className="border-b border-r border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.onerilenEtkinlik || ''}
                        onChange={(e) =>
                          onUpdateRow(rawName, { onerilenEtkinlik: e.target.value })
                        }
                        placeholder="Kulüp / etüt / etkinlik..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.onerilenEtkinlik || '—'}</span>
                    </td>

                    <td className="border-b border-gray-200/80 px-2 py-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={row.onerilenYontem || ''}
                        onChange={(e) => onUpdateRow(rawName, { onerilenYontem: e.target.value })}
                        placeholder="Önerilen yöntem..."
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 print:hidden"
                      />
                      <span className="hidden print:inline">{row.onerilenYontem || '—'}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ============================================================
// TABLO 7: REHBERLİK ANKET SONUÇLARI SINIF LİSTE TABLOSU
// ============================================================
interface RehberlikAnketTableViewProps {
  docData: RehberlikAnketDoc;
  classStudents: string[];
  filteredStudents: string[];
  isReadOnly: boolean;
  availableGuidanceCount: number;
  onUpdateField: (rawStudentName: string, field: RehberlikAnketFieldKey, value: string) => void;
  onSyncFromGuidance: (overwrite: boolean) => void;
}

const createEmptyRehberlikRow = (studentName: string): RehberlikAnketStudentRow => ({
  studentName,
  akademikBenlik: '',
  benlikTasarim: '',
  burdonDikkat: '',
  calismaDavranisi: '',
  cokluZeka: '',
  ogrenmeStili: '',
  sinavKaygisi: '',
});

export const RehberlikAnketTableView: React.FC<RehberlikAnketTableViewProps> = ({
  docData,
  classStudents,
  filteredStudents,
  isReadOnly,
  availableGuidanceCount,
  onUpdateField,
  onSyncFromGuidance,
}) => {
  const [overwriteSync, setOverwriteSync] = useState(false);

  return (
    <div className="space-y-4">
      {/* Auto-Pull Guidance Surveys Bar */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="text-xs text-gray-600">
          <span className="font-bold text-gray-800">Rehberlik Envanter Entegrasyonu: </span>
          Sistemde mevcut Rehberlik anket yanıtları varsa tek tıkla özet sonuçlar çekilebilir; olmayan veya güncellenecek alanlar rehber öğretmen / şube rehber öğretmeni tarafından doğrudan girilebilir.
          {availableGuidanceCount > 0 && (
            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 font-bold">
              {availableGuidanceCount} anket kaydı mevcut
            </span>
          )}
        </div>

        {!isReadOnly && (
          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={overwriteSync}
                onChange={(e) => setOverwriteSync(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Dolu hücrelerin üzerine yaz
            </label>
            <button
              type="button"
              disabled={classStudents.length === 0}
              onClick={() => onSyncFromGuidance(overwriteSync)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
            >
              <DownloadCloud size={14} />
              <span>Rehberlik Anketlerinden Çek</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        {classStudents.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">
            Seçili şubede kayıtlı öğrenci bulunmuyor.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[66vh] print:max-h-none print:overflow-visible">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-gray-100">
                  <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b-2 border-r border-gray-200 px-3 py-3 text-left font-extrabold text-gray-700 w-[64px] min-w-[64px]">
                    No
                  </th>
                  <th className="sticky left-[64px] top-0 z-30 bg-gray-100 border-b-2 border-r-2 border-gray-200 px-3.5 py-3 text-left font-extrabold text-gray-800 min-w-[185px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                    Adı Soyadı
                  </th>
                  {REHBERLIK_ANKET_COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2.5 py-3 text-left font-extrabold text-gray-800 min-w-[165px]"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((rawName, idx) => {
                  const { no, name } = extractStudentNoAndName(rawName);
                  const rowKey = getStudentRowKey(rawName);
                  const row = docData.rows[rowKey] || createEmptyRehberlikRow(rawName);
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
                        className={`sticky left-[64px] z-10 ${stickyBg} border-b border-r-2 border-gray-200 px-3.5 py-2 font-bold text-gray-900 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.05)]`}
                      >
                        {name || rawName}
                      </td>
                      {REHBERLIK_ANKET_COLUMNS.map((col) => (
                        <td
                          key={col.key}
                          className="border-b border-r border-gray-200/80 px-2 py-1.5"
                        >
                          <input
                            type="text"
                            disabled={isReadOnly}
                            value={row[col.key] || ''}
                            onChange={(e) => onUpdateField(rawName, col.key, e.target.value)}
                            placeholder={col.placeholder}
                            className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-gray-50 print:hidden"
                          />
                          <span className="hidden print:inline text-gray-800">
                            {row[col.key] || '—'}
                          </span>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// TABLO 8: HAFTALIK OKUMA TAKİP ÇİZELGESİ
// ============================================================
interface HaftalikOkumaTableViewProps {
  docData: HaftalikOkumaDoc;
  classStudents: string[];
  filteredStudents: string[];
  isReadOnly: boolean;
  defaultTargetPages?: number;
  onUpdateTargetPages: (target: number) => void;
  onAddWeek: (weekLabel: string) => void;
  onRemoveWeek: (weekLabel: string) => void;
  onUpdateCell: (rawStudentName: string, weekLabel: string, value: string) => void;
}

const createEmptyReadingRow = (studentName: string): HaftalikOkumaStudentRow => ({
  studentName,
  entries: {},
});

export const HaftalikOkumaTableView: React.FC<HaftalikOkumaTableViewProps> = ({
  docData,
  classStudents,
  filteredStudents,
  isReadOnly,
  defaultTargetPages = 50,
  onUpdateTargetPages,
  onAddWeek,
  onRemoveWeek,
  onUpdateCell,
}) => {
  const [customDateIso, setCustomDateIso] = useState<string>('');
  const weeks = docData.weeks || [];
  const targetPages =
    docData.weeklyTargetPages > 0 ? docData.weeklyTargetPages : defaultTargetPages;

  const stats = useMemo(
    () => computeHaftalikOkumaStats(classStudents, weeks, docData.rows, targetPages),
    [classStudents, weeks, docData.rows, targetPages]
  );

  const handleQuickAddWeek = () => {
    const label = customDateIso
      ? isoToTrDotDate(customDateIso)
      : getNextReadingWeekLabel(weeks);
    onAddWeek(label);
    setCustomDateIso('');
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-blue-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
            Sınıf Genel Okuma Ortalaması
          </div>
          <div className="mt-1 flex items-baseline justify-between tabular-nums">
            <span className="text-2xl font-extrabold text-blue-700">
              {stats.classOverallAverage !== null ? `${stats.classOverallAverage}` : '—'}
            </span>
            <span className="text-xs font-bold text-gray-500">sayfa / hafta</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
            Toplam Okunan Sayfa
          </div>
          <div className="mt-1 flex items-baseline justify-between tabular-nums">
            <span className="text-2xl font-extrabold text-emerald-700">
              {stats.totalPagesClass.toLocaleString('tr-TR')}
            </span>
            <span className="text-xs font-bold text-gray-500">
              {stats.totalNumericEntries} kayıt
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
            Haftalık Hedef &amp; Hafta Sayısı
          </div>
          <div className="mt-1 flex items-baseline justify-between tabular-nums">
            <span className="text-2xl font-extrabold text-gray-800">{targetPages} syf</span>
            <span className="text-xs font-bold text-gray-500">{weeks.length} hafta</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
            Hedef Altı / Gelmedi (G)
          </div>
          <div className="mt-1 flex items-baseline justify-between tabular-nums">
            <span className="text-2xl font-extrabold text-rose-600">
              {stats.totalBelowTargetCount + stats.totalGCount}
            </span>
            <span className="text-xs font-bold text-rose-600/80">
              {stats.totalBelowTargetCount} hedef altı • {stats.totalGCount} G
            </span>
          </div>
        </div>
      </div>

      {/* Controls: Target Pages + Add Week Column */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-xs font-extrabold text-gray-600 uppercase tracking-wider flex items-center gap-1.5">
              <Target size={14} className="text-blue-600" />
              Haftalık Hedef:
            </label>
            <input
              type="number"
              min={1}
              max={2000}
              disabled={isReadOnly}
              value={targetPages}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isNaN(n) && n > 0) onUpdateTargetPages(n);
              }}
              className="w-20 px-2.5 py-1.5 rounded-xl border border-gray-200 text-xs font-extrabold text-center tabular-nums text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <span className="text-xs font-semibold text-gray-500">sayfa</span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            <span className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
              Hedef Altı veya G (Gelmedi)
            </span>
            <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              ≥ {targetPages} sayfa
            </span>
          </div>
        </div>

        {!isReadOnly && (
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="date"
              value={customDateIso}
              onChange={(e) => setCustomDateIso(e.target.value)}
              title="Özel hafta tarihi seç (boş bırakılırsa otomatik +7 gün eklenir)"
              className="px-2.5 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleQuickAddWeek}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <Plus size={14} />
              <span>
                Hafta Ekle (
                {customDateIso ? isoToTrDotDate(customDateIso) : getNextReadingWeekLabel(weeks)})
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Main Weekly Matrix Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-2 bg-blue-50/40 border-b border-gray-100 text-[11px] font-medium text-gray-600 flex items-center justify-between flex-wrap gap-2 print:hidden">
          <span className="flex items-center gap-1.5">
            <BookOpen size={13} className="text-blue-600" />
            Hücrelere okunan sayfa sayısını veya <strong>G</strong> (gelmedi/görmedi) yazabilirsiniz. Öğrenciler kendi Profil ve Portfolyo ekranlarında bu özeti salt okunur olarak görür.
          </span>
        </div>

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
                  {weeks.map((wk) => (
                    <th
                      key={wk}
                      className="sticky top-0 z-20 bg-gray-100 border-b-2 border-r border-gray-200 px-2 py-2.5 text-center font-extrabold text-gray-800 min-w-[104px] group"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span className="tabular-nums">{wk}</span>
                        {!isReadOnly && weeks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemoveWeek(wk)}
                            title={`${wk} sütununu kaldır`}
                            className="p-0.5 rounded text-gray-300 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-all cursor-pointer print:hidden"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="sticky top-0 z-20 bg-blue-50 border-b-2 border-r border-gray-200 px-2.5 py-3 text-center font-extrabold text-blue-900 min-w-[82px]">
                    Toplam
                  </th>
                  <th className="sticky top-0 z-20 bg-blue-50 border-b-2 border-gray-200 px-2.5 py-3 text-center font-extrabold text-blue-900 min-w-[82px]">
                    Ort.
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((rawName, idx) => {
                  const { no, name } = extractStudentNoAndName(rawName);
                  const rowKey = getStudentRowKey(rawName);
                  const row = docData.rows[rowKey] || createEmptyReadingRow(rawName);
                  const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40';
                  const stickyBg = idx % 2 === 0 ? 'bg-white' : 'bg-gray-50';

                  let stuTotal = 0;
                  let stuCount = 0;
                  weeks.forEach((wk) => {
                    const parsed = parseReadingCellValue(row.entries?.[wk], targetPages);
                    if (parsed.pages !== null) {
                      stuTotal += parsed.pages;
                      stuCount += 1;
                    }
                  });
                  const stuAvg =
                    stuCount > 0 ? (Math.round((stuTotal / stuCount) * 10) / 10).toFixed(1) : '—';

                  return (
                    <tr key={rowKey} className={`${rowBg} hover:bg-blue-50/20 transition-colors`}>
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

                      {weeks.map((wk) => {
                        const rawVal = row.entries?.[wk] ?? '';
                        const parsed = parseReadingCellValue(rawVal, targetPages);
                        const cellColor = parsed.isEmpty
                          ? 'bg-white border-gray-200 text-gray-700'
                          : parsed.isAbsentG || parsed.isBelowTarget
                          ? 'bg-rose-50 border-rose-300 text-rose-700 font-extrabold'
                          : parsed.isOnTarget
                          ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800 font-bold'
                          : 'bg-white border-gray-200 text-gray-800';

                        return (
                          <td
                            key={`${rowKey}_${wk}`}
                            className={`border-b border-r border-gray-200/80 px-1.5 py-1.5 text-center ${
                              parsed.isAbsentG || parsed.isBelowTarget ? 'bg-rose-50/40' : ''
                            }`}
                          >
                            <input
                              type="text"
                              disabled={isReadOnly}
                              value={rawVal}
                              onChange={(e) => {
                                const cleaned = e.target.value.trimStart();
                                onUpdateCell(rawName, wk, cleaned);
                              }}
                              onBlur={(e) => {
                                const trimmed = e.target.value.trim();
                                if (trimmed.toLowerCase() === 'g' && trimmed !== 'G') {
                                  onUpdateCell(rawName, wk, 'G');
                                }
                              }}
                              placeholder="syf / G"
                              title={
                                parsed.isAbsentG
                                  ? 'Gelmedi / Görmedi (G)'
                                  : parsed.isBelowTarget
                                  ? `Hedefin (${targetPages} sayfa) altında`
                                  : 'Sayfa sayısı veya G girin'
                              }
                              className={`w-20 px-2 py-1.5 rounded-lg border text-xs text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 print:hidden ${cellColor}`}
                            />
                            <span
                              className={`hidden print:inline font-bold tabular-nums ${
                                parsed.isAbsentG || parsed.isBelowTarget
                                  ? 'text-rose-700'
                                  : 'text-gray-800'
                              }`}
                            >
                              {parsed.raw || '—'}
                            </span>
                          </td>
                        );
                      })}

                      <td className="border-b border-r border-gray-200/80 px-2 py-2 text-center font-bold tabular-nums bg-blue-50/30 text-gray-800">
                        {stuCount > 0 ? stuTotal : '—'}
                      </td>
                      <td className="border-b border-gray-200/80 px-2 py-2 text-center font-extrabold tabular-nums bg-blue-50/40 text-blue-900">
                        {stuAvg}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr className="bg-blue-50/80 border-t-2 border-blue-200">
                  <td
                    colSpan={2}
                    className="sticky left-0 z-10 bg-blue-100/90 border-r-2 border-blue-200 px-3.5 py-3 font-extrabold text-blue-900"
                  >
                    Sınıf Genel Okuma Ortalaması
                  </td>
                  {weeks.map((wk) => {
                    const wkStat = stats.weekAverages[wk];
                    const isWeekLow =
                      wkStat?.avg !== null &&
                      wkStat?.avg !== undefined &&
                      wkStat.avg < targetPages;
                    return (
                      <td
                        key={`avg_${wk}`}
                        className={`border-r border-blue-200 px-2 py-3 text-center tabular-nums font-extrabold ${
                          isWeekLow ? 'text-rose-700 bg-rose-50/50' : 'text-blue-900'
                        }`}
                      >
                        <div>{wkStat?.avg !== null && wkStat?.avg !== undefined ? wkStat.avg : '—'}</div>
                        {(wkStat?.gCount || 0) > 0 && (
                          <div className="text-[10px] font-bold text-rose-600">
                            {wkStat.gCount} G
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="border-r border-blue-200 px-2 py-3 text-center font-extrabold tabular-nums text-blue-900">
                    {stats.totalPagesClass > 0 ? stats.totalPagesClass.toLocaleString('tr-TR') : '—'}
                  </td>
                  <td className="px-2 py-3 text-center font-extrabold tabular-nums text-sm text-blue-900 bg-blue-100/70">
                    {stats.classOverallAverage !== null ? `${stats.classOverallAverage}` : '—'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
