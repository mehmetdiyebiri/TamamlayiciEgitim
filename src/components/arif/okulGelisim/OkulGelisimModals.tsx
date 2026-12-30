import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ANNUAL_REPORT_10_SECTIONS,
  ANNUAL_REPORT_8_FIELDS,
  ANNUAL_REPORT_STATUS_META,
  AnnualReportSectionId,
  AnnualReportVersionSnapshot,
  DATA_STATUS_META,
  ReportValidationIssue,
} from '../../../types/okulGelisim';
import { ModalBackdrop } from '../../ui/Modals';

interface FillingGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FillingGuideModal: React.FC<FillingGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <BookOpen size={20} className="text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Yıllık Okul Raporu — 8 Maddelik Doldurma Kılavuzu
              </h3>
              <p className="text-xs text-slate-500">
                Ağustos başına hazır kurumsal hafıza standardı ve veri bütünlüğü kuralları
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <ShieldCheck size={17} className="text-amber-700 shrink-0" />
              Kritik Veri Bütünlüğü Kuralı: Veri Yoksa Asla "0" Yazılmaz
            </div>
            <p className="text-xs text-amber-900/90 leading-relaxed">
              Ölçümü yapılmayan, okul türüne uymayan veya henüz zümre/birimden gelmemiş veriler için
              sayısal <strong>0</strong> girmek kurumsal hafızayı ve yıllar arası karşılaştırmayı bozar.
              Her alanın yanındaki durum seçicisinden uygun etiketi seçiniz:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {(['not_measured', 'not_applicable', 'pending_data'] as const).map((st) => (
                <div
                  key={st}
                  className="bg-white rounded-lg border border-amber-200/80 p-2.5 text-xs"
                >
                  <div className="font-bold text-slate-900">{DATA_STATUS_META[st].label}</div>
                  <div className="text-slate-600 mt-0.5">{DATA_STATUS_META[st].description}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900 mb-3">
              Her Başlıkta Doldurulacak 8 Standart Madde
            </h4>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {ANNUAL_REPORT_8_FIELDS.map((field) => (
                <div key={field.key} className="p-3.5 bg-white flex items-start gap-3">
                  <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {field.order}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">{field.label}</div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {field.guideQuestion}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Info size={15} className="text-blue-600" />
              Takvim ve Sürüm Koruma İlkeleri
            </div>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Haziran–Temmuz:</strong> Öğretmen/Zümre raporları toplanır ve 10 başlık taslak olarak doldurulur.
              </li>
              <li>
                <strong>Ağustos Başı:</strong> Eksik/tutarsız alan kontrolü çalıştırılır, 3–5 yerel gelişim hedefi netleştirilir ve rapor onaylanır.
              </li>
              <li>
                <strong>Eylül Başı:</strong> Yıllık Okul Raporu önerileri doğrudan <em>Yıllık Çalışma Programı</em> görevlerine dönüştürülür.
              </li>
              <li>
                <strong>Sürüm Koruması:</strong> Onaylanan ve geçmiş eğitim-öğretim yıllarına ait raporlar sürüm korumalı saklanır; yeni revizyon açılsa bile önceki onaylı sürüm geçmişte korunur.
              </li>
            </ul>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Anladım, Kapat
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};

interface ValidationAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  issues: ReportValidationIssue[];
  onJumpToSection: (sectionId: AnnualReportSectionId) => void;
}

export const ValidationAuditModal: React.FC<ValidationAuditModalProps> = ({
  isOpen,
  onClose,
  issues,
  onJumpToSection,
}) => {
  if (!isOpen) return null;
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Eksik / Tutarsız Alan Kontrol Sonucu
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {errors.length} kritik hata · {warnings.length} uyarı
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {issues.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-2">
              <CheckCircle2 size={32} className="text-emerald-600 mx-auto" />
              <div className="font-bold text-emerald-900 text-sm">
                Tüm Başlıklar ve Kurallar Tutarlı Görünüyor
              </div>
              <p className="text-xs text-emerald-800">
                Eksik zorunlu alan, geçersiz "0" girişi veya sorun-öneri tutarsızlığı tespit edilmedi.
                Raporu onaya gönderebilirsiniz.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {issues.map((issue) => (
                <div
                  key={issue.id}
                  className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                    issue.severity === 'error'
                      ? 'border-rose-200 bg-rose-50/60'
                      : 'border-amber-200 bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {issue.severity === 'error' ? (
                      <AlertCircle size={17} className="text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle size={17} className="text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">{issue.title}</div>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                        {issue.message}
                      </p>
                    </div>
                  </div>
                  {issue.sectionId && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToSection(issue.sectionId!);
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-blue-700 hover:bg-blue-50 shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      Bölüme Git
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};

interface VersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  academicYear: string;
  currentVersion: number;
  history: AnnualReportVersionSnapshot[];
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  isOpen,
  onClose,
  academicYear,
  currentVersion,
  history,
}) => {
  const [selectedSnapshot, setSelectedSnapshot] =
    React.useState<AnnualReportVersionSnapshot | null>(null);

  if (!isOpen) return null;
  const sorted = [...history].reverse();

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <History size={19} className="text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Sürüm Geçmişi — {academicYear} (Aktif: v{currentVersion})
              </h3>
              <p className="text-xs text-slate-500">
                Kaydedilen ve onaylanan sürümler kurumsal hafıza için değiştirilemez anlık görüntülerle saklanır
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {sorted.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500">
              Henüz sürüm anlık görüntüsü oluşturulmamış. Taslak kaydettikçe veya onayladıkça burada listelenir.
            </div>
          ) : (
            <div className="space-y-3">
              {sorted.map((snap, idx) => (
                <div
                  key={`${snap.version}-${snap.savedAt}-${idx}`}
                  className="rounded-xl border border-slate-200 p-4 bg-white space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <span className="tabular-nums">v{snap.version}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-semibold text-slate-700">
                        {ANNUAL_REPORT_STATUS_META[snap.status]?.label || snap.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <Clock size={13} />
                      <span>{new Date(snap.savedAt).toLocaleString('tr-TR')}</span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>İşlem:</strong> {snap.summaryNote} · <strong>Kaydeden:</strong> {snap.savedBy} ·{' '}
                    <strong className="tabular-nums">
                      {snap.completedFieldCount}/{snap.totalFieldCount} alan netleşti
                    </strong>
                  </div>
                  {snap.sectionsSnapshot && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSnapshot(selectedSnapshot?.savedAt === snap.savedAt ? null : snap)
                      }
                      className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      {selectedSnapshot?.savedAt === snap.savedAt
                        ? 'Önizlemeyi Gizle'
                        : 'Bu Sürümün İçeriğini İncele'}
                    </button>
                  )}
                  {selectedSnapshot?.savedAt === snap.savedAt && snap.sectionsSnapshot && (
                    <div className="mt-3 pt-3 border-t border-slate-200 space-y-2 max-h-64 overflow-y-auto">
                      {ANNUAL_REPORT_10_SECTIONS.map((sec) => {
                        const sData = snap.sectionsSnapshot?.[sec.id];
                        const filled = ANNUAL_REPORT_8_FIELDS.filter(
                          (f) =>
                            sData?.fields?.[f.key]?.status === 'measured' &&
                            sData.fields[f.key].value.trim()
                        );
                        return (
                          <div key={sec.id} className="text-xs bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
                            <div className="font-semibold text-slate-800">
                              {sec.number}. {sec.title}{' '}
                              <span className="text-slate-500 font-normal tabular-nums">
                                ({filled.length}/8 veri girilmiş)
                              </span>
                            </div>
                            {filled.slice(0, 2).map((f) => (
                              <div key={f.key} className="text-slate-600 mt-1 line-clamp-2">
                                <strong>{f.label}:</strong> {sData?.fields?.[f.key]?.value}
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
