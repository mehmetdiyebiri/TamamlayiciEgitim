import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  MessageSquarePlus,
  Phone,
  PhoneCall,
  PhoneOff,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  EzberKardesligiStatus,
  HafizGraduateRecord,
  HafizPairingRecord,
} from '../../types/rahleHafizTakip';
import {
  buildUpdatedPairingWithCallNote,
  deleteHafizPairingRecord,
  EZBER_KARDESLIGI_STATUS_META,
  EZBER_KARDESLIGI_STATUS_ORDER,
  saveHafizPairingRecord,
} from '../../utils/rahleHafizTakipService';
import { ConfirmModal, ModalBackdrop } from '../ui/Modals';

interface RahleHafizPairingSectionProps {
  schoolId: string;
  teacherName: string;
  graduates: HafizGraduateRecord[];
  pairings: HafizPairingRecord[];
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

type PairingFilterMode = 'all' | EzberKardesligiStatus;

interface PairingFormState {
  id: string | null;
  hafiz1Id: string;
  hafiz1Name: string;
  hafiz1Phone: string;
  hafiz2Id: string;
  hafiz2Name: string;
  hafiz2Phone: string;
  pairedDate: string;
  responsibleTeacher: string;
  status: EzberKardesligiStatus;
  initialNote: string;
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

const renderStatusIcon = (status: EzberKardesligiStatus, size = 14) => {
  switch (status) {
    case 'olustu':
      return <CheckCircle2 size={size} />;
    case 'takip_ediliyor':
      return <Clock size={size} />;
    case 'iletisim_yok':
      return <PhoneOff size={size} />;
    case 'olusturulamadi':
      return <XCircle size={size} />;
  }
};

export const RahleHafizPairingSection: React.FC<RahleHafizPairingSectionProps> = ({
  schoolId,
  teacherName,
  graduates,
  pairings,
  showToast,
}) => {
  const safeSchoolId = schoolId || 'default';
  const [statusFilter, setStatusFilter] = useState<PairingFilterMode>('all');
  const [searchText, setSearchText] = useState('');

  // Create / Edit Pairing Modal state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [formState, setFormState] = useState<PairingFormState>(() => ({
    id: null,
    hafiz1Id: '',
    hafiz1Name: '',
    hafiz1Phone: '',
    hafiz2Id: '',
    hafiz2Name: '',
    hafiz2Phone: '',
    pairedDate: getTodayIso(),
    responsibleTeacher: teacherName || 'Hoca',
    status: 'takip_ediliyor',
    initialNote: '',
  }));

  // Quick Call Note Modal state
  const [callNoteTarget, setCallNoteTarget] = useState<HafizPairingRecord | null>(null);
  const [callNoteDate, setCallNoteDate] = useState(getTodayIso());
  const [callNoteText, setCallNoteText] = useState('');
  const [callNoteStatus, setCallNoteStatus] = useState<EzberKardesligiStatus>('takip_ediliyor');
  const [savingCallNote, setSavingCallNote] = useState(false);

  // Delete confirmation state
  const [pairingToDelete, setPairingToDelete] = useState<HafizPairingRecord | null>(null);

  const sortedGraduates = useMemo(
    () => [...graduates].sort((a, b) => a.studentName.localeCompare(b.studentName, 'tr')),
    [graduates]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<EzberKardesligiStatus, number> = {
      olustu: 0,
      takip_ediliyor: 0,
      iletisim_yok: 0,
      olusturulamadi: 0,
    };
    pairings.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return counts;
  }, [pairings]);

  const filteredPairings = useMemo(() => {
    const q = searchText.trim().toLocaleLowerCase('tr-TR');
    return pairings.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        const haystack = [
          p.hafiz1Name,
          p.hafiz2Name,
          p.hafiz1Phone || '',
          p.hafiz2Phone || '',
          p.responsibleTeacher,
          p.initialNote,
          ...(p.callNotes || []).map((n) => `${n.note} ${n.author}`),
        ]
          .join(' ')
          .toLocaleLowerCase('tr-TR');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [pairings, statusFilter, searchText]);

  const openCreateModal = () => {
    setFormState({
      id: null,
      hafiz1Id: '',
      hafiz1Name: '',
      hafiz1Phone: '',
      hafiz2Id: '',
      hafiz2Name: '',
      hafiz2Phone: '',
      pairedDate: getTodayIso(),
      responsibleTeacher: teacherName || 'Hoca',
      status: 'takip_ediliyor',
      initialNote: '',
    });
    setIsFormModalOpen(true);
  };

  const openEditModal = (rec: HafizPairingRecord) => {
    setFormState({
      id: rec.id,
      hafiz1Id: rec.hafiz1Id || '',
      hafiz1Name: rec.hafiz1Name,
      hafiz1Phone: rec.hafiz1Phone || '',
      hafiz2Id: rec.hafiz2Id || '',
      hafiz2Name: rec.hafiz2Name,
      hafiz2Phone: rec.hafiz2Phone || '',
      pairedDate: rec.pairedDate || getTodayIso(),
      responsibleTeacher: rec.responsibleTeacher || teacherName || 'Hoca',
      status: rec.status,
      initialNote: rec.initialNote || '',
    });
    setIsFormModalOpen(true);
  };

  const handleSelectGraduateForSlot = (slot: 1 | 2, gradId: string) => {
    const matched = sortedGraduates.find((g) => g.id === gradId);
    if (!matched) {
      setFormState((prev) =>
        slot === 1
          ? { ...prev, hafiz1Id: '' }
          : { ...prev, hafiz2Id: '' }
      );
      return;
    }
    setFormState((prev) =>
      slot === 1
        ? {
            ...prev,
            hafiz1Id: matched.id,
            hafiz1Name: matched.studentName,
            hafiz1Phone: matched.phoneNumber || prev.hafiz1Phone,
          }
        : {
            ...prev,
            hafiz2Id: matched.id,
            hafiz2Name: matched.studentName,
            hafiz2Phone: matched.phoneNumber || prev.hafiz2Phone,
          }
    );
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const h1 = formState.hafiz1Name.trim();
    const h2 = formState.hafiz2Name.trim();
    if (!h1 || !h2) {
      showToast?.('Lütfen her iki mezun hafızın adını girin veya listeden seçin.', 'warning');
      return;
    }
    if (h1.toLocaleLowerCase('tr-TR') === h2.toLocaleLowerCase('tr-TR')) {
      showToast?.('Aynı hafız kendisiyle eşleştirilemez. Lütfen iki farklı mezun hafız seçin.', 'warning');
      return;
    }
    if (!formState.pairedDate) {
      showToast?.('Lütfen eşleştirme tarihini seçin.', 'warning');
      return;
    }

    setSavingForm(true);
    try {
      const existing = formState.id ? pairings.find((p) => p.id === formState.id) : null;
      const nowIso = new Date().toISOString();
      const initialNoteTrimmed = formState.initialNote.trim();

      let callNotes = existing?.callNotes || [];
      if (!existing && initialNoteTrimmed) {
        callNotes = [
          {
            id: `call-init-${Date.now()}`,
            date: formState.pairedDate || getTodayIso(),
            note: `İlk teşvik araması: ${initialNoteTrimmed}`,
            author: formState.responsibleTeacher.trim() || teacherName || 'Hoca',
            statusAfter: formState.status,
            createdAt: nowIso,
          },
        ];
      }

      const payload: HafizPairingRecord = {
        id: formState.id || `pair-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...(formState.hafiz1Id ? { hafiz1Id: formState.hafiz1Id } : {}),
        hafiz1Name: h1,
        ...(formState.hafiz1Phone.trim() ? { hafiz1Phone: formState.hafiz1Phone.trim() } : {}),
        ...(formState.hafiz2Id ? { hafiz2Id: formState.hafiz2Id } : {}),
        hafiz2Name: h2,
        ...(formState.hafiz2Phone.trim() ? { hafiz2Phone: formState.hafiz2Phone.trim() } : {}),
        pairedDate: formState.pairedDate,
        responsibleTeacher: formState.responsibleTeacher.trim() || teacherName || 'Hoca',
        status: formState.status,
        initialNote: initialNoteTrimmed,
        callNotes,
        createdBy: existing?.createdBy || teacherName || 'Hoca',
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await saveHafizPairingRecord(safeSchoolId, payload);
      showToast?.(
        formState.id
          ? 'Ezber kardeşliği eşleştirmesi güncellendi.'
          : 'Yeni ezber kardeşliği eşleştirmesi oluşturuldu.',
        'success'
      );
      setIsFormModalOpen(false);
    } catch (err) {
      console.error('[RahleHafizPairing] Save error:', err);
      showToast?.('Eşleştirme kaydedilirken bir hata oluştu.', 'error');
    } finally {
      setSavingForm(false);
    }
  };

  const handleQuickStatusChange = async (
    record: HafizPairingRecord,
    nextStatus: EzberKardesligiStatus
  ) => {
    if (record.status === nextStatus) return;
    try {
      await saveHafizPairingRecord(safeSchoolId, {
        ...record,
        status: nextStatus,
      });
      showToast?.(
        `${record.hafiz1Name} ↔ ${record.hafiz2Name} durumu "${EZBER_KARDESLIGI_STATUS_META[nextStatus].label}" olarak güncellendi.`,
        nextStatus === 'olustu' ? 'success' : 'info'
      );
    } catch (err) {
      console.error('[RahleHafizPairing] Status change error:', err);
      showToast?.('Durum güncellenemedi.', 'error');
    }
  };

  const openCallNoteModal = (record: HafizPairingRecord) => {
    setCallNoteTarget(record);
    setCallNoteDate(getTodayIso());
    setCallNoteText('');
    setCallNoteStatus(record.status);
  };

  const handleSaveCallNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callNoteTarget) return;
    if (!callNoteText.trim()) {
      showToast?.('Lütfen kısa arama notu girin.', 'warning');
      return;
    }

    setSavingCallNote(true);
    try {
      const updated = buildUpdatedPairingWithCallNote(callNoteTarget, {
        date: callNoteDate || getTodayIso(),
        note: callNoteText.trim(),
        author: teacherName || 'Hoca',
        nextStatus: callNoteStatus,
      });
      await saveHafizPairingRecord(safeSchoolId, updated);
      showToast?.('Arama notu geçmişe eklendi.', 'success');
      setCallNoteTarget(null);
    } catch (err) {
      console.error('[RahleHafizPairing] Call note save error:', err);
      showToast?.('Arama notu kaydedilemedi.', 'error');
    } finally {
      setSavingCallNote(false);
    }
  };

  const handleDeleteCallNote = async (record: HafizPairingRecord, noteId: string) => {
    try {
      const nextNotes = (record.callNotes || []).filter((n) => n.id !== noteId);
      await saveHafizPairingRecord(safeSchoolId, {
        ...record,
        callNotes: nextNotes,
      });
      showToast?.('Arama notu silindi.', 'info');
    } catch (err) {
      console.error('[RahleHafizPairing] Call note delete error:', err);
      showToast?.('Arama notu silinemedi.', 'error');
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Intro & Primary CTA Strip */}
      <div className="bg-gradient-to-r from-amber-50/80 via-white to-emerald-50/60 rounded-2xl border border-amber-200/80 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-800">
            <Users size={14} className="text-amber-600" />
            <span>Ezber Kardeşliği Eşleştirme Programı</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            İki mezun hafızı ezberlerini tazelemek üzere birbirlerine düzenli ezber okuyup dinleyecekleri{' '}
            <strong className="text-slate-900">ezber kardeşliği</strong> çiftleri olarak eşleştirin. Onay
            oluşana kadar teşvik aramalarını ve durum geçişlerini buradan takip edin.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Yeni Eşleştirme Oluştur</span>
        </button>
      </div>

      {/* 4 Status KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {EZBER_KARDESLIGI_STATUS_ORDER.map((st) => {
          const meta = EZBER_KARDESLIGI_STATUS_META[st];
          const count = statusCounts[st];
          const isSelected = statusFilter === st;
          const accentText =
            st === 'olustu'
              ? 'text-emerald-700'
              : st === 'takip_ediliyor'
              ? 'text-sky-700'
              : st === 'iletisim_yok'
              ? 'text-orange-700'
              : 'text-rose-700';
          const activeSurface =
            st === 'olustu'
              ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-200'
              : st === 'takip_ediliyor'
              ? 'bg-sky-50 border-sky-400 ring-1 ring-sky-200'
              : st === 'iletisim_yok'
              ? 'bg-orange-50 border-orange-400 ring-1 ring-orange-200'
              : 'bg-rose-50 border-rose-400 ring-1 ring-rose-200';

          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === st ? 'all' : st))}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                isSelected ? activeSurface : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${accentText}`}>
                {renderStatusIcon(st, 13)}
                <span className="truncate">{meta.label}</span>
              </div>
              <div className={`text-2xl font-black mt-1 tabular-nums ${accentText}`}>{count}</div>
              <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{meta.description}</div>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter Pills */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="relative max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Hafız adı, sorumlu hoca, telefon veya arama notu ara..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs sm:text-sm font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
              statusFilter === 'all'
                ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-amber-50 hover:text-amber-900'
            }`}
          >
            <span>Tümü</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                statusFilter === 'all'
                  ? 'bg-amber-700 text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {pairings.length}
            </span>
          </button>

          {EZBER_KARDESLIGI_STATUS_ORDER.map((st) => {
            const meta = EZBER_KARDESLIGI_STATUS_META[st];
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  active ? meta.activeButtonClass : meta.idleButtonClass
                }`}
              >
                {renderStatusIcon(st, 12)}
                <span>{meta.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                    active ? 'bg-black/15 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {statusCounts[st]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pairings List */}
      {filteredPairings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Users size={26} />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {pairings.length === 0
              ? 'Henüz mezun hafız eşleştirmesi yapılmadı'
              : 'Seçili filtreye uygun eşleştirme bulunamadı'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            {pairings.length === 0
              ? 'İki mezun hafızı ezber kardeşliği olarak eşleştirin; ilk teşvik araması ve sonraki takip notlarını tek yerden yönetin.'
              : 'Arama metnini veya durum filtresini değiştirerek diğer eşleştirmeleri görüntüleyebilirsiniz.'}
          </p>
          {pairings.length === 0 ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus size={16} />
              <span>İlk Eşleştirmeyi Oluştur</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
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
          {filteredPairings.map((pair) => {
            const meta = EZBER_KARDESLIGI_STATUS_META[pair.status];
            return (
              <div
                key={pair.id}
                className={`bg-white rounded-2xl border p-5 shadow-2xs transition-all space-y-4 ${meta.cardBorderClass}`}
              >
                {/* Top Pair Header */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-2 min-w-0 flex-1">
                    {/* Paired Hafızlar Visual Row */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="px-3.5 py-2 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-amber-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                          1
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900">{pair.hafiz1Name}</div>
                          {pair.hafiz1Phone && (
                            <a
                              href={`tel:${pair.hafiz1Phone.replace(/\s+/g, '')}`}
                              className="text-[11px] font-semibold text-amber-800 hover:underline inline-flex items-center gap-1 tabular-nums"
                            >
                              <Phone size={10} />
                              <span>{pair.hafiz1Phone}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-amber-700 flex items-center justify-center shrink-0">
                        <ArrowLeftRight size={14} />
                      </div>

                      <div className="px-3.5 py-2 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-amber-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                          2
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900">{pair.hafiz2Name}</div>
                          {pair.hafiz2Phone && (
                            <a
                              href={`tel:${pair.hafiz2Phone.replace(/\s+/g, '')}`}
                              className="text-[11px] font-semibold text-amber-800 hover:underline inline-flex items-center gap-1 tabular-nums"
                            >
                              <Phone size={10} />
                              <span>{pair.hafiz2Phone}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${meta.badgeClass}`}
                      >
                        {renderStatusIcon(pair.status, 13)}
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    {/* Meta Strip: Date + Responsible Teacher */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-semibold">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar size={13} className="text-amber-600" />
                        <span>
                          Eşleştirme Tarihi: <strong className="text-slate-800">{formatDateTr(pair.pairedDate)}</strong>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck size={13} className="text-amber-600" />
                        <span>
                          Sorumlu Hoca: <strong className="text-slate-800">{pair.responsibleTeacher}</strong>
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openCallNoteModal(pair)}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquarePlus size={13} />
                      <span>Arama Notu Ekle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(pair)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 size={13} />
                      <span>Düzenle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPairingToDelete(pair)}
                      className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Eşleştirmeyi Sil"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* 4-Status Quick Marker Strip */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Ezber Kardeşliği Süreç Durumu (Tek Tıkla Güncelle)
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {EZBER_KARDESLIGI_STATUS_ORDER.map((st) => {
                      const stMeta = EZBER_KARDESLIGI_STATUS_META[st];
                      const active = pair.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleQuickStatusChange(pair, st)}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            active ? stMeta.activeButtonClass : stMeta.idleButtonClass
                          }`}
                        >
                          {renderStatusIcon(st, 13)}
                          <span className="truncate">{stMeta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Initial Encouragement Call Note */}
                {pair.initialNote && (
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 text-xs text-slate-700 space-y-0.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1">
                      <PhoneCall size={11} />
                      <span>İlk Teşvik Araması Notu</span>
                    </div>
                    <p className="leading-relaxed">{pair.initialNote}</p>
                  </div>
                )}

                {/* Call Note History */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Kısa Arama Notu Geçmişi ({pair.callNotes?.length || 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => openCallNoteModal(pair)}
                      className="text-xs font-bold text-amber-700 hover:text-amber-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Yeni Arama Notu</span>
                    </button>
                  </div>

                  {!pair.callNotes || pair.callNotes.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      Henüz takip arama notu girilmedi. Teşvik görüşmelerinizi kaydetmek için &ldquo;Arama Notu Ekle&rdquo; butonunu kullanın.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {pair.callNotes.map((n) => {
                        const nMeta = n.statusAfter
                          ? EZBER_KARDESLIGI_STATUS_META[n.statusAfter]
                          : null;
                        return (
                          <div
                            key={n.id}
                            className="group flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-black text-slate-800 tabular-nums">
                                  {formatDateTr(n.date)}
                                </span>
                                <span className="text-slate-400">•</span>
                                <span className="font-semibold text-slate-600">{n.author}</span>
                                {nMeta && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${nMeta.badgeClass}`}
                                  >
                                    {nMeta.shortLabel}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-700 leading-snug">{n.note}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCallNote(pair, n.id)}
                              className="p-1 rounded-lg text-slate-300 opacity-0 group-hover:opacity-100 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer shrink-0"
                              title="Notu Sil"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* CREATE / EDIT PAIRING MODAL                                       */}
      {/* ================================================================= */}
      {isFormModalOpen && (
        <ModalBackdrop
          onClose={() => !savingForm && setIsFormModalOpen(false)}
          disabled={savingForm}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[90] flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-amber-200/80 shadow-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 border-b border-amber-200/80 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <Users size={19} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {formState.id ? 'Ezber Kardeşliği Eşleştirmesini Düzenle' : 'Yeni Mezun Hafız Eşleştir (Ezber Kardeşliği)'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Birbirine ezber okuyup dinleyecek iki mezun hafızı seçin ve takip bilgilerini kaydedin
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setIsFormModalOpen(false)}
                className="w-8 h-8 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 inline-flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Hafız 1 & Hafız 2 Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Hafız 1 */}
                <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
                  <div className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-amber-600 text-white text-[10px] inline-flex items-center justify-center">
                      1
                    </span>
                    <span>1. Mezun Hafız</span>
                  </div>

                  {sortedGraduates.length > 0 && (
                    <select
                      value={formState.hafiz1Id}
                      onChange={(e) => handleSelectGraduateForSlot(1, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="">Kayıtlı mezun listeden seç (isteğe bağlı)...</option>
                      {sortedGraduates.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.studentName}
                          {g.phoneNumber ? ` (${g.phoneNumber})` : ''}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    type="text"
                    required
                    value={formState.hafiz1Name}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, hafiz1Name: e.target.value, hafiz1Id: '' }))
                    }
                    placeholder="1. Hafız adı soyadı"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs sm:text-sm font-semibold"
                  />
                  <input
                    type="tel"
                    value={formState.hafiz1Phone}
                    onChange={(e) => setFormState((s) => ({ ...s, hafiz1Phone: e.target.value }))}
                    placeholder="Telefon (isteğe bağlı)"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs tabular-nums"
                  />
                </div>

                {/* Hafız 2 */}
                <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
                  <div className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-amber-600 text-white text-[10px] inline-flex items-center justify-center">
                      2
                    </span>
                    <span>2. Mezun Hafız</span>
                  </div>

                  {sortedGraduates.length > 0 && (
                    <select
                      value={formState.hafiz2Id}
                      onChange={(e) => handleSelectGraduateForSlot(2, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="">Kayıtlı mezun listeden seç (isteğe bağlı)...</option>
                      {sortedGraduates.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.studentName}
                          {g.phoneNumber ? ` (${g.phoneNumber})` : ''}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    type="text"
                    required
                    value={formState.hafiz2Name}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, hafiz2Name: e.target.value, hafiz2Id: '' }))
                    }
                    placeholder="2. Hafız adı soyadı"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs sm:text-sm font-semibold"
                  />
                  <input
                    type="tel"
                    value={formState.hafiz2Phone}
                    onChange={(e) => setFormState((s) => ({ ...s, hafiz2Phone: e.target.value }))}
                    placeholder="Telefon (isteğe bağlı)"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white focus:border-amber-500 outline-none text-xs tabular-nums"
                  />
                </div>
              </div>

              {/* Date & Responsible Teacher */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Eşleştirme Tarihi</label>
                  <input
                    type="date"
                    required
                    value={formState.pairedDate}
                    onChange={(e) => setFormState((s) => ({ ...s, pairedDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Sorumlu Hoca</label>
                  <input
                    type="text"
                    required
                    value={formState.responsibleTeacher}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, responsibleTeacher: e.target.value }))
                    }
                    placeholder="Takip edecek hoca adı"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm"
                  />
                </div>
              </div>

              {/* Status Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Süreç Durumu</label>
                <div className="grid grid-cols-2 gap-2">
                  {EZBER_KARDESLIGI_STATUS_ORDER.map((st) => {
                    const stMeta = EZBER_KARDESLIGI_STATUS_META[st];
                    const active = formState.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFormState((s) => ({ ...s, status: st }))}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active ? stMeta.activeButtonClass : stMeta.idleButtonClass
                        }`}
                      >
                        {renderStatusIcon(st, 14)}
                        <span>{stMeta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Initial Encouragement Call Note */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  İlk Teşvik Araması Notu
                </label>
                <textarea
                  rows={3}
                  value={formState.initialNote}
                  onChange={(e) => setFormState((s) => ({ ...s, initialNote: e.target.value }))}
                  placeholder="İlk teşvik aramasında konuşulan gün/saat planı, okuma düzeni veya tarafların geri bildirimi..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-xs sm:text-sm"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {savingForm
                    ? 'Kaydediliyor...'
                    : formState.id
                    ? 'Değişiklikleri Kaydet'
                    : 'Eşleştirmeyi Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* ================================================================= */}
      {/* ADD CALL NOTE MODAL                                               */}
      {/* ================================================================= */}
      {callNoteTarget && (
        <ModalBackdrop
          onClose={() => !savingCallNote && setCallNoteTarget(null)}
          disabled={savingCallNote}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[90] flex items-center justify-center p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-amber-200 shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="px-5 py-4 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Arama Notu Ekle
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {callNoteTarget.hafiz1Name} ↔ {callNoteTarget.hafiz2Name}
                </p>
              </div>
              <button
                type="button"
                disabled={savingCallNote}
                onClick={() => setCallNoteTarget(null)}
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveCallNote} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Arama Tarihi</label>
                <input
                  type="date"
                  required
                  value={callNoteDate}
                  onChange={(e) => setCallNoteDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Arama Sonrası Durum</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {EZBER_KARDESLIGI_STATUS_ORDER.map((st) => {
                    const stMeta = EZBER_KARDESLIGI_STATUS_META[st];
                    const active = callNoteStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setCallNoteStatus(st)}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          active ? stMeta.activeButtonClass : stMeta.idleButtonClass
                        }`}
                      >
                        {renderStatusIcon(st, 12)}
                        <span className="truncate">{stMeta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Kısa Arama Notu</label>
                <textarea
                  rows={3}
                  required
                  value={callNoteText}
                  onChange={(e) => setCallNoteText(e.target.value)}
                  placeholder="Görüşme özeti (örn. İki hafız haftada 3 gün akşam dinleşmeye başladı...)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 outline-none text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingCallNote}
                  onClick={() => setCallNoteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingCallNote}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingCallNote ? 'Kaydediliyor...' : 'Notu Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      <ConfirmModal
        isOpen={Boolean(pairingToDelete)}
        message={`"${pairingToDelete?.hafiz1Name || ''} ↔ ${pairingToDelete?.hafiz2Name || ''}" ezber kardeşliği kaydını silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        onConfirm={async () => {
          if (!pairingToDelete) return;
          await deleteHafizPairingRecord(safeSchoolId, pairingToDelete.id);
          showToast?.('Ezber kardeşliği kaydı silindi.', 'info');
          setPairingToDelete(null);
        }}
        onCancel={() => setPairingToDelete(null)}
      />
    </div>
  );
};
