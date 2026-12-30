import React, { useMemo } from 'react';
import {
  X,
  ExternalLink,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Compass,
  BookOpen,
  GraduationCap,
  Award,
  Calendar,
  Building2,
  Users,
} from 'lucide-react';
import { ModalBackdrop } from '../ui/Modals';
import { ExcelExportButton } from '../ui/ActionExportButton';
import {
  SchoolRealMetrics,
  computeSchoolStrengthsAndImprovements,
  formatLastDataEntryDateOnly,
  isSchoolPassive,
} from '../../services/regionalAnalyticsService';

interface RegionalSchoolExecutiveModalProps {
  school: SchoolRealMetrics | null;
  peerSchools: SchoolRealMetrics[];
  onClose: () => void;
  onEnterSchoolPanel: (school: SchoolRealMetrics) => void;
  onOpenDetailedDrawer: (school: SchoolRealMetrics) => void;
  onExportExcel: (school: SchoolRealMetrics) => void | Promise<void>;
  onPrintPdf: (school: SchoolRealMetrics) => void;
}

export const RegionalSchoolExecutiveModal: React.FC<RegionalSchoolExecutiveModalProps> = ({
  school,
  peerSchools,
  onClose,
  onEnterSchoolPanel,
  onOpenDetailedDrawer,
  onExportExcel,
  onPrintPdf,
}) => {
  const insights = useMemo(() => {
    if (!school) return { strengths: [], improvements: [] };
    return computeSchoolStrengthsAndImprovements(school, peerSchools);
  }, [school, peerSchools]);

  if (!school) return null;

  const isPassive15 = isSchoolPassive(school, 15);
  const lastEntryDate = formatLastDataEntryDateOnly(school.lastDataEntryAt);

  const renderNoDataBadge = () => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap">
      Veri Girişi Yok
    </span>
  );

  const completenessBarColor =
    school.dataCompletenessRate >= 75
      ? 'bg-emerald-500'
      : school.dataCompletenessRate >= 40
      ? 'bg-amber-500'
      : 'bg-rose-400';

  const attentionTone =
    school.attendanceAndGuidance.attentionLevel === 'Öncelikli'
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : school.attendanceAndGuidance.attentionLevel === 'Takip Önerilir'
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : school.attendanceAndGuidance.attentionLevel === 'Normal'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : 'text-slate-500 bg-slate-100 border-slate-200';

  const pusulaHasAny = school.pusula.hasData || school.writtenExams.hasData;

  return (
    <ModalBackdrop
      onClose={onClose}
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 print:hidden"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Top Executive Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-white flex flex-wrap items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
              <span className="uppercase tracking-wider font-semibold text-slate-700">
                Okul Yönetici Karnesi
              </span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1">
                <Building2 size={12} className="text-slate-400" />
                {school.districtName}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600 font-medium">{school.schoolLevelLabel}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mt-0.5 truncate">
              {school.schoolName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
              <span>
                Müdür:{' '}
                <strong className="font-medium text-slate-700">
                  {school.schoolPrincipal || 'Belirtilmemiş'}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users size={12} className="text-slate-400" />
                <strong className="font-semibold text-slate-700">
                  {school.studentCount.toLocaleString('tr-TR')}
                </strong>{' '}
                Öğrenci
              </span>
              <span className="text-slate-300">·</span>
              <span className="tabular-nums">
                <strong className="font-semibold text-slate-700">
                  {school.teacherCount.toLocaleString('tr-TR')}
                </strong>{' '}
                Öğretmen
              </span>
              <span className="text-slate-300">·</span>
              <span className="tabular-nums">
                <strong className="font-semibold text-slate-700">{school.classCount}</strong> Şube
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onEnterSchoolPanel(school)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Okul Paneline Git</span>
              <ExternalLink size={13} />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetailedDrawer(school)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Detaylı Rapor</span>
              <ChevronRight size={13} />
            </button>
            <ExcelExportButton
              onClick={() => onExportExcel(school)}
              label="Excel"
              loadingLabel="İndiriliyor..."
              title="Excel Raporu İndir"
              iconSize={14}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onPrintPdf(school)}
              title="PDF / Yazdır"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Single-Page Executive Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/50">
          {/* 1. Top General Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Veri Doluluk Oranı</div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xl font-bold text-slate-900 tabular-nums">
                  %{school.dataCompletenessRate}
                </span>
                <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                  {school.activeProjectsWithDataCount}/{school.activeProjectsTotalCount} modül
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full ${completenessBarColor}`}
                  style={{ width: `${Math.min(100, school.dataCompletenessRate)}%` }}
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <Calendar size={12} className="text-slate-400" />
                <span>Son Veri Girişi</span>
              </div>
              {school.lastDataEntryAt ? (
                <>
                  <div className="text-base font-bold text-slate-900 tabular-nums mt-1.5">
                    {lastEntryDate}
                  </div>
                  <div
                    className={`text-[11px] font-medium mt-0.5 ${
                      isPassive15 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {school.daysSinceLastEntry === 0
                      ? 'Bugün güncellendi'
                      : `${school.daysSinceLastEntry} gün önce`}
                  </div>
                </>
              ) : (
                <div className="mt-2">{renderNoDataBadge()}</div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] font-medium text-slate-500">LGS / Yazılı Ortalaması</div>
              {school.pusula.lgsExamCount > 0 || school.writtenExams.examCount > 0 ? (
                <div className="mt-1 space-y-0.5 tabular-nums">
                  <div className="text-base font-bold text-slate-900">
                    {school.pusula.lgsExamCount > 0
                      ? `${school.pusula.lgsAvgScore.toFixed(1)} LGS`
                      : `${school.writtenExams.avgScore.toFixed(1)} Yazılı`}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {school.pusula.lgsExamCount > 0 && school.writtenExams.examCount > 0
                      ? `${school.pusula.lgsAvgTotalNet.toFixed(1)} net · Yazılı ${school.writtenExams.avgScore.toFixed(1)}`
                      : school.pusula.lgsExamCount > 0
                      ? `${school.pusula.lgsAvgTotalNet.toFixed(1)} ort. net (${school.pusula.lgsExamCount} kayıt)`
                      : `${school.writtenExams.examCount} sınav · %${school.writtenExams.passRate} geçme`}
                  </div>
                </div>
              ) : (
                <div className="mt-2">{renderNoDataBadge()}</div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Devam & Davranış</div>
              {school.attendanceAndGuidance.hasData ? (
                <>
                  <div className="mt-1.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${attentionTone}`}
                    >
                      {school.attendanceAndGuidance.attentionLevel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums truncate">
                    {school.attendanceAndGuidance.surekliDevamsizCount} devamsız ·{' '}
                    {school.attendanceAndGuidance.redCardCount} kırmızı kart
                  </div>
                </>
              ) : (
                <div className="mt-2">{renderNoDataBadge()}</div>
              )}
            </div>
          </div>

          {/* 2. Active 4 Module Scorecards (100% Real Data) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Aktif Modül Performans Özeti (Canlı Veritabanı)
              </h3>
              <span className="text-[11px] text-slate-400">
                Veri bulunmayan modüllerde tahmini puan üretilmez
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* ARİF */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Award size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">ARİF</div>
                      <div className="text-[11px] text-slate-500 truncate">Değerler, Ödev & Performans</div>
                    </div>
                  </div>
                  {!school.arif.active ? (
                    <span className="text-[11px] font-medium text-slate-400">Pasif Modül</span>
                  ) : !school.arif.hasData ? (
                    renderNoDataBadge()
                  ) : (
                    <span className="text-xs font-bold text-blue-700 tabular-nums">
                      {school.arif.homeworkTotalRecords > 0
                        ? `%${school.arif.homeworkRate} Ödev`
                        : `${school.arif.erdemActivityCount} Erdem`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2.5 text-center tabular-nums">
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Erdem Faal.</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.arif.erdemActivityCount}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Ödev Oranı</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.arif.homeworkTotalRecords > 0 ? `%${school.arif.homeworkRate}` : '0'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Öğrt. Perf.</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.arif.teacherPerfActivityCount}
                    </div>
                  </div>
                </div>
              </div>

              {/* ALİM */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <GraduationCap size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">ALİM</div>
                      <div className="text-[11px] text-slate-500 truncate">Okuryazarlık, Kelimelik & BEP</div>
                    </div>
                  </div>
                  {!school.alim.active ? (
                    <span className="text-[11px] font-medium text-slate-400">Pasif Modül</span>
                  ) : !school.alim.hasData ? (
                    renderNoDataBadge()
                  ) : (
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {school.alim.makaleSubmissionCount > 0
                        ? `%${school.alim.makalePassRate} Makale`
                        : `${school.alim.kelimelikTotalCorrect} Doğru`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2.5 text-center tabular-nums">
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Makale</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.alim.makaleSubmissionCount}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Kelimelik</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.alim.kelimelikTotalCorrect.toLocaleString('tr-TR')}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">BEP / H.Okuma</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.alim.bepStudentCount > 0
                        ? `${school.alim.bepStudentCount} BEP`
                        : school.alim.hizliOkumaAvgWpm > 0
                        ? `${school.alim.hizliOkumaAvgWpm} K/d`
                        : '0'}
                    </div>
                  </div>
                </div>
              </div>

              {/* PUSULA */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                      <Compass size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">PUSULA</div>
                      <div className="text-[11px] text-slate-500 truncate">Deneme, LGS, Yazılı & Koçluk</div>
                    </div>
                  </div>
                  {!school.pusula.active ? (
                    <span className="text-[11px] font-medium text-slate-400">Pasif Modül</span>
                  ) : !pusulaHasAny ? (
                    renderNoDataBadge()
                  ) : (
                    <span className="text-xs font-bold text-purple-700 tabular-nums">
                      {school.pusula.lgsExamCount > 0
                        ? `${school.pusula.lgsAvgScore.toFixed(1)} Puan`
                        : school.writtenExams.examCount > 0
                        ? `${school.writtenExams.avgScore.toFixed(1)} Yazılı`
                        : `${school.pusula.coachedStudentCount} Koçluk`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2.5 text-center tabular-nums">
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">LGS Ort. Net</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.pusula.lgsExamCount > 0
                        ? school.pusula.lgsAvgTotalNet.toFixed(1)
                        : '0'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Yazılı Ort.</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.writtenExams.examCount > 0
                        ? school.writtenExams.avgScore.toFixed(1)
                        : '0'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Deneme / Koç</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.pusula.totalExamRecords} / {school.pusula.coachedStudentCount}
                    </div>
                  </div>
                </div>
              </div>

              {/* RAHLE */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <BookOpen size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">RAHLE</div>
                      <div className="text-[11px] text-slate-500 truncate">Hafızlık, Cüz & Sure-Dua</div>
                    </div>
                  </div>
                  {!school.rahle.active ? (
                    <span className="text-[11px] font-medium text-slate-400">Pasif Modül</span>
                  ) : !school.rahle.hasData ? (
                    renderNoDataBadge()
                  ) : (
                    <span className="text-xs font-bold text-amber-700 tabular-nums">
                      {school.rahle.activeProfileCount > 0
                        ? `${school.rahle.avgCompletedJuz} Ort. Cüz`
                        : `${school.rahle.hafizCandidateCount} Aday`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2.5 text-center tabular-nums">
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Hafız Adayı</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.rahle.hafizCandidateCount}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">Dinlenen Ders</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.rahle.totalLessonsGiven}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg py-1.5 px-2">
                    <div className="text-[10px] text-slate-500">İcazet / Dönüş</div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {school.rahle.icazetCount} / {school.rahle.donusCount}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Strengths (Top 3) & Improvement Areas (Top 3) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Güçlü Olduğu 3 Alan */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-slate-100 bg-emerald-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                  <h4 className="text-xs font-bold text-slate-900">Güçlü Olduğu 3 Alan</h4>
                </div>
                <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                  {insights.strengths.length} gösterge
                </span>
              </div>
              <div className="p-3.5 space-y-2.5 flex-1">
                {insights.strengths.length > 0 ? (
                  insights.strengths.map((item, idx) => (
                    <div
                      key={`${item.title}-${idx}`}
                      className="p-2.5 rounded-lg bg-slate-50/80 border border-slate-100"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-900 leading-snug">
                          {item.title}
                        </div>
                        <span className="text-[11px] font-bold text-emerald-700 tabular-nums shrink-0">
                          {item.metric}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        <span className="font-medium text-slate-600">{item.module}:</span> {item.detail}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Güçlü alan tespiti için okulun aktif modüllerinde canlı veri girişi bekleniyor.
                  </div>
                )}
              </div>
            </div>

            {/* Gelişime Açık 3 Alan */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-slate-100 bg-amber-50/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                  <h4 className="text-xs font-bold text-slate-900">Gelişime Açık 3 Alan</h4>
                </div>
                <span className="text-[11px] font-medium text-amber-700 tabular-nums">
                  {insights.improvements.length} öncelik
                </span>
              </div>
              <div className="p-3.5 space-y-2.5 flex-1">
                {insights.improvements.length > 0 ? (
                  insights.improvements.map((item, idx) => (
                    <div
                      key={`${item.title}-${idx}`}
                      className="p-2.5 rounded-lg bg-slate-50/80 border border-slate-100"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-900 leading-snug">
                          {item.title}
                        </div>
                        <span className="text-[11px] font-bold text-amber-700 tabular-nums shrink-0">
                          {item.metric}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        <span className="font-medium text-slate-600">{item.module}:</span> {item.detail}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Mevcut kayıtlarda öncelikli gelişim uyarısı tespit edilmedi.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalBackdrop>
  );
};
