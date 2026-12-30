import React, { useState, useEffect, useRef } from 'react';
import { collection, doc, getDocs, setDoc, deleteDoc, writeBatch, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  Database, Download, Upload, Cloud, RotateCcw, Trash2, CheckCircle,
  AlertCircle, Clock, Shield, FileJson, HardDrive, RefreshCw, Layers, Users, BookOpen, FileText
} from 'lucide-react';
import { ConfirmModal } from './ui/Modals';
import { trackFirestoreDelete } from '../utils/firebaseUsageTracker';

interface BackupMetaStats {
  totalDocuments: number;
  usersCount: number;
  classesCount: number;
  portfoliosCount: number;
  evaluationsCount: number;
  assignmentsCount: number;
  guidanceResponsesCount: number;
  examAnalysesCount: number;
  teacherPerfCount: number;
}

interface FullBackupPayload {
  meta: {
    app: 'ARIF_FULL_BACKUP';
    version: '1.0';
    schoolId: string;
    schoolName: string;
    createdAt: string;
    createdBy: string;
    label: string;
    stats: BackupMetaStats;
  };
  collections: Record<string, Record<string, any>>;
}

const getSchoolCollectionMap = (schoolId: string): { key: string; colName: string; label: string }[] => {
  const isDefault = !schoolId || schoolId === 'default';
  const suffix = isDefault ? '' : `_${schoolId}`;
  return [
    { key: 'system', colName: isDefault ? 'system' : `system_${schoolId}`, label: 'Okul & Sistem Ayarları' },
    { key: 'users', colName: isDefault ? 'users' : `users_${schoolId}`, label: 'Kullanıcılar (Öğrenci/Öğretmen)' },
    { key: 'portfolios', colName: isDefault ? 'portfolios' : `portfolios_${schoolId}`, label: 'Portfolyo, Gelişim & Davranış' },
    { key: 'evaluations', colName: isDefault ? 'evaluations' : `evaluations_${schoolId}`, label: 'Görev Değerlendirmeleri' },
    { key: 'assignments', colName: isDefault ? 'assignments' : `assignments_${schoolId}`, label: 'Ödevler' },
    { key: 'homework_progress', colName: isDefault ? 'homework_progress' : `homework_progress_${schoolId}`, label: 'Ödev İlerlemeleri' },
    { key: 'homework_badges', colName: isDefault ? 'homework_badges' : `homework_badges_${schoolId}`, label: 'Ödev Rozetleri' },
    { key: 'gk_assignments', colName: isDefault ? 'gk_assignments' : `gk_assignments_${schoolId}`, label: 'Genel Kültür Atamaları' },
    { key: 'gk_progress', colName: isDefault ? 'gk_progress' : `gk_progress_${schoolId}`, label: 'Genel Kültür Sonuçları' },
    { key: 'form_assignments', colName: isDefault ? 'form_assignments' : `form_assignments_${schoolId}`, label: 'Rehberlik Form Atamaları' },
    { key: 'guidance_configs', colName: isDefault ? 'guidance_configs' : `guidance_configs_${schoolId}`, label: 'Rehberlik Form Ayarları' },
    { key: 'guidance_responses', colName: isDefault ? 'guidance_responses' : `guidance_responses_${schoolId}`, label: 'Rehberlik Envanter Yanıtları' },
    { key: 'social_clubs', colName: isDefault ? 'social_clubs' : `social_clubs_${schoolId}`, label: 'Sosyal Kulüpler' },
    { key: 'ideas', colName: isDefault ? 'ideas' : `ideas_${schoolId}`, label: 'Fikir Havuzu' },
    { key: 'sinav_analizleri', colName: isDefault ? 'sinav_analizleri' : `sinav_analizleri_${schoolId}`, label: 'Yazılı Sınav Analizleri' },
    { key: 'sinav_donuts', colName: isDefault ? 'sinav_donuts' : `sinav_donuts_${schoolId}`, label: 'Öğrenci Sınav Dönütleri' },
    { key: 'teacher_performances', colName: isDefault ? 'teacher_performances' : `teacher_performances_${schoolId}`, label: 'Öğretmen Performansları' },
    { key: 'hizli_okuma_records', colName: isDefault ? 'hizli_okuma_records' : `hizli_okuma_records_${schoolId}`, label: 'Hızlı Okuma Kayıtları' },
    { key: 'academic_archives', colName: `academic_archives${suffix}`, label: 'Eğitim Yılı Arşivleri' },
    { key: 'activities', colName: `activities${suffix}`, label: 'Okul Etkinlikleri' },
  ];
};

const CHUNK_CHAR_LIMIT = 650000; // Safe margin under Firestore 1MB doc limit

export const AdminBackupPanel = ({ state, actions }: { state: any; actions: any }) => {
  const { activeSchoolId, schools, currentUser, users, classes, schoolPortfolios, assignments, guidanceForms, evaluations } = state;
  const { showToast, addAuditLog } = actions;

  const currentSchool = (schools || []).find((s: any) => s.id === activeSchoolId);
  const schoolName = currentSchool?.name || (activeSchoolId === 'default' ? 'Merkez Kurum' : activeSchoolId);

  const [cloudBackups, setCloudBackups] = useState<any[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [progressText, setProgressText] = useState<string>('');
  const [backupLabel, setBackupLabel] = useState<string>('');
  const [pendingRestore, setPendingRestore] = useState<{
    source: 'file' | 'cloud';
    payload?: FullBackupPayload;
    cloudItem?: any;
  } | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const backupsColName = !activeSchoolId || activeSchoolId === 'default'
    ? 'school_backups'
    : `school_backups_${activeSchoolId}`;
  const backupChunksColName = !activeSchoolId || activeSchoolId === 'default'
    ? 'school_backup_chunks'
    : `school_backup_chunks_${activeSchoolId}`;

  useEffect(() => {
    if (!activeSchoolId) return;
    setLoadingCloud(true);
    const q = query(collection(db, backupsColName), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setCloudBackups(list);
        setLoadingCloud(false);
      },
      (err) => {
        console.error('Bulut yedekleri okunamadı:', err);
        setLoadingCloud(false);
      }
    );
    return () => unsub();
  }, [activeSchoolId, backupsColName]);

  const buildFullBackupPayload = async (customLabel?: string): Promise<FullBackupPayload> => {
    const colDefs = getSchoolCollectionMap(activeSchoolId);
    const collectionsData: Record<string, Record<string, any>> = {};
    let totalDocuments = 0;

    for (let i = 0; i < colDefs.length; i++) {
      const def = colDefs[i];
      setProgressText(`${def.label} taranıyor (${i + 1}/${colDefs.length})...`);
      try {
        const snap = await getDocs(collection(db, def.colName));
        const docMap: Record<string, any> = {};
        snap.forEach((docSnap) => {
          docMap[docSnap.id] = docSnap.data();
          totalDocuments++;
        });
        collectionsData[def.key] = docMap;
      } catch (e) {
        console.warn(`Koleksiyon okunamadı (${def.colName}):`, e);
        collectionsData[def.key] = {};
      }
    }

    const schoolDataDoc = collectionsData.system?.schoolData || {};
    const reservedKeys = [
      'categories', 'tasks', 'successDescriptions', 'remedialTasks', 'remedialProblems',
      'uncompletedReasons', 'classes', 'devCardConfig', 'teacherPerfConfig', 'behaviorConfig',
      'classOrder', 'hafizlikStudents', 'rahleClasses', 'rahleClassOrder', 'rahleClassGenders',
      'rahleOnlyStudents', 'studentGenders', 'studentAttendanceStatuses', 'classAdvisors',
      'schoolPrincipal', 'vicePrincipals'
    ];
    const classKeysFromDoc = Object.keys(schoolDataDoc).filter(
      (k) => !reservedKeys.includes(k) && Array.isArray(schoolDataDoc[k])
    );

    const stats: BackupMetaStats = {
      totalDocuments,
      usersCount: Object.keys(collectionsData.users || {}).length,
      classesCount: classKeysFromDoc.length || Object.keys(classes || {}).length,
      portfoliosCount: Object.keys(collectionsData.portfolios || {}).length,
      evaluationsCount:
        Object.keys(collectionsData.evaluations || {}).length +
        (collectionsData.system?.evaluations ? Object.keys(collectionsData.system.evaluations).length : 0),
      assignmentsCount:
        Object.keys(collectionsData.assignments || {}).length +
        Object.keys(collectionsData.gk_assignments || {}).length,
      guidanceResponsesCount: Object.keys(collectionsData.guidance_responses || {}).length,
      examAnalysesCount: Object.keys(collectionsData.sinav_analizleri || {}).length,
      teacherPerfCount: Object.keys(collectionsData.teacher_performances || {}).length,
    };

    const nowIso = new Date().toISOString();
    const defaultLabel = `${new Date().toLocaleDateString('tr-TR')} Tam Sistem Yedeği`;

    return {
      meta: {
        app: 'ARIF_FULL_BACKUP',
        version: '1.0',
        schoolId: activeSchoolId,
        schoolName,
        createdAt: nowIso,
        createdBy: currentUser?.name || currentUser?.username || 'Sistem Yöneticisi',
        label: (customLabel || backupLabel || '').trim() || defaultLabel,
        stats,
      },
      collections: collectionsData,
    };
  };

  const triggerJsonDownload = (payload: FullBackupPayload) => {
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const datePart = new Date(payload.meta.createdAt).toISOString().slice(0, 10);
    const safeSchool = String(schoolName || activeSchoolId || 'Okul')
      .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_-]/g, '_')
      .slice(0, 32);
    const fileName = `ARIF_Tam_Yedek_${safeSchool}_${datePart}.json`;

    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadLocalBackup = async () => {
    if (busyAction) return;
    setBusyAction('download');
    try {
      const payload = await buildFullBackupPayload();
      triggerJsonDownload(payload);
      if (addAuditLog) {
        await addAuditLog(
          'CREATE_BACKUP',
          'backup',
          activeSchoolId,
          payload.meta.label,
          null,
          payload.meta.stats,
          'medium',
          'Tüm okul verilerini bilgisayara tam yedek dosyası olarak indirdi.'
        );
      }
      showToast('Tam sistem yedeği bilgisayara indirildi.', 'success');
    } catch (error) {
      console.error('Yedek indirme hatası:', error);
      showToast('Yedek dosyası oluşturulurken bir hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleCreateCloudBackup = async () => {
    if (busyAction) return;
    setBusyAction('cloud_create');
    try {
      const payload = await buildFullBackupPayload(backupLabel);
      setProgressText('Bulut yedek noktası kaydediliyor...');

      const serialized = JSON.stringify(payload.collections);
      const chunks: string[] = [];
      for (let i = 0; i < serialized.length; i += CHUNK_CHAR_LIMIT) {
        chunks.push(serialized.slice(i, i + CHUNK_CHAR_LIMIT));
      }

      const backupId = `bkp_${Date.now()}`;
      const chunkIds: string[] = [];

      for (let idx = 0; idx < chunks.length; idx++) {
        const chunkId = `${backupId}_part_${idx}`;
        chunkIds.push(chunkId);
        await setDoc(doc(db, backupChunksColName, chunkId), {
          backupId,
          partIndex: idx,
          data: chunks[idx],
          createdAt: payload.meta.createdAt,
        });
      }

      await setDoc(doc(db, backupsColName, backupId), {
        ...payload.meta,
        backupId,
        chunkIds,
        sizeBytes: serialized.length,
      });

      setBackupLabel('');
      if (addAuditLog) {
        await addAuditLog(
          'CREATE_CLOUD_BACKUP',
          'backup',
          backupId,
          payload.meta.label,
          null,
          payload.meta.stats,
          'medium',
          'Bulut üzerinde yeni bir tam sistem yedek noktası oluşturdu.'
        );
      }
      showToast('Bulut yedek noktası başarıyla oluşturuldu!', 'success');
    } catch (error) {
      console.error('Bulut yedekleme hatası:', error);
      showToast('Bulut yedek noktası oluşturulurken hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const fetchCloudBackupPayload = async (cloudItem: any): Promise<FullBackupPayload> => {
    setProgressText('Bulut yedek verileri okunuyor...');
    const chunkIds: string[] = cloudItem.chunkIds || [];
    const snap = await getDocs(collection(db, backupChunksColName));
    const chunkMap: Record<string, string> = {};
    snap.forEach((d) => {
      const data = d.data();
      if (data.backupId === cloudItem.id || chunkIds.includes(d.id)) {
        chunkMap[d.id] = data.data || '';
      }
    });

    const combinedJson = chunkIds.map((cid) => chunkMap[cid] || '').join('');
    if (!combinedJson) {
      throw new Error('Bulut yedek parçaları bulunamadı.');
    }

    const collections = JSON.parse(combinedJson);
    return {
      meta: {
        app: 'ARIF_FULL_BACKUP',
        version: cloudItem.version || '1.0',
        schoolId: cloudItem.schoolId || activeSchoolId,
        schoolName: cloudItem.schoolName || schoolName,
        createdAt: cloudItem.createdAt,
        createdBy: cloudItem.createdBy || 'Sistem Yöneticisi',
        label: cloudItem.label || 'Bulut Yedeği',
        stats: cloudItem.stats || {
          totalDocuments: 0,
          usersCount: 0,
          classesCount: 0,
          portfoliosCount: 0,
          evaluationsCount: 0,
          assignmentsCount: 0,
          guidanceResponsesCount: 0,
          examAnalysesCount: 0,
          teacherPerfCount: 0,
        },
      },
      collections,
    };
  };

  const handleDownloadFromCloudItem = async (cloudItem: any) => {
    if (busyAction) return;
    setBusyAction(`dl_${cloudItem.id}`);
    try {
      const payload = await fetchCloudBackupPayload(cloudItem);
      triggerJsonDownload(payload);
      showToast('Bulut yedeği bilgisayara indirildi.', 'success');
    } catch (error) {
      console.error('Bulut yedeği indirme hatası:', error);
      showToast('Bulut yedeği indirilirken hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleDeleteCloudBackup = async (cloudItem: any) => {
    if (busyAction) return;
    setBusyAction(`del_${cloudItem.id}`);
    try {
      const chunkIds: string[] = cloudItem.chunkIds || [];
      for (const cid of chunkIds) {
        await deleteDoc(doc(db, backupChunksColName, cid)).catch(() => {});
      }
      await deleteDoc(doc(db, backupsColName, cloudItem.id));
      trackFirestoreDelete(1 + chunkIds.length);
      if (addAuditLog) {
        await addAuditLog(
          'DELETE_BACKUP',
          'backup',
          cloudItem.id,
          cloudItem.label || 'Bulut Yedeği',
          null,
          null,
          'medium',
          'Bulut yedek geçmişinden bir yedek noktasını sildi.'
        );
      }
      showToast('Yedek noktası silindi.', 'info');
    } catch (error) {
      console.error('Yedek silme hatası:', error);
      showToast('Yedek silinirken hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.target?.result || ''));
        if (!parsed || !parsed.collections || typeof parsed.collections !== 'object') {
          showToast('Geçersiz yedek dosyası formatı!', 'error');
          return;
        }
        setPendingRestore({
          source: 'file',
          payload: parsed as FullBackupPayload,
        });
      } catch (err) {
        console.error('Yedek dosyası okuma hatası:', err);
        showToast('Seçilen dosya geçerli bir JSON yedek dosyası değil.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const executeRestore = async () => {
    if (!pendingRestore || busyAction) return;
    setBusyAction('restore');
    try {
      const payload =
        pendingRestore.source === 'file' && pendingRestore.payload
          ? pendingRestore.payload
          : await fetchCloudBackupPayload(pendingRestore.cloudItem);

      const colDefs = getSchoolCollectionMap(activeSchoolId);
      const operations: { colName: string; docId: string; data: any }[] = [];

      colDefs.forEach((def) => {
        const docsMap = payload.collections?.[def.key];
        if (docsMap && typeof docsMap === 'object') {
          Object.entries(docsMap).forEach(([docId, docData]) => {
            if (docId && docData && typeof docData === 'object') {
              operations.push({
                colName: def.colName,
                docId,
                data: docData,
              });
            }
          });
        }
      });

      const BATCH_LIMIT = 350;
      for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
        const slice = operations.slice(i, i + BATCH_LIMIT);
        setProgressText(
          `Veriler geri yükleniyor (${Math.min(i + slice.length, operations.length)}/${operations.length})...`
        );
        const batch = writeBatch(db);
        slice.forEach((op) => {
          batch.set(doc(db, op.colName, op.docId), op.data, { merge: true });
        });
        await batch.commit();
      }

      if (addAuditLog) {
        await addAuditLog(
          'RESTORE_BACKUP',
          'backup',
          activeSchoolId,
          payload.meta?.label || 'Tam Sistem Yedeği',
          null,
          payload.meta?.stats || { restoredCount: operations.length },
          'high',
          pendingRestore.source === 'file'
            ? 'Yedek dosyasından tüm okul verilerini sisteme geri yükledi.'
            : 'Bulut yedek noktasından tüm okul verilerini sisteme geri yükledi.'
        );
      }

      setPendingRestore(null);
      showToast(`Yedek başarıyla geri yüklendi (${operations.length} kayıt güncellendi).`, 'success');
    } catch (error) {
      console.error('Geri yükleme hatası:', error);
      showToast('Yedek geri yüklenirken bir hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  // Live overview counters from active state
  const liveUsersCount = (users || []).length;
  const liveClassesCount = Object.keys(classes || {}).length;
  const livePortfoliosCount = (schoolPortfolios || []).length;
  const liveHomeworkCount = (assignments || []).length;
  const liveGuidanceCount = (guidanceForms || []).length;
  const liveEvaluationsCount = Object.keys(evaluations || {}).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* HEADER & LIVE DATA OVERVIEW */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-gray-100">
          <div>
            <h2 className="text-2xl font-black text-gray-800 flex items-center gap-3">
              <Database className="text-blue-600" size={28} />
              Sistem Yedekleme & Geri Yükleme (Backup)
            </h2>
            <p className="text-gray-500 mt-2 text-sm font-medium">
              Okulunuzun tüm sınıf, öğrenci, portfolyo, gelişim kartı, ödev, rehberlik, sınav analizi ve değerlendirme verilerini tek bir tam paket halinde yedekleyin veya geri yükleyin.
            </p>
          </div>

          {progressText && (
            <div className="flex items-center gap-2.5 bg-blue-50 text-blue-700 px-4 py-2.5 rounded-2xl border border-blue-100 text-xs font-bold shrink-0">
              <RefreshCw size={16} className="animate-spin" />
              <span>{progressText}</span>
            </div>
          )}
        </div>

        {/* LIVE SCHOOL DATA METRICS */}
        <div className="mt-6">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
            Tam Yedek Paketine Dahil Edilen Canlı Kurum Verileri ({schoolName})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="p-4 rounded-2xl bg-[#FBFBFC] border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <Users size={15} className="text-blue-600" />
                <span>Kullanıcılar</span>
              </div>
              <div className="text-2xl font-black text-gray-800 mt-1 tabular-nums">{liveUsersCount}</div>
              <div className="text-[11px] text-gray-400 font-medium">Öğrenci & Öğretmen</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFBFC] border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <Layers size={15} className="text-indigo-600" />
                <span>Sınıflar</span>
              </div>
              <div className="text-2xl font-black text-gray-800 mt-1 tabular-nums">{liveClassesCount}</div>
              <div className="text-[11px] text-gray-400 font-medium">Aktif Şube & Liste</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFBFC] border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <FileText size={15} className="text-emerald-600" />
                <span>Portfolyolar</span>
              </div>
              <div className="text-2xl font-black text-gray-800 mt-1 tabular-nums">{livePortfoliosCount}</div>
              <div className="text-[11px] text-gray-400 font-medium">Gelişim & Tutum</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFBFC] border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <CheckCircle size={15} className="text-amber-600" />
                <span>Değerlendirme</span>
              </div>
              <div className="text-2xl font-black text-gray-800 mt-1 tabular-nums">{liveEvaluationsCount}</div>
              <div className="text-[11px] text-gray-400 font-medium">Öğrenci Görev Kaydı</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFBFC] border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <BookOpen size={15} className="text-purple-600" />
                <span>Ödev & Test</span>
              </div>
              <div className="text-2xl font-black text-gray-800 mt-1 tabular-nums">{liveHomeworkCount}</div>
              <div className="text-[11px] text-gray-400 font-medium">Atanan Ödev Paketi</div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFBFC] border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <Shield size={15} className="text-rose-600" />
                <span>Rehberlik</span>
              </div>
              <div className="text-2xl font-black text-gray-800 mt-1 tabular-nums">{liveGuidanceCount}</div>
              <div className="text-[11px] text-gray-400 font-medium">Doldurulan Envanter</div>
            </div>
          </div>
        </div>

        {/* DUAL BACKUP CARDS: LOCAL FILE vs CLOUD SNAPSHOT */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
          {/* 1. LOCAL JSON FILE BACKUP & RESTORE */}
          <div className="p-6 rounded-3xl border border-gray-200 bg-[#FBFBFC] flex flex-col justify-between space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                  <HardDrive size={22} />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-800">Bilgisayara Dosya Yedekleme (.JSON)</h3>
                  <p className="text-xs text-gray-500 font-medium">
                    Tüm okul verilerini tek bir dosya halinde bilgisayarınıza indirin veya daha önce indirdiğiniz yedek dosyasından geri yükleyin.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleDownloadLocalBackup}
                disabled={Boolean(busyAction)}
                className="flex-1 flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
              >
                {busyAction === 'download' ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <Download size={16} />
                )}
                <span>Bilgisayara Tam Yedek İndir (.JSON)</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUploadChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={Boolean(busyAction)}
                className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-bold text-xs transition-all cursor-pointer"
              >
                <Upload size={16} className="text-gray-500" />
                <span>Yedek Dosyası Yükle</span>
              </button>
            </div>
          </div>

          {/* 2. CLOUD SNAPSHOT BACKUP */}
          <div className="p-6 rounded-3xl border border-gray-200 bg-[#FBFBFC] flex flex-col justify-between space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                  <Cloud size={22} />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-800">Buluta Anlık Yedek Noktası Alma</h3>
                  <p className="text-xs text-gray-500 font-medium">
                    Önemli değişiklikler öncesinde bulut veritabanı üzerinde anlık yedek noktası oluşturun ve istediğiniz zaman tek tıkla geri dönün.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <input
                type="text"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder="Yedek açıklaması (Örn: 1. Dönem Sonu Yedeği)"
                className="flex-1 bg-white border border-gray-200 px-4 py-3 rounded-2xl text-xs font-semibold text-gray-700 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleCreateCloudBackup}
                disabled={Boolean(busyAction)}
                className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-bold text-xs transition-all cursor-pointer shadow-sm shrink-0"
              >
                {busyAction === 'cloud_create' ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <Cloud size={16} />
                )}
                <span>Buluta Yedek Noktası Al</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RESTORE CONFIRMATION BANNER / MODAL */}
      {pendingRestore && (
        <div className="bg-amber-50/90 border-2 border-amber-200 p-6 rounded-[32px] shadow-sm animate-in fade-in space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <AlertCircle size={24} />
              </div>
              <div>
                <h3 className="text-base font-black text-amber-950">
                  Yedek Geri Yükleme Onayı ({pendingRestore.source === 'file' ? 'Dosyadan Geri Yükleme' : 'Bulut Yedeğinden Geri Yükleme'})
                </h3>
                <p className="text-xs text-amber-800 font-semibold mt-1">
                  Seçilen yedek paketi mevcut okul verileriyle birleştirilerek sisteme geri yüklenecektir. Bu işlemi onaylıyor musunuz?
                </p>
                {(() => {
                  const meta = pendingRestore.source === 'file' ? pendingRestore.payload?.meta : pendingRestore.cloudItem;
                  if (!meta) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-amber-900 mt-3">
                      <span>Yedek Adı: {meta.label || 'Tam Sistem Yedeği'}</span>
                      <span>·</span>
                      <span>Tarih: {meta.createdAt ? new Date(meta.createdAt).toLocaleString('tr-TR') : '-'}</span>
                      <span>·</span>
                      <span>Oluşturan: {meta.createdBy || '-'}</span>
                      {meta.stats && (
                        <>
                          <span>·</span>
                          <span>Toplam Kayıt: {meta.stats.totalDocuments || 0} Belge</span>
                          <span>·</span>
                          <span>Kullanıcı: {meta.stats.usersCount || 0}</span>
                          <span>·</span>
                          <span>Portfolyo: {meta.stats.portfoliosCount || 0}</span>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={busyAction === 'restore'}
                className="px-4 py-2.5 rounded-xl bg-white text-gray-700 border border-gray-200 font-bold text-xs hover:bg-gray-50 transition-all cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={executeRestore}
                disabled={busyAction === 'restore'}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
              >
                {busyAction === 'restore' ? (
                  <RefreshCw size={15} className="animate-spin" />
                ) : (
                  <RotateCcw size={15} />
                )}
                <span>Onayla ve Sisteme Geri Yükle</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CLOUD BACKUPS HISTORY TABLE */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-black text-gray-800 flex items-center gap-2.5">
              <Clock className="text-emerald-600" size={22} />
              Bulut Yedek Noktaları Geçmişi
            </h3>
            <p className="text-xs text-gray-500 font-medium mt-1">
              Bulut üzerinde kayıtlı tam sistem yedek noktaları. İstediğiniz yedek noktasını bilgisayarınıza indirebilir veya tek tıkla geri yükleyebilirsiniz.
            </p>
          </div>
          <div className="text-xs font-bold text-gray-400 tabular-nums">
            Toplam {cloudBackups.length} Yedek Noktası
          </div>
        </div>

        {loadingCloud ? (
          <div className="p-10 text-center text-gray-400 font-bold text-sm">Yedek geçmişi yükleniyor...</div>
        ) : cloudBackups.length === 0 ? (
          <div className="p-12 text-center bg-gray-50 rounded-3xl border border-gray-100 border-dashed space-y-2">
            <FileJson className="mx-auto text-gray-300" size={36} />
            <div className="text-sm font-bold text-gray-500">Henüz bulut yedek noktası oluşturulmamış.</div>
            <p className="text-xs text-gray-400">
              Yukarıdaki &quot;Buluta Yedek Noktası Al&quot; butonunu kullanarak ilk anlık yedeğinizi oluşturabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="border border-gray-100 rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#FBFBFC] text-[11px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                <tr>
                  <th className="p-4">Tarih & Saat</th>
                  <th className="p-4">Yedek Adı / Açıklama</th>
                  <th className="p-4">Oluşturan</th>
                  <th className="p-4">Kapsam Özeti</th>
                  <th className="p-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {cloudBackups.map((item) => {
                  const st: BackupMetaStats = item.stats || {};
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="p-4 whitespace-nowrap text-xs font-bold text-gray-600 tabular-nums">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString('tr-TR') : '-'}
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-gray-800 text-xs sm:text-sm">{item.label || 'Tam Sistem Yedeği'}</div>
                        <div className="text-[11px] text-gray-400 font-medium">
                          Toplam {st.totalDocuments || 0} veri kaydı
                        </div>
                      </td>
                      <td className="p-4 text-xs font-semibold text-gray-600">
                        {item.createdBy || 'Sistem Yöneticisi'}
                      </td>
                      <td className="p-4 text-xs text-gray-500 font-medium">
                        <span>{st.usersCount || 0} Kullanıcı</span>
                        <span> · </span>
                        <span>{st.classesCount || 0} Sınıf</span>
                        <span> · </span>
                        <span>{st.portfoliosCount || 0} Portfolyo</span>
                        <span> · </span>
                        <span>{st.assignmentsCount || 0} Ödev</span>
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadFromCloudItem(item)}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
                            title="Bu yedeği bilgisayara JSON dosyası olarak indir"
                          >
                            <Download size={13} />
                            <span>JSON İndir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingRestore({ source: 'cloud', cloudItem: item })}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition-colors cursor-pointer"
                          >
                            <RotateCcw size={13} />
                            <span>Geri Yükle</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmItem(item)}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Yedek noktasını sil"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteConfirmItem)}
        message={`"${deleteConfirmItem?.label || 'Bulut Yedeği'}" yedek noktasını kalıcı olarak silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        onConfirm={() => {
          if (deleteConfirmItem) {
            handleDeleteCloudBackup(deleteConfirmItem);
          }
        }}
        onCancel={() => setDeleteConfirmItem(null)}
      />
    </div>
  );
};
