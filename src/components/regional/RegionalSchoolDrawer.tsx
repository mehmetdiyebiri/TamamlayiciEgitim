import React from 'react';
import {
  X,
  Download,
  Printer,
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  Compass,
  ClipboardCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ModalBackdrop } from '../ui/Modals';
import { ExcelExportButton } from '../ui/ActionExportButton';
import { RahleIcon } from '../rahle/RahleIcon';
import {
  SchoolRealMetrics,
  formatLastDataEntry,
  formatLastDataEntryDateOnly,
} from '../../services/regionalAnalyticsService';
import { exportSingleSchoolExcel } from '../../utils/regionalReportExport';

interface RegionalSchoolDrawerProps {
  school: SchoolRealMetrics | null;
  orgTitle: string;
  onClose: () => void;
  onPrintSchool: (school: SchoolRealMetrics) => void;
}

const EmptyNote: React.FC<{ text?: string }> = ({ text = 'Veri Girişi Yok' }) => (
  <div className="py-5 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center gap-1.5 text-center">
    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold">
      Veri Girişi Yok
    </span>
    {text !== 'Veri Girişi Yok' && <span className="text-xs font-medium text-slate-400">{text}</span>}
  </div>
);

export const RegionalSchoolDrawer: React.FC<RegionalSchoolDrawerProps> = ({
  school,
  orgTitle,
  onClose,
  onPrintSchool,
}) => {
  if (!school) return null;

  const { pusula, writtenExams, alim, arif, rahle, attendanceAndGuidance: att } = school;

  const lgsSubjectsList = [
    { key: 'tur', label: 'Türkçe', val: pusula.lgsSubjects.tur, max: 20 },
    { key: 'mat', label: 'Matematik', val: pusula.lgsSubjects.mat, max: 20 },
    { key: 'fen', label: 'Fen Bilimleri', val: pusula.lgsSubjects.fen, max: 20 },
    { key: 'sos', label: 'İnkılap / Sos.', val: pusula.lgsSubjects.sos, max: 10 },
    { key: 'din', label: 'Din K. ve A.B.', val: pusula.lgsSubjects.din, max: 10 },
    { key: 'ing', label: 'İngilizce', val: pusula.lgsSubjects.ing, max: 10 },
  ];

  const attentionTone =
    att.attentionLevel === 'Öncelikli'
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : att.attentionLevel === 'Takip Önerilir'
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : att.attentionLevel === 'Normal'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : 'text-slate-500 bg-slate-50 border-slate-200';

  return (
    <ModalBackdrop
      onClose={onClose}
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-50 flex justify-end print:hidden"
    >
      <div className="bg-white w-full max-w-3xl h-full flex flex-col border-l border-slate-200 shadow-2xl overflow-hidden">
        {/* Sticky Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-white flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Building2 size={12} />
              <span>Canlı Okul Karnesi · {school.districtName}</span>
            </div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight truncate mt-0.5">
              {school.schoolName}
            </h2>
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              {school.schoolPrincipal && (
                <span>
                  Müdür: <strong className="text-slate-700">{school.schoolPrincipal}</strong>
                </span>
              )}
              <span>
                Veri Doluluk:{' '}
                <strong className="font-mono text-slate-800">
                  %{school.dataCompletenessRate} ({school.activeProjectsWithDataCount}/{school.activeProjectsTotalCount} modül)
                </strong>
              </span>
              <span>
                Son Veri Girişi:{' '}
                <strong className={school.lastDataEntryAt ? 'font-mono text-slate-800' : 'text-slate-400'}>
                  {formatLastDataEntry(school.lastDataEntryAt, school.daysSinceLastEntry)}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ExcelExportButton
              onClick={async () => {
                await exportSingleSchoolExcel(school, orgTitle);
              }}
              label="Excel İndir"
              loadingLabel="Hazırlanıyor..."
              iconSize={14}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              title="Okul Karnesini Excel Olarak İndir"
            />
            <button
              type="button"
              onClick={() => onPrintSchool(school)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              title="Okul Karnesini Yazdır / PDF Kaydet"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">PDF / Yazdır</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Kapat"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F8FAFC]">
          {/* Data Completeness & Last Entry Indicator Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Veri Doluluk / Aktiflik Oranı
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                    %{school.dataCompletenessRate}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {school.activeProjectsWithDataCount}/{school.activeProjectsTotalCount} aktif modül
                  </span>
                </div>
              </div>
              <div className="w-24 shrink-0">
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      school.dataCompletenessRate >= 75
                        ? 'bg-emerald-500'
                        : school.dataCompletenessRate >= 40
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.min(100, school.dataCompletenessRate)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Son Veri Girişi Tarihi
                </div>
                <div className="text-lg font-black text-slate-900 font-mono tabular-nums mt-1">
                  {school.lastDataEntryAt ? formatLastDataEntryDateOnly(school.lastDataEntryAt) : 'Veri Girişi Yok'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {school.lastDataEntryAt
                    ? school.daysSinceLastEntry === 0
                      ? 'Bugün güncellendi'
                      : school.daysSinceLastEntry === 1
                      ? 'Dün güncellendi'
                      : `${school.daysSinceLastEntry} gün önce güncellendi`
                    : 'Henüz tarihli modül kaydı bulunmuyor'}
                </div>
              </div>
            </div>
          </div>

          {/* Top 4 Real KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Kurum Nüfusu</div>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
                {school.studentCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                {school.teacherCount} Öğrt · {school.classCount} Şube
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-purple-600 uppercase tracking-wider">LGS Ort. Puan</div>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
                {pusula.lgsExamCount > 0 ? pusula.lgsAvgScore.toFixed(1) : '0'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                {pusula.lgsExamCount > 0
                  ? `${pusula.lgsAvgTotalNet.toFixed(1)} Net (${pusula.lgsExamCount} kayıt)`
                  : 'Veri Girişi Yok'}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Yazılı Ort.</div>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">
                {writtenExams.examCount > 0 ? writtenExams.avgScore.toFixed(1) : '0'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                {writtenExams.examCount > 0
                  ? `%${writtenExams.passRate} Başarı · ${writtenExams.examCount} sınav`
                  : 'Veri Girişi Yok'}
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${attentionTone}`}>
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">Devam & Davranış</div>
              <div className="text-base font-black mt-1.5">
                {att.hasData ? att.attentionLevel : 'Veri Girişi Yok'}
              </div>
              <div className="text-[11px] mt-1 font-mono tabular-nums opacity-85">
                {att.hasData
                  ? `${att.surekliDevamsizCount} Devamsız · ${att.redCardCount} Kırmızı`
                  : '0 Kayıt'}
              </div>
            </div>
          </div>

          {/* 1. PUSULA — LGS & Deneme */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Compass size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">PUSULA · LGS ve Deneme Sınavları</h3>
                  <p className="text-[11px] text-slate-500">
                    Gerçek sınav kayıtları, branş net ortalamaları ve koçluk takibi
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                {pusula.coachedStudentCount} Öğrenci · {pusula.totalExamRecords} Kayıt
              </span>
            </div>

            {!pusula.hasData ? (
              <EmptyNote text="Bu okulda henüz PUSULA deneme veya koçluk verisi bulunmuyor." />
            ) : (
              <div className="space-y-4">
                {pusula.lgsExamCount > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {lgsSubjectsList.map((s) => {
                      const pct = Math.max(0, Math.min(100, (s.val / s.max) * 100));
                      return (
                        <div key={s.key} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-700">{s.label}</span>
                            <span className="font-mono tabular-nums font-black text-purple-700">
                              {s.val.toFixed(2)} / {s.max}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                            <div className="h-full bg-purple-600 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(pusula.tytExamCount > 0 || pusula.aytExamCount > 0 || pusula.coachingNoteCount > 0) && (
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                    {pusula.tytExamCount > 0 && (
                      <span>
                        TYT Ort. Net: <strong className="font-mono text-slate-900">{pusula.tytAvgNet}</strong> ({pusula.tytExamCount} kayıt)
                      </span>
                    )}
                    {pusula.aytExamCount > 0 && (
                      <span>
                        AYT Ort. Net: <strong className="font-mono text-slate-900">{pusula.aytAvgNet}</strong> ({pusula.aytExamCount} kayıt)
                      </span>
                    )}
                    <span>
                      Koçluk Notu: <strong className="font-mono text-slate-900">{pusula.coachingNoteCount}</strong>
                    </span>
                    {pusula.weeklyQuestionGoalAvg > 0 && (
                      <span>
                        Haftalık Soru Hedefi Ort.:{' '}
                        <strong className="font-mono text-slate-900">{pusula.weeklyQuestionGoalAvg}</strong>
                      </span>
                    )}
                  </div>
                )}

                {pusula.examBreakdowns.length > 0 && (
                  <div className="overflow-x-auto border border-slate-100 rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-100">
                        <tr>
                          <th className="px-3 py-2">Sınav Adı</th>
                          <th className="px-3 py-2 text-right">Katılım</th>
                          <th className="px-3 py-2 text-right">Ort. Net</th>
                          <th className="px-3 py-2 text-right">Ort. Puan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pusula.examBreakdowns.slice(0, 8).map((ex) => (
                          <tr key={ex.examKey}>
                            <td className="px-3 py-2 font-bold text-slate-800">
                              {ex.examName}
                              <span className="ml-1.5 text-[10px] text-slate-400 font-semibold">{ex.type}</span>
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                              {ex.participantCount}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-slate-800">
                              {ex.avgTotalNet.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums font-black text-purple-700">
                              {ex.avgScore > 0 ? ex.avgScore.toFixed(1) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. YAZILI SINAV KAZANIM ANALİZİ */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <ClipboardCheck size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Yazılı Sınav Kazanım ve Eksik Analizi</h3>
                  <p className="text-[11px] text-slate-500">
                    Ders/şube yazılı ortalamaları ve en düşük başarı oranlı kazanımlar
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                {writtenExams.examCount} Sınav · {writtenExams.feedbackCount} Dönüt
              </span>
            </div>

            {!writtenExams.hasData ? (
              <EmptyNote text="Bu okulda henüz yazılı sınav kazanım analizi kaydı girilmedi." />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Puan Ort.</div>
                    <div className="text-lg font-black text-indigo-700 font-mono tabular-nums mt-0.5">
                      {writtenExams.avgScore.toFixed(1)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Başarı (&gt;=50)</div>
                    <div className="text-lg font-black text-slate-900 font-mono tabular-nums mt-0.5">
                      %{writtenExams.passRate}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Dönüt Çalışma</div>
                    <div className="text-lg font-black text-slate-900 font-mono tabular-nums mt-0.5">
                      {writtenExams.feedbackCount > 0 ? `%${writtenExams.studiedFeedbackRate}` : '—'}
                    </div>
                  </div>
                </div>

                {writtenExams.outcomeGaps.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                      En Çok Zorlanılan Kazanımlar (İlk 5)
                    </div>
                    {writtenExams.outcomeGaps.slice(0, 5).map((g, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-xs font-bold text-slate-800 leading-snug">
                            <span className="text-indigo-700 mr-1.5">[{g.subject} · {g.className}]</span>
                            {g.outcome}
                          </div>
                          <span
                            className={`text-xs font-mono tabular-nums font-black shrink-0 ${
                              g.avgRate < 50 ? 'text-rose-600' : g.avgRate < 70 ? 'text-amber-600' : 'text-emerald-600'
                            }`}
                          >
                            %{g.avgRate}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              g.avgRate < 50 ? 'bg-rose-500' : g.avgRate < 70 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, g.avgRate)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. ALİM — Okuryazarlık & BEP */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <GraduationCap size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">ALİM · Okuryazarlık, MİT ve BEP</h3>
                  <p className="text-[11px] text-slate-500">
                    Kelimelik, Makale Okulu, Edebiyat Köşesi, Hızlı Okuma, MİT ve BEP
                  </p>
                </div>
              </div>
            </div>

            {!alim.hasData ? (
              <EmptyNote text="Bu okulda henüz ALİM okuryazarlık veya BEP verisi bulunmuyor." />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Kelimelik</div>
                  <div className="text-base font-black text-emerald-700 font-mono tabular-nums mt-0.5">
                    {alim.kelimelikTotalCorrect} Doğru
                  </div>
                  <div className="text-[11px] text-slate-500">{alim.kelimelikActiveStudents} aktif öğrenci</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Makale Okulu</div>
                  <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    {alim.makaleSubmissionCount} Gönderim
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {alim.makaleSubmissionCount > 0
                      ? `%${alim.makalePassRate} başarı · ${alim.makaleUniqueStudents} öğr.`
                      : 'Veri yok'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Edebiyat Köşesi</div>
                  <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    {alim.edebiyatMemorizedCount} Ezber
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {alim.edebiyatCreativeCount} özgün · {alim.edebiyatScenarioCount} senaryo
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Hızlı Okuma</div>
                  <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    {alim.hizliOkumaStudentCount > 0 ? `${alim.hizliOkumaAvgWpm} K/dk` : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {alim.hizliOkumaStudentCount > 0
                      ? `${alim.hizliOkumaStudentCount} öğr. · %${alim.hizliOkumaAvgComp} anlama`
                      : 'Veri yok'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">MİT Zihinsel</div>
                  <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    {alim.mitReportCount + alim.mitMathCount + alim.mitStudyCount} Kayıt
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {alim.mitMathCount > 0 ? `%${alim.mitMathAccuracy} işlem doğruluğu` : `${alim.mitReportCount} tanı`}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Özel Eğitim (BEP)</div>
                  <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    {alim.bepStudentCount} Öğrenci
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {alim.bepTotalGoals > 0
                      ? `%${alim.bepCompletionRate} hedef (${alim.bepCompletedGoals}/${alim.bepTotalGoals})`
                      : 'Hedef kaydı yok'}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 4. ARİF & RAHLE SIDE BY SIDE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <BookOpen size={16} />
                </div>
                <h3 className="text-sm font-black text-slate-900">ARİF · Değerler & Ödev</h3>
              </div>
              {!arif.hasData ? (
                <EmptyNote text="ARİF modülünde kayıt bulunmuyor." />
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Erdem Faaliyeti / Puan Ort.</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {arif.erdemActivityCount} ({arif.erdemAvgScore})
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Ödev Tamamlama Oranı</span>
                    <span className="font-mono tabular-nums font-bold text-blue-700">
                      {arif.homeworkTotalRecords > 0
                        ? `%${arif.homeworkRate} (${arif.homeworkCompletedCount}/${arif.homeworkTotalRecords})`
                        : `${arif.assignmentCount} ödev`}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Genel Kültür Tamamlama</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {arif.gkTotalRecords > 0 ? `%${arif.gkRate}` : `${arif.gkAssignmentCount} görev`}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Öğretmen Perf. Faaliyeti</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {arif.teacherPerfActivityCount} ({arif.teacherPerfTeacherCount} öğrt.)
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Sosyal Kulüp / Fikir Havuzu</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {arif.socialClubCount} / {arif.ideaCount}
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <RahleIcon size={16} />
                </div>
                <h3 className="text-sm font-black text-slate-900">RAHLE · Hafızlık</h3>
              </div>
              {!rahle.hasData ? (
                <EmptyNote text="RAHLE hafızlık kaydı bulunmuyor." />
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Hafız Adayı / Aktif Profil</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {rahle.hafizCandidateCount} / {rahle.activeProfileCount}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Ort. Tamamlanan Cüz</span>
                    <span className="font-mono tabular-nums font-bold text-amber-700">
                      {rahle.activeProfileCount > 0 ? `${rahle.avgCompletedJuz} Cüz (${rahle.totalMemorizedPages} syf)` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Çiğ / Pişkin / Dönüş / İcazet</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {rahle.cigCount} / {rahle.piskinCount} / {rahle.donusCount} / {rahle.icazetCount}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Verilen Günlük Ders</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {rahle.totalLessonsGiven} {rahle.avgLessonScore > 0 ? `(Ort. ${rahle.avgLessonScore})` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Sure-Dua Takip Öğrencisi</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {rahle.sureDuaStudentCount}
                    </span>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* 5. DEVAM, DAVRANIŞ KARTI & REHBERLİK */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <ShieldAlert size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Devam-Devamsızlık, Davranış Kartı ve Rehberlik</h3>
                  <p className="text-[11px] text-slate-500">{att.attentionReason}</p>
                </div>
              </div>
            </div>

            {!att.hasData ? (
              <EmptyNote text="Bu okulda henüz devam durumu, davranış kartı veya rehberlik yanıtı girilmedi." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Devam Durumu</div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Devam Eden</span>
                    <span className="font-mono font-bold text-emerald-700">{att.devamEdenCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Sürekli Devamsız</span>
                    <span className="font-mono font-bold text-rose-600">{att.surekliDevamsizCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Kayıt Donduran / Nakil</span>
                    <span className="font-mono font-bold text-slate-800">
                      {att.kayitDondurduCount} / {att.nakilCount}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Davranış Kartları</div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Yeşil Kart (Ödül)</span>
                    <span className="font-mono font-bold text-emerald-700">{att.greenCardCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Sarı Kart (Uyarı)</span>
                    <span className="font-mono font-bold text-amber-600">{att.yellowCardCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Kırmızı Kart</span>
                    <span className="font-mono font-bold text-rose-600">{att.redCardCount}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Rehberlik</div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Atanan Form / Anket</span>
                    <span className="font-mono font-bold text-slate-900">{att.guidanceFormCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Alınan Yanıt</span>
                    <span className="font-mono font-bold text-indigo-700">{att.guidanceResponseCount}</span>
                  </div>
                  {att.guidanceFormTitles.length > 0 && (
                    <div className="text-[10px] text-slate-500 pt-1 line-clamp-2">
                      {att.guidanceFormTitles.join(', ')}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            {school.hasAnyData ? (
              <>
                <CheckCircle2 size={13} className="text-emerald-600" />
                <span>Canlı okul veritabanı ile senkronize</span>
              </>
            ) : (
              <>
                <AlertTriangle size={13} className="text-slate-400" />
                <span>Henüz canlı modül verisi girilmemiş</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Karneyi Kapat
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
