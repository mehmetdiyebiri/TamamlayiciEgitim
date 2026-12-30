import React, { useState, useEffect, useRef } from 'react';
import {
  collection, doc, getDocs, getDoc, setDoc, deleteDoc, writeBatch, query, orderBy, onSnapshot
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  Database, Download, Upload, Cloud, RotateCcw, Trash2, CheckCircle,
  AlertCircle, Clock, HardDrive, RefreshCw, School, Shield, CheckSquare, Square, Search, Calendar
} from 'lucide-react';
import { ConfirmModal } from './ui/Modals';
import { trackFirestoreDelete } from '../utils/firebaseUsageTracker';

export interface SchoolSummaryInBackup {
  schoolId: string;
  schoolName: string;
  schoolType: string;
  totalDocuments: number;
  usersCount: number;
  classesCount: number;
  portfoliosCount: number;
  assignmentsCount: number;
}

export interface GlobalBackupPayload {
  meta: {
    app: 'ARIF_SUPERADMIN_GLOBAL_BACKUP';
    version: '1.0';
    backupType: 'auto_2350' | 'manual';
    dateKey: string;
    createdAt: string;
    createdBy: string;
    label: string;
    totalSchools: number;
    totalDocuments: number;
    schoolSummaries: SchoolSummaryInBackup[];
  };
  globalCollections: Record<string, Record<string, any>>;
  schoolsData: Record<
    string,
    {
      schoolInfo: any;
      summary: SchoolSummaryInBackup;
      collections: Record<string, Record<string, any>>;
    }
  >;
}

const GLOBAL_BACKUPS_COL = 'system_global_backups';
const GLOBAL_BACKUP_CHUNKS_COL = 'system_global_backup_chunks';
const AUTO_BACKUP_CONFIG_DOC = 'autoBackupConfig';
const CHUNK_CHAR_LIMIT = 650000;
const RETENTION_DAYS = 30;

const getPerSchoolCollections = (schoolId: string): { key: string; colName: string; label: string }[] => {
  const isDefault = !schoolId || schoolId === 'default';
  const suffix = isDefault ? '' : `_${schoolId}`;
  return [
    { key: 'system', colName: isDefault ? 'system' : `system_${schoolId}`, label: 'Okul & Sistem Ayarları' },
    { key: 'users', colName: isDefault ? 'users' : `users_${schoolId}`, label: 'Kullanıcılar' },
    { key: 'portfolios', colName: isDefault ? 'portfolios' : `portfolios_${schoolId}`, label: 'Portfolyolar' },
    { key: 'evaluations', colName: isDefault ? 'evaluations' : `evaluations_${schoolId}`, label: 'Görev Değerlendirmeleri' },
    { key: 'assignments', colName: isDefault ? 'assignments' : `assignments_${schoolId}`, label: 'Ödevler' },
    { key: 'homework_progress', colName: isDefault ? 'homework_progress' : `homework_progress_${schoolId}`, label: 'Ödev İlerlemeleri' },
    { key: 'homework_badges', colName: isDefault ? 'homework_badges' : `homework_badges_${schoolId}`, label: 'Ödev Rozetleri' },
    { key: 'gk_assignments', colName: isDefault ? 'gk_assignments' : `gk_assignments_${schoolId}`, label: 'Genel Kültür Atamaları' },
    { key: 'gk_progress', colName: isDefault ? 'gk_progress' : `gk_progress_${schoolId}`, label: 'Genel Kültür Sonuçları' },
    { key: 'form_assignments', colName: isDefault ? 'form_assignments' : `form_assignments_${schoolId}`, label: 'Rehberlik Form Atamaları' },
    { key: 'guidance_configs', colName: isDefault ? 'guidance_configs' : `guidance_configs_${schoolId}`, label: 'Rehberlik Form Ayarları' },
    { key: 'guidance_responses', colName: isDefault ? 'guidance_responses' : `guidance_responses_${schoolId}`, label: 'Rehberlik Yanıtları' },
    { key: 'social_clubs', colName: isDefault ? 'social_clubs' : `social_clubs_${schoolId}`, label: 'Sosyal Kulüpler' },
    { key: 'ideas', colName: isDefault ? 'ideas' : `ideas_${schoolId}`, label: 'Fikir Havuzu' },
    { key: 'sinav_analizleri', colName: isDefault ? 'sinav_analizleri' : `sinav_analizleri_${schoolId}`, label: 'Yazılı Sınav Analizleri' },
    { key: 'sinav_donuts', colName: isDefault ? 'sinav_donuts' : `sinav_donuts_${schoolId}`, label: 'Öğrenci Sınav Dönütleri' },
    { key: 'teacher_performances', colName: isDefault ? 'teacher_performances' : `teacher_performances_${schoolId}`, label: 'Öğretmen Performansları' },
    { key: 'hizli_okuma_records', colName: isDefault ? 'hizli_okuma_records' : `hizli_okuma_records_${schoolId}`, label: 'Hızlı Okuma Kayıtları' },
    { key: 'academic_archives', colName: `academic_archives${suffix}`, label: 'Eğitim Yılı Arşivleri' },
    { key: 'activities', colName: `activities${suffix}`, label: 'Etkinlikler' },
  ];
};

const GLOBAL_COLLECTION_KEYS = [
  'schools',
  'superadmins',
  'support_tickets',
  'system',
  'materials_sharing',
  'documents_sharing',
];

export const getLocalDateKey = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const buildGlobalSystemBackupPayload = async (
  schoolsList: any[],
  backupType: 'auto_2350' | 'manual',
  createdBy: string,
  customLabel?: string,
  onProgress?: (msg: string) => void
): Promise<GlobalBackupPayload> => {
  const globalCollections: Record<string, Record<string, any>> = {};
  let totalDocuments = 0;

  // 1. Collect Global Platform Collections
  for (let i = 0; i < GLOBAL_COLLECTION_KEYS.length; i++) {
    const colKey = GLOBAL_COLLECTION_KEYS[i];
    onProgress?.(`Genel platform verileri taranıyor: ${colKey}...`);
    try {
      const snap = await getDocs(collection(db, colKey));
      const map: Record<string, any> = {};
      snap.forEach((d) => {
        map[d.id] = d.data();
        totalDocuments++;
      });
      globalCollections[colKey] = map;
    } catch (e) {
      console.warn(`Global koleksiyon okunamadı (${colKey}):`, e);
      globalCollections[colKey] = {};
    }
  }

  // Ensure we have the complete schools list from Firestore or fallback to state
  const effectiveSchools: any[] =
    Object.keys(globalCollections.schools || {}).length > 0
      ? Object.entries(globalCollections.schools).map(([id, data]) => ({ id, ...data }))
      : schoolsList || [];

  const schoolsData: GlobalBackupPayload['schoolsData'] = {};
  const schoolSummaries: SchoolSummaryInBackup[] = [];

  const reservedSchoolDataKeys = [
    'categories', 'tasks', 'successDescriptions', 'remedialTasks', 'remedialProblems',
    'uncompletedReasons', 'classes', 'devCardConfig', 'teacherPerfConfig', 'behaviorConfig',
    'classOrder', 'hafizlikStudents', 'rahleClasses', 'rahleClassOrder', 'rahleClassGenders',
    'rahleOnlyStudents', 'studentGenders', 'studentAttendanceStatuses', 'classAdvisors',
    'schoolPrincipal', 'vicePrincipals'
  ];

  // 2. Collect each school's collections
  for (let sIdx = 0; sIdx < effectiveSchools.length; sIdx++) {
    const school = effectiveSchools[sIdx];
    const sId = school.id;
    const sName = school.name || sId;
    onProgress?.(`Okul yedekleniyor (${sIdx + 1}/${effectiveSchools.length}): ${sName}...`);

    const colDefs = getPerSchoolCollections(sId);
    const schoolCols: Record<string, Record<string, any>> = {};
    let schoolDocCount = 0;

    for (const def of colDefs) {
      try {
        const snap = await getDocs(collection(db, def.colName));
        const docMap: Record<string, any> = {};
        snap.forEach((d) => {
          docMap[d.id] = d.data();
          schoolDocCount++;
          totalDocuments++;
        });
        schoolCols[def.key] = docMap;
      } catch (e) {
        schoolCols[def.key] = {};
      }
    }

    const schoolDataDoc = schoolCols.system?.schoolData || {};
    const classKeys = Object.keys(schoolDataDoc).filter(
      (k) => !reservedSchoolDataKeys.includes(k) && Array.isArray(schoolDataDoc[k])
    );

    const summary: SchoolSummaryInBackup = {
      schoolId: sId,
      schoolName: sName,
      schoolType: school.type || 'okul',
      totalDocuments: schoolDocCount,
      usersCount: Object.keys(schoolCols.users || {}).length,
      classesCount: classKeys.length,
      portfoliosCount: Object.keys(schoolCols.portfolios || {}).length,
      assignmentsCount:
        Object.keys(schoolCols.assignments || {}).length +
        Object.keys(schoolCols.gk_assignments || {}).length,
    };

    schoolSummaries.push(summary);
    schoolsData[sId] = {
      schoolInfo: school,
      summary,
      collections: schoolCols,
    };
  }

  const now = new Date();
  const dateKey = getLocalDateKey(now);
  const defaultLabel =
    backupType === 'auto_2350'
      ? `Otomatik Günlük Sistem Yedeği (${now.toLocaleDateString('tr-TR')} 23:50)`
      : `${now.toLocaleDateString('tr-TR')} Tam Sistem Yedeği`;

  return {
    meta: {
      app: 'ARIF_SUPERADMIN_GLOBAL_BACKUP',
      version: '1.0',
      backupType,
      dateKey,
      createdAt: now.toISOString(),
      createdBy: createdBy || 'Süper Yönetici',
      label: (customLabel || '').trim() || defaultLabel,
      totalSchools: effectiveSchools.length,
      totalDocuments,
      schoolSummaries,
    },
    globalCollections,
    schoolsData,
  };
};

export const saveGlobalBackupToCloud = async (
  payload: GlobalBackupPayload,
  onProgress?: (msg: string) => void
): Promise<string> => {
  onProgress?.('Tam sistem yedeği buluta kaydediliyor...');
  const serializedBody = JSON.stringify({
    globalCollections: payload.globalCollections,
    schoolsData: payload.schoolsData,
  });

  const chunks: string[] = [];
  for (let i = 0; i < serializedBody.length; i += CHUNK_CHAR_LIMIT) {
    chunks.push(serializedBody.slice(i, i + CHUNK_CHAR_LIMIT));
  }

  const backupId =
    payload.meta.backupType === 'auto_2350'
      ? `auto_${payload.meta.dateKey}`
      : `manual_${Date.now()}`;
  const chunkIds: string[] = [];

  for (let idx = 0; idx < chunks.length; idx++) {
    const chunkId = `${backupId}_part_${idx}`;
    chunkIds.push(chunkId);
    await setDoc(doc(db, GLOBAL_BACKUP_CHUNKS_COL, chunkId), {
      backupId,
      partIndex: idx,
      data: chunks[idx],
      createdAt: payload.meta.createdAt,
    });
  }

  await setDoc(doc(db, GLOBAL_BACKUPS_COL, backupId), {
    ...payload.meta,
    backupId,
    chunkIds,
    sizeBytes: serializedBody.length,
  });

  if (payload.meta.backupType === 'auto_2350') {
    await setDoc(
      doc(db, 'system', AUTO_BACKUP_CONFIG_DOC),
      {
        lastAutoBackupDateKey: payload.meta.dateKey,
        lastAutoBackupAt: payload.meta.createdAt,
        scheduleTime: '23:50',
        retentionDays: RETENTION_DAYS,
      },
      { merge: true }
    );
  }

  await enforce30DayGlobalRetention();
  return backupId;
};

export const enforce30DayGlobalRetention = async (): Promise<void> => {
  try {
    const snap = await getDocs(query(collection(db, GLOBAL_BACKUPS_COL), orderBy('createdAt', 'desc')));
    const allBackups = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
    const autoBackups = allBackups.filter((b) => b.backupType === 'auto_2350');

    const cutoffMs = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const toDelete = autoBackups.filter((b, idx) => {
      const createdMs = b.createdAt ? new Date(b.createdAt).getTime() : Date.now();
      return idx >= RETENTION_DAYS || createdMs < cutoffMs;
    });

    for (const oldItem of toDelete) {
      const cIds: string[] = oldItem.chunkIds || [];
      for (const cid of cIds) {
        await deleteDoc(doc(db, GLOBAL_BACKUP_CHUNKS_COL, cid)).catch(() => {});
      }
      await deleteDoc(doc(db, GLOBAL_BACKUPS_COL, oldItem.id)).catch(() => {});
      trackFirestoreDelete(1 + cIds.length);
    }
  } catch (e) {
    console.warn('30 günlük yedek rotasyon kontrolü uyarısı:', e);
  }
};

let isAutoBackupRunningLock = false;

export const checkAndRunScheduledGlobalBackup = async (schoolsList: any[]): Promise<boolean> => {
  if (isAutoBackupRunningLock) return false;
  try {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const todayKey = getLocalDateKey(now);

    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayKey = getLocalDateKey(yesterday);

    const isPast2350Today = hours === 23 && minutes >= 50;
    const targetDateKey = isPast2350Today ? todayKey : yesterdayKey;

    const cfgSnap = await getDoc(doc(db, 'system', AUTO_BACKUP_CONFIG_DOC));
    const lastKey = cfgSnap.exists() ? cfgSnap.data()?.lastAutoBackupDateKey : '';

    if (lastKey === todayKey || (lastKey === targetDateKey && !isPast2350Today)) {
      return false;
    }

    // Also check if the backup document already exists in Firestore
    const existingDoc = await getDoc(doc(db, GLOBAL_BACKUPS_COL, `auto_${targetDateKey}`));
    if (existingDoc.exists()) {
      await setDoc(
        doc(db, 'system', AUTO_BACKUP_CONFIG_DOC),
        { lastAutoBackupDateKey: targetDateKey },
        { merge: true }
      );
      return false;
    }

    isAutoBackupRunningLock = true;
    const payload = await buildGlobalSystemBackupPayload(
      schoolsList,
      'auto_2350',
      'Otomatik Zamanlayıcı (23:50)',
      `Otomatik Günlük Sistem Yedeği (${targetDateKey} 23:50)`
    );
    payload.meta.dateKey = targetDateKey;
    await saveGlobalBackupToCloud(payload);
    return true;
  } catch (e) {
    console.warn('Otomatik 23:50 yedekleme kontrolü hatası:', e);
    return false;
  } finally {
    isAutoBackupRunningLock = false;
  }
};

export const SuperAdminBackupPanel = ({ state, actions }: { state: any; actions: any }) => {
  const { schools = [], currentUser } = state;
  const { showToast } = actions;

  const [cloudBackups, setCloudBackups] = useState<any[]>([]);
  const [autoConfig, setAutoConfig] = useState<any>({
    scheduleTime: '23:50',
    retentionDays: 30,
    lastAutoBackupDateKey: '',
    lastAutoBackupAt: '',
  });
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [progressText, setProgressText] = useState<string>('');
  const [manualLabel, setManualLabel] = useState<string>('');
  const [deleteConfirmDoc, setDeleteConfirmDoc] = useState<any | null>(null);

  // Restore Modal / Drawer State
  const [restoreTarget, setRestoreTarget] = useState<{
    source: 'cloud' | 'file';
    meta: GlobalBackupPayload['meta'];
    payload?: GlobalBackupPayload;
    cloudDoc?: any;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'all' | 'selected'>('all');
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<string[]>([]);
  const [includeGlobalSettings, setIncludeGlobalSettings] = useState<boolean>(true);
  const [schoolSearchQuery, setSchoolSearchQuery] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, GLOBAL_BACKUPS_COL), orderBy('createdAt', 'desc'));
    const unsubBackups = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setCloudBackups(list);
        setLoading(false);
      },
      (err) => {
        console.error('Süper yönetici yedekleri okunamadı:', err);
        setLoading(false);
      }
    );

    const unsubCfg = onSnapshot(doc(db, 'system', AUTO_BACKUP_CONFIG_DOC), (snap) => {
      if (snap.exists()) {
        setAutoConfig((prev: any) => ({ ...prev, ...snap.data() }));
      }
    });

    return () => {
      unsubBackups();
      unsubCfg();
    };
  }, []);

  const fetchFullPayloadFromCloudDoc = async (cloudDoc: any): Promise<GlobalBackupPayload> => {
    setProgressText('Bulut yedek paketinin parçaları birleştiriliyor...');
    const chunkIds: string[] = cloudDoc.chunkIds || [];
    const snap = await getDocs(collection(db, GLOBAL_BACKUP_CHUNKS_COL));
    const chunkMap: Record<string, string> = {};
    snap.forEach((d) => {
      const data = d.data();
      if (data.backupId === cloudDoc.id || chunkIds.includes(d.id)) {
        chunkMap[d.id] = data.data || '';
      }
    });

    const combined = chunkIds.map((cid) => chunkMap[cid] || '').join('');
    if (!combined) {
      throw new Error('Yedek veri parçaları bulunamadı.');
    }

    const parsedBody = JSON.parse(combined);
    return {
      meta: {
        app: 'ARIF_SUPERADMIN_GLOBAL_BACKUP',
        version: cloudDoc.version || '1.0',
        backupType: cloudDoc.backupType || 'manual',
        dateKey: cloudDoc.dateKey || '',
        createdAt: cloudDoc.createdAt,
        createdBy: cloudDoc.createdBy || 'Süper Yönetici',
        label: cloudDoc.label || 'Tam Sistem Yedeği',
        totalSchools: cloudDoc.totalSchools || 0,
        totalDocuments: cloudDoc.totalDocuments || 0,
        schoolSummaries: cloudDoc.schoolSummaries || [],
      },
      globalCollections: parsedBody.globalCollections || {},
      schoolsData: parsedBody.schoolsData || {},
    };
  };

  const triggerDownload = (payload: GlobalBackupPayload) => {
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const datePart = payload.meta.dateKey || new Date(payload.meta.createdAt).toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ARIF_Tum_Sistem_Yedegi_${datePart}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleManualCloudBackup = async () => {
    if (busyAction) return;
    setBusyAction('cloud_create');
    try {
      const payload = await buildGlobalSystemBackupPayload(
        schools,
        'manual',
        currentUser?.name || 'Süper Yönetici',
        manualLabel,
        setProgressText
      );
      await saveGlobalBackupToCloud(payload, setProgressText);
      setManualLabel('');
      showToast('Tüm sistem ve okulların bulut yedeği başarıyla alındı!', 'success');
    } catch (error) {
      console.error('Manuel bulut yedek hatası:', error);
      showToast('Tam sistem yedeği alınırken hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleRunAutoBackupNow = async () => {
    if (busyAction) return;
    setBusyAction('auto_now');
    try {
      const now = new Date();
      const todayKey = getLocalDateKey(now);
      const payload = await buildGlobalSystemBackupPayload(
        schools,
        'auto_2350',
        'Otomatik Zamanlayıcı (23:50)',
        `Otomatik Günlük Sistem Yedeği (${now.toLocaleDateString('tr-TR')} 23:50)`,
        setProgressText
      );
      payload.meta.dateKey = todayKey;
      await saveGlobalBackupToCloud(payload, setProgressText);
      showToast('Bugünün 23:50 otomatik bulut yedeği başarıyla oluşturuldu ve 30 günlük liste güncellendi.', 'success');
    } catch (error) {
      console.error('Otomatik yedek testi hatası:', error);
      showToast('Otomatik yedek oluşturulurken bir hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleDownloadFullSystemJson = async () => {
    if (busyAction) return;
    setBusyAction('download_all');
    try {
      const payload = await buildGlobalSystemBackupPayload(
        schools,
        'manual',
        currentUser?.name || 'Süper Yönetici',
        manualLabel,
        setProgressText
      );
      triggerDownload(payload);
      showToast('Tüm sistem yedeği bilgisayara indirildi.', 'success');
    } catch (error) {
      console.error('JSON indirme hatası:', error);
      showToast('Yedek dosyası indirilirken bir hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleDownloadCloudItemJson = async (cloudDoc: any) => {
    if (busyAction) return;
    setBusyAction(`dl_${cloudDoc.id}`);
    try {
      const payload = await fetchFullPayloadFromCloudDoc(cloudDoc);
      triggerDownload(payload);
      showToast('Bulut yedek paketi bilgisayara indirildi.', 'success');
    } catch (error) {
      console.error('Bulut yedeği indirme hatası:', error);
      showToast('Bulut yedeği indirilirken hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleDeleteCloudBackup = async (cloudDoc: any) => {
    if (busyAction) return;
    setBusyAction(`del_${cloudDoc.id}`);
    try {
      const chunkIds: string[] = cloudDoc.chunkIds || [];
      for (const cid of chunkIds) {
        await deleteDoc(doc(db, GLOBAL_BACKUP_CHUNKS_COL, cid)).catch(() => {});
      }
      await deleteDoc(doc(db, GLOBAL_BACKUPS_COL, cloudDoc.id));
      trackFirestoreDelete(1 + chunkIds.length);
      showToast('Yedek noktası silindi.', 'info');
    } catch (error) {
      console.error('Yedek silme hatası:', error);
      showToast('Yedek silinirken hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const openRestoreSetupForCloud = (cloudDoc: any) => {
    const summaries: SchoolSummaryInBackup[] = cloudDoc.schoolSummaries || [];
    setRestoreTarget({
      source: 'cloud',
      meta: {
        app: 'ARIF_SUPERADMIN_GLOBAL_BACKUP',
        version: cloudDoc.version || '1.0',
        backupType: cloudDoc.backupType || 'manual',
        dateKey: cloudDoc.dateKey || '',
        createdAt: cloudDoc.createdAt,
        createdBy: cloudDoc.createdBy || 'Süper Yönetici',
        label: cloudDoc.label || 'Tam Sistem Yedeği',
        totalSchools: cloudDoc.totalSchools || summaries.length,
        totalDocuments: cloudDoc.totalDocuments || 0,
        schoolSummaries: summaries,
      },
      cloudDoc,
    });
    setRestoreMode('all');
    setSelectedSchoolIds(summaries.map((s) => s.schoolId));
    setIncludeGlobalSettings(true);
    setSchoolSearchQuery('');
  };

  const handleFileUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.target?.result || ''));
        // Support both global backup files and single-school backup files
        if (parsed?.schoolsData && typeof parsed.schoolsData === 'object') {
          const summaries: SchoolSummaryInBackup[] =
            parsed.meta?.schoolSummaries ||
            Object.entries(parsed.schoolsData).map(([sId, sObj]: [string, any]) => ({
              schoolId: sId,
              schoolName: sObj?.schoolInfo?.name || sObj?.summary?.schoolName || sId,
              schoolType: sObj?.schoolInfo?.type || 'okul',
              totalDocuments: sObj?.summary?.totalDocuments || 0,
              usersCount: sObj?.summary?.usersCount || 0,
              classesCount: sObj?.summary?.classesCount || 0,
              portfoliosCount: sObj?.summary?.portfoliosCount || 0,
              assignmentsCount: sObj?.summary?.assignmentsCount || 0,
            }));

          setRestoreTarget({
            source: 'file',
            meta: {
              ...(parsed.meta || {}),
              label: parsed.meta?.label || file.name,
              totalSchools: summaries.length,
              schoolSummaries: summaries,
            },
            payload: parsed as GlobalBackupPayload,
          });
          setRestoreMode('all');
          setSelectedSchoolIds(summaries.map((s) => s.schoolId));
          setIncludeGlobalSettings(true);
          setSchoolSearchQuery('');
        } else if (parsed?.collections && parsed?.meta?.schoolId) {
          // Single school backup file uploaded in Super Admin panel
          const sId = parsed.meta.schoolId;
          const sName = parsed.meta.schoolName || sId;
          const singleSummary: SchoolSummaryInBackup = {
            schoolId: sId,
            schoolName: sName,
            schoolType: 'okul',
            totalDocuments: parsed.meta?.stats?.totalDocuments || 0,
            usersCount: parsed.meta?.stats?.usersCount || 0,
            classesCount: parsed.meta?.stats?.classesCount || 0,
            portfoliosCount: parsed.meta?.stats?.portfoliosCount || 0,
            assignmentsCount: parsed.meta?.stats?.assignmentsCount || 0,
          };
          const convertedPayload: GlobalBackupPayload = {
            meta: {
              app: 'ARIF_SUPERADMIN_GLOBAL_BACKUP',
              version: '1.0',
              backupType: 'manual',
              dateKey: getLocalDateKey(),
              createdAt: parsed.meta.createdAt || new Date().toISOString(),
              createdBy: parsed.meta.createdBy || 'Yönetici',
              label: parsed.meta.label || `${sName} Yedeği`,
              totalSchools: 1,
              totalDocuments: singleSummary.totalDocuments,
              schoolSummaries: [singleSummary],
            },
            globalCollections: {},
            schoolsData: {
              [sId]: {
                schoolInfo: { id: sId, name: sName, isActive: true, type: 'okul' },
                summary: singleSummary,
                collections: parsed.collections,
              },
            },
          };
          setRestoreTarget({
            source: 'file',
            meta: convertedPayload.meta,
            payload: convertedPayload,
          });
          setRestoreMode('selected');
          setSelectedSchoolIds([sId]);
          setIncludeGlobalSettings(false);
          setSchoolSearchQuery('');
        } else {
          showToast('Geçersiz yedek dosyası formatı!', 'error');
        }
      } catch (err) {
        console.error('Yedek dosyası okuma hatası:', err);
        showToast('Seçilen dosya geçerli bir JSON yedek dosyası değil.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const toggleSchoolSelection = (schoolId: string) => {
    setSelectedSchoolIds((prev) =>
      prev.includes(schoolId) ? prev.filter((id) => id !== schoolId) : [...prev, schoolId]
    );
  };

  const executeSelectiveOrFullRestore = async () => {
    if (!restoreTarget || busyAction) return;
    if (restoreMode === 'selected' && selectedSchoolIds.length === 0) {
      showToast('Lütfen geri yüklenecek en az bir okul seçin!', 'warning');
      return;
    }

    setBusyAction('restore');
    try {
      const payload =
        restoreTarget.source === 'file' && restoreTarget.payload
          ? restoreTarget.payload
          : await fetchFullPayloadFromCloudDoc(restoreTarget.cloudDoc);

      const operations: { colName: string; docId: string; data: any }[] = [];

      // 1. If restoring all system OR user checked includeGlobalSettings in 'all' mode
      if (restoreMode === 'all' && includeGlobalSettings && payload.globalCollections) {
        Object.entries(payload.globalCollections).forEach(([colName, docMap]) => {
          if (docMap && typeof docMap === 'object') {
            Object.entries(docMap).forEach(([docId, docData]) => {
              if (docId && docData && typeof docData === 'object') {
                operations.push({ colName, docId, data: docData });
              }
            });
          }
        });
      }

      // 2. Determine which schools to restore
      const availableSchoolIds = Object.keys(payload.schoolsData || {});
      const targetSchoolIds =
        restoreMode === 'all'
          ? availableSchoolIds
          : availableSchoolIds.filter((id) => selectedSchoolIds.includes(id));

      targetSchoolIds.forEach((sId) => {
        const schoolBundle = payload.schoolsData?.[sId];
        if (!schoolBundle) return;

        // Also ensure the school record itself exists in `schools` collection
        if (schoolBundle.schoolInfo && typeof schoolBundle.schoolInfo === 'object') {
          const { id: _ignoreId, ...cleanSchoolDoc } = schoolBundle.schoolInfo;
          if (Object.keys(cleanSchoolDoc).length > 0) {
            operations.push({
              colName: 'schools',
              docId: sId,
              data: cleanSchoolDoc,
            });
          }
        }

        const colDefs = getPerSchoolCollections(sId);
        colDefs.forEach((def) => {
          const docsMap = schoolBundle.collections?.[def.key];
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
      });

      const BATCH_LIMIT = 350;
      for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
        const slice = operations.slice(i, i + BATCH_LIMIT);
        setProgressText(
          `Veriler geri yükleniyor (${Math.min(i + slice.length, operations.length)}/${operations.length} kayıt)...`
        );
        const batch = writeBatch(db);
        slice.forEach((op) => {
          batch.set(doc(db, op.colName, op.docId), op.data, { merge: true });
        });
        await batch.commit();
      }

      const restoredSchoolCount = targetSchoolIds.length;
      setRestoreTarget(null);
      showToast(
        restoreMode === 'all'
          ? `Tüm sistem ve ${restoredSchoolCount} kurum başarıyla geri yüklendi (${operations.length} kayıt).`
          : `Seçilen ${restoredSchoolCount} kurumun verileri başarıyla geri yüklendi (${operations.length} kayıt).`,
        'success'
      );
    } catch (error) {
      console.error('Geri yükleme hatası:', error);
      showToast('Yedek geri yüklenirken bir hata oluştu.', 'error');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const autoBackupsCount = cloudBackups.filter((b) => b.backupType === 'auto_2350').length;
  const todayDateKey = getLocalDateKey();
  const hasTodayAutoBackup =
    autoConfig?.lastAutoBackupDateKey === todayDateKey ||
    cloudBackups.some((b) => b.backupType === 'auto_2350' && b.dateKey === todayDateKey);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* AUTOMATIC 23:50 SCHEDULER & 30-DAY RETENTION STATUS CARD */}
      <div className="bg-gradient-to-br from-blue-50/70 via-white to-emerald-50/40 p-6 sm:p-8 rounded-3xl border border-blue-100 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-blue-700">
              <Clock size={15} className="text-blue-600" />
              <span>Otomatik Günlük Bulut Yedekleme Sistemi (Her Gün 23:50 · Son 30 Gün Saklama)</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-gray-900">
              Tüm Sistem &amp; Kurumlar Yedekleme Merkezi
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 font-medium max-w-3xl leading-relaxed">
              Sistem her gün saat <span className="font-bold text-gray-900">23:50</span>&apos;de tüm okulların ve platform ayarlarının tam yedeğini otomatik olarak buluta kaydeder ve <span className="font-bold text-gray-900">son 30 günün</span> yedek geçmişini korur. Geri yükleme sırasında ister tüm okulları ister yalnızca seçtiğiniz okulları geri yükleyebilirsiniz.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRunAutoBackupNow}
              disabled={Boolean(busyAction)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs transition-all cursor-pointer shadow-2xs"
            >
              {busyAction === 'auto_now' ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <Calendar size={15} />
              )}
              <span>Bugünün 23:50 Yedeğini Şimdi Tetikle</span>
            </button>
          </div>
        </div>

        {progressText && (
          <div className="flex items-center gap-2.5 bg-blue-600 text-white px-4 py-3 rounded-2xl text-xs font-bold shadow-sm">
            <RefreshCw size={16} className="animate-spin shrink-0" />
            <span>{progressText}</span>
          </div>
        )}

        {/* STATUS METRICS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-white border border-gray-100">
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Otomatik Yedek Saati</div>
            <div className="text-xl font-black text-blue-700 mt-1 tabular-nums">Her Gün 23:50</div>
            <div className="text-[11px] text-emerald-600 font-bold mt-0.5 flex items-center gap-1">
              <CheckCircle size={12} />
              <span>Zamanlayıcı Aktif</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-gray-100">
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Bulut Saklama Süresi</div>
            <div className="text-xl font-black text-gray-800 mt-1 tabular-nums">{autoBackupsCount} / 30 Gün</div>
            <div className="text-[11px] text-gray-400 font-medium mt-0.5">Son 30 gün otomatik korunur</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-gray-100">
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Kapsanan Kurum Sayısı</div>
            <div className="text-xl font-black text-gray-800 mt-1 tabular-nums">{schools.length} Kurum</div>
            <div className="text-[11px] text-gray-400 font-medium mt-0.5">Tüm Okul, İlçe &amp; İl Verileri</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-gray-100">
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Son Otomatik Yedek</div>
            <div className="text-sm font-black text-gray-800 mt-1.5 tabular-nums">
              {autoConfig?.lastAutoBackupDateKey || (cloudBackups[0]?.dateKey ?? 'Henüz Alınmadı')}
            </div>
            <div className="text-[11px] text-gray-400 font-medium mt-0.5">
              {hasTodayAutoBackup ? 'Bugünün yedeği güncel' : '23:50’de otomatik alınacak'}
            </div>
          </div>
        </div>
      </div>

      {/* MANUAL CLOUD BACKUP & LOCAL JSON EXPORT/IMPORT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. CLOUD SNAPSHOT */}
        <div className="p-6 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-col justify-between space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <Cloud size={22} />
            </div>
            <div>
              <h4 className="font-black text-gray-800 text-base">Manuel Bulut Yedek Noktası Oluştur</h4>
              <p className="text-xs text-gray-500 font-medium mt-1">
                23:50 otomatik yedeğini beklemeden tüm okulların ve sistemin anlık bulut yedeğini hemen oluşturun.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={manualLabel}
              onChange={(e) => setManualLabel(e.target.value)}
              placeholder="Yedek adı (Örn: Güncelleme Öncesi Tam Yedek)"
              className="flex-1 bg-white border border-gray-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-gray-700 outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleManualCloudBackup}
              disabled={Boolean(busyAction)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-bold text-xs transition-all cursor-pointer shrink-0 shadow-xs"
            >
              {busyAction === 'cloud_create' ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <Cloud size={15} />
              )}
              <span>Şimdi Buluta Yedekle</span>
            </button>
          </div>
        </div>

        {/* 2. LOCAL JSON FILE DOWNLOAD & UPLOAD */}
        <div className="p-6 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-col justify-between space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <HardDrive size={22} />
            </div>
            <div>
              <h4 className="font-black text-gray-800 text-base">Bilgisayara Tam Yedek İndir / Yükle (.JSON)</h4>
              <p className="text-xs text-gray-500 font-medium mt-1">
                Tüm okulların yedeğini bilgisayarınıza dosya olarak indirin veya yedek dosyasından istediğiniz okulları seçerek geri yükleyin.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleDownloadFullSystemJson}
              disabled={Boolean(busyAction)}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
            >
              {busyAction === 'download_all' ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <Download size={15} />
              )}
              <span>Tüm Sistemi İndir (.JSON)</span>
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
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 font-bold text-xs transition-all cursor-pointer"
            >
              <Upload size={15} className="text-gray-500" />
              <span>Yedek Dosyası Yükle</span>
            </button>
          </div>
        </div>
      </div>

      {/* SELECTIVE OR FULL RESTORE CONFIGURATION PANEL */}
      {restoreTarget && (
        <div className="bg-amber-50/90 border-2 border-amber-200 p-6 sm:p-8 rounded-3xl shadow-md animate-in fade-in space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-amber-200/80">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <RotateCcw size={22} />
              </div>
              <div>
                <h4 className="text-lg font-black text-amber-950">
                  Yedek Geri Yükleme Seçenekleri ({restoreTarget.meta.label})
                </h4>
                <p className="text-xs text-amber-800 font-semibold mt-0.5">
                  Yedek Tarihi: {restoreTarget.meta.createdAt ? new Date(restoreTarget.meta.createdAt).toLocaleString('tr-TR') : '-'} · Toplam {restoreTarget.meta.totalSchools || restoreTarget.meta.schoolSummaries?.length || 0} Kurum · {restoreTarget.meta.totalDocuments || 0} Kayıt
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRestoreTarget(null)}
              disabled={busyAction === 'restore'}
              className="px-4 py-2 rounded-xl bg-white text-gray-600 border border-gray-200 font-bold text-xs hover:bg-gray-50 cursor-pointer self-start md:self-auto"
            >
              Kapat
            </button>
          </div>

          {/* RESTORE SCOPE MODE SELECTOR: ALL SCHOOLS vs SELECTED SCHOOLS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                setRestoreMode('all');
                setSelectedSchoolIds((restoreTarget.meta.schoolSummaries || []).map((s) => s.schoolId));
              }}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                restoreMode === 'all'
                  ? 'border-blue-600 bg-white shadow-xs'
                  : 'border-amber-200/70 bg-white/60 hover:bg-white'
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0 ${restoreMode === 'all' ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300'}`}>
                {restoreMode === 'all' && <CheckCircle size={12} />}
              </div>
              <div>
                <div className="font-black text-sm text-gray-900">Tüm Okulların Yedeğini Geri Yükle</div>
                <p className="text-xs text-gray-500 font-medium mt-1">
                  Yedek paketi içindeki tüm kurumların ({restoreTarget.meta.schoolSummaries?.length || 0} kurum) verilerini eksiksiz olarak geri yükler.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRestoreMode('selected')}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                restoreMode === 'selected'
                  ? 'border-blue-600 bg-white shadow-xs'
                  : 'border-amber-200/70 bg-white/60 hover:bg-white'
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0 ${restoreMode === 'selected' ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300'}`}>
                {restoreMode === 'selected' && <CheckCircle size={12} />}
              </div>
              <div>
                <div className="font-black text-sm text-gray-900">Sadece Seçtiğim Okulların Yedeğini Geri Yükle</div>
                <p className="text-xs text-gray-500 font-medium mt-1">
                  Aşağıdaki listeden yalnızca işaretlediğiniz okulların verilerini geri yükler; diğer okulların verilerine dokunmaz.
                </p>
              </div>
            </button>
          </div>

          {/* SCHOOL CHECKLIST WHEN 'selected' MODE IS ACTIVE */}
          {restoreMode === 'selected' && (
            <div className="bg-white p-5 rounded-2xl border border-amber-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-black text-gray-700 uppercase tracking-wider">
                  Geri Yüklenecek Okulları Seçin ({selectedSchoolIds.length} / {restoreTarget.meta.schoolSummaries?.length || 0} Seçili)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSchoolIds((restoreTarget.meta.schoolSummaries || []).map((s) => s.schoolId))
                    }
                    className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100 cursor-pointer"
                  >
                    Tümünü Seç
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSchoolIds([])}
                    className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 font-bold text-xs hover:bg-gray-200 cursor-pointer"
                  >
                    Seçimi Temizle
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3.5 top-2.5 text-gray-400" size={16} />
                <input
                  type="text"
                  value={schoolSearchQuery}
                  onChange={(e) => setSchoolSearchQuery(e.target.value)}
                  placeholder="Yedek içindeki okullarda ara..."
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {(restoreTarget.meta.schoolSummaries || [])
                  .filter((s) =>
                    !schoolSearchQuery.trim() ||
                    s.schoolName.toLocaleLowerCase('tr-TR').includes(schoolSearchQuery.toLocaleLowerCase('tr-TR').trim())
                  )
                  .map((s) => {
                    const isChecked = selectedSchoolIds.includes(s.schoolId);
                    return (
                      <button
                        key={s.schoolId}
                        type="button"
                        onClick={() => toggleSchoolSelection(s.schoolId)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isChecked
                            ? 'bg-blue-50/70 border-blue-400 text-blue-950'
                            : 'bg-gray-50/60 border-gray-200 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isChecked ? (
                            <CheckSquare size={17} className="text-blue-600 shrink-0" />
                          ) : (
                            <Square size={17} className="text-gray-400 shrink-0" />
                          )}
                          <div className="truncate">
                            <div className="text-xs font-bold truncate">{s.schoolName}</div>
                            <div className="text-[10px] text-gray-500 font-medium">
                              {s.totalDocuments || 0} Kayıt · {s.usersCount || 0} Kullanıcı · {s.portfoliosCount || 0} Portfolyo
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* OPTIONAL GLOBAL SETTINGS TOGGLE WHEN RESTORING ALL */}
          {restoreMode === 'all' && (
            <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-amber-200">
              <button
                type="button"
                onClick={() => setIncludeGlobalSettings((v) => !v)}
                className="flex items-center gap-2.5 text-xs font-bold text-gray-800 cursor-pointer"
              >
                {includeGlobalSettings ? (
                  <CheckSquare size={18} className="text-blue-600" />
                ) : (
                  <Square size={18} className="text-gray-400" />
                )}
                <span>Genel platform ayarlarını da geri yükle (Kurum listesi, Süper Yöneticiler, Duyuru, Logo, Destek Talepleri)</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRestoreTarget(null)}
              disabled={busyAction === 'restore'}
              className="px-5 py-2.5 rounded-xl bg-white text-gray-700 border border-gray-200 font-bold text-xs hover:bg-gray-50 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={executeSelectiveOrFullRestore}
              disabled={busyAction === 'restore' || (restoreMode === 'selected' && selectedSchoolIds.length === 0)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
            >
              {busyAction === 'restore' ? (
                <RefreshCw size={15} className="animate-spin" />
              ) : (
                <RotateCcw size={15} />
              )}
              <span>
                {restoreMode === 'all'
                  ? `Tüm Okulları Geri Yükle (${restoreTarget.meta.schoolSummaries?.length || 0} Kurum)`
                  : `Seçilen ${selectedSchoolIds.length} Okulu Geri Yükle`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* LAST 30 DAYS CLOUD BACKUPS TABLE */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <Database className="text-blue-600" size={20} />
              Bulut Yedek Geçmişi (Son 30 Günlük Otomatik &amp; Manuel Yedekler)
            </h4>
            <p className="text-xs text-gray-500 font-medium mt-1">
              İstediğiniz tarihteki yedeğin &quot;Geri Yükle&quot; butonuna tıklayarak tüm okulları veya yalnızca seçtiğiniz okulları geri yükleyebilirsiniz.
            </p>
          </div>
          <div className="text-xs font-bold text-gray-400 tabular-nums">
            Toplam {cloudBackups.length} Kayıtlı Yedek
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm font-bold text-gray-400">Yedek listesi yükleniyor...</div>
        ) : cloudBackups.length === 0 ? (
          <div className="p-12 text-center space-y-3 bg-gray-50/50">
            <Database className="mx-auto text-gray-300" size={36} />
            <div className="text-sm font-bold text-gray-600">Henüz bulut üzerinde kayıtlı tam sistem yedeği bulunmuyor.</div>
            <p className="text-xs text-gray-400">
              Her gün 23:50&apos;de otomatik yedek alınır veya yukarıdaki butonla ilk yedeği hemen oluşturabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50 text-[11px] font-black text-gray-400 uppercase tracking-wider border-b border-gray-100">
                <tr>
                  <th className="p-4">Tarih &amp; Saat</th>
                  <th className="p-4">Yedek Türü</th>
                  <th className="p-4">Yedek Adı</th>
                  <th className="p-4">Kapsam</th>
                  <th className="p-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {cloudBackups.map((item) => {
                  const isAuto = item.backupType === 'auto_2350';
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="p-4 whitespace-nowrap text-xs font-bold text-gray-600 tabular-nums">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString('tr-TR') : item.dateKey || '-'}
                      </td>
                      <td className="p-4 whitespace-nowrap text-xs font-bold">
                        {isAuto ? (
                          <span className="text-blue-700">Otomatik (23:50)</span>
                        ) : (
                          <span className="text-emerald-700">Manuel Yedek</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-gray-800 text-xs sm:text-sm">{item.label || 'Tam Sistem Yedeği'}</div>
                        <div className="text-[11px] text-gray-400 font-medium">
                          Oluşturan: {item.createdBy || 'Sistem'}
                        </div>
                      </td>
                      <td className="p-4 text-xs text-gray-600 font-semibold whitespace-nowrap tabular-nums">
                        <span>{item.totalSchools || item.schoolSummaries?.length || 0} Kurum</span>
                        <span> · </span>
                        <span>{item.totalDocuments || 0} Veri Kaydı</span>
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadCloudItemJson(item)}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
                            title="Bilgisayara JSON olarak indir"
                          >
                            <Download size={13} />
                            <span>JSON İndir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openRestoreSetupForCloud(item)}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
                          >
                            <RotateCcw size={13} />
                            <span>Geri Yükle (Tüm / Seçili Okul)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmDoc(item)}
                            disabled={Boolean(busyAction)}
                            className="inline-flex items-center p-1.5 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Yedeği sil"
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
        isOpen={Boolean(deleteConfirmDoc)}
        message={`"${deleteConfirmDoc?.label || 'Tam Sistem Yedeği'}" bulut yedeğini kalıcı olarak silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        onConfirm={() => {
          if (deleteConfirmDoc) {
            handleDeleteCloudBackup(deleteConfirmDoc);
          }
        }}
        onCancel={() => setDeleteConfirmDoc(null)}
      />
    </div>
  );
};
