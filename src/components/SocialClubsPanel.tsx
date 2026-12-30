import React, { useState, useMemo } from 'react';
import {
  Users,
  Plus,
  Trash2,
  UserPlus,
  CheckCircle,
  Send,
  ClipboardList,
  Award,
  Clock,
  Check,
  Pencil,
  GraduationCap,
  X
} from 'lucide-react';
import { doc, setDoc, updateDoc, deleteDoc, getDoc, serverTimestamp, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { EmptyState } from './ui/EmptyState';
import { isSameStudent, formatClassLabel, normStudentIdentityStr } from '../lib/utils';
import { moveToTrashBin, restoreFromTrashBin } from '../utils/trashBinService';
import { trackFirestoreDelete } from '../utils/firebaseUsageTracker';

export const SOCIAL_CLUBS_LIST = [
  { category: 'Bilim ve Teknoloji', clubs: ['Bilim-Fen ve Teknoloji Kulübü', 'Robotik Kulübü', 'Bilişim ve İnternet Kulübü', 'Havacılık Kulübü', 'Astronomi ve Uzay Kulübü'] },
  { category: 'Kültür ve Sanat', clubs: ['Kültür ve Edebiyat Kulübü', 'Tiyatro Kulübü', 'Müzik Kulübü', 'Görsel Sanatlar Kulübü', 'Fotoğrafçılık Kulübü', 'Halk Oyunları Kulübü', 'Geleneksel Sanatlar Kulübü'] },
  { category: 'Sosyal Sorumluluk ve Toplum Hizmeti', clubs: ['Kızılay ve Kan Bağışı Kulübü', 'Yeşilay Kulübü', 'Çocuk Hakları Kulübü', 'Engellilerle Dayanışma Kulübü', 'Hayvanları Koruma Kulübü', 'Değerler Kulübü'] },
  { category: 'Kişisel Gelişim ve Çevre', clubs: ['Gezi, Tanıtma ve Turizm Kulübü', 'Münazara Kulübü', 'Felsefe veya Düşünce Eğitimi Kulübü', 'Çevre Koruma Kulübü', 'Enerji Verimliliği Kulübü', 'Satranç Kulübü'] },
  { category: 'Spor ve Yaşam', clubs: ['Spor Kulübü', 'Sağlık, Temizlik ve Beslenme Kulübü', 'Trafik Güvenliği ve İlkyardım Kulübü', 'İzcilik Kulübü'] }
];

export interface ClubTask {
  id: string;
  clubId: string;
  clubName: string;
  studentId: string;
  studentName: string;
  studentClass?: string;
  title: string;
  assignedById?: string;
  assignedByName?: string;
  createdAt: string;
  completed: boolean;
  completedAt?: string;
  score?: number | null;
  gradedAt?: string;
  gradedByName?: string;
}

export function SocialClubsPanel({ state, actions }: { state: any; actions: any }) {
  const {
    activeSchoolId,
    socialClubs = [],
    users = [],
    currentUser,
    classes = {},
    studentAttendanceStatuses = {}
  } = state;

  const showToast = (
    message: string,
    type: string = 'info',
    options?: { actionLabel?: string; onAction?: () => Promise<void> | void; durationMs?: number }
  ) => {
    if (typeof actions?.showToast === 'function') {
      actions.showToast(message, type, options);
      return;
    }
    actions.setAppToast({ message, type });
    setTimeout(() => actions.setAppToast({ message: null, type: 'info' }), 4000);
  };

  const confirmAction = (message: string, onConfirm: () => void) => {
    actions.requestConfirm(message, onConfirm);
  };

  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newClubName, setNewClubName] = useState('');

  // Quick Member Add states
  const [searchTerm, setSearchTerm] = useState('');

  // Member Task Dispatch states
  const [taskMemberSearch, setTaskMemberSearch] = useState('');
  const [selectedTaskMemberIds, setSelectedTaskMemberIds] = useState<string[]>([]);
  const [taskTitleInput, setTaskTitleInput] = useState('');
  const [isSendingTask, setIsSendingTask] = useState(false);

  // Task Grading inputs (taskId -> string score)
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [taskFilterStatus, setTaskFilterStatus] = useState<'all' | 'pending' | 'completed' | 'graded'>('all');

  // Rename Club / Group states
  const [isEditingClubName, setIsEditingClubName] = useState(false);
  const [editClubNameInput, setEditClubNameInput] = useState('');
  const [isSavingClubName, setIsSavingClubName] = useState(false);

  // Advisor Teacher Assignment states
  const [isAssigningAdvisor, setIsAssigningAdvisor] = useState(false);
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string>('');
  const [advisorSearchTerm, setAdvisorSearchTerm] = useState('');
  const [isSavingAdvisor, setIsSavingAdvisor] = useState(false);

  const getColName = () => (activeSchoolId === 'default' ? 'social_clubs' : `social_clubs_${activeSchoolId}`);

  const selectedClub = useMemo(
    () => (selectedClubId ? socialClubs.find((c: any) => c.id === selectedClubId) || null : null),
    [selectedClubId, socialClubs]
  );

  // Okuldaki kayıtlı öğretmenler ve yöneticiler (danışman öğretmen seçimi için)
  const schoolTeachers = useMemo(() => {
    const excludedRoles = new Set(['student', 'öğrenci', 'parent', 'veli', 'other']);
    return (users || [])
      .filter((u: any) => {
        if (!u || !u.id) return false;
        const role = String(u.role || '').toLocaleLowerCase('tr-TR').trim();
        if (!role || excludedRoles.has(role)) return false;
        return true;
      })
      .sort((a: any, b: any) =>
        String(a.name || a.username || '').localeCompare(String(b.name || b.username || ''), 'tr')
      );
  }, [users]);

  const filteredSchoolTeachers = useMemo(() => {
    const q = advisorSearchTerm.trim().toLocaleLowerCase('tr-TR');
    if (!q) return schoolTeachers;
    return schoolTeachers.filter((t: any) => {
      const name = String(t.name || '').toLocaleLowerCase('tr-TR');
      const username = String(t.username || '').toLocaleLowerCase('tr-TR');
      const branch = String(t.branch || t.subject || '').toLocaleLowerCase('tr-TR');
      return name.includes(q) || username.includes(q) || branch.includes(q);
    });
  }, [schoolTeachers, advisorSearchTerm]);

  const resolveClubAdvisor = (club: any): { id: string | null; name: string | null } => {
    if (!club) return { id: null, name: null };
    if (club.advisorTeacherId) {
      const matched = (users || []).find((u: any) => u.id === club.advisorTeacherId);
      return {
        id: club.advisorTeacherId,
        name: matched?.name || matched?.username || club.advisorTeacherName || null
      };
    }
    if (club.advisorTeacherName) {
      return { id: null, name: club.advisorTeacherName };
    }
    const legacyAdvisorMember = (club.members || []).find((m: any) => m.role === 'Danışman Öğretmen');
    if (legacyAdvisorMember) {
      const matched = (users || []).find((u: any) => u.id === legacyAdvisorMember.userId);
      if (matched) {
        return { id: matched.id, name: matched.name || matched.username || null };
      }
    }
    return { id: null, name: null };
  };

  const activeStudents = useMemo(() => {
    const activeEntries: { className: string; classLabel: string; studentName: string }[] = [];
    Object.entries(classes || {}).forEach(([clsName, studentList]) => {
      if (!Array.isArray(studentList)) return;
      const clsNorm = normStudentIdentityStr(clsName);
      if (!clsNorm || clsNorm === 'nakilgidenler' || /mezun/i.test(clsName)) return;
      const classLabel = formatClassLabel(clsName);
      studentList.forEach((rawName) => {
        const cleanName = String(rawName || '').trim();
        if (cleanName) {
          activeEntries.push({ className: clsName, classLabel, studentName: cleanName });
        }
      });
    });

    const normCls = (c: any) => String(c || '').replace(/[\s_\\/-]/g, '').toLowerCase();
    const seenUserIds = new Set<string>();
    const results: { user: any; activeClassLabel: string }[] = [];

    for (const u of users) {
      if (!u || !u.id || seenUserIds.has(u.id)) continue;
      if (u.role !== 'student' && u.role !== 'öğrenci') continue;
      if (u.isGraduated === true || Boolean(u.graduatedYear)) continue;

      const userClsStr = String(u.classLevel || '');
      if (/mezun|nakil/i.test(userClsStr) || userClsStr.trim().toLowerCase() === 'hafızlık havuzu') continue;

      const rahleOnly = actions?.isStudentRahleOnly
        ? actions.isStudentRahleOnly(u.name || u.username || '', u)
        : Boolean(u.isRahleOnly);
      if (rahleOnly) continue;

      const attendanceStatus = actions?.getStudentAttendanceStatus
        ? actions.getStudentAttendanceStatus(u.name || u.username || '', u)
        : (studentAttendanceStatuses?.[u.name] || u.attendanceStatus || 'Devam Eden');
      if (attendanceStatus !== 'Devam Eden') continue;

      const matchingEntries = activeEntries.filter((entry) =>
        isSameStudent(u.name || u.username || '', entry.studentName)
      );
      if (matchingEntries.length === 0) continue;

      const uClsNorm = normCls(userClsStr);
      const exactClassMatch = uClsNorm
        ? matchingEntries.find((entry) => normCls(entry.className) === uClsNorm || normCls(entry.classLabel) === uClsNorm)
        : undefined;

      // If user doc carries an explicit classLevel that doesn't match any active class containing that student, skip stale doc
      if (uClsNorm && !exactClassMatch && matchingEntries.length > 0 && u.classLevel) {
        // Still allow if there is only one active entry (e.g. student recently moved classes before user doc synced)
        // unless another user doc matches the exact class
        const hasBetterUserDoc = users.some(
          (other: any) =>
            other &&
            other.id !== u.id &&
            (other.role === 'student' || other.role === 'öğrenci') &&
            isSameStudent(other.name || '', matchingEntries[0].studentName) &&
            normCls(other.classLevel) === normCls(matchingEntries[0].className)
        );
        if (hasBetterUserDoc) continue;
      }

      const matchedEntry = exactClassMatch || matchingEntries[0];
      seenUserIds.add(u.id);
      results.push({
        user: u,
        activeClassLabel: matchedEntry.classLabel || formatClassLabel(u.classLevel) || 'Sınıfsız'
      });
    }

    return results;
  }, [users, classes, studentAttendanceStatuses, actions]);

  const filteredActiveStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeStudents.filter(({ user, activeClassLabel }) => {
      if (!q) return true;
      return `${user.name || user.username || ''} ${activeClassLabel}`.toLowerCase().includes(q);
    });
  }, [activeStudents, searchTerm]);

  const handleAddClub = async (name: string) => {
    if (!name.trim()) return;
    try {
      const clubId = 'club_' + Date.now();
      await setDoc(doc(collection(db, getColName()), clubId), {
        id: clubId,
        name: name.trim(),
        members: [],
        tasks: [],
        createdAt: serverTimestamp()
      });
      showToast('Kulüp / grup başarıyla eklendi', 'success');
      setIsAdding(false);
      setNewClubName('');
    } catch {
      showToast('Hata oluştu', 'error');
    }
  };

  const handleDeleteClub = (clubId: string) => {
    confirmAction("Bu kulübü / grubu silmek istediğinize emin misiniz? Kayıt Çöp Kutusu'na taşınacaktır.", async () => {
      try {
        const colName = getColName();
        const clubRef = doc(db, colName, clubId);
        const snap = await getDoc(clubRef);
        const existingClub = snap.exists()
          ? { id: clubId, ...snap.data() }
          : socialClubs.find((c: any) => c.id === clubId);

        let trashItem: any = null;
        if (existingClub) {
          const memberCount = Array.isArray(existingClub.members) ? existingClub.members.length : 0;
          const taskCount = Array.isArray(existingClub.tasks) ? existingClub.tasks.length : 0;
          trashItem = await moveToTrashBin({
            schoolId: activeSchoolId || 'default',
            originalCollection: colName,
            originalDocId: clubId,
            moduleName: 'Kulüpler',
            title: existingClub.name || 'Kulüp / Grup',
            subtitle: `${memberCount} üye, ${taskCount} görev`,
            deletedBy: currentUser?.name || currentUser?.username || 'Kullanıcı',
            restoreStrategy: 'doc_set',
            payload: existingClub
          });
        }

        await deleteDoc(clubRef);
        trackFirestoreDelete(1);
        if (selectedClubId === clubId) setSelectedClubId(null);

        if (trashItem) {
          showToast("Kulüp / grup silindi (Çöp Kutusu'na taşındı).", 'info', {
            actionLabel: 'Geri Al',
            onAction: async () => {
              try {
                await restoreFromTrashBin(trashItem);
                showToast('Kulüp / grup başarıyla geri yüklendi.', 'success');
              } catch {
                showToast('Kulüp geri yüklenirken hata oluştu.', 'error');
              }
            }
          });
        } else {
          showToast('Kulüp / grup başarıyla silindi', 'success');
        }
      } catch {
        showToast('Hata oluştu', 'error');
      }
    });
  };

  const handleAddMemberDirect = async (userId: string, role: string) => {
    if (!selectedClub) return;
    try {
      const clubRef = doc(db, getColName(), selectedClub.id);
      const snap = await getDoc(clubRef);
      const currentData = snap.exists() ? snap.data() : selectedClub;
      const updatedMembers = [...(currentData.members || [])];
      const existingIdx = updatedMembers.findIndex((m: any) => m.userId === userId);
      if (existingIdx > -1) {
        updatedMembers[existingIdx].role = role;
      } else {
        updatedMembers.push({ userId, role, joinedAt: new Date().toISOString() });
      }
      await updateDoc(clubRef, { members: updatedMembers });
      showToast('Üye eklendi', 'success');
    } catch {
      showToast('Hata oluştu', 'error');
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    if (!selectedClub) return;
    try {
      const clubRef = doc(db, getColName(), selectedClub.id);
      const snap = await getDoc(clubRef);
      const currentData = snap.exists() ? snap.data() : selectedClub;
      const updatedMembers = [...(currentData.members || [])];
      const existingIdx = updatedMembers.findIndex((m: any) => m.userId === userId);
      if (existingIdx > -1) {
        updatedMembers[existingIdx].role = newRole;
        await updateDoc(clubRef, { members: updatedMembers });
        showToast('Görev güncellendi', 'success');
      }
    } catch {
      showToast('Hata oluştu', 'error');
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!selectedClub) return;
    confirmAction('Bu üyeyi kulüpten / gruptan çıkarmak istediğinize emin misiniz?', async () => {
      try {
        const clubRef = doc(db, getColName(), selectedClub.id);
        const snap = await getDoc(clubRef);
        const currentData = snap.exists() ? snap.data() : selectedClub;
        const updatedMembers = (currentData.members || []).filter((m: any) => m.userId !== userId);
        await updateDoc(clubRef, { members: updatedMembers });
        setSelectedTaskMemberIds((prev) => prev.filter((id) => id !== userId));
        showToast('Üye kulüpten / gruptan çıkarıldı', 'success');
      } catch {
        showToast('Hata oluştu', 'error');
      }
    });
  };

  const handleSendClubTasks = async () => {
    if (!selectedClub) return;
    const cleanTitle = taskTitleInput.trim();
    if (selectedTaskMemberIds.length === 0) {
      showToast('Lütfen görev gönderilecek en az bir üye seçin.', 'warning');
      return;
    }
    if (!cleanTitle) {
      showToast('Lütfen gönderilecek görev metnini yazın.', 'warning');
      return;
    }

    setIsSendingTask(true);
    try {
      const clubRef = doc(db, getColName(), selectedClub.id);
      const snap = await getDoc(clubRef);
      const currentData = snap.exists() ? snap.data() : selectedClub;
      const existingTasks: ClubTask[] = Array.isArray(currentData.tasks) ? currentData.tasks : [];

      const nowIso = new Date().toISOString();
      const newTasks: ClubTask[] = selectedTaskMemberIds.map((uid, idx) => {
        const targetUser = users.find((u: any) => u.id === uid);
        return {
          id: `task_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          clubId: selectedClub.id,
          clubName: selectedClub.name,
          studentId: uid,
          studentName: targetUser?.name || targetUser?.username || 'Öğrenci',
          studentClass: targetUser?.classLevel || '',
          title: cleanTitle,
          assignedById: currentUser?.id || '',
          assignedByName: currentUser?.name || currentUser?.username || 'Öğretmen',
          createdAt: nowIso,
          completed: false,
          score: null
        };
      });

      await updateDoc(clubRef, {
        tasks: [...newTasks, ...existingTasks]
      });

      setTaskTitleInput('');
      setSelectedTaskMemberIds([]);
      showToast(`${newTasks.length} üyeye görev gönderildi.`, 'success');
    } catch (err) {
      console.error('Club task send error:', err);
      showToast('Görev gönderilirken hata oluştu.', 'error');
    } finally {
      setIsSendingTask(false);
    }
  };

  const handleGradeClubTask = async (clubId: string, taskId: string, rawScore: string) => {
    const trimmed = String(rawScore ?? '').trim();
    if (trimmed === '') {
      showToast('Lütfen geçerli bir puan giriniz.', 'warning');
      return;
    }
    const numericScore = Number(trimmed);
    if (Number.isNaN(numericScore) || numericScore < 0 || numericScore > 100) {
      showToast('Puan 0 ile 100 arasında olmalıdır.', 'warning');
      return;
    }

    try {
      const clubRef = doc(db, getColName(), clubId);
      const snap = await getDoc(clubRef);
      if (!snap.exists()) return;
      const existingTasks: ClubTask[] = Array.isArray(snap.data().tasks) ? snap.data().tasks : [];
      const updatedTasks = existingTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              score: numericScore,
              gradedAt: new Date().toISOString(),
              gradedByName: currentUser?.name || currentUser?.username || 'Öğretmen'
            }
          : t
      );
      await updateDoc(clubRef, { tasks: updatedTasks });
      showToast('Görev puanı kaydedildi.', 'success');
    } catch {
      showToast('Puan kaydedilirken hata oluştu.', 'error');
    }
  };

  const handleDeleteClubTask = (clubId: string, taskId: string) => {
    confirmAction("Bu görevi silmek istediğinize emin misiniz? Kayıt Çöp Kutusu'na taşınacaktır.", async () => {
      try {
        const colName = getColName();
        const clubRef = doc(db, colName, clubId);
        const snap = await getDoc(clubRef);
        if (!snap.exists()) return;
        const clubData = snap.data();
        const existingTasks: ClubTask[] = Array.isArray(clubData.tasks) ? clubData.tasks : [];
        const targetTask = existingTasks.find((t) => t.id === taskId);

        let trashItem: any = null;
        if (targetTask) {
          trashItem = await moveToTrashBin({
            schoolId: activeSchoolId || 'default',
            originalCollection: colName,
            originalDocId: clubId,
            moduleName: 'Kulüpler',
            title: `${clubData.name || targetTask.clubName || 'Kulüp'} — ${targetTask.title || 'Görev'}`,
            subtitle: targetTask.studentName ? `Öğrenci: ${targetTask.studentName}` : undefined,
            deletedBy: currentUser?.name || currentUser?.username || 'Kullanıcı',
            restoreStrategy: 'social_club_task',
            payload: { task: targetTask }
          });
        }

        const updatedTasks = existingTasks.filter((t) => t.id !== taskId);
        await updateDoc(clubRef, { tasks: updatedTasks });

        if (trashItem) {
          showToast("Kulüp görevi silindi (Çöp Kutusu'na taşındı).", 'info', {
            actionLabel: 'Geri Al',
            onAction: async () => {
              try {
                await restoreFromTrashBin(trashItem);
                showToast('Kulüp görevi geri yüklendi.', 'success');
              } catch (err: any) {
                showToast(err?.message || 'Görev geri yüklenirken hata oluştu.', 'error');
              }
            }
          });
        } else {
          showToast('Görev silindi.', 'success');
        }
      } catch {
        showToast('Görev silinirken hata oluştu.', 'error');
      }
    });
  };

  const handleStudentCompleteTask = async (clubId: string, taskId: string) => {
    try {
      const clubRef = doc(db, getColName(), clubId);
      const snap = await getDoc(clubRef);
      if (!snap.exists()) return;
      const existingTasks: ClubTask[] = Array.isArray(snap.data().tasks) ? snap.data().tasks : [];
      const updatedTasks = existingTasks.map((t) =>
        t.id === taskId && t.studentId === currentUser?.id
          ? {
              ...t,
              completed: true,
              completedAt: t.completedAt || new Date().toISOString()
            }
          : t
      );
      await updateDoc(clubRef, { tasks: updatedTasks });
      showToast('Görev tamamlandı olarak işaretlendi!', 'success');
    } catch {
      showToast('İşlem sırasında hata oluştu.', 'error');
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'Danışman Öğretmen':
        return <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs font-bold">{role}</span>;
      case 'Kulüp Başkanı':
        return <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">{role}</span>;
      case 'Başkan Yardımcısı':
        return <span className="bg-cyan-100 text-cyan-700 px-2 py-1 rounded text-xs font-bold">{role}</span>;
      case 'Sekreter/Muhasip Üye':
        return <span className="bg-orange-100 text-orange-700 px-2 py-1 rounded text-xs font-bold">Sekreter/Muhasip</span>;
      default:
        return <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs font-bold">{role}</span>;
    }
  };

  const openRenameEditor = () => {
    if (!selectedClub) return;
    setEditClubNameInput(selectedClub.name || '');
    setIsEditingClubName(true);
    setIsAssigningAdvisor(false);
  };

  const handleSaveClubName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClub) return;
    const trimmed = editClubNameInput.trim();
    if (!trimmed) {
      showToast('Lütfen geçerli bir grup adı girin.', 'warning');
      return;
    }
    if (trimmed === selectedClub.name) {
      setIsEditingClubName(false);
      return;
    }
    const duplicate = socialClubs.find(
      (c: any) =>
        c.id !== selectedClub.id &&
        String(c.name || '').trim().toLocaleLowerCase('tr-TR') === trimmed.toLocaleLowerCase('tr-TR')
    );
    if (duplicate) {
      showToast('Bu isimde başka bir kulüp veya grup zaten mevcut.', 'warning');
      return;
    }
    setIsSavingClubName(true);
    try {
      const existingTasks: ClubTask[] = Array.isArray(selectedClub.tasks) ? selectedClub.tasks : [];
      const updatedTasks = existingTasks.map((t) => ({ ...t, clubName: trimmed }));
      await updateDoc(doc(db, getColName(), selectedClub.id), {
        name: trimmed,
        tasks: updatedTasks
      });
      setIsEditingClubName(false);
      showToast('Grup adı başarıyla güncellendi!', 'success');
    } catch {
      showToast('Grup adı güncellenirken hata oluştu.', 'error');
    } finally {
      setIsSavingClubName(false);
    }
  };

  const openAdvisorPicker = () => {
    if (!selectedClub) return;
    const currentAdvisor = resolveClubAdvisor(selectedClub);
    setSelectedAdvisorId(currentAdvisor.id || '');
    setAdvisorSearchTerm('');
    setIsAssigningAdvisor(true);
    setIsEditingClubName(false);
  };

  const handleSaveAdvisor = async (teacherId: string | null) => {
    if (!selectedClub) return;
    setIsSavingAdvisor(true);
    try {
      const teacher = teacherId ? schoolTeachers.find((u: any) => u.id === teacherId) : null;
      await updateDoc(doc(db, getColName(), selectedClub.id), {
        advisorTeacherId: teacher ? teacher.id : null,
        advisorTeacherName: teacher ? (teacher.name || teacher.username || '') : null
      });
      setIsAssigningAdvisor(false);
      showToast(
        teacher
          ? `Danışman öğretmen olarak ${teacher.name || teacher.username} atandı.`
          : 'Danışman öğretmen ataması kaldırıldı.',
        'success'
      );
    } catch {
      showToast('Danışman öğretmen kaydedilirken hata oluştu.', 'error');
    } finally {
      setIsSavingAdvisor(false);
    }
  };

  const formatDateTR = (iso?: string) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return '';
    }
  };

  // =========================================================================
  // STUDENT / PARENT VIEW
  // =========================================================================
  if (currentUser?.role === 'student' || currentUser?.role === 'parent' || currentUser?.role === 'öğrenci') {
    const myClubs = socialClubs.filter(
      (c: any) =>
        (c.members || []).some((m: any) => m.userId === currentUser.id) ||
        (c.tasks || []).some((t: any) => t.studentId === currentUser.id)
    );

    const allMyTasks: (ClubTask & { clubNameDisplay: string })[] = socialClubs
      .flatMap((c: any) =>
        (c.tasks || [])
          .filter((t: any) => t.studentId === currentUser.id)
          .map((t: any) => ({ ...t, clubId: c.id, clubNameDisplay: c.name || t.clubName }))
      )
      .sort((a: any, b: any) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });

    const pendingCount = allMyTasks.filter((t) => !t.completed).length;
    const totalEarnedPoints = allMyTasks.reduce((sum, t) => sum + (typeof t.score === 'number' ? t.score : 0), 0);

    return (
      <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
        <div className="bg-white p-6 md:p-10 rounded-[40px] shadow-sm border border-gray-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center shrink-0">
                <Users size={32} />
              </div>
              <div>
                <h2 className="text-3xl font-black text-gray-800 tracking-tight">Kulüpler/Gruplar</h2>
                <p className="text-gray-500 font-medium mt-1">
                  Üye olduğunuz kulüpler, gruplar ve size atanan görevler.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="px-4 py-2.5 rounded-2xl bg-blue-50 border border-blue-100 text-xs font-black text-blue-800">
                Üye Olunan: {myClubs.length}
              </div>
              <div className={`px-4 py-2.5 rounded-2xl border text-xs font-black ${pendingCount > 0 ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-gray-50 border-gray-200 text-gray-600'}`}>
                Bekleyen Görev: {pendingCount}
              </div>
              <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800 flex items-center gap-1.5">
                <Award size={15} className="text-emerald-600" />
                Toplam Puan: {totalEarnedPoints}
              </div>
            </div>
          </div>

          {/* Student Tasks Section */}
          <div className="mb-10">
            <h3 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2">
              <ClipboardList size={20} className="text-blue-600" />
              Kulüp / Grup Görevlerim ({allMyTasks.length})
            </h3>

            {allMyTasks.length === 0 ? (
              <EmptyState
                icon={<ClipboardList size={22} />}
                title="Henüz kulüp veya grup göreviniz bulunmuyor"
                description="Danışman öğretmeniniz size yeni bir kulüp görevi atadığında burada görüntülenecektir."
                accent="blue"
                compact
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {allMyTasks.map((task) => {
                  const hasScore = typeof task.score === 'number' && !Number.isNaN(task.score);
                  return (
                    <div
                      key={task.id}
                      className={`p-5 rounded-3xl border transition-all flex flex-col justify-between gap-4 ${
                        task.completed
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-white border-blue-200 shadow-xs'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="px-3 py-1 rounded-xl bg-blue-100 text-blue-800 text-xs font-black">
                            {task.clubNameDisplay}
                          </span>
                          <div className="flex items-center gap-2">
                            {task.completed ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">
                                <CheckCircle size={13} /> Tamamlandı
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-black">
                                <Clock size={13} /> Bekliyor
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-sm font-bold text-gray-900 leading-relaxed whitespace-pre-wrap">
                          {task.title}
                        </p>

                        <div className="text-[11px] font-semibold text-gray-400 flex flex-wrap items-center gap-3">
                          <span>Gönderen: {task.assignedByName || 'Öğretmen'}</span>
                          {task.createdAt && <span>Tarih: {formatDateTR(task.createdAt)}</span>}
                          {task.completed && task.completedAt && (
                            <span className="text-emerald-700">Tamamlanma: {formatDateTR(task.completedAt)}</span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-gray-200/70 flex flex-wrap items-center justify-between gap-3">
                        {!task.completed ? (
                          <button
                            type="button"
                            onClick={() => handleStudentCompleteTask(task.clubId, task.id)}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-2xl text-xs font-black shadow-sm transition-all cursor-pointer"
                          >
                            <CheckCircle size={16} />
                            Görevi tamamladım
                          </button>
                        ) : hasScore ? (
                          <div className="flex items-center justify-between w-full bg-white px-4 py-2.5 rounded-2xl border border-emerald-200">
                            <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                              <Award size={16} className="text-emerald-600" />
                              Aldığınız Puan:
                            </span>
                            <span className="text-base font-black text-emerald-700 bg-emerald-50 px-3 py-0.5 rounded-xl border border-emerald-200">
                              {task.score} Puan
                            </span>
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-amber-700 bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200 w-full text-center">
                            Görevi tamamladınız • Öğretmen puanlaması bekleniyor
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student Clubs/Groups Grid */}
          <div>
            <h3 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2">
              <Users size={20} className="text-blue-600" />
              Üye Olduğum Kulüpler / Gruplar ({myClubs.length})
            </h3>

            {myClubs.length === 0 ? (
              <EmptyState
                icon={<Users size={22} />}
                title="Henüz bir kulübe veya gruba üye değilsiniz"
                description="Okul idaresi veya danışman öğretmeniniz sizi bir kulübe eklediğinde üyelik bilgileriniz burada listelenir."
                accent="blue"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myClubs.map((club: any) => {
                  const myMembership = (club.members || []).find((m: any) => m.userId === currentUser.id);
                  const boardMembers = (club.members || []).filter((m: any) => m.role !== 'Üye');
                  const advisor = resolveClubAdvisor(club);
                  return (
                    <div key={club.id} className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 p-6 rounded-[32px] shadow-sm">
                      <h3 className="font-black text-xl text-blue-900 mb-2">{club.name}</h3>
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-gray-600">Göreviniz: </span>
                        {getRoleBadge(myMembership?.role || 'Üye')}
                      </div>
                      {advisor.name && (
                        <div className="mb-4 inline-flex items-center gap-2 bg-white/90 border border-indigo-200/80 text-indigo-800 px-3 py-1.5 rounded-xl text-xs font-bold">
                          <GraduationCap size={14} className="text-indigo-600 shrink-0" />
                          <span>Danışman Öğretmen: {advisor.name}</span>
                        </div>
                      )}
                      <div className="bg-white p-4 rounded-2xl border border-blue-100">
                        <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">Yönetim Kurulu</h4>
                        <div className="space-y-3">
                          {boardMembers.length > 0 ? (
                            boardMembers.map((bm: any, idx: number) => {
                              const u = users.find((usr: any) => usr.id === bm.userId);
                              return (
                                <div key={idx} className="flex justify-between items-center bg-gray-50 p-2 rounded-xl">
                                  <span className="font-bold text-sm text-gray-700 whitespace-nowrap overflow-hidden text-ellipsis mr-2">
                                    {u ? u.name || u.username : 'Bilinmeyen'}
                                  </span>
                                  <span className="shrink-0">{getRoleBadge(bm.role)}</span>
                                </div>
                              );
                            })
                          ) : (
                            <span className="text-sm font-medium text-gray-400 italic">Henüz yönetim kurulu belirlenmemiş.</span>
                          )}
                        </div>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-blue-100 mt-4">
                        <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">
                          Tüm Üyeler ({(club.members || []).length})
                        </h4>
                        <div className="space-y-3 max-h-48 overflow-y-auto custom-scrollbar pr-2">
                          {(club.members || []).length > 0 ? (
                            (club.members || []).map((bm: any, idx: number) => {
                              const u = users.find((usr: any) => usr.id === bm.userId);
                              return (
                                <div key={idx} className="flex justify-between items-center bg-gray-50 p-2 rounded-xl">
                                  <span className="font-bold text-sm text-gray-700 whitespace-nowrap overflow-hidden text-ellipsis mr-2">
                                    {u ? u.name || u.username : 'Bilinmeyen'}
                                  </span>
                                  <span className="shrink-0">{getRoleBadge(bm.role)}</span>
                                </div>
                              );
                            })
                          ) : (
                            <span className="text-sm font-medium text-gray-400 italic">Üye bulunmuyor.</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEACHER / ADMIN VIEW
  // =========================================================================
  const clubStudentMembers = selectedClub
    ? (selectedClub.members || [])
        .map((m: any) => ({
          member: m,
          user: users.find((u: any) => u.id === m.userId)
        }))
        .filter((item: any) => item.user && (item.user.role === 'student' || item.user.role === 'öğrenci'))
    : [];

  const filteredTaskMembers = clubStudentMembers.filter(({ user }: any) => {
    const q = taskMemberSearch.trim().toLowerCase();
    if (!q) return true;
    return `${user.name || user.username || ''} ${user.classLevel || ''}`.toLowerCase().includes(q);
  });

  const clubTasks: ClubTask[] = selectedClub && Array.isArray(selectedClub.tasks)
    ? [...selectedClub.tasks].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    : [];

  const filteredClubTasks = clubTasks.filter((t) => {
    if (taskFilterStatus === 'pending') return !t.completed;
    if (taskFilterStatus === 'completed') return t.completed && (t.score === null || t.score === undefined);
    if (taskFilterStatus === 'graded') return typeof t.score === 'number';
    return true;
  });

  const allClubStudentIds = clubStudentMembers.map((item: any) => item.user.id);
  const areAllStudentsSelected =
    allClubStudentIds.length > 0 && allClubStudentIds.every((id: string) => selectedTaskMemberIds.includes(id));

  return (
    <div className="bg-white p-6 md:p-12 rounded-[40px] shadow-sm border border-gray-100 animate-in slide-in-from-bottom-4 duration-500 min-h-[600px]">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-3xl flex items-center justify-center shadow-lg shadow-blue-200 transform hover:rotate-6 transition-all">
            <Users size={32} />
          </div>
          <div>
            <h2 className="text-3xl font-black text-gray-800 tracking-tight">Kulüpler/Gruplar</h2>
            <p className="text-gray-500 font-medium mt-1">Okul kulüplerini, gruplarını, üyelerini ve görevlerini yönetin.</p>
          </div>
        </div>
        {!isAdding ? (
          <button
            onClick={() => setIsAdding(true)}
            className="bg-gray-900 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-gray-800 transition-all shadow-md cursor-pointer"
          >
            <Plus size={18} /> Kulüp / Grup Ekle
          </button>
        ) : (
          <button
            onClick={() => setIsAdding(false)}
            className="bg-gray-100 text-gray-600 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-gray-200 transition-all cursor-pointer"
          >
            Vazgeç
          </button>
        )}
      </div>

      {isAdding && (
        <div className="mb-12 bg-gray-50 border border-gray-200 rounded-[32px] p-8 animate-in fade-in zoom-in-95 duration-300">
          <h3 className="font-black text-xl text-gray-800 mb-6">Yeni Kulüp / Grup Ekle</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <h4 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Hazır Listeden Seç</h4>
              <div className="space-y-6 max-h-[400px] overflow-y-auto pr-4 custom-scrollbar">
                {SOCIAL_CLUBS_LIST.map((cat) => (
                  <div key={cat.category}>
                    <h5 className="font-bold text-blue-600 mb-3 text-sm">{cat.category}</h5>
                    <div className="flex flex-wrap gap-2">
                      {cat.clubs.map((club) => {
                        const exists = socialClubs.some((c: any) => c.name === club);
                        return (
                          <button
                            key={club}
                            onClick={() => handleAddClub(club)}
                            disabled={exists}
                            className={`text-sm px-4 py-2 rounded-xl border transition-all text-left cursor-pointer ${
                              exists
                                ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60'
                                : 'bg-white border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold shadow-sm'
                            }`}
                          >
                            {club} {exists && <CheckCircle size={14} className="inline ml-1" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:border-l border-gray-200 lg:pl-8 flex flex-col justify-center">
              <h4 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Veya Özel Kulüp / Grup Yaz</h4>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={newClubName}
                  onChange={(e) => setNewClubName(e.target.value)}
                  placeholder="Kulüp veya grup adı giriniz..."
                  className="flex-1 bg-white border border-gray-300 px-5 py-4 rounded-2xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 font-bold transition-all text-gray-700"
                />
                <button
                  onClick={() => handleAddClub(newClubName)}
                  className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl hover:translate-y-[-2px] disabled:opacity-50 cursor-pointer"
                  disabled={!newClubName.trim()}
                >
                  Ekle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!selectedClub ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {socialClubs.length === 0 ? (
            <div className="col-span-full">
              <EmptyState
                icon={<Users size={22} />}
                title="Henüz kulüp veya grup eklenmemiş"
                description="Hazır listeden seçerek veya özel isim vererek okulunuzun ilk sosyal kulübünü oluşturabilirsiniz."
                actionLabel={!isAdding ? 'Kulüp / Grup Ekle' : undefined}
                onAction={!isAdding ? () => setIsAdding(true) : undefined}
                actionIcon={<Plus size={14} />}
                accent="blue"
              />
            </div>
          ) : (
            socialClubs.map((club: any) => {
              const clubTaskList: ClubTask[] = Array.isArray(club.tasks) ? club.tasks : [];
              const completedCount = clubTaskList.filter((t) => t.completed).length;
              const advisor = resolveClubAdvisor(club);
              return (
                <div
                  key={club.id}
                  className="bg-white border-2 border-gray-100 p-6 rounded-[24px] hover:border-blue-300 transition-all cursor-pointer group shadow-sm hover:shadow-md"
                  onClick={() => {
                    setSelectedClubId(club.id);
                    setSelectedTaskMemberIds([]);
                    setTaskMemberSearch('');
                    setTaskTitleInput('');
                    setIsEditingClubName(false);
                    setIsAssigningAdvisor(false);
                  }}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Users size={24} />
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteClub(club.id);
                      }}
                      className="text-gray-300 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <h3 className="font-black text-xl text-gray-800 mb-2 group-hover:text-blue-600 transition-colors">{club.name}</h3>
                  {advisor.name && (
                    <div className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50/80 border border-indigo-100 px-2.5 py-1 rounded-lg">
                      <GraduationCap size={13} className="shrink-0" />
                      <span className="truncate">Danışman: {advisor.name}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-gray-500 text-xs font-bold">
                    <span className="bg-gray-100 px-3 py-1 rounded-lg">{(club.members || []).length} Üye</span>
                    {clubTaskList.length > 0 && (
                      <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-lg border border-blue-100">
                        {clubTaskList.length} Görev ({completedCount} Tamamlandı)
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="animate-in fade-in duration-300">
          <button
            onClick={() => {
              setSelectedClubId(null);
              setIsEditingClubName(false);
              setIsAssigningAdvisor(false);
            }}
            className="mb-6 text-blue-600 font-bold flex items-center gap-2 hover:bg-blue-50 px-4 py-2 rounded-xl transition-all w-max cursor-pointer"
          >
            ← Kulüpler/Gruplara Dön
          </button>

          <div className="bg-gray-50 rounded-[32px] p-6 sm:p-8 border border-gray-200 space-y-8">
            {(() => {
              const selectedAdvisor = resolveClubAdvisor(selectedClub);
              return (
                <div className="space-y-4 border-b border-gray-200 pb-6">
                  <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
                    <div className="space-y-2">
                      <h3 className="text-2xl font-black text-gray-800 flex flex-wrap items-center gap-3">
                        <span>{selectedClub.name}</span>
                        <span className="bg-blue-100 text-blue-700 text-sm px-3 py-1 rounded-xl">
                          {(selectedClub.members || []).length} Üye
                        </span>
                        <span className="bg-indigo-100 text-indigo-700 text-sm px-3 py-1 rounded-xl">
                          {clubTasks.length} Görev
                        </span>
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        {selectedAdvisor.name ? (
                          <span className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-800 border border-indigo-200/80 px-3 py-1 rounded-xl text-xs font-bold">
                            <GraduationCap size={14} className="text-indigo-600 shrink-0" />
                            Danışman Öğretmen: {selectedAdvisor.name}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 bg-white text-gray-500 border border-gray-200 px-3 py-1 rounded-xl text-xs font-semibold">
                            <GraduationCap size={14} className="text-gray-400 shrink-0" />
                            Danışman Öğretmen: Atanmadı
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={openAdvisorPicker}
                        className="bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-3.5 py-2 rounded-xl shadow-xs hover:bg-indigo-100 transition-all font-bold text-sm flex items-center gap-2 cursor-pointer"
                      >
                        <GraduationCap size={16} /> Danışman Öğretmen Ata
                      </button>
                      <button
                        type="button"
                        onClick={openRenameEditor}
                        className="bg-white text-gray-700 border border-gray-200 px-3.5 py-2 rounded-xl shadow-xs hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-all font-bold text-sm flex items-center gap-2 cursor-pointer"
                      >
                        <Pencil size={15} /> Grup Adını Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClub(selectedClub.id)}
                        className="bg-red-50 text-red-600 border border-red-100 px-3.5 py-2 rounded-xl shadow-xs hover:bg-red-100 transition-all font-bold text-sm flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 size={16} /> Kulübü / Grubu Sil
                      </button>
                    </div>
                  </div>

                  {/* INLINE: GRUP ADINI DÜZENLE */}
                  {isEditingClubName && (
                    <form
                      onSubmit={handleSaveClubName}
                      className="bg-white p-4 rounded-2xl border border-blue-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3 animate-in fade-in duration-200"
                    >
                      <div className="flex items-center gap-2 text-xs font-black text-blue-800 uppercase tracking-wider shrink-0">
                        <Pencil size={14} /> Grup Adını Düzenle:
                      </div>
                      <input
                        type="text"
                        autoFocus
                        value={editClubNameInput}
                        onChange={(e) => setEditClubNameInput(e.target.value)}
                        placeholder="Yeni kulüp veya grup adını yazın..."
                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-sm font-bold text-gray-800 outline-none focus:bg-white focus:border-blue-500"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="submit"
                          disabled={isSavingClubName || !editClubNameInput.trim()}
                          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check size={14} /> {isSavingClubName ? 'Kaydediliyor...' : 'Kaydet'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingClubName(false)}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-600 px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <X size={14} /> İptal
                        </button>
                      </div>
                    </form>
                  )}

                  {/* INLINE: DANIŞMAN ÖĞRETMEN ATA */}
                  {isAssigningAdvisor && (
                    <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-xs space-y-3 animate-in fade-in duration-200">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-black text-indigo-800 uppercase tracking-wider">
                          <GraduationCap size={15} /> Danışman Öğretmen Seçin ({schoolTeachers.length} Kayıtlı Öğretmen)
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAssigningAdvisor(false)}
                          className="self-end sm:self-auto text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
                          title="Kapat"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={advisorSearchTerm}
                          onChange={(e) => setAdvisorSearchTerm(e.target.value)}
                          placeholder="Öğretmen adı veya branşı ile ara..."
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:border-indigo-500"
                        />
                        <select
                          value={selectedAdvisorId}
                          onChange={(e) => setSelectedAdvisorId(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-800 outline-none focus:bg-white focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="">-- Öğretmen Seçin --</option>
                          {filteredSchoolTeachers.map((teacher: any) => (
                            <option key={teacher.id} value={teacher.id}>
                              {teacher.name || teacher.username}
                              {teacher.branch || teacher.subject ? ` (${teacher.branch || teacher.subject})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div>
                          {selectedAdvisor.name && (
                            <button
                              type="button"
                              disabled={isSavingAdvisor}
                              onClick={() => handleSaveAdvisor(null)}
                              className="text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                            >
                              Mevcut Danışmanı Kaldır
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsAssigningAdvisor(false)}
                            className="bg-gray-100 hover:bg-gray-200 text-gray-600 px-3.5 py-2 rounded-xl font-bold text-xs cursor-pointer"
                          >
                            İptal
                          </button>
                          <button
                            type="button"
                            disabled={isSavingAdvisor || !selectedAdvisorId}
                            onClick={() => handleSaveAdvisor(selectedAdvisorId)}
                            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check size={14} /> {isSavingAdvisor ? 'Kaydediliyor...' : 'Danışman Ata'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* TOP ROW: Hızlı Üye Ekle + Üyeye Görev Gönder (Side by Side) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Left: Hızlı Üye Ekle */}
              <div className="lg:border-r lg:border-gray-200 lg:pr-8">
                <h4 className="font-black text-gray-800 mb-4 flex items-center gap-2">
                  <UserPlus size={20} /> Hızlı Üye Ekle
                </h4>

                <div className="space-y-4">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="İsim veya sınıf ara..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-white border border-gray-300 px-4 py-3 rounded-xl text-sm outline-none focus:border-blue-500 font-bold transition-all"
                    />
                  </div>

                  <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-inner h-[400px] flex flex-col">
                    <div className="bg-gray-100 px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-200">
                      Arama Sonuçları
                    </div>
                    <div className="overflow-y-auto flex-1 p-2 space-y-1 custom-scrollbar">
                      {searchTerm.trim().length < 2 && filteredActiveStudents.length > 50 ? (
                        <div className="text-center p-4 text-sm font-bold text-gray-400 mt-10">
                          Aramayı daraltmak için en az 2 karakter girin...
                        </div>
                      ) : (
                        <>
                          {(() => {
                            const availableStudents = filteredActiveStudents.filter(
                              ({ user: u }) => !(selectedClub.members || []).some((m: any) => m.userId === u.id)
                            );
                            if (availableStudents.length === 0) {
                              return (
                                <div className="text-center p-4 text-sm font-bold text-gray-400 mt-10">
                                  Sonuç bulunamadı veya tüm aktif öğrenciler bu kulüpte/grupta.
                                </div>
                              );
                            }
                            return availableStudents.map(({ user: u, activeClassLabel }) => (
                              <div key={u.id} className="flex justify-between items-center p-2 hover:bg-green-50 rounded-lg transition-colors group">
                                <div className="overflow-hidden">
                                  <div className="font-bold text-sm text-gray-800 truncate">{u.name || u.username}</div>
                                  <div className="text-[10px] font-bold text-green-600 uppercase tracking-widest">{activeClassLabel}</div>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleAddMemberDirect(u.id, 'Üye');
                                  }}
                                  className="bg-gray-100 text-gray-600 hover:bg-green-600 hover:text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer"
                                >
                                  Ekle
                                </button>
                              </div>
                            ));
                          })()}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Üyeye Görev Gönder */}
              <div>
                <h4 className="font-black text-gray-800 mb-4 flex items-center gap-2">
                  <Send size={20} className="text-blue-600" /> Üyeye Görev Gönder
                </h4>

                <div className="space-y-4">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="İsim veya sınıf ara..."
                      value={taskMemberSearch}
                      onChange={(e) => setTaskMemberSearch(e.target.value)}
                      className="w-full bg-white border border-gray-300 px-4 py-3 rounded-xl text-sm outline-none focus:border-blue-500 font-bold transition-all"
                    />
                  </div>

                  <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-inner h-[400px] flex flex-col">
                    <div className="bg-gray-100 px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-200 flex items-center justify-between gap-2">
                      <span>Kulüp / Grup Üyeleri ({selectedTaskMemberIds.length} Seçili)</span>
                      {clubStudentMembers.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTaskMemberIds(areAllStudentsSelected ? [] : allClubStudentIds)
                          }
                          className="text-[11px] font-black text-blue-600 hover:text-blue-800 normal-case tracking-normal cursor-pointer"
                        >
                          {areAllStudentsSelected ? 'Seçimi Temizle' : 'Tüm Üyeleri Seç'}
                        </button>
                      )}
                    </div>

                    {/* Member Picker */}
                    <div className="overflow-y-auto max-h-[175px] p-2 space-y-1 border-b border-gray-200 custom-scrollbar bg-gray-50/40">
                      {clubStudentMembers.length === 0 ? (
                        <div className="text-center py-6 px-3 text-xs font-bold text-gray-400">
                          Görev göndermek için önce sol taraftan kulübe/gruba öğrenci üye ekleyin.
                        </div>
                      ) : filteredTaskMembers.length === 0 ? (
                        <div className="text-center py-6 px-3 text-xs font-bold text-gray-400">
                          Aramaya uygun üye öğrenci bulunamadı.
                        </div>
                      ) : (
                        filteredTaskMembers.map(({ user }: any) => {
                          const isChecked = selectedTaskMemberIds.includes(user.id);
                          return (
                            <button
                              key={user.id}
                              type="button"
                              onClick={() =>
                                setSelectedTaskMemberIds((prev) =>
                                  prev.includes(user.id)
                                    ? prev.filter((id) => id !== user.id)
                                    : [...prev, user.id]
                                )
                              }
                              className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-all cursor-pointer ${
                                isChecked
                                  ? 'bg-blue-50 border border-blue-200 text-blue-900'
                                  : 'hover:bg-gray-100 border border-transparent text-gray-800'
                              }`}
                            >
                              <div className="overflow-hidden pr-2">
                                <div className="font-bold text-xs truncate">{user.name || user.username}</div>
                                <div className="text-[10px] font-bold text-gray-400 uppercase">{user.classLevel || 'Sınıfsız'}</div>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                                  isChecked
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'bg-white border-gray-300 text-transparent'
                                }`}
                              >
                                <Check size={12} strokeWidth={3} />
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>

                    {/* Task Input + Send */}
                    <div className="flex-1 p-3 flex flex-col justify-between gap-2.5 bg-white">
                      <textarea
                        value={taskTitleInput}
                        onChange={(e) => setTaskTitleInput(e.target.value)}
                        placeholder="Gönderilecek görevi yazınız..."
                        className="w-full flex-1 resize-none bg-gray-50/70 border border-gray-200 rounded-xl p-3 text-sm font-semibold text-gray-800 placeholder:text-gray-400 outline-none focus:bg-white focus:border-blue-500 transition-all"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-gray-400">
                          {selectedTaskMemberIds.length > 0
                            ? `${selectedTaskMemberIds.length} üyeye gönderilecek`
                            : 'Üstten üye seçiniz'}
                        </span>
                        <button
                          type="button"
                          onClick={handleSendClubTasks}
                          disabled={isSendingTask || selectedTaskMemberIds.length === 0 || !taskTitleInput.trim()}
                          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl text-xs font-black transition-all shadow-sm cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Send size={14} />
                          <span>{isSendingTask ? 'Gönderiliyor...' : 'Görevi Gönder'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* BOTTOM SECTION 1: Gönderilen Görevler Listesi */}
            <div className="pt-6 border-t border-gray-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h4 className="font-black text-gray-800 flex items-center gap-2">
                  <ClipboardList size={20} className="text-blue-600" />
                  <span>Gönderilen Görevler</span>
                  <span className="text-xs font-bold text-gray-500 bg-white border border-gray-200 px-2.5 py-0.5 rounded-lg">
                    {clubTasks.length}
                  </span>
                </h4>

                {clubTasks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all', label: `Tümü (${clubTasks.length})` },
                      { id: 'pending', label: `Bekleyen (${clubTasks.filter((t) => !t.completed).length})` },
                      {
                        id: 'completed',
                        label: `Puan Bekleyen (${clubTasks.filter((t) => t.completed && (t.score === null || t.score === undefined)).length})`
                      },
                      { id: 'graded', label: `Puanlanan (${clubTasks.filter((t) => typeof t.score === 'number').length})` }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTaskFilterStatus(f.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          taskFilterStatus === f.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {filteredClubTasks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-8 text-center">
                  <p className="text-sm font-bold text-gray-400">
                    {clubTasks.length === 0
                      ? 'Bu kulüp / grup için henüz gönderilmiş görev bulunmuyor.'
                      : 'Seçili filtreye uygun görev bulunmuyor.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredClubTasks.map((task) => {
                    const hasScore = typeof task.score === 'number' && !Number.isNaN(task.score);
                    const clubDefaultPoints =
                      typeof (selectedClub as any)?.defaultTaskPoints === 'number'
                        ? (selectedClub as any).defaultTaskPoints
                        : typeof state?.arifModuleSettings?.guidanceAndClubs?.defaultClubTaskPoints === 'number'
                        ? state.arifModuleSettings.guidanceAndClubs.defaultClubTaskPoints
                        : null;
                    const draftScore =
                      scoreInputs[task.id] !== undefined
                        ? scoreInputs[task.id]
                        : hasScore
                        ? String(task.score)
                        : clubDefaultPoints !== null
                        ? String(clubDefaultPoints)
                        : '';

                    return (
                      <div
                        key={task.id}
                        className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                          task.completed
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-gray-900">{task.studentName}</span>
                            {task.studentClass && (
                              <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[11px] font-bold">
                                {task.studentClass}
                              </span>
                            )}
                            {task.completed ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">
                                <CheckCircle size={12} /> Görev Tamamlandı
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-black">
                                <Clock size={12} /> Öğrenci Bekleniyor
                              </span>
                            )}
                            {hasScore && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-800 text-[11px] font-black">
                                <Award size={12} /> {task.score} Puan
                              </span>
                            )}
                          </div>

                          <p className="text-sm font-semibold text-gray-800 whitespace-pre-wrap">{task.title}</p>

                          <div className="text-[11px] font-medium text-gray-400 flex flex-wrap items-center gap-3">
                            <span>Gönderen: {task.assignedByName || 'Öğretmen'}</span>
                            {task.createdAt && <span>Gönderilme: {formatDateTR(task.createdAt)}</span>}
                            {task.completed && task.completedAt && (
                              <span className="text-emerald-700 font-semibold">
                                Tamamlanma: {formatDateTR(task.completedAt)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Grading Controls (Visible when task is completed, or already graded) */}
                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {task.completed ? (
                            <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-emerald-200 shadow-2xs">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="Puan (0-100)"
                                value={draftScore}
                                onChange={(e) =>
                                  setScoreInputs((prev) => ({ ...prev, [task.id]: e.target.value }))
                                }
                                className="w-28 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-black text-gray-800 outline-none focus:border-blue-500"
                              />
                              <button
                                type="button"
                                onClick={() => handleGradeClubTask(selectedClub.id, task.id, draftScore)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer"
                              >
                                {hasScore ? 'Puanı Güncelle' : 'Puanla'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-gray-400 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200">
                              Tamamlandığında puanlanabilir
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteClubTask(selectedClub.id, task.id)}
                            className="text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 p-2 rounded-xl transition-all cursor-pointer"
                            title="Görevi Sil"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* BOTTOM SECTION 2: Yönetim Kurulu ve Üyeler */}
            <div className="pt-6 border-t border-gray-200">
              <h4 className="font-black text-gray-800 mb-6 flex justify-between items-center">
                <span>Yönetim Kurulu ve Üyeler</span>
                <span className="text-sm font-bold text-gray-500 bg-white border border-gray-200 px-3 py-1 rounded-lg">
                  {(selectedClub.members || []).length} Üye
                </span>
              </h4>
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {(selectedClub.members || []).length === 0 ? (
                  <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-gray-200">
                    <p className="text-gray-500 font-bold text-sm">Kulüpte / grupta henüz kayıtlı üye bulunmamaktadır.</p>
                  </div>
                ) : (
                  (selectedClub.members || []).map((m: any, idx: number) => {
                    const u = users.find((usr: any) => usr.id === m.userId);
                    if (!u) return null;
                    const isStu = u.role === 'student' || u.role === 'öğrenci';
                    return (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-4 rounded-2xl border border-gray-200 hover:border-blue-300 transition-all shadow-sm"
                      >
                        <div className="flex items-center gap-4 mb-3 sm:mb-0">
                          <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center font-black text-gray-600 text-lg">
                            {(u.name || u.username || '?').substring(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-gray-800 text-sm">{u.name || u.username}</p>
                            <p className="font-medium text-gray-400 text-xs mt-0.5">
                              {isStu ? `${u.classLevel || 'Sınıf Belirtilmemiş'} - Öğrenci` : 'Öğretmen'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                          <select
                            value={m.role}
                            onChange={(e) => handleRoleChange(m.userId, e.target.value)}
                            className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold px-3 py-1.5 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all cursor-pointer"
                          >
                            <option value="Üye">Standard Üye</option>
                            <option value="Danışman Öğretmen">Danışman Öğretmen</option>
                            <option value="Kulüp Başkanı">Kulüp Başkanı</option>
                            <option value="Başkan Yardımcısı">Başkan Yardımcısı</option>
                            <option value="Sekreter/Muhasip Üye">Sekreter/Muhasip Üye</option>
                          </select>
                          <button
                            onClick={() => handleRemoveMember(m.userId)}
                            className="text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 p-2 rounded-xl transition-all cursor-pointer"
                            title="Üyeyi Çıkar"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
