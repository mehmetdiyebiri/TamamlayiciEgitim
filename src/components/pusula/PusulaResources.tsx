import { addDoc, collection, doc, limit, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import React, { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  RotateCcw,
  Plus,
  Sparkles,
  Search,
  Layers,
  HelpCircle,
  Send,
  FileText,
  Paperclip,
  Users,
  User,
  Award,
  Upload,
  Link2,
  Check,
  X,
} from 'lucide-react';
import {
  BloomLevel,
  PusulaCustomAttachment,
  PusulaCustomNote,
  PusulaCustomTopicBundle,
  PusulaPracticeMcq,
  PusulaBloomQuestion,
  PusulaStudentProfile,
  PusulaStudyAssignment,
  PusulaTopicProgress,
} from '../../types/pusula';
import {
  buildMergedPusulaCurriculums,
  buildMergedPusulaResourcePool,
  type PusulaModuleSettings,
} from '../../utils/pusulaModuleSettingsService';
import {
  BLOOM_META,
  getTopicStudyPack,
  inferCurriculumCategoryFromClass,
  makeTopicContentKey,
} from '../../data/pusulaTopicContent';
import { isSameStudent } from '../../lib/utils';
import { ConfirmModal, ModalBackdrop } from '../ui/Modals';
import type { TopicWorkspaceTab } from './PusulaTopicWorkspace';

import { lazyWithRetry } from '../../utils/lazyWithRetry';

const PusulaTopicWorkspace = lazyWithRetry(() =>
  import('./PusulaTopicWorkspace').then((m) => ({ default: m.PusulaTopicWorkspace }))
);

interface PusulaResourcesProps {
  profile: PusulaStudentProfile;
  onUpdateProfile: (updated: Partial<PusulaStudentProfile>) => void;
  readOnly?: boolean;
  isStudent?: boolean;
  canStudentSelfTrack?: boolean;
  onStudentSaveTopicProgress?: (
    subject: string,
    topicName: string,
    updates: Partial<PusulaTopicProgress>
  ) => Promise<void>;
  selectedClass?: string | null;
  selectedStudent?: string | null;
  classes?: Record<string, string[]>;
  activeSchoolId?: string;
  currentUser?: any;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onBatchAssignStudyPlan?: (params: {
    targets: Array<{ className: string; studentName: string }>;
    subject: string;
    topicName: string;
    category: string;
    notes: string;
    targetCount?: number;
  }) => Promise<void>;
  pusulaModuleSettings?: Partial<PusulaModuleSettings> | null;
}

const EMPTY_CUSTOM_BUNDLE: PusulaCustomTopicBundle = {
  notes: [],
  attachments: [],
  customMcqs: [],
  customBlooms: [],
};

const MAX_INLINE_FILE_BYTES = 180 * 1024; // 180 KB safe limit for compact Firestore storage

const normalizeCls = (v?: string | null) =>
  String(v || '')
    .trim()
    .replace(/[\s_/-]/g, '')
    .toLocaleLowerCase('tr-TR');

export const PusulaResources: React.FC<PusulaResourcesProps> = ({
  profile,
  onUpdateProfile,
  readOnly = false,
  isStudent = false,
  canStudentSelfTrack = false,
  onStudentSaveTopicProgress,
  selectedClass,
  selectedStudent,
  classes = {},
  activeSchoolId = 'default',
  currentUser,
  showToast,
  onBatchAssignStudyPlan,
  pusulaModuleSettings,
}) => {
  const mergedCurriculums = useMemo(
    () => buildMergedPusulaCurriculums(pusulaModuleSettings?.curriculum),
    [pusulaModuleSettings?.curriculum]
  );
  const mergedResourcePool = useMemo(
    () => buildMergedPusulaResourcePool(pusulaModuleSettings?.curriculum),
    [pusulaModuleSettings?.curriculum]
  );
  const effectiveStudent = selectedStudent || profile.studentName || currentUser?.name || currentUser?.username || '';
  const effectiveClass = useMemo(() => {
    const direct = (selectedClass || profile.className || currentUser?.classLevel || '').trim();
    if (direct && direct !== 'Genel' && inferCurriculumCategoryFromClass(direct)) {
      return direct;
    }
    if (effectiveStudent) {
      for (const [clsKey, stuList] of Object.entries(classes || {})) {
        if (clsKey === 'Hafızlık Havuzu') continue;
        if ((stuList || []).some((s) => isSameStudent(s, effectiveStudent))) {
          return clsKey;
        }
      }
    }
    return direct;
  }, [selectedClass, profile.className, currentUser?.classLevel, effectiveStudent, classes]);

  const inferredGradeCategory = useMemo(
    () => inferCurriculumCategoryFromClass(effectiveClass),
    [effectiveClass]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => inferredGradeCategory || profile.currentCategory || 'LGS'
  );
  const [manualCategoryOverride, setManualCategoryOverride] = useState<boolean>(false);

  const availableCurriculums = mergedCurriculums[selectedCategory] || {};
  const subjectList = Object.keys(availableCurriculums);
  const [activeSubject, setActiveSubject] = useState<string>(subjectList[0] || 'Matematik');
  const [searchTerm, setSearchTerm] = useState('');
  const [showResourceModal, setShowResourceModal] = useState(false);

  // Expanded topic interactive workspace state
  const [expandedTopicName, setExpandedTopicName] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<TopicWorkspaceTab>('study');

  // New resource creation toolbar states
  const [resPrefix, setResPrefix] = useState<string>('');
  const [resLevel, setResLevel] = useState<string>('Özel');
  const [newResInput, setNewResInput] = useState<string>('');
  const [showLevelOptions, setShowLevelOptions] = useState<boolean>(false);
  const [deleteResourceTarget, setDeleteResourceTarget] = useState<string | null>(null);

  // Per-school custom teacher notes/files/questions map (topicKey -> bundle)
  const customStorageKey = `pusula_custom_contents_${activeSchoolId || 'default'}`;
  const [customContentMap, setCustomContentMap] = useState<Record<string, PusulaCustomTopicBundle>>(
    () => {
      try {
        const raw = localStorage.getItem(customStorageKey);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }
  );

  // Dispatched study assignments list
  const assignStorageKey = `pusula_study_assignments_${activeSchoolId || 'default'}`;
  const [studyAssignments, setStudyAssignments] = useState<PusulaStudyAssignment[]>(() => {
    try {
      const raw = localStorage.getItem(assignStorageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Send Homework / Study Assignment Modal state
  const [sendModalTopic, setSendModalTopic] = useState<string | null>(null);
  const [sendTargetType, setSendTargetType] = useState<'student' | 'class'>('student');
  const [sendTargetClass, setSendTargetClass] = useState<string>(effectiveClass);
  const [sendIncludeStudy, setSendIncludeStudy] = useState<boolean>(true);
  const [sendIncludeQuestions, setSendIncludeQuestions] = useState<boolean>(true);
  const [sendPublishToHomework, setSendPublishToHomework] = useState<boolean>(true);
  const [sendDueDate, setSendDueDate] = useState<string>('');
  const [sendTeacherNote, setSendTeacherNote] = useState<string>('');
  const [isSendingAssignment, setIsSendingAssignment] = useState<boolean>(false);

  // Upload Custom Content / Question Modal state
  const [uploadModalTopic, setUploadModalTopic] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<'note' | 'file' | 'question'>('note');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [fileTitle, setFileTitle] = useState('');
  const [fileExternalUrl, setFileExternalUrl] = useState('');
  const [pickedFile, setPickedFile] = useState<{
    name: string;
    type: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [fileError, setFileError] = useState<string>('');
  const [questionKind, setQuestionKind] = useState<'mcq' | 'bloom'>('mcq');
  const [qText, setQText] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState<number>(0);
  const [qExplanation, setQExplanation] = useState('');
  const [qBloomLevel, setQBloomLevel] = useState<BloomLevel>('kavrama');
  const [qRubricHint, setQRubricHint] = useState('');
  const [isSavingCustom, setIsSavingCustom] = useState<boolean>(false);

  // 1. AUTO-SYNC CURRICULUM CATEGORY WHEN TOP-BAR CLASS OR STUDENT CHANGES
  useEffect(() => {
    const inferred = inferCurriculumCategoryFromClass(effectiveClass);
    if (inferred && mergedCurriculums[inferred]) {
      setSelectedCategory(inferred);
      setManualCategoryOverride(false);
      const subs = Object.keys(mergedCurriculums[inferred] || {});
      setActiveSubject((prev) => (subs.includes(prev) ? prev : subs[0] || ''));
      setExpandedTopicName(null);
    } else if (profile.currentCategory && mergedCurriculums[profile.currentCategory]) {
      setSelectedCategory(profile.currentCategory);
      setManualCategoryOverride(false);
    }
  }, [effectiveClass, effectiveStudent, mergedCurriculums]);

  // Keep activeSubject valid whenever selectedCategory changes
  useEffect(() => {
    const subs = Object.keys(mergedCurriculums[selectedCategory] || {});
    if (subs.length > 0 && !subs.includes(activeSubject)) {
      setActiveSubject(subs[0]);
    }
  }, [selectedCategory, activeSubject, mergedCurriculums]);

  // Sync sendTargetClass with active class
  useEffect(() => {
    if (effectiveClass) {
      setSendTargetClass(effectiveClass);
    }
  }, [effectiveClass]);

  // Real-time Firestore listener for school's custom topic contents
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;

    (async () => {
      try {
        if (!active) return;
        const docRef = doc(db, 'pusula_custom_contents', activeSchoolId || 'default');
        unsub = onSnapshot(
          docRef,
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              const topics = (snap.data()?.topics || {}) as Record<string, PusulaCustomTopicBundle>;
              setCustomContentMap(topics);
              try {
                localStorage.setItem(customStorageKey, JSON.stringify(topics));
              } catch {
                // ignore quota errors
              }
            }
          },
          (err) => {
            console.warn('Pusula custom contents listener note:', err);
          }
        );
      } catch (err) {
        console.warn('Pusula custom contents init error:', err);
      }
    })();

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [activeSchoolId, customStorageKey]);

  // Real-time Firestore listener for school's dispatched study assignments
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;

    (async () => {
      try {
        if (!active) return;
        const qRef = query(
          collection(db, 'pusula_study_assignments'),
          where('schoolId', '==', activeSchoolId || 'default'),
          limit(200)
        );
        unsub = onSnapshot(
          qRef,
          (snap) => {
            if (!active) return;
            const list: PusulaStudyAssignment[] = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<PusulaStudyAssignment, 'id'>) }))
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setStudyAssignments(list);
            try {
              localStorage.setItem(assignStorageKey, JSON.stringify(list));
            } catch {
              // ignore quota errors
            }
          },
          (err) => {
            console.warn('Pusula study assignments listener note:', err);
          }
        );
      } catch (err) {
        console.warn('Pusula study assignments init error:', err);
      }
    })();

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [activeSchoolId, assignStorageKey]);

  const availableClassNames = useMemo(() => {
    return Object.keys(classes || {})
      .filter((k) => k && k !== 'Hafızlık Havuzu')
      .sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
  }, [classes]);

  // Persist custom topic content bundle to Firestore
  const saveCustomContentMap = useCallback(
    async (nextMap: Record<string, PusulaCustomTopicBundle>) => {
      setCustomContentMap(nextMap);
      try {
        localStorage.setItem(customStorageKey, JSON.stringify(nextMap));
      } catch {
        // ignore quota errors
      }
      try {
        await setDoc(
          doc(db, 'pusula_custom_contents', activeSchoolId || 'default'),
          {
            schoolId: activeSchoolId || 'default',
            topics: nextMap,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err: any) {
        console.error('Pusula custom content save error:', err);
        const rawMsg = String(err?.message || err?.code || '');
        const isQuota = rawMsg.toLowerCase().includes('quota') || err?.code === 'resource-exhausted';
        if (showToast) {
          showToast(
            isQuota
              ? 'Firestore günlük kotası dolduğu için içerik buluta kaydedilemedi.'
              : 'İçerik bulut veritabanına kaydedilirken hata oluştu.',
            'error'
          );
        }
      }
    },
    [activeSchoolId, customStorageKey, showToast]
  );

  // Current subject topics
  const currentSubjectData = availableCurriculums[activeSubject] || { resources: [], topics: [] };
  const currentTopics = currentSubjectData.topics || [];

  // Active assigned resources for this subject
  const defaultSubjectResources = currentSubjectData.resources || [];
  const assignedResources: string[] = profile.subjectResources?.[activeSubject] || defaultSubjectResources;

  // Filter topics
  const filteredTopics = currentTopics.filter(
    (t) =>
      t.name.toLocaleLowerCase('tr-TR').includes(searchTerm.toLocaleLowerCase('tr-TR')) ||
      (t.group && t.group.toLocaleLowerCase('tr-TR').includes(searchTerm.toLocaleLowerCase('tr-TR')))
  );

  // Assignments relevant to the currently viewed student / class
  const relevantAssignments = useMemo(() => {
    return studyAssignments.filter((a) => {
      if (a.targetType === 'student') {
        if (!effectiveStudent) return false;
        const nameMatch = isSameStudent(a.targetStudent || '', effectiveStudent);
        const clsMatch = !a.targetClass || !effectiveClass || normalizeCls(a.targetClass) === normalizeCls(effectiveClass);
        return nameMatch && clsMatch;
      }
      if (a.targetType === 'class') {
        if (!effectiveClass) return false;
        return normalizeCls(a.targetClass) === normalizeCls(effectiveClass);
      }
      return false;
    });
  }, [studyAssignments, effectiveStudent, effectiveClass]);

  const getAssignmentForTopic = useCallback(
    (topicName: string): PusulaStudyAssignment | undefined => {
      return relevantAssignments.find(
        (a) =>
          a.subject === activeSubject &&
          a.topicName === topicName &&
          (!a.category || a.category === selectedCategory)
      );
    },
    [relevantAssignments, activeSubject, selectedCategory]
  );

  // Get progress for a topic
  const getTopicProgress = (topicName: string): PusulaTopicProgress => {
    return (
      profile.curriculumProgress?.[activeSubject]?.[topicName] || {
        seen: false,
        status: 'unstarted',
        solvedQuestions: 0,
        targetQuestions: 150,
        resources: [],
        resourceStatus: {},
      }
    );
  };

  // Update progress for a topic
  const setTopicProgress = (topicName: string, updates: Partial<PusulaTopicProgress>) => {
    const existing = getTopicProgress(topicName);
    const updatedSub = {
      ...(profile.curriculumProgress?.[activeSubject] || {}),
      [topicName]: { ...existing, ...updates },
    };
    const updatedProgress = {
      ...(profile.curriculumProgress || {}),
      [activeSubject]: updatedSub,
    };
    onUpdateProfile({ curriculumProgress: updatedProgress });
  };

  // Update status of an assigned resource on a specific topic
  const setTopicResourceStatus = (
    topicName: string,
    resName: string,
    status: 'done' | 'half' | 'planned' | 'none'
  ) => {
    const currentProg = getTopicProgress(topicName);
    const currentStatuses = currentProg.resourceStatus || {};
    const updatedStatuses = {
      ...currentStatuses,
      [resName]: status,
    };
    setTopicProgress(topicName, {
      resourceStatus: updatedStatuses,
    });
  };

  // Handle adding a new resource to this subject
  const handleAddResource = () => {
    const trimmed = newResInput.trim();
    if (!trimmed) return;
    const fullName = resPrefix ? `${resPrefix} - ${trimmed}` : trimmed;
    if (assignedResources.includes(fullName)) {
      return;
    }
    const updated = [...assignedResources, fullName];
    onUpdateProfile({
      subjectResources: {
        ...(profile.subjectResources || {}),
        [activeSubject]: updated,
      },
    });
    setNewResInput('');
    setShowLevelOptions(false);
  };

  const handleDeleteResource = (resourceName: string) => {
    setDeleteResourceTarget(resourceName);
  };

  const confirmDeleteResource = () => {
    if (!deleteResourceTarget) return;
    const updated = assignedResources.filter((r) => r !== deleteResourceTarget);
    onUpdateProfile({
      subjectResources: {
        ...(profile.subjectResources || {}),
        [activeSubject]: updated,
      },
    });
    setDeleteResourceTarget(null);
  };

  const openTopicWorkspace = (topicName: string, tab: TopicWorkspaceTab) => {
    if (expandedTopicName === topicName && workspaceTab === tab) {
      setExpandedTopicName(null);
    } else {
      setExpandedTopicName(topicName);
      setWorkspaceTab(tab);
    }
  };

  // Open Send Assignment Modal
  const handleOpenSendModal = (topicName: string, preferredTab?: TopicWorkspaceTab) => {
    setSendModalTopic(topicName);
    setSendTargetType(effectiveStudent ? 'student' : 'class');
    setSendTargetClass(effectiveClass || availableClassNames[0] || '');
    if (preferredTab === 'study') {
      setSendIncludeStudy(true);
      setSendIncludeQuestions(true);
    } else if (preferredTab === 'questions') {
      setSendIncludeStudy(false);
      setSendIncludeQuestions(true);
    } else {
      setSendIncludeStudy(true);
      setSendIncludeQuestions(true);
    }
    setSendPublishToHomework(true);
    setSendDueDate('');
    setSendTeacherNote('');
  };

  // Dispatch Assignment to Student or Whole Class
  const handleConfirmSendAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendModalTopic) return;
    if (!sendIncludeStudy && !sendIncludeQuestions) {
      if (showToast) showToast('En az bir içerik türü (Konu Çalışma veya Sorularla Çalışma) seçin.', 'error');
      return;
    }
    if (sendTargetType === 'student' && !effectiveStudent) {
      if (showToast) showToast('Önce bir öğrenci seçin veya Tüm Sınıf seçeneğini kullanın.', 'error');
      return;
    }
    if (sendTargetType === 'class' && !sendTargetClass) {
      if (showToast) showToast('Lütfen hedef sınıfı seçin.', 'error');
      return;
    }

    setIsSendingAssignment(true);
    try {
      const topicName = sendModalTopic;
      const teacherName = currentUser?.name || currentUser?.username || 'Öğretmen';
      const nowIso = new Date().toISOString();
      const targetClassResolved = sendTargetType === 'class' ? sendTargetClass : effectiveClass;

      const contentParts: string[] = [];
      if (sendIncludeStudy) contentParts.push('Konu Çalışma');
      if (sendIncludeQuestions) contentParts.push('Sorularla Çalışma');

      const studyPack = getTopicStudyPack(selectedCategory, activeSubject, topicName);
      const tKey = makeTopicContentKey(selectedCategory, activeSubject, topicName);
      const customBundle = customContentMap[tKey] || EMPTY_CUSTOM_BUNDLE;
      const allMcqs = [...studyPack.mcqTest, ...(customBundle.customMcqs || [])];
      const allBlooms = [...studyPack.bloomQuestions, ...(customBundle.customBlooms || [])];

      const assignmentPayload: Omit<PusulaStudyAssignment, 'id'> = {
        schoolId: activeSchoolId || 'default',
        category: selectedCategory,
        subject: activeSubject,
        topicName,
        targetType: sendTargetType,
        targetClass: targetClassResolved,
        ...(sendTargetType === 'student' ? { targetStudent: effectiveStudent } : {}),
        includeStudy: sendIncludeStudy,
        includeQuestions: sendIncludeQuestions,
        ...(sendDueDate ? { dueDate: sendDueDate } : {}),
        ...(sendTeacherNote.trim() ? { teacherNote: sendTeacherNote.trim() } : {}),
        createdBy: teacherName,
        createdAt: nowIso,
      };


      // 1. Persist to pusula_study_assignments
      const createdRef = await addDoc(collection(db, 'pusula_study_assignments'), assignmentPayload);
      const localRecord: PusulaStudyAssignment = { id: createdRef.id, ...assignmentPayload };
      setStudyAssignments((prev) => [localRecord, ...prev.filter((x) => x.id !== createdRef.id)]);

      // 2. Add to target student(s)' Pusula weeklyPlan & mark topic in_progress
      const targets: Array<{ className: string; studentName: string }> =
        sendTargetType === 'class'
          ? (classes[sendTargetClass] || []).map((stu) => ({
              className: sendTargetClass,
              studentName: stu,
            }))
          : [{ className: effectiveClass || 'Genel', studentName: effectiveStudent }];

      const planNote = [
        `[${contentParts.join(' + ')}]`,
        sendDueDate ? `Son Tarih: ${sendDueDate}` : '',
        sendTeacherNote.trim(),
      ]
        .filter(Boolean)
        .join(' · ');

      if (onBatchAssignStudyPlan && targets.length > 0) {
        await onBatchAssignStudyPlan({
          targets,
          subject: activeSubject,
          topicName,
          category: selectedCategory,
          notes: planNote,
          targetCount: sendIncludeQuestions ? allMcqs.length + allBlooms.length : undefined,
        });
      }

      // 3. Optionally publish interactive MCQ test to school's Homework system (Ödevler)
      if (sendIncludeQuestions && sendPublishToHomework && allMcqs.length > 0) {
        const hwColName = activeSchoolId === 'default' ? 'assignments' : `assignments_${activeSchoolId}`;
        const formattedQuestions = allMcqs.map((q) => ({
          question: q.question,
          a: q.options[0],
          b: q.options[1],
          c: q.options[2],
          d: q.options[3],
          answer: q.options[q.correctIndex] || q.options[0],
        }));

        await addDoc(collection(db, hwColName), {
          title: `[Pusula] ${activeSubject} - ${topicName} (${contentParts.join(' & ')})`,
          classes: targetClassResolved ? [targetClassResolved] : [],
          targetType: sendTargetType,
          ...(sendTargetType === 'student' ? { targetStudent: effectiveStudent } : {}),
          dueDate: sendDueDate || '',
          fileName: `Pusula_${activeSubject}_${topicName}`,
          type: 'coktanSecmeli',
          sourceModule: 'pusula',
          questions: formattedQuestions,
          createdAt: nowIso,
          createdBy: currentUser?.username || teacherName,
        });
      }

      const recipientLabel =
        sendTargetType === 'class'
          ? `${sendTargetClass} sınıfındaki ${targets.length} öğrenciye`
          : `${effectiveStudent} öğrencisine`;
      if (showToast) {
        showToast(
          `"${topicName}" (${contentParts.join(' + ')}) ${recipientLabel} ödev/çalışma olarak gönderildi.`,
          'success'
        );
      }
      setSendModalTopic(null);
    } catch (err: any) {
      console.error('Pusula study assignment error:', err);
      if (showToast) {
        showToast('Çalışma gönderilirken bir hata oluştu. Lütfen tekrar deneyin.', 'error');
      }
    } finally {
      setIsSendingAssignment(false);
    }
  };

  // Open Upload Custom Content / Question Modal
  const handleOpenUploadModal = (topicName: string, defaultMode: 'note' | 'file' | 'question') => {
    setUploadModalTopic(topicName);
    setUploadMode(defaultMode);
    setNoteTitle('');
    setNoteBody('');
    setFileTitle('');
    setFileExternalUrl('');
    setPickedFile(null);
    setFileError('');
    setQuestionKind('mcq');
    setQText('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQCorrectIdx(0);
    setQExplanation('');
    setQBloomLevel('kavrama');
    setQRubricHint('');
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) {
      setPickedFile(null);
      return;
    }
    if (file.size > MAX_INLINE_FILE_BYTES) {
      setFileError(
        `Dosya boyutu ${(file.size / 1024).toFixed(0)} KB. Doğrudan yükleme limiti 180 KB’tır; daha büyük PDF/sunular için aşağıdaki bağlantı (Drive/EBA URL) alanını kullanabilirsiniz.`
      );
      setPickedFile(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setPickedFile({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl,
      });
      if (!fileTitle.trim()) {
        setFileTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustomContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadModalTopic) return;
    const tKey = makeTopicContentKey(selectedCategory, activeSubject, uploadModalTopic);
    const currentBundle: PusulaCustomTopicBundle = customContentMap[tKey] || {
      notes: [],
      attachments: [],
      customMcqs: [],
      customBlooms: [],
    };
    const teacherName = currentUser?.name || currentUser?.username || 'Öğretmen';
    const nowIso = new Date().toISOString();

    let nextBundle: PusulaCustomTopicBundle = { ...currentBundle };

    if (uploadMode === 'note') {
      if (!noteTitle.trim() || !noteBody.trim()) {
        if (showToast) showToast('Lütfen not başlığı ve içeriğini doldurun.', 'error');
        return;
      }
      const newNote: PusulaCustomNote = {
        id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: noteTitle.trim(),
        content: noteBody.trim(),
        createdBy: teacherName,
        createdAt: nowIso,
      };
      nextBundle = { ...currentBundle, notes: [newNote, ...(currentBundle.notes || [])] };
    } else if (uploadMode === 'file') {
      const cleanUrl = fileExternalUrl.trim();
      if (!fileTitle.trim()) {
        if (showToast) showToast('Lütfen dosya veya kaynak başlığı girin.', 'error');
        return;
      }
      if (!pickedFile && !cleanUrl) {
        if (showToast) showToast('Lütfen bilgisayarınızdan bir dosya seçin veya bağlantı adresi girin.', 'error');
        return;
      }
      if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
        if (showToast) showToast('Bağlantı adresi https:// veya http:// ile başlamalıdır.', 'error');
        return;
      }
      const newAtt: PusulaCustomAttachment = {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: fileTitle.trim(),
        ...(pickedFile
          ? {
              fileName: pickedFile.name,
              mimeType: pickedFile.type,
              fileSize: pickedFile.size,
              dataUrl: pickedFile.dataUrl,
            }
          : {}),
        ...(cleanUrl ? { externalUrl: cleanUrl } : {}),
        createdBy: teacherName,
        createdAt: nowIso,
      };
      nextBundle = {
        ...currentBundle,
        attachments: [newAtt, ...(currentBundle.attachments || [])],
      };
    } else if (uploadMode === 'question') {
      if (!qText.trim() || !qExplanation.trim()) {
        if (showToast) showToast('Lütfen soru metnini ve çözüm açıklamasını girin.', 'error');
        return;
      }
      if (questionKind === 'mcq') {
        if (!qOptA.trim() || !qOptB.trim() || !qOptC.trim() || !qOptD.trim()) {
          if (showToast) showToast('Lütfen A, B, C ve D şıklarının tamamını doldurun.', 'error');
          return;
        }
        const newMcq: PusulaPracticeMcq = {
          id: `cmcq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          question: qText.trim(),
          options: [qOptA.trim(), qOptB.trim(), qOptC.trim(), qOptD.trim()],
          correctIndex: qCorrectIdx,
          explanation: qExplanation.trim(),
          isCustom: true,
          createdBy: teacherName,
        };
        nextBundle = {
          ...currentBundle,
          customMcqs: [...(currentBundle.customMcqs || []), newMcq],
        };
      } else {
        const newBloom: PusulaBloomQuestion = {
          id: `cbl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          level: qBloomLevel,
          question: qText.trim(),
          solution: qExplanation.trim(),
          ...(qRubricHint.trim() ? { rubricHint: qRubricHint.trim() } : {}),
          isCustom: true,
          createdBy: teacherName,
        };
        nextBundle = {
          ...currentBundle,
          customBlooms: [...(currentBundle.customBlooms || []), newBloom],
        };
      }
    }

    setIsSavingCustom(true);
    try {
      await saveCustomContentMap({
        ...customContentMap,
        [tKey]: nextBundle,
      });
      setExpandedTopicName(uploadModalTopic);
      setWorkspaceTab(uploadMode === 'question' ? 'questions' : 'study');
      setUploadModalTopic(null);
      if (showToast) {
        showToast('Özel içerik konuya başarıyla eklendi.', 'success');
      }
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleDeleteCustomItem = async (
    topicName: string,
    kind: 'note' | 'attachment' | 'mcq' | 'bloom',
    itemId: string
  ) => {
    const tKey = makeTopicContentKey(selectedCategory, activeSubject, topicName);
    const currentBundle = customContentMap[tKey];
    if (!currentBundle) return;

    const nextBundle: PusulaCustomTopicBundle = {
      notes:
        kind === 'note'
          ? (currentBundle.notes || []).filter((x) => x.id !== itemId)
          : currentBundle.notes || [],
      attachments:
        kind === 'attachment'
          ? (currentBundle.attachments || []).filter((x) => x.id !== itemId)
          : currentBundle.attachments || [],
      customMcqs:
        kind === 'mcq'
          ? (currentBundle.customMcqs || []).filter((x) => x.id !== itemId)
          : currentBundle.customMcqs || [],
      customBlooms:
        kind === 'bloom'
          ? (currentBundle.customBlooms || []).filter((x) => x.id !== itemId)
          : currentBundle.customBlooms || [],
    };

    await saveCustomContentMap({
      ...customContentMap,
      [tKey]: nextBundle,
    });
    if (showToast) showToast('Özel içerik kaldırıldı.', 'info');
  };

  // Student self-completion toggle (persisted directly to Firestore -> instant sync to teacher)
  const handleStudentToggleTopicComplete = async (topicName: string) => {
    if (!canStudentSelfTrack || !onStudentSaveTopicProgress) return;
    const currentProg = getTopicProgress(topicName);
    const markingComplete = currentProg.status !== 'completed';
    await onStudentSaveTopicProgress(activeSubject, topicName, {
      status: markingComplete ? 'completed' : 'in_progress',
      seen: true,
      studentCompletedAt: markingComplete ? new Date().toISOString() : undefined,
    });
    if (showToast) {
      showToast(
        markingComplete
          ? `"${topicName}" tamamlandı olarak işaretlendi ve öğretmeninize iletildi.`
          : `"${topicName}" tekrar çalışılıyor durumuna alındı.`,
        markingComplete ? 'success' : 'info'
      );
    }
  };

  // Student test result persistence (persisted directly to Firestore -> instant sync to teacher)
  const handleStudentSaveTestResult = async (
    topicName: string,
    correct: number,
    total: number,
    addQuestionsToCounter: boolean
  ) => {
    if (!canStudentSelfTrack || !onStudentSaveTopicProgress) return;
    const currentProg = getTopicProgress(topicName);
    await onStudentSaveTopicProgress(activeSubject, topicName, {
      seen: true,
      status: currentProg.status === 'unstarted' ? 'in_progress' : currentProg.status,
      solvedQuestions: addQuestionsToCounter
        ? (currentProg.solvedQuestions || 0) + total
        : currentProg.solvedQuestions || 0,
      lastTestCorrect: correct,
      lastTestTotal: total,
      lastTestAt: new Date().toISOString(),
    });
    if (showToast) {
      showToast(`Test sonucunuz (${correct}/${total} Doğru) kaydedildi.`, 'success');
    }
  };

  // Subject completion stats
  let subjectCompletedCount = 0;
  currentTopics.forEach((t) => {
    if (profile.curriculumProgress?.[activeSubject]?.[t.name]?.status === 'completed') {
      subjectCompletedCount++;
    }
  });
  const subjectPercent =
    currentTopics.length > 0 ? Math.round((subjectCompletedCount / currentTopics.length) * 100) : 0;

  // Resource pool for current subject
  const poolCategory =
    selectedCategory.includes('LGS') ||
    ['5. Sınıf', '6. Sınıf', '7. Sınıf', '8. Sınıf'].includes(selectedCategory)
      ? 'Ortaokul'
      : selectedCategory.includes('KPSS')
      ? 'KPSS'
      : selectedCategory.includes('AGS')
      ? 'AGS'
      : 'Lise';

  const poolForSubject = mergedResourcePool[poolCategory]?.[activeSubject] || {};

  return (
    <div className="space-y-6">
      {/* Category & Header Bar */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <BookOpen size={22} className="text-purple-600" />
            {readOnly ? 'Müfredat Konuları & Kaynak İlerleme Durumum' : 'Konu & Kaynak Takip Sistemi'}
          </h2>
          <p className="text-xs font-semibold text-gray-400">
            {readOnly
              ? 'Konu özetlerini inceleyin, çözümlü test ve basamaklı sorularla çalışın, kaynak ilerlemenizi takip edin.'
              : 'Konu çalışma notlarını ve basamaklı soruları inceleyin, öğrenciye/sınıfa ödev gönderin ve kaynak kitapları yönetin.'}
          </p>
        </div>

        {/* Category selector + auto-sync badge */}
        <div className="flex items-center gap-2 flex-wrap">
          {inferredGradeCategory && !manualCategoryOverride && selectedCategory === inferredGradeCategory && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-50 border border-purple-200/80 text-[11px] font-bold text-purple-800">
              <Check size={12} className="text-purple-600" />
              <span>{effectiveClass} → {selectedCategory}</span>
            </span>
          )}
          {inferredGradeCategory && manualCategoryOverride && selectedCategory !== inferredGradeCategory && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(inferredGradeCategory);
                setManualCategoryOverride(false);
                const newSubs = Object.keys(mergedCurriculums[inferredGradeCategory] || {});
                setActiveSubject((prev) => (newSubs.includes(prev) ? prev : newSubs[0] || ''));
                setExpandedTopicName(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-bold text-amber-800 transition-colors cursor-pointer"
              title="Öğrencinin kendi sınıf müfredatına dön"
            >
              <RotateCcw size={11} />
              <span>{inferredGradeCategory} Müfredatına Dön</span>
            </button>
          )}

          <span className="text-xs font-bold text-gray-500">Müfredat:</span>
          <select
            value={selectedCategory}
            onChange={(e) => {
              const nextCat = e.target.value;
              setSelectedCategory(nextCat);
              setManualCategoryOverride(Boolean(inferredGradeCategory && nextCat !== inferredGradeCategory));
              const newSubs = Object.keys(mergedCurriculums[nextCat] || {});
              setActiveSubject((prev) => (newSubs.includes(prev) ? prev : newSubs[0] || ''));
              setExpandedTopicName(null);
              if (!readOnly) {
                onUpdateProfile({ currentCategory: nextCat as any });
              }
            }}
            className="bg-gray-50 border border-gray-200 py-2 px-3.5 rounded-xl text-xs font-bold text-gray-800 outline-none focus:ring-4 focus:ring-purple-500/10 cursor-pointer shadow-sm"
          >
            {Object.keys(mergedCurriculums).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {!readOnly && (
            <button
              onClick={() => setShowResourceModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 text-purple-800 font-bold text-xs hover:bg-purple-100 transition-colors shadow-sm cursor-pointer"
            >
              <Sparkles size={14} className="text-purple-600" />
              Kaynak Öneri Havuzu
            </button>
          )}
        </div>
      </div>

      {/* Dispatched Assignments Quick Strip (especially helpful for Students and Teachers verifying sent tasks) */}
      {relevantAssignments.length > 0 && (
        <div className="bg-purple-50/60 p-4 rounded-2xl border border-purple-200/70 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-black text-purple-900">
              <Award size={15} className="text-purple-600" />
              <span>
                {readOnly
                  ? `Öğretmeninizin Gönderdiği Konu Çalışmaları (${relevantAssignments.length})`
                  : `${effectiveStudent || effectiveClass} İçin Gönderilen Çalışmalar (${relevantAssignments.length})`}
              </span>
            </div>
            <span className="text-[11px] font-medium text-purple-700/80">
              Kartlara tıklayarak doğrudan ilgili konunun çalışma alanına geçebilirsiniz.
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {relevantAssignments.slice(0, 8).map((asgn) => (
              <button
                key={asgn.id}
                type="button"
                onClick={() => {
                  if (asgn.category && mergedCurriculums[asgn.category]) {
                    setSelectedCategory(asgn.category);
                  }
                  setActiveSubject(asgn.subject);
                  setExpandedTopicName(asgn.topicName);
                  setWorkspaceTab(asgn.includeStudy ? 'study' : 'questions');
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-purple-100/60 border border-purple-200 text-left transition-colors shrink-0 max-w-[260px] cursor-pointer shadow-2xs"
              >
                <div className="text-[10px] font-black text-purple-700 uppercase tracking-wide flex items-center gap-1.5">
                  <span>{asgn.subject}</span>
                  <span>·</span>
                  <span>
                    {asgn.includeStudy && asgn.includeQuestions
                      ? 'Konu + Sorular'
                      : asgn.includeStudy
                      ? 'Konu Çalışma'
                      : 'Sorularla Çalışma'}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900 truncate mt-0.5">{asgn.topicName}</div>
                {asgn.dueDate && (
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                    Son Tarih: {asgn.dueDate}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subject Tabs */}
      <div className="bg-white p-2.5 rounded-2xl border border-gray-100 shadow-sm overflow-x-auto scrollbar-hide flex gap-2">
        {subjectList.map((sub) => {
          let countDone = 0;
          const topics = availableCurriculums[sub]?.topics || [];
          topics.forEach((t) => {
            if (profile.curriculumProgress?.[sub]?.[t.name]?.status === 'completed') countDone++;
          });
          const pct = topics.length > 0 ? Math.round((countDone / topics.length) * 100) : 0;

          return (
            <button
              key={sub}
              onClick={() => {
                setActiveSubject(sub);
                setExpandedTopicName(null);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                activeSubject === sub
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'bg-gray-50 hover:bg-gray-100 text-gray-600'
              }`}
            >
              <span>{sub}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-black tabular-nums ${
                  activeSubject === sub ? 'bg-purple-800 text-purple-100' : 'bg-gray-200 text-gray-600'
                }`}
              >
                %{pct}
              </span>
            </button>
          );
        })}
      </div>

      {/* Kaynaklar Paneli */}
      {!readOnly ? (
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse"></span>
              <h3 className="text-sm font-black text-gray-900 flex items-center gap-1.5">
                <Plus size={16} className="text-purple-600" />
                <span>{activeSubject} İçin Yeni Kaynak Ekle</span>
              </h3>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap flex-1 lg:max-w-3xl">
              <select
                value={resPrefix}
                onChange={(e) => setResPrefix(e.target.value)}
                className="bg-gray-50 border border-gray-200 py-2 px-3 rounded-xl text-xs font-bold text-gray-700 outline-none focus:ring-2 focus:ring-purple-500/20 shrink-0 cursor-pointer shadow-2xs"
              >
                <option value="">Sınav Türü...</option>
                <option value="TYT">TYT</option>
                <option value="AYT">AYT</option>
                <option value="TYT-AYT">TYT-AYT</option>
                <option value="LGS">LGS</option>
                <option value="KPSS">KPSS</option>
                <option value="AGS">AGS</option>
              </select>

              <div className="relative shrink-0">
                <select
                  value={resLevel}
                  onChange={(e) => {
                    const val = e.target.value;
                    setResLevel(val);
                    if (val === 'Kolay' || val === 'Orta' || val === 'Zor') {
                      setShowLevelOptions(true);
                    } else {
                      setShowLevelOptions(false);
                    }
                  }}
                  className="bg-gray-50 border border-gray-200 py-2 px-3 rounded-xl text-xs font-bold text-gray-700 outline-none focus:ring-2 focus:ring-purple-500/20 cursor-pointer shadow-2xs"
                >
                  <option value="Özel">Seviye Önerisi...</option>
                  <option value="Kolay">🟢 Kolay Seviye</option>
                  <option value="Orta">🟡 Orta Seviye</option>
                  <option value="Zor">🔴 Zor Seviye</option>
                  <option value="Özel">✍️ Manuel Giriş</option>
                </select>
              </div>

              <div className="relative flex-1 min-w-[200px]">
                <input
                  type="text"
                  value={newResInput}
                  onChange={(e) => setNewResInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddResource();
                    }
                  }}
                  placeholder="Kaynak kitap yazın (Örn: 3D Soru Bankası, Limit...)"
                  className="w-full bg-gray-50 border border-gray-200 py-2 px-3.5 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all shadow-2xs"
                />

                {showLevelOptions && (resLevel === 'Kolay' || resLevel === 'Orta' || resLevel === 'Zor') && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-xl shadow-xl p-2 space-y-1 animate-in fade-in duration-150 max-h-48 overflow-y-auto">
                    <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold text-gray-400 border-b border-gray-100">
                      <span>
                        {resLevel} Seviye Önerileri ({activeSubject}):
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowLevelOptions(false)}
                        className="text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    {(poolForSubject[resLevel as 'Kolay' | 'Orta' | 'Zor'] || []).length === 0 ? (
                      <div className="p-2 text-xs text-gray-400 italic">
                        Bu seviyede öneri listelenmedi, lütfen adını yazın.
                      </div>
                    ) : (
                      (poolForSubject[resLevel as 'Kolay' | 'Orta' | 'Zor'] || []).map((bk) => (
                        <button
                          key={bk}
                          type="button"
                          onClick={() => {
                            setNewResInput(bk);
                            setShowLevelOptions(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold text-gray-700 hover:bg-purple-50 hover:text-purple-800 transition-colors flex items-center justify-between group cursor-pointer"
                        >
                          <span>{bk}</span>
                          <span className="text-[10px] text-purple-600 opacity-0 group-hover:opacity-100">Seç</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddResource}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm hover:shadow shrink-0 cursor-pointer"
              >
                <Plus size={15} />
                <span>Ekle</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-slate-50/80 rounded-2xl border border-dashed border-slate-300 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-slate-700">
                <Layers size={15} className="text-purple-600" />
                <span>Bu Dersteki Kaynakları Yönet ({assignedResources.length})</span>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                Tanımladığınız her kaynak aşağıdaki konularda ayrı buton olarak takip edilir.
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap min-h-[32px]">
              {assignedResources.length === 0 ? (
                <span className="text-xs text-gray-400 italic">
                  Bu derse henüz kaynak eklenmemiş. Yukarıdaki alandan sınav türü ve kaynak adı girerek ekleyebilirsiniz.
                </span>
              ) : (
                assignedResources.map((res) => (
                  <span
                    key={res}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-xs font-bold text-purple-900 shadow-2xs group hover:border-purple-400 transition-all"
                  >
                    <span>{res}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteResource(res)}
                      className="text-gray-400 hover:text-rose-600 transition-colors cursor-pointer p-0.5"
                      title="Kaynağı bu dersten kaldır"
                    >
                      ✕
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        assignedResources.length > 0 && (
          <div className="p-4 bg-purple-50/60 rounded-2xl border border-purple-100 flex items-center gap-2 flex-wrap shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-black text-purple-900 mr-2">
              <Layers size={15} className="text-purple-600" />
              <span>
                {activeSubject} Dersinde Takip Edilen Kaynak Kitaplar ({assignedResources.length}):
              </span>
            </div>
            {assignedResources.map((res) => (
              <span
                key={res}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-xs font-bold text-purple-900 shadow-2xs"
              >
                <span>📖 {res}</span>
              </span>
            ))}
          </div>
        )
      )}

      {/* Progress & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-black text-sm tabular-nums">
            %{subjectPercent}
          </div>
          <div>
            <h4 className="font-bold text-sm text-gray-900">
              {selectedCategory} · {activeSubject} Konuları İlerlemesi
            </h4>
            <p className="text-xs text-gray-400 font-semibold tabular-nums">
              {subjectCompletedCount} / {currentTopics.length} konu tamamlandı
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3.5 top-3 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Konu ara..."
            className="w-full bg-gray-50 border border-gray-200 pl-10 pr-4 py-2 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500 transition-all"
          />
        </div>
      </div>

      {/* Topics List with Interactive Study & Questions Workspace */}
      <div className="space-y-3">
        {filteredTopics.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 text-gray-400">
            Aramanıza uygun konu bulunamadı.
          </div>
        ) : (
          filteredTopics.map((topic, idx) => {
            const prog = getTopicProgress(topic.name);
            const isExpanded = expandedTopicName === topic.name;
            const topicKey = makeTopicContentKey(selectedCategory, activeSubject, topic.name);
            const customBundle = customContentMap[topicKey];
            const customCount =
              (customBundle?.notes?.length || 0) +
              (customBundle?.attachments?.length || 0) +
              (customBundle?.customMcqs?.length || 0) +
              (customBundle?.customBlooms?.length || 0);
            const topicAssignment = getAssignmentForTopic(topic.name);
            const studyPack = isExpanded
              ? getTopicStudyPack(selectedCategory, activeSubject, topic.name)
              : null;

            return (
              <div
                key={topic.name}
                className={`bg-white p-4 sm:p-5 rounded-2xl border shadow-sm transition-all ${
                  isExpanded
                    ? 'border-purple-300 ring-2 ring-purple-500/10 shadow-md'
                    : 'border-gray-100 hover:shadow-md'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Topic Info & Action Controls */}
                  <div className="space-y-2.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-gray-400 tabular-nums">#{idx + 1}</span>
                      <h4 className="font-bold text-base text-gray-900 leading-tight">{topic.name}</h4>
                      {topic.group && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          {topic.group}
                        </span>
                      )}
                      {topicAssignment && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                          <Award size={10} />
                          <span>{isStudent || readOnly ? 'Öğretmen Ödevi' : 'Gönderildi'}</span>
                        </span>
                      )}
                      {!isStudent && prog.studentCompletedAt && prog.status === 'completed' && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200"
                          title={`Öğrenci tamamlama tarihi: ${new Date(prog.studentCompletedAt).toLocaleString('tr-TR')}`}
                        >
                          <CheckCircle2 size={10} className="text-emerald-600" />
                          <span>Öğrenci Tamamladı</span>
                        </span>
                      )}
                      {typeof prog.lastTestTotal === 'number' && prog.lastTestTotal > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 tabular-nums"
                          title={
                            prog.lastTestAt
                              ? `Son test tarihi: ${new Date(prog.lastTestAt).toLocaleString('tr-TR')}`
                              : undefined
                          }
                        >
                          <span>
                            Test: {prog.lastTestCorrect ?? 0}/{prog.lastTestTotal} Doğru
                          </span>
                        </span>
                      )}
                      {customCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <Sparkles size={10} />
                          <span>+{customCount} Özel İçerik</span>
                        </span>
                      )}
                    </div>

                    {/* Interactive Study Tabs + Progress Status + Resource Badges */}
                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                      {/* 1. Konu Çalışma (Opens Rich Study Panel) */}
                      <button
                        type="button"
                        onClick={() => openTopicWorkspace(topic.name, 'study')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs ${
                          isExpanded && workspaceTab === 'study'
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'
                        }`}
                      >
                        <BookOpen size={13} />
                        <span>Konu Çalışma</span>
                      </button>

                      {/* 2. Sorularla Çalışma (Opens Solved Test & Bloom Questions) */}
                      <button
                        type="button"
                        onClick={() => openTopicWorkspace(topic.name, 'questions')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs ${
                          isExpanded && workspaceTab === 'questions'
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                        }`}
                      >
                        <HelpCircle size={13} />
                        <span>Sorularla Çalışma</span>
                      </button>

                      {/* 3. Topic Progress Status Toggle (Teacher full cycle / Student self-complete / Pure read-only badge) */}
                      {!readOnly ? (
                        <button
                          type="button"
                          onClick={() => {
                            const nextMap: Record<string, PusulaTopicProgress['status']> = {
                              unstarted: 'in_progress',
                              in_progress: 'completed',
                              completed: 'needs_review',
                              needs_review: 'unstarted',
                            };
                            const next = nextMap[prog.status] || 'unstarted';
                            setTopicProgress(topic.name, { status: next, seen: next !== 'unstarted' });
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs border ${
                            prog.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                              : prog.status === 'in_progress'
                              ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                              : prog.status === 'needs_review'
                              ? 'bg-purple-50 text-purple-800 border-purple-300 hover:bg-purple-100'
                              : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                          }`}
                          title="Konu Durumu: Tıklayarak değiştirin (Başlanmadı -> Çalışılıyor -> Tamamlandı -> Tekrar)"
                        >
                          {prog.status === 'completed' && <CheckCircle2 size={13} className="text-emerald-600" />}
                          {prog.status === 'in_progress' && <Clock size={13} className="text-amber-600" />}
                          {prog.status === 'needs_review' && <RotateCcw size={13} className="text-purple-600" />}
                          <span>
                            {prog.status === 'completed'
                              ? 'Tamamlandı'
                              : prog.status === 'in_progress'
                              ? 'Çalışılıyor'
                              : prog.status === 'needs_review'
                              ? 'Tekrar'
                              : 'Durum: Başlanmadı'}
                          </span>
                        </button>
                      ) : canStudentSelfTrack ? (
                        <button
                          type="button"
                          onClick={() => handleStudentToggleTopicComplete(topic.name)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs border ${
                            prog.status === 'completed'
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                              : 'bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-300'
                          }`}
                          title={
                            prog.status === 'completed'
                              ? 'Tamamlandı olarak işaretlendi (kaldırmak için tıklayın)'
                              : 'Bu konuyu çalıştıysanız tamamlandı olarak işaretleyin'
                          }
                        >
                          <CheckCircle2 size={13} />
                          <span>{prog.status === 'completed' ? 'Tamamladım ✓' : 'Çalıştım / Tamamladım'}</span>
                        </button>
                      ) : (
                        <div
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs border ${
                            prog.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : prog.status === 'in_progress'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : prog.status === 'needs_review'
                              ? 'bg-purple-50 text-purple-800 border-purple-300'
                              : 'bg-gray-50 text-gray-500 border-gray-200'
                          }`}
                        >
                          {prog.status === 'completed' && <CheckCircle2 size={13} className="text-emerald-600" />}
                          {prog.status === 'in_progress' && <Clock size={13} className="text-amber-600" />}
                          {prog.status === 'needs_review' && <RotateCcw size={13} className="text-purple-600" />}
                          <span>
                            {prog.status === 'completed'
                              ? 'Tamamlandı'
                              : prog.status === 'in_progress'
                              ? 'Çalışılıyor'
                              : prog.status === 'needs_review'
                              ? 'Tekrar Edilecek'
                              : 'Başlanmadı'}
                          </span>
                        </div>
                      )}

                      {/* 4. Quick Send Homework button for Teacher */}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleOpenSendModal(topic.name)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer shadow-2xs"
                          title="Bu konunun çalışma ve sorularını öğrenciye veya sınıfa ödev olarak gönder"
                        >
                          <Send size={12} />
                          <span>Gönder</span>
                        </button>
                      )}

                      {/* 5. Eklenen Kaynaklar */}
                      {assignedResources.map((res) => {
                        const resUpper = res.toUpperCase();
                        const topicGroup = (topic.group || '').toUpperCase();
                        if (!resUpper.includes('TYT-AYT') && !resUpper.includes('TYT/AYT')) {
                          if (resUpper.startsWith('TYT') && topicGroup === 'AYT') return null;
                          if (resUpper.startsWith('AYT') && topicGroup === 'TYT') return null;
                        }

                        const currentResStatus = prog.resourceStatus?.[res] || 'none';

                        if (readOnly) {
                          return (
                            <div
                              key={res}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border shadow-2xs ${
                                currentResStatus === 'done'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : currentResStatus === 'half'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : currentResStatus === 'planned'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : 'bg-gray-50 text-gray-400 border-gray-200'
                              }`}
                            >
                              <span>{res}</span>
                              {currentResStatus === 'done' && <CheckCircle2 size={13} className="text-emerald-600" />}
                              {currentResStatus === 'half' && (
                                <span className="text-[11px]" title="Çözülüyor">
                                  ⏳
                                </span>
                              )}
                              {currentResStatus === 'planned' && <Clock size={13} className="text-blue-600" />}
                              {currentResStatus === 'none' && <span className="text-[10px] text-gray-400">○</span>}
                            </div>
                          );
                        }

                        return (
                          <button
                            key={res}
                            type="button"
                            onClick={() => {
                              const nextMap: Record<string, 'none' | 'half' | 'done' | 'planned'> = {
                                none: 'half',
                                half: 'done',
                                done: 'planned',
                                planned: 'none',
                              };
                              const next = nextMap[currentResStatus] || 'half';
                              setTopicResourceStatus(topic.name, res, next);
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs ${
                              currentResStatus === 'done'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : currentResStatus === 'half'
                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                : currentResStatus === 'planned'
                                ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100'
                                : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:bg-purple-50/30'
                            }`}
                            title={`${res} kaynağında durumu değiştir: Tıklayın (Çözülüyor -> Bitti -> Plana Ekle -> Temizle)`}
                          >
                            <span>{res}</span>
                            {currentResStatus === 'done' && <CheckCircle2 size={13} className="text-emerald-600" />}
                            {currentResStatus === 'half' && (
                              <span className="text-[11px]" title="Çözülüyor / Yarım">
                                ⏳
                              </span>
                            )}
                            {currentResStatus === 'planned' && <Clock size={13} className="text-blue-600" />}
                            {currentResStatus === 'none' && <span className="text-[10px] text-gray-300">○</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Soru Sayacı */}
                  <div className="flex items-center gap-3 flex-wrap md:flex-nowrap shrink-0">
                    {!readOnly ? (
                      <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl">
                        <span className="text-xs font-bold text-gray-500">Çözülen Soru:</span>
                        <input
                          type="number"
                          value={prog.solvedQuestions || 0}
                          onChange={(e) =>
                            setTopicProgress(topic.name, { solvedQuestions: parseInt(e.target.value) || 0 })
                          }
                          className="w-16 bg-white border border-gray-200 px-2 py-1 rounded text-xs font-bold text-gray-800 outline-none text-center tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setTopicProgress(topic.name, { solvedQuestions: (prog.solvedQuestions || 0) + 25 })
                          }
                          className="px-2 py-1 rounded bg-purple-100 text-purple-800 font-bold text-[11px] hover:bg-purple-200 cursor-pointer"
                          title="+25 Soru Ekle"
                        >
                          +25
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-purple-50/70 border border-purple-200 px-3 py-1.5 rounded-xl text-xs font-bold text-gray-700 tabular-nums">
                        <span className="text-gray-500">Çözülen:</span>
                        <span className="text-purple-900 font-black">{prog.solvedQuestions || 0} Soru</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Expanded Konu Çalışma & Sorularla Çalışma Workspace */}
                {isExpanded && studyPack && (
                  <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-purple-600">Konu çalışma alanı yükleniyor...</div>}>
                  <PusulaTopicWorkspace
                    category={selectedCategory}
                    subject={activeSubject}
                    topicName={topic.name}
                    studyPack={studyPack}
                    customBundle={customBundle}
                    activeTab={workspaceTab}
                    onChangeTab={setWorkspaceTab}
                    readOnly={readOnly}
                    canStudentSelfTrack={canStudentSelfTrack}
                    topicStatus={prog.status}
                    lastTestCorrect={prog.lastTestCorrect}
                    lastTestTotal={prog.lastTestTotal}
                    isAssignedToCurrentStudent={Boolean(topicAssignment)}
                    assignedNote={topicAssignment?.teacherNote}
                    assignedDueDate={topicAssignment?.dueDate}
                    onToggleStudentComplete={() => handleStudentToggleTopicComplete(topic.name)}
                    onSaveStudentTestResult={(correct, total, addToCounter) =>
                      handleStudentSaveTestResult(topic.name, correct, total, addToCounter)
                    }
                    onOpenSendModal={(tab) => handleOpenSendModal(topic.name, tab)}
                    onOpenUploadModal={(mode) => handleOpenUploadModal(topic.name, mode)}
                    onDeleteCustomItem={(kind, id) => handleDeleteCustomItem(topic.name, kind, id)}
                    onAddSolvedQuestions={(count) => {
                      setTopicProgress(topic.name, {
                        solvedQuestions: (prog.solvedQuestions || 0) + count,
                      });
                      if (showToast) showToast(`+${count} soru çözülen soru sayacına eklendi.`, 'success');
                    }}
                    onClose={() => setExpandedTopicName(null)}
                  />
                  </Suspense>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ================= MODAL 1: ÖDEV / ÇALIŞMA GÖNDER ================= */}
      {!readOnly && sendModalTopic && (
        <ModalBackdrop
          onClose={() => setSendModalTopic(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                  <Send size={18} className="text-purple-600" />
                  <span>Çalışma / Ödev Gönder</span>
                </h3>
                <p className="text-xs font-semibold text-gray-500 mt-0.5">
                  {selectedCategory} · {activeSubject} · {sendModalTopic}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSendModalTopic(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleConfirmSendAssignment} className="space-y-4">
              {/* Target Selector */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-700">Gönderilecek Hedef</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!effectiveStudent}
                    onClick={() => setSendTargetType('student')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-40 ${
                      sendTargetType === 'student'
                        ? 'bg-purple-50 border-purple-400 text-purple-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black">
                      <User size={14} className="text-purple-600" />
                      <span>Seçili Öğrenci</span>
                    </div>
                    <div className="text-[11px] font-semibold truncate mt-0.5">
                      {effectiveStudent || 'Öğrenci seçili değil'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSendTargetType('class')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      sendTargetType === 'class'
                        ? 'bg-purple-50 border-purple-400 text-purple-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black">
                      <Users size={14} className="text-purple-600" />
                      <span>Tüm Sınıf</span>
                    </div>
                    <div className="text-[11px] font-semibold truncate mt-0.5">
                      {sendTargetClass
                        ? `${sendTargetClass} (${(classes[sendTargetClass] || []).length} öğrenci)`
                        : 'Sınıf seçin'}
                    </div>
                  </button>
                </div>

                {sendTargetType === 'class' && (
                  <select
                    value={sendTargetClass}
                    onChange={(e) => setSendTargetClass(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-purple-500 cursor-pointer"
                  >
                    <option value="">Sınıf seçiniz...</option>
                    {availableClassNames.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls} ({(classes[cls] || []).length} öğrenci)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Content Selection */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-700">Gönderilecek İçerikler</label>
                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={sendIncludeStudy}
                      onChange={(e) => setSendIncludeStudy(e.target.checked)}
                      className="mt-0.5 accent-purple-600"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900">Konu Çalışma Paketi</div>
                      <div className="text-[11px] text-slate-500">
                        Konu özeti, temel kavramlar, çözümlü örnekler, dikkat noktaları ve varsa özel not/dosyalarınız.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:border-purple-300">
                    <input
                      type="checkbox"
                      checked={sendIncludeQuestions}
                      onChange={(e) => setSendIncludeQuestions(e.target.checked)}
                      className="mt-0.5 accent-purple-600"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900">Sorularla Çalışma Paketi</div>
                      <div className="text-[11px] text-slate-500">
                        Çözümlü pekiştirme testi + Kavrama/Analiz/Sentez/Değerlendirme soruları ve özel sorularınız.
                      </div>
                    </div>
                  </label>

                  {sendIncludeQuestions && (
                    <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-purple-50/70 border border-purple-200/80 cursor-pointer text-xs font-bold text-purple-900">
                      <input
                        type="checkbox"
                        checked={sendPublishToHomework}
                        onChange={(e) => setSendPublishToHomework(e.target.checked)}
                        className="accent-purple-600"
                      />
                      <span>Pekiştirme testini öğrencinin Ödevler sekmesine de otomatik yayınla</span>
                    </label>
                  )}
                </div>
              </div>

              {/* Due Date & Teacher Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Son Tarih (İsteğe Bağlı)</label>
                  <input
                    type="date"
                    value={sendDueDate}
                    onChange={(e) => setSendDueDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-purple-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Kısa Yönerge / Not</label>
                  <input
                    type="text"
                    value={sendTeacherNote}
                    onChange={(e) => setSendTeacherNote(e.target.value)}
                    placeholder="Örn: Önce özeti okuyup testi çözün."
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSendModalTopic(null)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={isSendingAssignment}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Send size={13} />
                  <span>{isSendingAssignment ? 'Gönderiliyor...' : 'Ödevi Gönder'}</span>
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* ================= MODAL 2: ÖZEL İÇERİK & SORU EKLE ================= */}
      {!readOnly && uploadModalTopic && (
        <ModalBackdrop
          onClose={() => setUploadModalTopic(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                  <Plus size={18} className="text-purple-600" />
                  <span>Özel İçerik, Dosya veya Soru Yükle</span>
                </h3>
                <p className="text-xs font-semibold text-gray-500 mt-0.5">
                  {selectedCategory} · {activeSubject} · {uploadModalTopic}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalTopic(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => setUploadMode('note')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  uploadMode === 'note'
                    ? 'bg-white text-purple-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText size={13} />
                <span>Konu Notu</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  uploadMode === 'file'
                    ? 'bg-white text-purple-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Paperclip size={13} />
                <span>Dosya / Link</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('question')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  uploadMode === 'question'
                    ? 'bg-white text-purple-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HelpCircle size={13} />
                <span>Özel Soru</span>
              </button>
            </div>

            <form onSubmit={handleSaveCustomContent} className="space-y-4">
              {uploadMode === 'note' && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Not Başlığı</label>
                    <input
                      type="text"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Örn: Sınavda Çıkacak Kısayol Kuralları"
                      className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Konu Notu İçeriği</label>
                    <textarea
                      rows={6}
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      placeholder="Öğrencilerle paylaşmak istediğiniz ders notlarını, formülleri veya örnekleri buraya yazın..."
                      className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-purple-500 resize-y"
                    />
                  </div>
                </>
              )}

              {uploadMode === 'file' && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Materyal / Dosya Başlığı</label>
                    <input
                      type="text"
                      value={fileTitle}
                      onChange={(e) => setFileTitle(e.target.value)}
                      placeholder="Örn: Çalışma Föyü PDF veya Video Ders Bağlantısı"
                      className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                    />
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <Upload size={14} className="text-purple-600" />
                      <span>Bilgisayardan Dosya Yükle (PDF, Görsel, Not — maks. 180 KB)</span>
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp"
                      onChange={handleFileSelected}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-purple-50 file:text-purple-800 hover:file:bg-purple-100 cursor-pointer"
                    />
                    {pickedFile && (
                      <div className="text-[11px] font-bold text-emerald-700">
                        Seçildi: {pickedFile.name} ({(pickedFile.size / 1024).toFixed(1)} KB)
                      </div>
                    )}
                    {fileError && <div className="text-[11px] font-bold text-rose-600">{fileError}</div>}
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Link2 size={13} className="text-purple-600" />
                      <span>veya Harici Bağlantı Ekle (Drive, EBA, PDF, YouTube)</span>
                    </label>
                    <input
                      type="url"
                      value={fileExternalUrl}
                      onChange={(e) => setFileExternalUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                    />
                  </div>
                </>
              )}

              {uploadMode === 'question' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setQuestionKind('mcq')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        questionKind === 'mcq'
                          ? 'bg-purple-50 border-purple-400 text-purple-900'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      Çoktan Seçmeli Test Sorusu
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestionKind('bloom')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        questionKind === 'bloom'
                          ? 'bg-purple-50 border-purple-400 text-purple-900'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      Basamaklı Soru (Kavrama/Analiz...)
                    </button>
                  </div>

                  {questionKind === 'bloom' && (
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Bilişsel Düzey (Bloom)</label>
                      <select
                        value={qBloomLevel}
                        onChange={(e) => setQBloomLevel(e.target.value as BloomLevel)}
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-purple-500 cursor-pointer"
                      >
                        {(['kavrama', 'analiz', 'sentez', 'degerlendirme'] as BloomLevel[]).map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {BLOOM_META[lvl].label} — {BLOOM_META[lvl].shortDesc}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Soru Metni</label>
                    <textarea
                      rows={3}
                      value={qText}
                      onChange={(e) => setQText(e.target.value)}
                      placeholder="Sorunuzu buraya yazın..."
                      className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-purple-500"
                    />
                  </div>

                  {questionKind === 'mcq' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { label: 'A Şıkkı', val: qOptA, set: setQOptA },
                          { label: 'B Şıkkı', val: qOptB, set: setQOptB },
                          { label: 'C Şıkkı', val: qOptC, set: setQOptC },
                          { label: 'D Şıkkı', val: qOptD, set: setQOptD },
                        ].map((opt, idx) => (
                          <div key={opt.label} className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                              <span>{opt.label}</span>
                              <button
                                type="button"
                                onClick={() => setQCorrectIdx(idx)}
                                className={`text-[10px] px-2 py-0.5 rounded-full font-black cursor-pointer ${
                                  qCorrectIdx === idx
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                                }`}
                              >
                                {qCorrectIdx === idx ? '✓ Doğru Cevap' : 'Doğru Seç'}
                              </button>
                            </label>
                            <input
                              type="text"
                              value={opt.val}
                              onChange={(e) => opt.set(e.target.value)}
                              placeholder={`${opt.label} metni...`}
                              className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-purple-500"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      {questionKind === 'mcq' ? 'Çözüm Açıklaması' : 'Örnek Çözüm / Cevap Anahtarı'}
                    </label>
                    <textarea
                      rows={3}
                      value={qExplanation}
                      onChange={(e) => setQExplanation(e.target.value)}
                      placeholder="Adım adım çözüm veya cevap anahtarını yazın..."
                      className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-purple-500"
                    />
                  </div>

                  {questionKind === 'bloom' && (
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        Değerlendirme Ölçütü / İpucu (İsteğe Bağlı)
                      </label>
                      <input
                        type="text"
                        value={qRubricHint}
                        onChange={(e) => setQRubricHint(e.target.value)}
                        placeholder="Örn: Öğrenci en az iki gerekçe sunmalıdır."
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-purple-500"
                      />
                    </div>
                  )}
                </>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setUploadModalTopic(null)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={isSavingCustom}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Plus size={14} />
                  <span>{isSavingCustom ? 'Kaydediliyor...' : 'Konuya Kaydet'}</span>
                </button>
              </div>
            </form>
          </div>
        </ModalBackdrop>
      )}

      {/* Kaynak Öneri Havuzu Modal */}
      {showResourceModal && (
        <ModalBackdrop
          onClose={() => setShowResourceModal(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <Sparkles size={20} className="text-purple-600" />
                  {activeSubject} Kaynak Kitap Öneri Havuzu
                </h3>
                <p className="text-xs font-semibold text-gray-400">
                  {poolCategory} kategorisi için seviyelendirilmiş en kaliteli kaynak yayınları
                </p>
              </div>
              <button
                onClick={() => setShowResourceModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center font-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(['Kolay', 'Orta', 'Zor'] as const).map((lvl) => {
                const books = poolForSubject[lvl] || [];
                const badgeColor =
                  lvl === 'Kolay'
                    ? 'bg-green-100 text-green-800'
                    : lvl === 'Orta'
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-red-100 text-red-800';
                return (
                  <div key={lvl} className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-black px-2.5 py-1 rounded-full uppercase ${badgeColor}`}>
                        {lvl} Seviye
                      </span>
                      <span className="text-[11px] font-bold text-gray-400">{books.length} Kaynak</span>
                    </div>

                    <div className="space-y-1.5">
                      {books.length === 0 ? (
                        <p className="text-xs text-gray-400 italic">Öneri bulunamadı.</p>
                      ) : (
                        books.map((bk) => (
                          <div
                            key={bk}
                            className="bg-white p-2.5 rounded-xl border border-gray-100 text-xs font-bold text-gray-800 flex items-center justify-between gap-2 shadow-2xs hover:border-purple-300 transition-all cursor-pointer"
                            onClick={() => {
                              setNewResInput(bk);
                              setResLevel(lvl);
                              setShowResourceModal(false);
                            }}
                            title="Bu kaynağı ekleme kutusuna aktar"
                          >
                            <span>{bk}</span>
                            <span className="text-[10px] text-purple-600 font-bold">Aktar ➔</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-gray-100">
              <span className="text-xs text-gray-400">
                Kitap adına tıklayarak ekleme formuna aktarabilirsiniz.
              </span>
              <button
                onClick={() => setShowResourceModal(false)}
                className="px-6 py-2.5 bg-purple-600 text-white rounded-xl text-xs font-bold hover:bg-purple-700 shadow-md cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      <ConfirmModal
        isOpen={!!deleteResourceTarget}
        message={`"${deleteResourceTarget || ''}" kaynağını bu dersten kaldırmak istediğinize emin misiniz?`}
        confirmText="Evet, Kaldır"
        onConfirm={confirmDeleteResource}
        onCancel={() => setDeleteResourceTarget(null)}
      />
    </div>
  );
};
