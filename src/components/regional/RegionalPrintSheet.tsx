import React from 'react';
import {
  RegionalMacroSummary,
  RegionalOutcomeGap,
  SchoolRealMetrics,
  sortSchoolsDataFirst,
  formatLastDataEntry,
  formatLastDataEntryDateOnly,
} from '../../services/regionalAnalyticsService';

interface RegionalPrintSheetProps {
  orgTitle: string;
  roleLabel: string;
  scopeLabel: string;
  metricsList: SchoolRealMetrics[];
  macro: RegionalMacroSummary;
  outcomeGaps: RegionalOutcomeGap[];
  printSchool: SchoolRealMetrics | null;
}

export const RegionalPrintSheet: React.FC<RegionalPrintSheetProps> = ({
  orgTitle,
  roleLabel,
  scopeLabel,
  metricsList,
  macro,
  outcomeGaps,
  printSchool,
}) => {
  const dateStr = new Date().toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (printSchool) {
    const m = printSchool;
    return (
      <div className="hidden print:block p-6 bg-white text-slate-900 space-y-6">
        <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {roleLabel} · {orgTitle}
            </div>
            <h1 className="text-2xl font-black mt-1">{m.schoolName} — Canlı Okul Karnesi</h1>
            <div className="text-xs text-slate-600 mt-1">
              İlçe: {m.districtName}
              {m.schoolPrincipal ? ` · Okul Müdürü: ${m.schoolPrincipal}` : ''}
              {` · Veri Doluluk: %${m.dataCompletenessRate} (${m.activeProjectsWithDataCount}/${m.activeProjectsTotalCount} modül)`}
              {` · Son Veri Girişi: ${formatLastDataEntry(m.lastDataEntryAt, m.daysSinceLastEntry)}`}
            </div>
          </div>
          <div className="text-right text-xs text-slate-500 font-mono">{dateStr}</div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-[10px] font-bold text-slate-500 uppercase">Öğrenci / Öğrt. / Şube</div>
            <div className="text-lg font-black font-mono mt-1">
              {m.studentCount} / {m.teacherCount} / {m.classCount}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-[10px] font-bold text-slate-500 uppercase">LGS Ort. Puan / Net</div>
            <div className="text-lg font-black font-mono mt-1">
              {m.pusula.lgsExamCount > 0
                ? `${m.pusula.lgsAvgScore.toFixed(1)} (${m.pusula.lgsAvgTotalNet.toFixed(1)})`
                : 'Veri Girişi Yok'}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-[10px] font-bold text-slate-500 uppercase">Yazılı Ort. / Başarı</div>
            <div className="text-lg font-black font-mono mt-1">
              {m.writtenExams.examCount > 0
                ? `${m.writtenExams.avgScore} (%${m.writtenExams.passRate})`
                : 'Veri Girişi Yok'}
            </div>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <div className="text-[10px] font-bold text-slate-500 uppercase">Devamsızlık / Davranış</div>
            <div className="text-lg font-black font-mono mt-1">
              {m.attendanceAndGuidance.surekliDevamsizCount} Dev. / {m.attendanceAndGuidance.redCardCount} Kır.
            </div>
          </div>
        </div>

        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead className="bg-slate-100">
            <tr>
              <th className="border border-slate-300 px-3 py-2 text-left">Modül / Rapor Alanı</th>
              <th className="border border-slate-300 px-3 py-2 text-left">Gerçek Veri Özeti</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-bold">PUSULA · LGS & Deneme</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">
                {m.pusula.hasData
                  ? `LGS: ${m.pusula.lgsAvgScore} puan | Tür:${m.pusula.lgsSubjects.tur} Mat:${m.pusula.lgsSubjects.mat} Fen:${m.pusula.lgsSubjects.fen} İnk:${m.pusula.lgsSubjects.sos} Din:${m.pusula.lgsSubjects.din} İng:${m.pusula.lgsSubjects.ing} | Koçluk: ${m.pusula.coachedStudentCount} öğr.`
                  : 'Veri Girişi Yok'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-bold">Yazılı Sınav Kazanım Analizi</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">
                {m.writtenExams.hasData
                  ? `${m.writtenExams.examCount} sınav, ${m.writtenExams.totalStudentEntries} öğrenci kaydı, ort. ${m.writtenExams.avgScore} (%${m.writtenExams.passRate} başarı), ${m.writtenExams.feedbackCount} öğrenci dönütü`
                  : 'Veri Girişi Yok'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-bold">ALİM · Okuryazarlık & BEP</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">
                {m.alim.hasData
                  ? `Kelimelik: ${m.alim.kelimelikTotalCorrect} doğru | Makale: ${m.alim.makaleSubmissionCount} gönderim (%${m.alim.makalePassRate}) | Edebiyat: ${m.alim.edebiyatMemorizedCount} ezber, ${m.alim.edebiyatCreativeCount} özgün eser | Hızlı Okuma: ${m.alim.hizliOkumaAvgWpm} K/dk | MİT: ${m.alim.mitReportCount + m.alim.mitMathCount + m.alim.mitStudyCount} kayıt | BEP: ${m.alim.bepStudentCount} öğr. (%${m.alim.bepCompletionRate})`
                  : 'Veri Girişi Yok'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-bold">ARİF · Değerler & Ödev</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">
                {m.arif.hasData
                  ? `Erdem: ${m.arif.erdemActivityCount} faaliyet | Ödev: %${m.arif.homeworkRate} | GK: %${m.arif.gkRate} | Öğrt. Perf.: ${m.arif.teacherPerfActivityCount} | Kulüp: ${m.arif.socialClubCount}`
                  : 'Veri Girişi Yok'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-bold">RAHLE · Hafızlık</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">
                {m.rahle.hasData
                  ? `Hafız Adayı: ${m.rahle.hafizCandidateCount} | Ort. Cüz: ${m.rahle.avgCompletedJuz} | Çiğ:${m.rahle.cigCount} Pişkin:${m.rahle.piskinCount} Dönüş:${m.rahle.donusCount} İcazet:${m.rahle.icazetCount} | Ders: ${m.rahle.totalLessonsGiven}`
                  : 'Veri Girişi Yok'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-bold">Devam, Davranış & Rehberlik</td>
              <td className="border border-slate-300 px-3 py-2 font-mono">
                {m.attendanceAndGuidance.hasData
                  ? `Devam Eden: ${m.attendanceAndGuidance.devamEdenCount}, Sürekli Devamsız: ${m.attendanceAndGuidance.surekliDevamsizCount}, Donduran: ${m.attendanceAndGuidance.kayitDondurduCount}, Nakil: ${m.attendanceAndGuidance.nakilCount} | Kartlar Y:${m.attendanceAndGuidance.greenCardCount} S:${m.attendanceAndGuidance.yellowCardCount} K:${m.attendanceAndGuidance.redCardCount} | Rehberlik Yanıt: ${m.attendanceAndGuidance.guidanceResponseCount}`
                  : 'Veri Girişi Yok'}
              </td>
            </tr>
          </tbody>
        </table>

        {m.writtenExams.outcomeGaps.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-wider">En Çok Zorlanılan Kazanımlar</h2>
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-2.5 py-1.5 text-left">Ders / Sınıf</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 text-left">Kazanım</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 text-right">Başarı %</th>
                </tr>
              </thead>
              <tbody>
                {m.writtenExams.outcomeGaps.slice(0, 10).map((g, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                      {g.subject} ({g.className})
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{g.outcome}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono font-bold">
                      %{g.avgRate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  const sortedSchools = sortSchoolsDataFirst(
    metricsList,
    (m) => m.hasAnyData,
    (m) => m.activeDataModuleCount * 1000 + m.studentCount
  );

  return (
    <div className="hidden print:block p-6 bg-white text-slate-900 space-y-6">
      <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{roleLabel}</div>
          <h1 className="text-2xl font-black mt-1">{orgTitle} — Yönetici İzleme Raporu</h1>
          <div className="text-xs text-slate-600 mt-1">
            Kapsam: {scopeLabel} · {macro.schoolsWithDataCount}/{macro.schoolCount} okulda canlı veri · Ort. Veri Doluluk: %{macro.avgDataCompletenessRate} · Son 15 Gün Pasif: {macro.passive15DaysCount} okul
          </div>
        </div>
        <div className="text-right text-xs text-slate-500 font-mono">{dateStr}</div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[10px] font-bold text-slate-500 uppercase">Okul / Öğrenci / Öğrt.</div>
          <div className="text-base font-black font-mono mt-1">
            {macro.schoolCount} / {macro.totalStudents} / {macro.totalTeachers}
          </div>
        </div>
        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[10px] font-bold text-slate-500 uppercase">LGS Ort. Puan</div>
          <div className="text-base font-black font-mono mt-1">
            {macro.lgsDataSchools > 0 ? `${macro.avgLgsScore} (${macro.lgsDataSchools} okul)` : 'Veri Girişi Yok'}
          </div>
        </div>
        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[10px] font-bold text-slate-500 uppercase">Yazılı Puan Ort.</div>
          <div className="text-base font-black font-mono mt-1">
            {macro.writtenExamDataSchools > 0
              ? `${macro.avgWrittenScore} (${macro.totalWrittenExams} sınav)`
              : 'Veri Girişi Yok'}
          </div>
        </div>
        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[10px] font-bold text-slate-500 uppercase">Devamsız / Kırmızı Kart</div>
          <div className="text-base font-black font-mono mt-1">
            {macro.totalSurekliDevamsiz} / {macro.totalRedCards}
          </div>
        </div>
      </div>

      <table className="w-full text-[11px] border-collapse border border-slate-300">
        <thead className="bg-slate-100">
          <tr>
            <th className="border border-slate-300 px-2 py-1.5 text-left">Okul</th>
            <th className="border border-slate-300 px-2 py-1.5 text-left">İlçe</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">Öğr.</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">Doluluk %</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">Son Veri</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">LGS</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">Yazılı</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">Devamsız</th>
            <th className="border border-slate-300 px-2 py-1.5 text-right">Rehb. Yanıt</th>
          </tr>
        </thead>
        <tbody>
          {sortedSchools.map((m) => (
            <tr key={m.schoolId}>
              <td className="border border-slate-300 px-2 py-1.5 font-bold">{m.schoolName}</td>
              <td className="border border-slate-300 px-2 py-1.5">{m.districtName}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{m.studentCount}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">%{m.dataCompletenessRate}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                {formatLastDataEntryDateOnly(m.lastDataEntryAt)}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                {m.pusula.lgsExamCount > 0 ? m.pusula.lgsAvgScore.toFixed(1) : 'Veri Girişi Yok'}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                {m.writtenExams.examCount > 0 ? m.writtenExams.avgScore.toFixed(1) : 'Veri Girişi Yok'}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                {m.attendanceAndGuidance.surekliDevamsizCount}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                {m.attendanceAndGuidance.guidanceResponseCount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {outcomeGaps.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-black uppercase tracking-wider">Bölge Genelinde Öncelikli Kazanım Eksikleri</h2>
          <table className="w-full text-[11px] border-collapse border border-slate-300">
            <thead className="bg-slate-100">
              <tr>
                <th className="border border-slate-300 px-2 py-1.5 text-left">Ders</th>
                <th className="border border-slate-300 px-2 py-1.5 text-left">Kazanım</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">Okul</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">Başarı %</th>
              </tr>
            </thead>
            <tbody>
              {outcomeGaps.slice(0, 12).map((g, idx) => (
                <tr key={idx}>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold">{g.subject}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{g.outcome}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{g.schoolCount}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">%{g.avgRate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
