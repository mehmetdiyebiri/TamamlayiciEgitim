import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  GraduationCap,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  FiveYearSlotKey,
  FiveYearSlotStatus,
  FiveYearTrackingMap,
  HafizGraduateRecord,
  HafizlikRelevanceStatus,
  HafizPairingRecord,
} from '../../types/rahleHafizTakip';
import {
  createEmptyFiveYearTracking,
  deleteHafizGraduateRecord,
  EDUCATION_STATUS_OPTIONS,
  evaluateCourseInviteAlert,
  FIVE_YEAR_KEYS,
  FIVE_YEAR_STATUS_META,
  normalizeFiveYearTracking,
  saveHafizGraduateRecord,
  subscribeSchoolHafizGraduates,
  subscribeSchoolHafizPairings,
} from '../../utils/rahleHafizTakipService';
import { ConfirmModal, ModalBackdrop } from '../ui/Modals';
import { getRahleHafizTakipParams, RahleContentSettings } from '../../utils/rahleContentSettingsService';
import { RahleHafizPairingSection } from './RahleHafizPairingSection';

interface RahleHafizTakipPanelProps {
  schoolId: string;
  teacherName?: string;
  classes: Record<string, string[]>;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  rahleContentSettings?: Partial<RahleContentSettings> | null;
}

type FilterMode = 'all' | 'invite' | 'ilgili' | 'ilgili_degil' | 'no_interview';
type SortMode = 'invite_first' | 'departure_desc' | 'departure_asc' | 'name_asc';

interface GraduateFormState {
  id: string | null;
  studentName: string;
  departureDate: string;
  educationStatus: string;
  institutionName: string;
  hafizlikRelevance: HafizlikRelevanceStatus;
  phoneNumber: string;
  yearlyTracking: FiveYearTrackingMap;
  interviewDone: boolean;
  interviewDate: string;
  interviewNote: string;
}

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatDateTr = (isoDate?: string): string => {
  if (!isoDate) return '—';
  const match = String(isoDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const createEmptyForm = (): GraduateFormState => ({
  id: null,
  studentName: '',
  departureDate: getTodayIso(),
  educationStatus: EDUCATION_STATUS_OPTIONS[0],
  institutionName: '',
  hafizlikRelevance: 'ilgili',
  phoneNumber: '',
  yearlyTracking: createEmptyFiveYearTracking(),
  interviewDone: false,
  interviewDate: '',
  interviewNote: '',
});

export const RahleHafizTakipPanel: React.FC<RahleHafizTakipPanelProps> = ({
  schoolId,
  teacherName = 'Hoca',
  classes,
  showToast,
  rahleContentSettings,
}) => {
  const safeSchoolId = schoolId || 'default';
  const trackingParams = useMemo(
    () => getRahleHafizTakipParams(rahleContentSettings),
    [rahleContentSettings]
  );
  const [sectionTab, setSectionTab] = useState<'graduates' | 'pairings'>('graduates');
  const [records, setRecords] = useState<HafizGraduateRecord[]>([]);
  const [pairings, setPairings] = useState<HafizPairingRecord[]>([]);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('invite_first');
  const [searchText, setSearchText] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState<GraduateFormState>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<HafizGraduateRecord | null>(null);

  // Quick interview note modal/inline state
  const [editingInterviewRecord, setEditingInterviewRecord] = useState<HafizGraduateRecord | null>(null);
  const [quickInterviewDone, setQuickInterviewDone] = useState(false);
  const [quickInterviewDate, setQuickInterviewDate] = useState('');
  const [quickInterviewNote, setQuickInterviewNote] = useState('');
  const [savingQuickInterview, setSavingQuickInterview] = useState(false);

  useEffect(() => {
    const unsubGraduates = subscribeSchoolHafizGraduates(safeSchoolId, setRecords);
    const unsubPairings = subscribeSchoolHafizPairings(safeSchoolId, setPairings);
    return () => {
      unsubGraduates();
      unsubPairings();
    };
  }, [safeSchoolId]);

  // Existing Rahle students for convenient autocomplete suggestions
  const existingStudentSuggestions = useMemo(() => {
    const set = new Set<string>();
    Object.values(classes || {}).forEach((stus) => {
      (stus || []).forEach((s) => {
        if (s && s.trim()) set.add(s.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [classes]);

  // Enrich records with automatic "Kursa Davet Et" evaluation
  const enrichedRecords = useMemo(() => {
    const now = new Date();
    return records.map((rec) => ({
      record: rec,
      alert: evaluateCourseInviteAlert(rec, now, trackingParams),
    }));
  }, [records, trackingParams]);

  const stats = useMemo(() => {
    const total = enrichedRecords.length;
    const inviteCount = enrichedRecords.filter((x) => x.alert.shouldInvite).length;
    const ilgiliCount = enrichedRecords.filter((x) => x.record.hafizlikRelevance === 'ilgili').length;
    const ilgiliDegilCount = enrichedRecords.filter(
      (x) => x.record.hafizlikRelevance === 'ilgili_degil'
    ).length;
    const interviewDoneCount = enrichedRecords.filter((x) => x.record.interviewDone).length;
    const noInterviewCount = total - interviewDoneCount;
    return {
      total,
      inviteCount,
      ilgiliCount,
      ilgiliDegilCount,
      interviewDoneCount,
      noInterviewCount,
    };
  }, [enrichedRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchText.trim().toLocaleLowerCase('tr-TR');
    return enrichedRecords
      .filter(({ record, alert }) => {
        if (filterMode === 'invite' && !alert.shouldInvite) return false;
        if (filterMode === 'ilgili' && record.hafizlikRelevance !== 'ilgili') return false;
        if (filterMode === 'ilgili_degil' && record.hafizlikRelevance !== 'ilgili_degil') return false;
        if (filterMode === 'no_interview' && record.interviewDone) return false;

        if (q) {
          const haystack = [
            record.studentName,
            record.educationStatus,
            record.institutionName || '',
            record.phoneNumber,
            record.interviewNote || '',
          ]
            .join(' ')
            .toLocaleLowerCase('tr-TR');
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'invite_first') {
          if (a.alert.shouldInvite !== b.alert.shouldInvite) {
            return a.alert.shouldInvite ? -1 : 1;
          }
          return String(b.record.departureDate || '').localeCompare(String(a.record.departureDate || ''));
        }
        if (sortMode === 'departure_desc') {
          return String(b.record.departureDate || '').localeCompare(String(a.record.departureDate || ''));
        }
        if (sortMode === 'departure_asc') {
          return String(a.record.departureDate || '').localeCompare(String(b.record.departureDate || ''));
        }
        return a.record.studentName.localeCompare(b.record.studentName, 'tr');
      });
  }, [enrichedRecords, filterMode, searchText, sortMode]);

  // Modal helpers
  const openCreateModal = () => {
    setFormState(createEmptyForm());
    setIsModalOpen(true);
  };

  const openEditModal = (rec: HafizGraduateRecord) => {
    setFormState({
      id: rec.id,
      studentName: rec.studentName,
      departureDate: rec.departureDate || '',
      educationStatus: rec.educationStatus || EDUCATION_STATUS_OPTIONS[0],
      institutionName: rec.institutionName || '',
      hafizlikRelevance: rec.hafizlikRelevance,
      phoneNumber: rec.phoneNumber || '',
      yearlyTracking: normalizeFiveYearTracking(rec.yearlyTracking),
      interviewDone: Boolean(rec.interviewDone),
      interviewDate: rec.interviewDate || '',
      interviewNote: rec.interviewNote || '',
    });
    setIsModalOpen(true);
  };

  const formAlertPreview = useMemo(
    () =>
      evaluateCourseInviteAlert(
        {
          departureDate: formState.departureDate,
          hafizlikRelevance: formState.hafizlikRelevance,
        },
        new Date(),
        trackingParams
      ),
    [formState.departureDate, formState.hafizlikRelevance, trackingParams]
  );

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.studentName.trim()) {
      showToast?.('Lütfen öğrenci adı soyadını girin.', 'warning');
      return;
    }
    if (!formState.departureDate) {
      showToast?.('Lütfen kurstan ayrılma tarihini seçin.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const existing = formState.id ? records.find((r) => r.id === formState.id) : null;
      const nowIso = new Date().toISOString();
      const payload: HafizGraduateRecord = {
        id: formState.id || `hfz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentName: formState.studentName.trim(),
        departureDate: formState.departureDate,
        educationStatus: formState.educationStatus.trim() || EDUCATION_STATUS_OPTIONS[0],
        institutionName: formState.institutionName.trim(),
        hafizlikRelevance: formState.hafizlikRelevance,
        phoneNumber: formState.phoneNumber.trim(),
        yearlyTracking: normalizeFiveYearTracking(formState.yearlyTracking),
        interviewDone: formState.interviewDone,
        interviewDate: formState.interviewDone
          ? formState.interviewDate || getTodayIso()
          : formState.interviewDate,
        interviewNote: formState.interviewNote.trim(),
        createdBy: existing?.createdBy || teacherName || 'Hoca',
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };
      await saveHafizGraduateRecord(safeSchoolId, payload);
      showToast?.(
        formState.id ? 'Mezun hafız kaydı güncellendi.' : 'Yeni mezun hafız kaydı eklendi.',
        'success'
      );
      setIsModalOpen(false);
    } catch (err) {
      console.error('[RahleHafizTakip] Save error:', err);
      showToast?.('Kayıt kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Inline quick mutations (year status, relevance toggle, interview toggle)
  const handleQuickYearStatusChange = async (
    rec: HafizGraduateRecord,
    yearKey: FiveYearSlotKey,
    nextStatus: FiveYearSlotStatus
  ) => {
    try {
      const nextTracking: FiveYearTrackingMap = {
        ...normalizeFiveYearTracking(rec.yearlyTracking),
        [yearKey]: {
          ...(rec.yearlyTracking?.[yearKey] || {}),
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        },
      };
      await saveHafizGraduateRecord(safeSchoolId, {
        ...rec,
        yearlyTracking: nextTracking,
      });
      showToast?.(`${rec.studentName} — ${yearKey}. Yıl durumu güncellendi.`, 'success');
    } catch (err) {
      console.error('[RahleHafizTakip] Year status update error:', err);
      showToast?.('Yıllık takip durumu güncellenemedi.', 'error');
    }
  };

  const handleQuickRelevanceChange = async (
    rec: HafizGraduateRecord,
    nextRelevance: HafizlikRelevanceStatus
  ) => {
    if (rec.hafizlikRelevance === nextRelevance) return;
    try {
      await saveHafizGraduateRecord(safeSchoolId, {
        ...rec,
        hafizlikRelevance: nextRelevance,
      });
      const evalNext = evaluateCourseInviteAlert(
        {
          departureDate: rec.departureDate,
          hafizlikRelevance: nextRelevance,
        },
        new Date(),
        trackingParams
      );
      if (evalNext.shouldInvite) {
        showToast?.(
          `${rec.studentName} için "Kursa Davet Et" uyarısı otomatik olarak aktifleşti.`,
          'warning'
        );
      } else {
        showToast?.(`${rec.studentName} hafızlık ilgi durumu güncellendi.`, 'success');
      }
    } catch (err) {
      console.error('[RahleHafizTakip] Relevance toggle error:', err);
      showToast?.('Durum güncellenemedi.', 'error');
    }
  };

  const openQuickInterviewEditor = (rec: HafizGraduateRecord) => {
    setEditingInterviewRecord(rec);
    setQuickInterviewDone(Boolean(rec.interviewDone));
    setQuickInterviewDate(rec.interviewDate || getTodayIso());
    setQuickInterviewNote(rec.interviewNote || '');
  };

  const handleSaveQuickInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInterviewRecord) return;
    setSavingQuickInterview(true);
    try {
      await saveHafizGraduateRecord(safeSchoolId, {
        ...editingInterviewRecord,
        interviewDone: quickInterviewDone,
        interviewDate: quickInterviewDone ? quickInterviewDate || getTodayIso() : quickInterviewDate,
        interviewNote: quickInterviewNote.trim(),
      });
      showToast?.(`${editingInterviewRecord.studentName} görüşme kaydı güncellendi.`, 'success');
      setEditingInterviewRecord(null);
    } catch (err) {
      console.error('[RahleHafizTakip] Quick interview save error:', err);
      showToast?.('Görüşme bilgisi kaydedilemedi.', 'error');
    } finally {
      setSavingQuickInterview(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) {
      showToast?.('Dışa aktarılacak kayıt bulunamadı.', 'info');
      return;
    }
    const headers = [
      'Öğrenci Adı Soyadı',
      'Kurstan Ayrılma Tarihi',
      'Geçen Süre',
      'Öğrenim Durumu',
      'Devam Ettiği Kurum',
      'Hafızlık İlgisi',
      'Kursa Davet Uyarısı',
      'İletişim Numarası',
      '1. Yıl',
      '2. Yıl',
      '3. Yıl',
      '4. Yıl',
      '5. Yıl',
      'Görüşme Durumu',
      'Görüşme Tarihi',
      'Görüşme Notu',
    ];
    const escapeCell = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredRecords.map(({ record, alert }) => [
      record.studentName,
      record.departureDate,
      alert.elapsedLabel,
      record.educationStatus,
      record.institutionName || '',
      record.hafizlikRelevance === 'ilgili' ? 'Hafızlıkla İlgili' : 'Hafızlıkla İlgili Değil',
      alert.shouldInvite ? 'KURSA DAVET ET' : 'Normal',
      record.phoneNumber,
      FIVE_YEAR_STATUS_META[record.yearlyTracking['1']?.status || 'bekliyor'].label,
      FIVE_YEAR_STATUS_META[record.yearlyTracking['2']?.status || 'bekliyor'].label,
      FIVE_YEAR_STATUS_META[record.yearlyTracking['3']?.status || 'bekliyor'].label,
      FIVE_YEAR_STATUS_META[record.yearlyTracking['4']?.status || 'bekliyor'].label,
      FIVE_YEAR_STATUS_META[record.yearlyTracking['5']?.status || 'bekliyor'].label,
      record.interviewDone ? 'Yapıldı' : 'Yapılmadı',
      record.interviewDate || '',
      record.interviewNote || '',
    ]);

    const csvContent =
      '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rahle_hafiz_takip_${getTodayIso()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast?.('Mezun hafız takip listesi CSV olarak indirildi.', 'success');
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-xs font-bold tracking-wide text-amber-900 border border-amber-200">
            <GraduationCap size={14} className="text-amber-700" />
            <span>RAHLE • {trackingParams.totalTrackingYears} YILLIK MEZUN HAFIZ TAKİP MODÜLÜ</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Hafız Takip Modülü
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Hafızlığını tamamlamış mezun öğrencileri {trackingParams.totalTrackingYears} yıl boyunca öğrenim durumu, hafızlık ilgisi ve
            görüşme kayıtlarıyla izleyin. Ayrılmasının üzerinden {trackingParams.inviteAlertDays} gün geçen ve hafızlıkla ilgilenmeyen
            mezunlar otomatik olarak <strong className="text-rose-700">Kursa Davet Et</strong> uyarısıyla
            işaretlenir.
          </p>
        </div>

        {sectionTab === 'graduates' && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* 1-Click "Kursa Davet Edilecekler" Filter & Count Badge */}
            <button
              type="button"
              onClick={() => setFilterMode((prev) => (prev === 'invite' ? 'all' : 'invite'))}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 border transition-all cursor-pointer ${
                filterMode === 'invite'
                  ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                  : stats.inviteCount > 0
                  ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              <BellRing size={15} className={stats.inviteCount > 0 && filterMode !== 'invite' ? 'text-rose-600' : ''} />
              <span>Kursa Davet Edilecekler</span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums ${
                  filterMode === 'invite'
                    ? 'bg-rose-700 text-white'
                    : stats.inviteCount > 0
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {stats.inviteCount}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Listeyi Excel / CSV olarak indir"
            >
              <Download size={15} />
              <span className="hidden sm:inline">CSV İndir</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Plus size={16} />
              <span>Mezun Hafız Ekle</span>
            </button>
          </div>
        )}
      </div>

      {/* Section Switcher: Mezun Hafız Takibi | Mezun Hafız Eşleştir (Ezber Kardeşliği) */}
      <div className="bg-white rounded-2xl border border-amber-200/80 p-1.5 shadow-2xs flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSectionTab('graduates')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all inline-flex items-center gap-2 cursor-pointer ${
            sectionTab === 'graduates'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-amber-900 hover:bg-amber-50'
          }`}
        >
          <GraduationCap size={16} />
          <span>{trackingParams.totalTrackingYears} Yıllık Mezun İzleme</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
              sectionTab === 'graduates'
                ? 'bg-amber-700 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {records.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSectionTab('pairings')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all inline-flex items-center gap-2 cursor-pointer ${
            sectionTab === 'pairings'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-amber-900 hover:bg-amber-50'
          }`}
        >
          <Users size={16} />
          <span>Mezun Hafız Eşleştir</span>
          <span className="text-[10px] font-bold opacity-80 hidden sm:inline">(Ezber Kardeşliği)</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
              sectionTab === 'pairings'
                ? 'bg-amber-700 text-white'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {pairings.length}
          </span>
        </button>
      </div>

      {sectionTab === 'pairings' ? (
        <RahleHafizPairingSection
          schoolId={safeSchoolId}
          teacherName={teacherName}
          graduates={records}
          pairings={pairings}
          showToast={showToast}
        />
      ) : (
        <>
      {/* Automatic Alert Banner when inviteCount > 0 */}
      {stats.inviteCount > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 via-white to-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <AlertTriangle size={20} />
            </div>
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
                Otomatik Kursa Davet Uyarısı
              </div>
              <p className="text-xs sm:text-sm text-slate-800 mt-0.5">
                Kurstan ayrılmasının üzerinden <strong>{trackingParams.inviteAlertDays} gün</strong> geçen ve{' '}
                <strong>“Hafızlıkla ilgili değil”</strong> olarak işaretlenen{' '}
                <strong className="text-rose-700 tabular-nums">{stats.inviteCount} mezun hafız</strong>{' '}
                bulunuyor.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFilterMode(filterMode === 'invite' ? 'all' : 'invite')}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <BellRing size={14} />
            <span>
              {filterMode === 'invite' ? 'Tüm Mezunları Göster' : 'Kursa Davet Edilecekleri Göster'}
            </span>
          </button>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Toplam Mezun Hafız
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{trackingParams.totalTrackingYears} yıllık izleme listesinde</div>
        </div>

        <button
          type="button"
          onClick={() => setFilterMode((prev) => (prev === 'invite' ? 'all' : 'invite'))}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            stats.inviteCount > 0
              ? 'bg-rose-50/70 border-rose-200 hover:border-rose-300'
              : 'bg-white border-slate-200 hover:border-amber-200'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Kursa Davet Edilecek
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1 tabular-nums">{stats.inviteCount}</div>
          <div className="text-[11px] text-rose-700/80 mt-0.5">{trackingParams.inviteAlertDays} gün+ geçti &amp; ilgili değil</div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hafızlıkla İlgili
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
            {stats.ilgiliCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            İlgili değil: {stats.ilgiliDegilCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Görüşme Yapılan
          </div>
          <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">
            {stats.interviewDoneCount}{' '}
            <span className="text-sm font-bold text-slate-400">/ {stats.total}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Bekleyen görüşme: {stats.noInterviewCount}
          </div>
        </div>
      </div>

      {/* Filter Pills, Search & Sort Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Ad soyad, kurum, telefon veya görüşme notu ara..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs sm:text-sm font-medium"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 whitespace-nowrap">Sırala:</span>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="invite_first">Önce Kursa Davet Edilecekler</option>
              <option value="departure_desc">Ayrılma Tarihi (Yeni → Eski)</option>
              <option value="departure_asc">Ayrılma Tarihi (Eski → Yeni)</option>
              <option value="name_asc">Ad Soyad (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          {[
            { id: 'all', label: 'Tümü', count: stats.total, danger: false },
            {
              id: 'invite',
              label: 'Kursa Davet Edilecekler',
              count: stats.inviteCount,
              danger: true,
            },
            { id: 'ilgili', label: 'Hafızlıkla İlgili', count: stats.ilgiliCount, danger: false },
            {
              id: 'ilgili_degil',
              label: 'Hafızlıkla İlgili Değil',
              count: stats.ilgiliDegilCount,
              danger: false,
            },
            {
              id: 'no_interview',
              label: 'Görüşme Yapılmadı',
              count: stats.noInterviewCount,
              danger: false,
            },
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id as FilterMode)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  active
                    ? tab.danger
                      ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                      : 'bg-amber-600 border-amber-600 text-white shadow-xs'
                    : tab.danger && tab.count > 0
                    ? 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100'
                    : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-amber-50 hover:text-amber-900'
                }`}
              >
                {tab.danger && <BellRing size={12} />}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                    active
                      ? tab.danger
                        ? 'bg-rose-700 text-white'
                        : 'bg-amber-700 text-white'
                      : tab.danger && tab.count > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Graduate List */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <GraduationCap size={26} />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {records.length === 0
              ? 'Henüz mezun hafız kaydı eklenmedi'
              : 'Seçili filtreye uygun mezun hafız bulunamadı'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            {records.length === 0
              ? `Hafızlığını tamamlamış öğrencileri ekleyerek ${trackingParams.totalTrackingYears} yıllık öğrenim, hafızlık ilgisi ve görüşme takibini hemen başlatabilirsiniz.`
              : 'Arama metnini veya filtre seçimini değiştirerek diğer kayıtları görüntüleyebilirsiniz.'}
          </p>
          {records.length === 0 ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus size={16} />
              <span>İlk Mezun Hafızı Ekle</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setSearchText('');
              }}
              className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
            >
              Filtreyi Temizle
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map(({ record, alert }) => (
            <div
              key={record.id}
              className={`bg-white rounded-2xl border p-5 shadow-2xs transition-all space-y-4 ${
                alert.shouldInvite
                  ? 'border-rose-300 ring-1 ring-rose-200/80'
                  : 'border-slate-200 hover:border-amber-300'
              }`}
            >
              {/* Card Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      {record.studentName}
                    </h3>

                    {/* AUTOMATIC "KURSA DAVET ET" WARNING BADGE */}
                    {alert.shouldInvite && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-600 text-white text-xs font-extrabold shadow-xs">
                        <BellRing size={13} />
                        <span>Kursa Davet Et</span>
                      </span>
                    )}

                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold tabular-nums">
                      {alert.currentTrackingYear <= trackingParams.totalTrackingYears
                        ? `${alert.currentTrackingYear}. Takip Yılı`
                        : `${trackingParams.totalTrackingYears} Yıllık Süre Tamamlandı`}
                    </span>
                  </div>

                  {alert.shouldInvite && (
                    <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                      <AlertTriangle size={13} className="shrink-0" />
                      <span>
                        Kurstan ayrılmasının üzerinden {alert.elapsedLabel} ({alert.daysSinceDeparture}{' '}
                        gün) ve hafızlıkla ilgili değil — tekrar/pekiştirme için kursa davet edilmesi
                        önerilir.
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(record)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 size={13} />
                    <span>Düzenle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordToDelete(record)}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Kaydı Sil"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Core Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {/* 1. Kurstan Ayrılma Tarihi */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Calendar size={11} />
                    <span>Kurstan Ayrılma Tarihi</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatDateTr(record.departureDate)}
                  </div>
                  <div className="text-[11px] font-semibold text-amber-800 tabular-nums">
                    {alert.elapsedLabel}
                  </div>
                </div>

                {/* 2. Öğrenim Durumu / Kurum */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Building2 size={11} />
                    <span>Öğrenim Durumu / Kurum</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {record.educationStatus || 'Belirtilmedi'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {record.institutionName || 'Kurum detayı girilmedi'}
                  </div>
                </div>

                {/* 3. Hafızlıkla İlgili / İlgili Değil */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Hafızlık İlgi Durumu
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickRelevanceChange(record, 'ilgili')}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        record.hafizlikRelevance === 'ilgili'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300'
                      }`}
                    >
                      <UserCheck size={12} />
                      <span>İlgili</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickRelevanceChange(record, 'ilgili_degil')}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        record.hafizlikRelevance === 'ilgili_degil'
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-rose-300'
                      }`}
                    >
                      <UserX size={12} />
                      <span>İlgili Değil</span>
                    </button>
                  </div>
                </div>

                {/* 4. İletişim Numarası */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Phone size={11} />
                    <span>İletişim Numarası</span>
                  </div>
                  {record.phoneNumber ? (
                    <a
                      href={`tel:${record.phoneNumber.replace(/\s+/g, '')}`}
                      className="text-sm font-bold text-amber-800 hover:text-amber-950 hover:underline inline-flex items-center gap-1.5 tabular-nums"
                    >
                      <Phone size={13} />
                      <span>{record.phoneNumber}</span>
                    </a>
                  ) : (
                    <div className="text-xs text-slate-400 font-medium">Numara girilmedi</div>
                  )}
                  <div className="text-[11px] text-slate-500">Hızlı arama için tıklayın</div>
                </div>
              </div>

              {/* 5-Year Tracking Schedule (1. Yıl – 5. Yıl) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {trackingParams.totalTrackingYears} Yıllık Takip Çizelgesi (1. Yıl – {Math.max(5, trackingParams.totalTrackingYears)}. Yıl)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Her yılın durumunu doğrudan değiştirebilirsiniz
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {FIVE_YEAR_KEYS.map((yearKey) => {
                    const slot = record.yearlyTracking?.[yearKey] || { status: 'bekliyor' };
                    const meta = FIVE_YEAR_STATUS_META[slot.status] || FIVE_YEAR_STATUS_META.bekliyor;
                    const isCurrentYear = String(alert.currentTrackingYear) === yearKey;
                    return (
                      <div
                        key={yearKey}
                        className={`p-2.5 rounded-xl border space-y-1.5 transition-all ${
                          isCurrentYear
                            ? 'bg-amber-50/60 border-amber-300 ring-1 ring-amber-300/50'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                            <span>{yearKey}. Yıl</span>
                          </span>
                          {isCurrentYear && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-extrabold uppercase">
                              Aktif
                            </span>
                          )}
                        </div>
                        <select
                          value={slot.status}
                          onChange={(e) =>
                            void handleQuickYearStatusChange(
                              record,
                              yearKey,
                              e.target.value as FiveYearSlotStatus
                            )
                          }
                          className={`w-full px-2 py-1.5 rounded-lg border text-[11px] font-bold outline-none cursor-pointer ${meta.badgeClass}`}
                        >
                          {(Object.keys(FIVE_YEAR_STATUS_META) as FiveYearSlotStatus[]).map((stKey) => (
                            <option key={stKey} value={stKey} className="bg-white text-slate-800">
                              {FIVE_YEAR_STATUS_META[stKey].label}
                            </option>
                          ))}
                        </select>
                        {slot.note && (
                          <p className="text-[10px] text-slate-500 line-clamp-2 leading-snug" title={slot.note}>
                            {slot.note}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interview Status, Date & Short Note Strip */}
              <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => openQuickInterviewEditor(record)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      record.interviewDone
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    {record.interviewDone ? (
                      <CheckCircle2 size={14} className="text-emerald-600" />
                    ) : (
                      <ClipboardCheck size={14} className="text-amber-700" />
                    )}
                    <span>
                      {record.interviewDone ? 'Görüşme Yapıldı' : 'Görüşme Yapılmadı'}
                    </span>
                  </button>

                  {record.interviewDate && (
                    <span className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                      Tarih: <strong className="text-slate-900">{formatDateTr(record.interviewDate)}</strong>
                    </span>
                  )}

                  {record.interviewNote ? (
                    <span className="text-xs text-slate-600 flex items-center gap-1.5 min-w-0">
                      <MessageSquare size={13} className="text-slate-400 shrink-0" />
                      <span className="truncate max-w-xl" title={record.interviewNote}>
                        {record.interviewNote}
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 italic">Görüşme notu eklenmedi</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openQuickInterviewEditor(record)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 self-start md:self-center cursor-pointer"
                >
                  <MessageSquare size={13} />
                  <span>Görüşme Kaydı Gir</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* ADD / EDIT GRADUATE MODAL                                         */}
      {/* ================================================================= */}
      {isModalOpen && (
        <ModalBackdrop
          onClose={() => !saving && setIsModalOpen(false)}
          disabled={saving}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[90] flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-amber-200/80 shadow-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 border-b border-amber-200/80 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <GraduationCap size={19} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {formState.id ? 'Mezun Hafız Kaydını Düzenle' : 'Yeni Mezun Hafız Kaydı'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {trackingParams.totalTrackingYears} yıllık mezun izleme ve iletişim bilgilerini kaydedin
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 inline-flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Live Rule Preview Alert */}
              {formAlertPreview.shouldInvite && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                  <BellRing size={16} className="text-rose-600 shrink-0" />
                  <span>
                    Bu kayıt kaydedildiğinde otomatik <strong>“Kursa Davet Et”</strong> uyarısı
                    oluşturulacaktır ({formAlertPreview.elapsedLabel} • Hafızlıkla ilgili değil).
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-700">Öğrenci Adı Soyadı *</label>
                  <input
                    type="text"
                    required
                    list="rahle-existing-students-datalist"
                    value={formState.studentName}
                    onChange={(e) => setFormState((s) => ({ ...s, studentName: e.target.value }))}
                    placeholder="Ör. Ahmet Yılmaz"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm font-medium"
                  />
                  <datalist id="rahle-existing-students-datalist">
                    {existingStudentSuggestions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Kurstan Ayrılma Tarihi *</label>
                  <input
                    type="date"
                    required
                    value={formState.departureDate}
                    onChange={(e) => setFormState((s) => ({ ...s, departureDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm font-medium tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">İletişim Numarası</label>
                  <input
                    type="tel"
                    value={formState.phoneNumber}
                    onChange={(e) => setFormState((s) => ({ ...s, phoneNumber: e.target.value }))}
                    placeholder="Ör. 05XX XXX XX XX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm font-medium tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Öğrenim Durumu</label>
                  <select
                    value={
                      EDUCATION_STATUS_OPTIONS.includes(formState.educationStatus)
                        ? formState.educationStatus
                        : 'Diğer'
                    }
                    onChange={(e) => setFormState((s) => ({ ...s, educationStatus: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm font-medium"
                  >
                    {EDUCATION_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    Devam Ettiği Kurum / Okul Adı
                  </label>
                  <input
                    type="text"
                    value={formState.institutionName}
                    onChange={(e) => setFormState((s) => ({ ...s, institutionName: e.target.value }))}
                    placeholder="Ör. Marmara İlahiyat / Anadolu İHL"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm font-medium"
                  />
                </div>
              </div>

              {/* Hafızlıkla İlgili / İlgili Değil Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Hafızlık İlgi Durumu *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormState((s) => ({ ...s, hafizlikRelevance: 'ilgili' }))}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                      formState.hafizlikRelevance === 'ilgili'
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400/40'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <UserCheck
                      size={18}
                      className={
                        formState.hafizlikRelevance === 'ilgili' ? 'text-emerald-600' : 'text-slate-400'
                      }
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">Hafızlıkla İlgili</div>
                      <div className="text-[11px] text-slate-500">
                        Hafızlık tekrarı veya dini eğitimle bağlantısı sürüyor
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormState((s) => ({ ...s, hafizlikRelevance: 'ilgili_degil' }))}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                      formState.hafizlikRelevance === 'ilgili_degil'
                        ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-400/40'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <UserX
                      size={18}
                      className={
                        formState.hafizlikRelevance === 'ilgili_degil' ? 'text-rose-600' : 'text-slate-400'
                      }
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">Hafızlıkla İlgili Değil</div>
                      <div className="text-[11px] text-slate-500">
                        1 yıl geçince otomatik “Kursa Davet Et” uyarısı verir
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* 5-Year Tracking Schedule in Modal */}
              <div className="space-y-2 p-4 rounded-xl bg-amber-50/40 border border-amber-200/80">
                <div className="text-xs font-bold text-amber-900">
                  {trackingParams.totalTrackingYears} Yıllık Takip Çizelgesi (1. Yıl – 5. Yıl)
                </div>
                <div className="space-y-2">
                  {FIVE_YEAR_KEYS.map((yearKey) => {
                    const slot = formState.yearlyTracking[yearKey];
                    return (
                      <div
                        key={yearKey}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-amber-100"
                      >
                        <div className="sm:col-span-2 text-xs font-black text-slate-800">
                          {yearKey}. Yıl
                        </div>
                        <div className="sm:col-span-5">
                          <select
                            value={slot.status}
                            onChange={(e) =>
                              setFormState((s) => ({
                                ...s,
                                yearlyTracking: {
                                  ...s.yearlyTracking,
                                  [yearKey]: {
                                    ...s.yearlyTracking[yearKey],
                                    status: e.target.value as FiveYearSlotStatus,
                                    updatedAt: new Date().toISOString(),
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold outline-none focus:border-amber-500"
                          >
                            {(Object.keys(FIVE_YEAR_STATUS_META) as FiveYearSlotStatus[]).map((stKey) => (
                              <option key={stKey} value={stKey}>
                                {FIVE_YEAR_STATUS_META[stKey].label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            value={slot.note || ''}
                            onChange={(e) =>
                              setFormState((s) => ({
                                ...s,
                                yearlyTracking: {
                                  ...s.yearlyTracking,
                                  [yearKey]: {
                                    ...s.yearlyTracking[yearKey],
                                    note: e.target.value,
                                  },
                                },
                              }))
                            }
                            placeholder={`${yearKey}. yıl kısa notu (isteğe bağlı)`}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interview Status, Date & Short Note */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formState.interviewDone}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          interviewDone: e.target.checked,
                          interviewDate:
                            e.target.checked && !s.interviewDate ? getTodayIso() : s.interviewDate,
                        }))
                      }
                      className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      Görüşme Yapıldı olarak işaretle
                    </span>
                  </label>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-600">Görüşme Tarihi:</label>
                    <input
                      type="date"
                      value={formState.interviewDate}
                      onChange={(e) => setFormState((s) => ({ ...s, interviewDate: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium outline-none focus:border-amber-500 tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Görüşme Kısa Notu</label>
                  <textarea
                    rows={2}
                    value={formState.interviewNote}
                    onChange={(e) => setFormState((s) => ({ ...s, interviewNote: e.target.value }))}
                    placeholder="Görüşme özeti, öğrencinin hafızlık durumu, davet bilgisi veya veli notu..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Kaydediliyor...' : formState.id ? 'Değişiklikleri Kaydet' : 'Mezun Hafızı Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* ================================================================= */}
      {/* QUICK INTERVIEW MODAL                                             */}
      {/* ================================================================= */}
      {editingInterviewRecord && (
        <ModalBackdrop
          onClose={() => !savingQuickInterview && setEditingInterviewRecord(null)}
          disabled={savingQuickInterview}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[90] flex items-center justify-center p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-amber-200 shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="px-5 py-4 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Görüşme Kaydı — {editingInterviewRecord.studentName}
                </h3>
                <p className="text-xs text-slate-500">Görüşme durumu, tarihi ve kısa not</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingInterviewRecord(null)}
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800 inline-flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSaveQuickInterview} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuickInterviewDone(true);
                    if (!quickInterviewDate) setQuickInterviewDate(getTodayIso());
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    quickInterviewDone
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <CheckCircle2 size={14} />
                  <span>Görüşme Yapıldı</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickInterviewDone(false)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    !quickInterviewDone
                      ? 'bg-amber-600 border-amber-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <ClipboardCheck size={14} />
                  <span>Yapılmadı</span>
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Görüşme Tarihi</label>
                <input
                  type="date"
                  value={quickInterviewDate}
                  onChange={(e) => setQuickInterviewDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Kısa Görüşme Notu</label>
                <textarea
                  rows={3}
                  value={quickInterviewNote}
                  onChange={(e) => setQuickInterviewNote(e.target.value)}
                  placeholder="Görüşme notunuzu yazın..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingQuickInterview}
                  onClick={() => setEditingInterviewRecord(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingQuickInterview}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingQuickInterview ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      <ConfirmModal
        isOpen={Boolean(recordToDelete)}
        message={`"${recordToDelete?.studentName || ''}" mezun hafız kaydını silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        onConfirm={async () => {
          if (!recordToDelete) return;
          await deleteHafizGraduateRecord(safeSchoolId, recordToDelete.id);
          showToast?.('Mezun hafız kaydı silindi.', 'info');
          setRecordToDelete(null);
        }}
        onCancel={() => setRecordToDelete(null)}
      />
        </>
      )}
    </div>
  );
};
