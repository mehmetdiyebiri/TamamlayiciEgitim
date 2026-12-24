import { addDoc, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import React, { useState } from 'react';
import { PlusCircle, BarChart2, Upload, FileText, CheckCircle, Edit2, Trash2, X, Save, Award, Star, Download, Eye, Loader2 } from 'lucide-react';
import { formatClassLabel } from '../lib/utils';
import { ModalBackdrop } from './ui/Modals';
import { EmptyState } from './ui/EmptyState';
import { TeacherPdfHomeworkBuilder, LocalPdfDraft } from './homework/TeacherPdfHomeworkBuilder';
import { PdfInteractiveField, evaluatePdfAnswers } from '../types/pdfHomework';
import {
  savePdfHomeworkBytesToFirestore,
  loadPdfHomeworkBytesFromFirestore,
  triggerPdfDownload
} from '../utils/pdfHomeworkStore';
import { computeDefaultDueDateIso } from '../utils/alimModuleSettingsService';

export const AdminHomeworkPanel = ({ state, actions }: any) => {
  const { currentUser, activeSchoolId, assignments, selectedReportAssignment, reportFilterClass, users, classes, homeworkTab, assignmentType, adminHomeworkForm, editAssignmentData, hwProgress, badges, alimModuleSettings } = state;
  const hwCfg = alimModuleSettings?.homeworkBadges;
  const { setHomeworkTab, setAssignmentType, setAdminHomeworkForm, handleHomeworkClassToggle, handleHomeworkExcelUpload, handleCreateAssignment, setEditAssignmentData, handleDeleteAssignment, handleUpdateAssignment, setSelectedReportAssignment, setReportFilterClass, handleUpdateBadges } = actions;

  // Interactive PDF Homework builder states
  const [pdfDraft, setPdfDraft] = useState<LocalPdfDraft | null>(null);
  const [pdfFields, setPdfFields] = useState<PdfInteractiveField[]>([]);
  const [isAssigningPdf, setIsAssigningPdf] = useState(false);
  const [pdfUploadProgress, setPdfUploadProgress] = useState(0);

  // Teacher Report -> Student PDF Answers inspection modal state
  const [inspectingPdfStudent, setInspectingPdfStudent] = useState<{
    student: any;
    assignment: any;
    progress: any;
  } | null>(null);

  const notify = (message: string, type: string = 'info') => {
      if (actions?.showToast) {
          actions.showToast(message, type);
      } else if (actions?.setAppToast) {
          actions.setAppToast({ message, type });
          setTimeout(() => actions.setAppToast({ message: null, type: 'info' }), 4000);
      }
  };

  const handleCreatePdfAssignment = async () => {
      if (!adminHomeworkForm.title?.trim()) {
          notify("Lütfen ödev başlığını girin.", "error");
          return;
      }
      if (!adminHomeworkForm.classes || adminHomeworkForm.classes.length === 0) {
          notify("Lütfen en az bir hedef sınıf seçin.", "error");
          return;
      }
      if (adminHomeworkForm.targetType === 'student' && !adminHomeworkForm.targetStudent) {
          notify("Lütfen hedef öğrenciyi seçiniz.", "error");
          return;
      }
      if (!pdfDraft) {
          notify("Lütfen bir PDF dosyası yükleyin.", "error");
          return;
      }

      setIsAssigningPdf(true);
      setPdfUploadProgress(5);
      try {
          const uploadedMeta = await savePdfHomeworkBytesToFirestore({
              activeSchoolId,
              bytes: pdfDraft.bytes,
              fileName: pdfDraft.fileName,
              pageCount: pdfDraft.pageCount,
              onProgress: (pct) => setPdfUploadProgress(pct),
          });

          const colName = !activeSchoolId || activeSchoolId === 'default' ? 'assignments' : `assignments_${activeSchoolId}`;

          const cleanFields = JSON.parse(JSON.stringify(pdfFields));

          await addDoc(collection(db, colName), {
              title: adminHomeworkForm.title.trim(),
              targetType: adminHomeworkForm.targetType || 'class',
              targetClass: adminHomeworkForm.targetClass || '',
              targetStudent: adminHomeworkForm.targetStudent || '',
              classes: adminHomeworkForm.classes || [],
              dueDate: adminHomeworkForm.dueDate || '',
              type: 'pdf',
              fileName: uploadedMeta.fileName,
              pdfFileId: uploadedMeta.fileId,
              pdfFileName: uploadedMeta.fileName,
              pdfPageCount: uploadedMeta.pageCount,
              pdfChunkCount: uploadedMeta.chunkCount,
              pdfFileSize: uploadedMeta.fileSize,
              pdfFields: cleanFields,
              questions: cleanFields,
              createdAt: new Date().toISOString(),
              createdBy: currentUser?.username || currentUser?.name || 'admin',
          });

          setAdminHomeworkForm({ title: '', classes: [], dueDate: '', fileName: '', questions: [] });
          setPdfDraft(null);
          setPdfFields([]);
          setPdfUploadProgress(0);
          notify("PDF ödevi başarıyla atandı.", "success");
      } catch (err) {
          console.error("PDF ödev atama hatası:", err);
          notify("PDF ödevi atanırken bir hata oluştu.", "error");
      } finally {
          setIsAssigningPdf(false);
      }
  };

  const normalize = (s: any) => String(s || '').trim().replace(/[\s_\\/-]/g, '').toLowerCase();

  const visibleAssignments = (assignments || []).filter((a: any) => {
      if (!a) return false;
      if (a.type === 'kelime') return false;
      if (currentUser?.role === 'admin' || currentUser?.role === 'superadmin') return true;
      if (a.createdBy === currentUser?.name || a.createdBy === currentUser?.username) return true;
      if (currentUser?.allowedClasses && Array.isArray(currentUser.allowedClasses) && a.classes) {
          return a.classes.some((c: string) => currentUser.allowedClasses.some((ac: string) => normalize(ac) === normalize(c)));
      }
      return true;
  });

  // Active academic year classes source (supporting viewingAcademicYear archive mode)
  const isArchiveMode = state?.viewingAcademicYear && state?.activeAcademicYear && state.viewingAcademicYear !== state.activeAcademicYear;
  const activeYearClassesData = (isArchiveMode && state?.academicArchives?.[state.viewingAcademicYear]?.classes)
      ? state.academicArchives[state.viewingAcademicYear].classes
      : (classes || {});

  // Collect ONLY classes belonging to the active academic year, strictly excluding graduated/mezun classes and deduplicating
  const allClasses = React.useMemo(() => {
      const classMap = new Map<string, string>(); // normKey -> displayLabel

      const addClass = (raw: string) => {
          if (!raw) return;
          const str = String(raw).trim();
          if (!str) return;
          const lower = str.toLowerCase();
          // Exclude graduated, archive, and system keywords
          if (lower.includes('mezun') || lower.includes('graduate') || lower.includes('arşiv') || lower.includes('arsiv')) {
              return;
          }
          // Remove technical prefix like _
          const cleanDisplay = str.replace(/^_+/, '').replace(/_+$/, '').trim();
          if (!cleanDisplay) return;

          const normKey = normalize(cleanDisplay);
          if (!normKey) return;

          if (!classMap.has(normKey)) {
              classMap.set(normKey, cleanDisplay);
          }
      };

      // 1. Authoritative: ONLY classes of the active academic year from schoolData/archive
      const reserved = ['categories', 'tasks', 'successDescriptions', 'remedialTasks', 'remedialProblems', 'uncompletedReasons', 'classes', 'devCardConfig', 'teacherPerfConfig', 'behaviorConfig'];
      Object.keys(activeYearClassesData || {}).forEach(c => {
          if (!reserved.includes(c)) {
              addClass(c);
          }
      });

      // ONLY if schoolData had NO classes at all, fallback to currently active enrolled students in users
      if (classMap.size === 0) {
          (users || []).forEach((u: any) => {
              if (u.role && u.role !== 'student' && u.role !== 'öğrenci') return;
              if (u.isGraduated) return;
              if (u.classLevel) {
                  addClass(u.classLevel);
              }
          });
      }

      return Array.from(classMap.values()).sort((a, b) => 
          a.localeCompare(b, 'tr', { numeric: true, sensitivity: 'base' })
      );
  }, [activeYearClassesData, users]);

  const getCanonicalClass = (cls: string) => {
      if (!cls) return '';
      const found = allClasses.find((c: string) => normalize(c) === normalize(cls));
      return found || cls;
  };

  // Filter assignments matching the currently selected class
  const assignmentsForSelectedClass = React.useMemo(() => {
      if (!reportFilterClass) return visibleAssignments;
      return visibleAssignments.filter((a: any) => {
          const asgnClasses = Array.isArray(a.classes) ? a.classes : (a.targetClass ? [a.targetClass] : []);
          if (asgnClasses.some((c: string) => normalize(c) === normalize(reportFilterClass))) return true;
          if (a.targetType === 'student' && a.targetStudent) {
              const stuUser = (users || []).find((u: any) => 
                  !u.isGraduated && 
                  (normalize(u.username) === normalize(a.targetStudent) || normalize(u.name) === normalize(a.targetStudent))
              );
              if (stuUser && normalize(stuUser.classLevel) === normalize(reportFilterClass)) return true;
              const stuInCls = activeYearClassesData?.[reportFilterClass]?.some((s: string) => normalize(s) === normalize(a.targetStudent) || s.includes(a.targetStudent));
              if (stuInCls) return true;
          }
          return false;
      });
  }, [visibleAssignments, reportFilterClass, users, activeYearClassesData]);

  const reportAssignment = visibleAssignments.find((a: any) => String(a.id) === String(selectedReportAssignment));

  // Build assigned student list with deduplication ensuring each student appears strictly once
  const assignedStudents = React.useMemo(() => {
      if (!reportAssignment) return [];

      const asgnClasses: string[] = Array.isArray(reportAssignment.classes)
          ? reportAssignment.classes
          : (reportAssignment.targetClass ? [reportAssignment.targetClass] : []);

      // If a class filter is selected, check if this assignment targets that class
      const isClassTargeted = reportFilterClass
          ? (asgnClasses.length === 0 || asgnClasses.some((c: string) => normalize(c) === normalize(reportFilterClass)))
          : true;

      // If the selected class filter is not targeted by this assignment, do not show wrong students
      if (reportFilterClass && asgnClasses.length > 0 && !isClassTargeted) {
          return [];
      }

      // Target classes to gather students from
      const targetClasses = reportFilterClass
          ? [reportFilterClass]
          : (asgnClasses.length > 0 ? asgnClasses : allClasses);

      // Student map keyed by unique student identity per class: clsNorm_okulNo OR clsNorm_pureName
      const studentMap = new Map<string, any>();

      // Filter active registered users
      const activeUsers = (users || []).filter((u: any) => {
          if (u.role && u.role !== 'student' && u.role !== 'öğrenci') return false;
          if (u.isGraduated) return false;
          const uClass = String(u.classLevel || '').toLowerCase();
          if (uClass.includes('mezun') || uClass.includes('graduate')) return false;
          return true;
      });

      // Process each target class
      targetClasses.forEach((clsKey: string) => {
          // Find actual key in activeYearClassesData (e.g. '6-A' matching '6A' or vice-versa)
          const actualKey = Object.keys(activeYearClassesData || {}).find(k => normalize(k) === normalize(clsKey)) || clsKey;
          const classRosterList: string[] = activeYearClassesData?.[actualKey] || [];

          if (classRosterList.length > 0) {
              // The class roster in schoolData is the authoritative list of enrolled students for this class!
              classRosterList.forEach((stuItem: string) => {
                  if (!stuItem) return;
                  const stuStr = String(stuItem).trim();

                  // If assignment targets a single student, verify match
                  if (reportAssignment.targetType === 'student') {
                      const target = normalize(reportAssignment.targetStudent);
                      if (normalize(stuStr) !== target && !normalize(stuStr).includes(target) && !target.includes(normalize(stuStr))) {
                          return;
                      }
                  }

                  // Extract student number (e.g. "38 - MUHAMMED EMİN GÜVENMAN" -> "38")
                  const match = stuStr.match(/^(\d+)\s*[-]/);
                  const okulNo = match ? match[1] : null;
                  const pureName = normalize(stuStr.replace(/^\d+\s*[-]\s*/, ''));

                  // Generate unique key for this student within this class
                  const uniqueKey = okulNo ? `${normalize(actualKey)}_no_${okulNo}` : `${normalize(actualKey)}_name_${pureName}`;

                  if (studentMap.has(uniqueKey)) {
                      return; // Already added, strictly once!
                  }

                  // Find matching user accounts in users collection
                  const candidateUsers = activeUsers.filter((u: any) => {
                      const uMatch = (u.name || '').match(/^(\d+)\s*[-]/);
                      const uOkulNo = uMatch ? uMatch[1] : null;
                      if (okulNo && uOkulNo && okulNo === uOkulNo) return true;
                      const uPureName = normalize((u.name || '').replace(/^\d+\s*[-]\s*/, ''));
                      if (pureName && uPureName && pureName === uPureName) return true;
                      if (normalize(u.name) === normalize(stuStr) || normalize(u.username) === normalize(stuStr)) return true;
                      return false;
                  });

                  // Pick best user (prefer matching classLevel, then recent, or one with progress)
                  let bestUser: any = null;
                  if (candidateUsers.length > 0) {
                      bestUser = candidateUsers.find((u: any) => normalize(u.classLevel) === normalize(actualKey))
                          || candidateUsers.find((u: any) => hwProgress?.[`${u.id}_${reportAssignment.id}`] || (u.username && hwProgress?.[`${u.username}_${reportAssignment.id}`]))
                          || candidateUsers[0];
                  }

                  const allUserIds = candidateUsers.map((u: any) => u.id).filter(Boolean);
                  const allUsernames = candidateUsers.map((u: any) => u.username).filter(Boolean);

                  studentMap.set(uniqueKey, {
                      id: bestUser?.id || stuStr,
                      name: stuStr, // Official clean name from roster!
                      username: bestUser?.username || '',
                      classLevel: actualKey,
                      userObj: bestUser,
                      userAliases: [...new Set([...allUserIds, ...allUsernames])]
                  });
              });
          } else {
              // Fallback: If class roster list is empty in schoolData, gather from active users
              activeUsers.forEach((u: any) => {
                  if (normalize(u.classLevel) !== normalize(clsKey)) return;

                  if (reportAssignment.targetType === 'student') {
                      const target = normalize(reportAssignment.targetStudent);
                      const isTarget = normalize(u.username) === target ||
                                       normalize(u.name) === target ||
                                       (reportAssignment.targetStudent && String(u.name || '').includes(reportAssignment.targetStudent));
                      if (!isTarget) return;
                  }

                  const match = (u.name || '').match(/^(\d+)\s*[-]/);
                  const okulNo = match ? match[1] : null;
                  const pureName = normalize((u.name || '').replace(/^\d+\s*[-]\s*/, ''));
                  const uniqueKey = okulNo ? `${normalize(u.classLevel)}_no_${okulNo}` : `${normalize(u.classLevel)}_name_${pureName || u.username}`;

                  if (studentMap.has(uniqueKey)) {
                      const existing = studentMap.get(uniqueKey);
                      if (u.id && !existing.userAliases.includes(u.id)) {
                          existing.userAliases.push(u.id);
                      }
                      if (u.username && !existing.userAliases.includes(u.username)) {
                          existing.userAliases.push(u.username);
                      }
                      return;
                  }

                  studentMap.set(uniqueKey, {
                      id: u.id || u.username || u.name,
                      name: u.name || u.username,
                      username: u.username || '',
                      classLevel: u.classLevel || clsKey,
                      userObj: u,
                      userAliases: [u.id, u.username].filter(Boolean)
                  });
              });
          }
      });

      const list = Array.from(studentMap.values());
      list.sort((a, b) => {
          const matchA = a.name?.match(/^(\d+)/);
          const matchB = b.name?.match(/^(\d+)/);
          if (matchA && matchB) {
              return parseInt(matchA[1], 10) - parseInt(matchB[1], 10);
          }
          return (a.name || '').localeCompare(b.name || '', 'tr');
      });

      return list;
  }, [reportAssignment, reportFilterClass, users, activeYearClassesData, allClasses, hwProgress]);

  const getStudentProgress = (student: any) => {
      if (!reportAssignment || !student) return null;
      const idsToCheck = [student.id, student.username, student.name, ...(student.userAliases || [])].filter(Boolean);
      for (const id of idsToCheck) {
          const direct = hwProgress?.[`${id}_${reportAssignment.id}`];
          if (direct) return direct;
      }
      return Object.values(hwProgress || {}).find((p: any) =>
          String(p?.homeworkId) === String(reportAssignment.id) && (
              idsToCheck.some(id => p?.userId === id || (p?.userName && normalize(p.userName) === normalize(id))) ||
              (student.userObj?.id && p?.userId === student.userObj.id)
          )
      );
  };

  const handleDownloadExcel = async (a: any) => {
      try {
          if (a.type === 'pdf') {
              if (!a.pdfFileId) {
                  notify("Bu ödevin PDF dosyası bulunamadı.", "error");
                  return;
              }
              notify("PDF dosyası indiriliyor...", "info");
              const bytes = await loadPdfHomeworkBytesFromFirestore(activeSchoolId, a.pdfFileId);
              triggerPdfDownload(bytes, a.pdfFileName || a.title || 'Odev.pdf');
              return;
          }

          const { utils, writeFile } = await import('xlsx');
          let data: any[][] = [];
          let header: string[] = [];
          
          if (a.type === 'kelime') {
              header = ['Kelime', 'Anlamı'];
              data = (a.questions || a.words || []).map((q: any) => [q.word || q.Kelime || q.question || '', q.meaning || q['Anlamı'] || q.answer || '']);
          } else if (a.type === 'dogruYanlis') {
              header = ['Cümle', 'Cevap (Doğru/Yanlış)'];
              data = (a.questions || []).map((q: any) => [q.sentence || q.text || q.question || '', q.answer || '']);
          } else if (a.type === 'bosluk') {
              header = ['Cümle', 'Boşluğa Gelecek Kelime'];
              data = (a.questions || []).map((q: any) => [q.sentence || q.text || q.question || '', q.answer || '']);
          } else if (a.type === 'coktanSecmeli') {
              header = ['Soru', 'A Şıkkı', 'B Şıkkı', 'C Şıkkı', 'D Şıkkı', 'Doğru Cevabın Tam Metni'];
              data = (a.questions || []).map((q: any) => [q.question || q.text || '', q.a || '', q.b || '', q.c || '', q.d || '', q.answer || '']);
          } else {
              notify("Bilinmeyen ödev tipi. Dosya indirilemiyor.", "error");
              return;
          }

          const ws = utils.aoa_to_sheet([header, ...data]);
          const wb = utils.book_new();
          utils.book_append_sheet(wb, ws, "Öğeler");
          writeFile(wb, `${a.title || 'Odev'}.xlsx`);
      } catch (e) {
          console.error("Dosya indirme hatası:", e);
          notify("Dosya indirilirken bir hata oluştu.", "error");
      }
  };


  return (
  <div className="space-y-8 animate-in fade-in">
      <div className="flex gap-6 border-b border-gray-200 pb-px scrollbar-hide overflow-x-auto">
          <button onClick={() => setHomeworkTab('new')} className={`pb-3 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${homeworkTab === 'new' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><PlusCircle size={16}/> Yeni Ödev Ata</button>
          <button onClick={() => setHomeworkTab('reports')} className={`pb-3 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${homeworkTab === 'reports' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><BarChart2 size={16}/> Raporlar</button>
          <button onClick={() => setHomeworkTab('badges')} className={`pb-3 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${homeworkTab === 'badges' ? 'border-orange-500 text-orange-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><Award size={16}/> Rozetler</button>
      </div>

      {homeworkTab === 'new' && (
          <>
              <div className="flex gap-2 border-b border-gray-200 pb-2 mb-4 text-sm overflow-x-auto scrollbar-hide">
                  {[
                      { id: 'dogruYanlis', label: '[Doğru/Yanlış]' },
                      { id: 'bosluk', label: '[Boşluk Doldurma]' },
                      { id: 'coktanSecmeli', label: '[Çoktan Seçmeli]' },
                      { id: 'pdf', label: '[PDF Yükle]' }
                  ].map(t => (
                      <button
                          key={t.id}
                          onClick={() => setAssignmentType(t.id)}
                          className={`font-bold whitespace-nowrap px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${assignmentType === t.id ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                      >
                          {t.label}
                      </button>
                  ))}
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
                  <h3 className="font-bold text-lg text-orange-600 mb-6 uppercase tracking-wider">Yeni Ödev Ata</h3>
                  
                  <div className="space-y-6">
                      <div>
                          <label className="text-xs font-bold text-gray-500 mb-2 block uppercase">Başlık</label>
                          <input type="text" value={adminHomeworkForm.title} onChange={e=>setAdminHomeworkForm({...adminHomeworkForm, title: e.target.value})} placeholder="Örn: Ünite 1 - Meyveler" className="w-full border border-gray-200 p-3.5 rounded-xl outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 transition-all font-semibold text-sm bg-gray-50 focus:bg-white"/>
                      </div>
                      
                      <div>
                          <label className="text-xs font-bold text-gray-500 mb-2 block uppercase">Hedef Kitle</label>
                          <select 
                              value={adminHomeworkForm.targetType || 'class'} 
                              onChange={e => {
                                  const tType = e.target.value;
                                  if (tType === 'class') {
                                      setAdminHomeworkForm({
                                          ...adminHomeworkForm,
                                          targetType: tType,
                                          targetStudent: '',
                                          targetClass: '',
                                          classes: []
                                      });
                                  } else {
                                      setAdminHomeworkForm({
                                          ...adminHomeworkForm,
                                          targetType: tType,
                                          targetStudent: '',
                                          targetClass: '',
                                          classes: []
                                      });
                                  }
                              }}
                              className="w-full md:max-w-md bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 transition-all cursor-pointer appearance-none"
                          >
                              <option value="class">Sınıf</option>
                              <option value="student">Öğrenci</option>
                          </select>
                      </div>

                      {(!adminHomeworkForm.targetType || adminHomeworkForm.targetType === 'class') ? (
                          <div>
                              <label className="text-xs font-bold text-gray-500 mb-3 block uppercase">Sınıfları Seç (Birden fazla seçilebilir)</label>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
                                  {Object.keys(classes).sort().map(cls => (
                                      <label key={cls} className="flex items-center gap-2 cursor-pointer group">
                                          <input type="checkbox" checked={adminHomeworkForm.classes.includes(cls)} onChange={() => handleHomeworkClassToggle(cls)} className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"/>
                                          <span className="text-sm font-semibold text-gray-700 group-hover:text-orange-600 transition-colors">{formatClassLabel(cls)}</span>
                                      </label>
                                  ))}
                              </div>
                          </div>
                      ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                  <label className="text-xs font-bold text-gray-500 mb-2 block uppercase">Sınıf</label>
                                  <select 
                                      value={adminHomeworkForm.targetClass || ''} 
                                      onChange={e => {
                                          const cls = e.target.value;
                                          setAdminHomeworkForm({
                                              ...adminHomeworkForm,
                                              targetClass: cls,
                                              targetStudent: '',
                                              classes: cls ? [cls] : []
                                          });
                                      }}
                                      className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-sm font-semibold text-gray-700 outline-none focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 transition-all cursor-pointer appearance-none"
                                  >
                                      <option value="">Sınıf Seçiniz</option>
                                      {Object.keys(classes).sort().map(cls => (
                                          <option key={cls} value={cls}>{formatClassLabel(cls)}</option>
                                      ))}
                                  </select>
                              </div>
                              <div>
                                  <label className="text-xs font-bold text-gray-500 mb-2 block uppercase">Öğrenci</label>
                                  <select 
                                      value={adminHomeworkForm.targetStudent || ''} 
                                      onChange={e => {
                                          setAdminHomeworkForm({
                                              ...adminHomeworkForm,
                                              targetStudent: e.target.value
                                          });
                                      }}
                                      disabled={!adminHomeworkForm.targetClass}
                                      className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-sm font-semibold text-gray-700 outline-none focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 transition-all cursor-pointer appearance-none disabled:opacity-50"
                                  >
                                      <option value="">Öğrenci Seçiniz</option>
                                      {adminHomeworkForm.targetClass && classes[adminHomeworkForm.targetClass]?.map((s: string) => (
                                          <option key={s} value={s}>{s}</option>
                                      ))}
                                  </select>
                              </div>
                          </div>
                      )}
                      
                      <div>
                          <label className="text-xs font-bold text-gray-500 mb-2 block uppercase">Son Teslim Tarihi (İsteğe Bağlı)</label>
                          <div className="flex flex-wrap items-center gap-2">
                              <input type="date" value={adminHomeworkForm.dueDate} onChange={e=>setAdminHomeworkForm({...adminHomeworkForm, dueDate: e.target.value})} className="w-full md:max-w-md border border-gray-200 p-3.5 rounded-xl outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 transition-all text-sm font-semibold bg-gray-50 focus:bg-white text-gray-700"/>
                              {Number(hwCfg?.defaultDueDays) > 0 && (
                                  <button
                                      type="button"
                                      onClick={() => setAdminHomeworkForm({ ...adminHomeworkForm, dueDate: computeDefaultDueDateIso(hwCfg.defaultDueDays) })}
                                      className="px-3 py-2 rounded-xl text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer"
                                  >
                                      +{hwCfg.defaultDueDays} gün (Okul Varsayılanı)
                                  </button>
                              )}
                          </div>
                          <p className="text-[10px] text-gray-400 mt-2 font-medium">Boş bırakırsanız ödev süresiz olur.</p>
                      </div>
                      
                      {assignmentType === 'pdf' ? (
                          <TeacherPdfHomeworkBuilder
                              pdfDraft={pdfDraft}
                              onPdfDraftChange={setPdfDraft}
                              fields={pdfFields}
                              onFieldsChange={setPdfFields}
                              onErrorToast={(msg) => notify(msg, 'error')}
                              onSuccessToast={(msg) => notify(msg, 'success')}
                              maxSizeMb={hwCfg?.pdfMaxSizeMb || 15}
                              maxPages={hwCfg?.pdfMaxPages}
                          />
                      ) : (
                          <div className="pt-6 border-t border-gray-100 border-dashed">
                              <label className="relative flex flex-col items-center justify-center w-full h-32 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-300 hover:border-orange-400 hover:bg-orange-50/50 transition-all cursor-pointer group">
                                  <Upload className="text-gray-400 group-hover:text-orange-500 mb-2" size={28}/>
                                  <span className="text-sm font-semibold text-gray-600 group-hover:text-orange-700">Excel dosyasını yükle (.xlsx)</span>
                                  <input type="file" accept=".xlsx, .xls" onChange={handleHomeworkExcelUpload} className="hidden" />
                              </label>
                              <div className="mt-3 text-xs text-gray-500 bg-emerald-50/50 p-4 rounded-xl border border-emerald-100 leading-relaxed">
                                  <strong className="text-emerald-800 flex items-center gap-1.5 mb-1.5"><FileText size={14}/> Excel Formatı Bilgisi:</strong>
                                  
                                  {assignmentType === 'dogruYanlis' && "1. Sütun: Cümle | 2. Sütun: 'Doğru' veya 'Yanlış' kelimesi"}
                                  {assignmentType === 'bosluk' && "1. Sütun: Cümle (boşlukları ....... ile belirtin) | 2. Sütun: Boşluğa Gelecek Kelime"}
                                  {assignmentType === 'coktanSecmeli' && "1. Sütun: Soru | 2. Sütun: A Şıkkı | 3. Sütun: B Şıkkı | 4. Sütun: C Şıkkı | 5. Sütun: D Şıkkı | 6. Sütun: Doğru Cevabın Tam Metni"}
                              </div>
                              {adminHomeworkForm.fileName && (
                                  <div className="mt-3 text-sm font-bold text-green-600 flex items-center justify-center gap-2 bg-green-50 py-2.5 rounded-xl border border-green-100">
                                      <CheckCircle size={16}/> {adminHomeworkForm.fileName} ({adminHomeworkForm.questions.length} Soru Yüklendi)
                                  </div>
                              )}
                          </div>
                      )}
                      
                      <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-4">
                          {isAssigningPdf && (
                              <div className="flex items-center gap-2 text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200 px-3.5 py-2 rounded-xl tabular-nums">
                                  <Loader2 size={14} className="animate-spin" />
                                  <span>PDF kaydediliyor... %{pdfUploadProgress}</span>
                              </div>
                          )}
                          <button
                              disabled={isAssigningPdf}
                              onClick={assignmentType === 'pdf' ? handleCreatePdfAssignment : handleCreateAssignment}
                              className="bg-orange-500 text-white px-10 py-3.5 rounded-xl font-bold hover:bg-orange-600 disabled:opacity-50 transition-colors shadow-sm shadow-orange-200 text-sm cursor-pointer"
                          >
                              {isAssigningPdf ? 'Yükleniyor...' : 'Ödevi Ata'}
                          </button>
                      </div>
                  </div>
              </div>

              <div>
                  <h3 className="font-bold text-lg text-gray-900 mb-4 mt-8">Mevcut Ödevler</h3>
                  {visibleAssignments.length === 0 ? (
                      <EmptyState
                          icon={<FileText size={22} />}
                          title={currentUser?.role === 'admin' ? 'Henüz oluşturulmuş bir ödev bulunmuyor' : 'Henüz oluşturduğunuz bir ödev bulunmuyor'}
                          description="Yukarıdaki formu doldurup Excel dosyasını yükleyerek ilk ödevinizi sınıf veya öğrencilere atayabilirsiniz."
                          accent="emerald"
                      />
                  ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {visibleAssignments.sort((a: any,b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((a: any) => (
                              <div key={a.id} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col h-full relative overflow-hidden group">
                                  <div className="absolute top-0 left-0 w-1 h-full bg-orange-400"></div>
                                  <div className="flex justify-between items-start mb-3">
                                      <h4 className="font-bold text-gray-900 text-base leading-tight pr-12">{a.title}</h4>
                                      <div className="absolute right-4 top-4 flex items-center gap-2">
                                          <button onClick={() => handleDownloadExcel(a)} className="text-gray-300 hover:text-green-600 transition-colors shrink-0 cursor-pointer" title={a.type === 'pdf' ? 'PDF İndir' : 'Excel İndir'}><Download size={16}/></button>
                                          <button onClick={() => setEditAssignmentData(a)} className="text-gray-300 hover:text-orange-500 transition-colors shrink-0 cursor-pointer" title="Düzenle"><Edit2 size={16}/></button>
                                          <button onClick={() => handleDeleteAssignment(a.id)} className="text-gray-300 hover:text-red-500 transition-colors shrink-0 cursor-pointer" title="Sil"><Trash2 size={16}/></button>
                                      </div>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 mb-4">
                                      {a.targetType === 'student' ? (
                                           <>
                                               <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-[10px] font-bold">👤 ÖĞRENCİ: {a.targetStudent}</span>
                                               {a.classes?.map((c: string) => <span key={c} className="bg-gray-100 text-gray-400 px-2 py-0.5 rounded text-[10px] font-bold">{formatClassLabel(c)}</span>)}
                                           </>
                                       ) : (
                                           a.classes?.map((c: string) => <span key={c} className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-[10px] font-bold">{formatClassLabel(c)}</span>)
                                       )}
                                  </div>
                                  <div className="mt-auto space-y-1.5 text-xs font-semibold text-gray-500">
                                      <div className="flex items-center justify-between">
                                          <span>
                                              {a.type === 'pdf'
                                                  ? `${a.pdfPageCount || 1} Sayfa PDF${(a.pdfFields?.length || a.questions?.length || 0) > 0 ? ` · ${a.pdfFields?.length || a.questions?.length} Alan` : ''}`
                                                  : `${a.questions?.length || a.words?.length || 0} Soru (${a.type === 'dogruYanlis' ? 'D/Y' : a.type === 'bosluk' ? 'Boşluk' : a.type === 'coktanSecmeli' ? 'Test' : 'Kelime'})`}
                                          </span>
                                          <span className={a.dueDate ? 'text-orange-600' : 'text-green-600'}>{a.dueDate ? new Date(a.dueDate).toLocaleDateString('tr-TR') : 'Süresiz'}</span>
                                      </div>
                                      <div className="text-[10px] font-medium text-gray-400">Oluşturan: {a.createdBy}</div>
                                  </div>
                              </div>
                          ))}
                      </div>
                  )}
              </div>
          </>
      )}

      {/* Ödev Düzenleme Modalı */}
      {editAssignmentData && (
          <ModalBackdrop onClose={() => setEditAssignmentData(null)} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8 max-w-lg w-full max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200 space-y-6">
                  <div className="flex justify-between items-center mb-2">
                      <h3 className="font-bold text-xl text-gray-900">Ödevi Düzenle</h3>
                      <button onClick={() => setEditAssignmentData(null)} className="text-gray-400 hover:text-gray-600 transition-colors"><X size={20}/></button>
                  </div>

                  <div className="space-y-5">
                      <div>
                          <label className="text-xs font-bold text-gray-500 mb-2 block uppercase tracking-wide">Ödev Başlığı</label>
                          <input type="text" value={editAssignmentData.title} onChange={e=>setEditAssignmentData({...editAssignmentData, title: e.target.value})} className="w-full border border-gray-200 p-3.5 rounded-xl outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 transition-all font-semibold text-sm bg-gray-50 focus:bg-white text-gray-800"/>
                      </div>

                      <div>
                          <label className="text-xs font-bold text-gray-500 mb-2 block uppercase tracking-wide">Hedef Kitle</label>
                          <select 
                              value={editAssignmentData.targetType || 'class'} 
                              onChange={e => {
                                  const tType = e.target.value;
                                  setEditAssignmentData((prev) => ({
                                      ...prev,
                                      targetType: tType,
                                      targetStudent: '',
                                      targetClass: '',
                                      classes: []
                                  }));
                              }}
                              className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 transition-all cursor-pointer appearance-none"
                          >
                              <option value="class">Sınıf</option>
                              <option value="student">Öğrenci</option>
                          </select>
                      </div>

                      {(!editAssignmentData.targetType || editAssignmentData.targetType === 'class') ? (
                          <div>
                              <label className="text-xs font-bold text-gray-500 mb-2 block uppercase tracking-wide">Atanan Sınıflar</label>
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100 max-h-40 overflow-y-auto">
                                  {Object.keys(classes).sort().map(cls => (
                                      <label key={cls} className="flex items-center gap-2 cursor-pointer group">
                                          <input type="checkbox" checked={editAssignmentData.classes.includes(cls)} onChange={() => {
                                              setEditAssignmentData((prev) => ({
                                                  ...prev,
                                                  classes: prev.classes.includes(cls) ? prev.classes.filter((c) => c !== cls) : [...prev.classes, cls]
                                              }));
                                          }} className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500 cursor-pointer"/>
                                          <span className="text-sm font-semibold text-gray-700 group-hover:text-orange-600 transition-colors">{formatClassLabel(cls)}</span>
                                      </label>
                                  ))}
                              </div>
                          </div>
                      ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                  <label className="text-xs font-bold text-gray-500 mb-2 block uppercase tracking-wide">Sınıf</label>
                                  <select 
                                      value={editAssignmentData.targetClass || editAssignmentData.classes?.[0] || ''} 
                                      onChange={e => {
                                          const cls = e.target.value;
                                          setEditAssignmentData((prev) => ({
                                              ...prev,
                                              targetClass: cls,
                                              targetStudent: '',
                                              classes: cls ? [cls] : []
                                          }));
                                      }}
                                      className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-sm font-semibold text-gray-700 outline-none focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 transition-all cursor-pointer appearance-none"
                                  >
                                      <option value="">Sınıf Seçiniz</option>
                                      {Object.keys(classes).sort().map(cls => (
                                          <option key={cls} value={cls}>{formatClassLabel(cls)}</option>
                                      ))}
                                  </select>
                              </div>
                              <div>
                                  <label className="text-xs font-bold text-gray-500 mb-2 block uppercase tracking-wide">Öğrenci</label>
                                  <select 
                                      value={editAssignmentData.targetStudent || ''} 
                                      onChange={e => {
                                          const val = e.target.value;
                                          setEditAssignmentData((prev) => ({
                                              ...prev,
                                              targetStudent: val
                                          }));
                                      }}
                                      disabled={!(editAssignmentData.targetClass || editAssignmentData.classes?.[0])}
                                      className="w-full bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-sm font-semibold text-gray-700 outline-none focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 transition-all cursor-pointer appearance-none disabled:opacity-50"
                                  >
                                      <option value="">Öğrenci Seçiniz</option>
                                      {(editAssignmentData.targetClass || editAssignmentData.classes?.[0]) && classes[editAssignmentData.targetClass || editAssignmentData.classes?.[0]]?.map((s) => (
                                          <option key={s} value={s}>{s}</option>
                                      ))}
                                  </select>
                               </div>
                          </div>
                      )}

                      <div>
                          <label className="text-xs font-bold text-gray-500 mb-2 block uppercase tracking-wide">Son Teslim Tarihi</label>
                          <input type="date" value={editAssignmentData.dueDate || ''} onChange={e=>setEditAssignmentData({...editAssignmentData, dueDate: e.target.value})} className="w-full border border-gray-200 p-3.5 rounded-xl outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 transition-all text-sm font-semibold bg-gray-50 focus:bg-white text-gray-700"/>
                      </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 mt-6">
                      <button onClick={() => setEditAssignmentData(null)} className="px-5 py-2.5 text-gray-500 hover:bg-gray-50 rounded-xl text-sm font-bold transition-colors">İptal</button>
                      <button onClick={handleUpdateAssignment} className="px-6 py-2.5 bg-orange-500 text-white hover:bg-orange-600 rounded-xl text-sm font-bold transition-colors shadow-sm shadow-orange-200 flex items-center gap-2">
                          <Save size={16}/> Değişiklikleri Kaydet
                      </button>
                  </div>
              </div>
          </ModalBackdrop>
      )}

      {homeworkTab === 'reports' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col min-h-[500px]">
              <div className="p-6 bg-gray-50 border-b border-gray-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                      <h3 className="font-bold text-lg text-gray-900">Ödev Raporları</h3>
                      <p className="text-xs text-gray-500 mt-1">Öğrencilerin ödev ilerlemelerini takip edin.</p>
                  </div>
                  <div className="flex gap-3 w-full md:w-auto flex-col md:flex-row">
                      {/* Ödev Seçiniz Dropdown */}
                      <select 
                          value={selectedReportAssignment || ""} 
                          onChange={e => {
                              const chosenId = e.target.value;
                              setSelectedReportAssignment(chosenId);
                              
                              if (chosenId && reportFilterClass) {
                                  const chosenAsgn = visibleAssignments.find((a: any) => String(a.id) === String(chosenId));
                                  if (chosenAsgn) {
                                      const asgnCls = Array.isArray(chosenAsgn.classes) ? chosenAsgn.classes : (chosenAsgn.targetClass ? [chosenAsgn.targetClass] : []);
                                      const matches = asgnCls.some((c: string) => normalize(c) === normalize(reportFilterClass));
                                      if (!matches && asgnCls.length > 0) {
                                          setReportFilterClass(getCanonicalClass(asgnCls[0]));
                                      }
                                  }
                              }
                          }} 
                          className="w-full md:w-64 border border-gray-300 p-2.5 rounded-xl outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold bg-white cursor-pointer"
                      >
                          <option value="">-- Ödev Seçiniz --</option>
                          {reportFilterClass && assignmentsForSelectedClass.length > 0 ? (
                              <>
                                  <optgroup label={`${formatClassLabel(reportFilterClass)} Sınıfı Ödevleri (${assignmentsForSelectedClass.length})`}>
                                      {assignmentsForSelectedClass.map((a: any) => (
                                          <option key={a.id} value={a.id}>{a.title}</option>
                                      ))}
                                  </optgroup>
                                  {visibleAssignments.filter((a: any) => !assignmentsForSelectedClass.some((m: any) => m.id === a.id)).length > 0 && (
                                      <optgroup label="Diğer Sınıf Ödevleri">
                                          {visibleAssignments.filter((a: any) => !assignmentsForSelectedClass.some((m: any) => m.id === a.id)).map((a: any) => (
                                              <option key={a.id} value={a.id}>
                                                  {a.title} {a.classes?.length ? `(${a.classes.map(formatClassLabel).join(', ')})` : ''}
                                              </option>
                                          ))}
                                      </optgroup>
                                  )}
                              </>
                          ) : (
                              visibleAssignments.map((a: any) => (
                                  <option key={a.id} value={a.id}>
                                      {a.title} {a.classes?.length ? `(${a.classes.map(formatClassLabel).join(', ')})` : ''}
                                  </option>
                              ))
                          )}
                      </select>

                      {/* Sınıf Seçiniz Dropdown */}
                      <select 
                          value={getCanonicalClass(reportFilterClass) || ""} 
                          onChange={e => {
                              const chosenClass = e.target.value;
                              setReportFilterClass(chosenClass);

                              if (chosenClass) {
                                  const asgnsOfClass = visibleAssignments.filter((a: any) => {
                                      const asgnCls = Array.isArray(a.classes) ? a.classes : (a.targetClass ? [a.targetClass] : []);
                                      return asgnCls.some((c: string) => normalize(c) === normalize(chosenClass));
                                  });

                                  const currentBelongs = reportAssignment && (
                                      (Array.isArray(reportAssignment.classes) && reportAssignment.classes.some((c: string) => normalize(c) === normalize(chosenClass))) ||
                                      normalize(reportAssignment.targetClass) === normalize(chosenClass)
                                  );

                                  if (!currentBelongs && asgnsOfClass.length > 0) {
                                      setSelectedReportAssignment(asgnsOfClass[0].id);
                                  }
                              }
                          }} 
                          className="w-full md:w-40 border border-gray-300 p-2.5 rounded-xl outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold bg-white cursor-pointer"
                      >
                          <option value="">Tüm Sınıflar</option>
                          {allClasses.map((c: string) => {
                              const isTargetOfAssignment = reportAssignment && (
                                  (Array.isArray(reportAssignment.classes) && reportAssignment.classes.some((ac: string) => normalize(ac) === normalize(c))) ||
                                  normalize(reportAssignment.targetClass) === normalize(c)
                              );
                              return (
                                  <option key={c} value={c}>
                                      {formatClassLabel(c)} {isTargetOfAssignment ? '✓' : ''}
                                  </option>
                              );
                          })}
                      </select>
                  </div>
              </div>
              
              {reportAssignment ? (
                  <div className="overflow-x-auto flex-1">
                      <table className="w-full text-sm text-left">
                          <thead className="bg-white text-gray-500 font-bold text-[11px] uppercase tracking-wider border-b border-gray-100">
                              <tr>
                                  <th className="p-4 whitespace-nowrap">ÖĞRENCİ</th>
                                  <th className="p-4 whitespace-nowrap">SINIF</th>
                                  <th className="p-4 whitespace-nowrap">TAMAMLANMA</th>
                                  <th className="p-4 whitespace-nowrap">DOĞRULUK</th>
                                  <th className="p-4 whitespace-nowrap">DETAY (D|Y|T)</th>
                                  <th className="p-4 whitespace-nowrap">TAMAMLAMA DERECESİ (VERİMLİLİK)</th>
                                  {reportAssignment.type === 'pdf' && (
                                      <th className="p-4 whitespace-nowrap text-right">PDF YANITLARI</th>
                                  )}
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                              {assignedStudents.map((student: any) => {
                                  const prog = getStudentProgress(student);
                                  const isPdfReport = reportAssignment.type === 'pdf';
                                  const pdfFieldList: PdfInteractiveField[] = isPdfReport
                                      ? (reportAssignment.pdfFields || reportAssignment.questions || [])
                                      : [];
                                  const pdfGrading = isPdfReport && prog?.pdfAnswers
                                      ? evaluatePdfAnswers(pdfFieldList, prog.pdfAnswers)
                                      : null;

                                  const totalQ = isPdfReport
                                      ? (pdfGrading ? (pdfGrading.gradableCount || pdfFieldList.length) : pdfFieldList.length)
                                      : (reportAssignment.questions?.length || 0);
                                  const isCompleted = Boolean(prog?.completed);
                                  const remainingCount = prog?.remainingIndices?.length ?? (isCompleted ? 0 : totalQ);
                                  const completedCount = isPdfReport
                                      ? (pdfFieldList.length > 0
                                          ? (isCompleted ? pdfFieldList.length : Math.min(pdfFieldList.length, prog?.answeredCount ?? (pdfGrading?.answeredFields || 0)))
                                          : (isCompleted ? 1 : 0))
                                      : Math.max(0, totalQ - remainingCount);
                                  const percent = isPdfReport
                                      ? (pdfFieldList.length > 0
                                          ? Math.min(100, Math.round((completedCount / pdfFieldList.length) * 100))
                                          : (isCompleted ? 100 : 0))
                                      : (totalQ > 0 ? Math.min(100, Math.round((completedCount / totalQ) * 100)) : 0);
                                  
                                  const correctAnswers = pdfGrading
                                      ? (pdfGrading.gradableCount > 0 ? pdfGrading.correctCount : pdfGrading.answeredFields)
                                      : (prog?.correctCount || 0);
                                  const incorrectAnswers = pdfGrading
                                      ? pdfGrading.incorrectCount
                                      : (prog?.incorrectCount || 0);
                                  
                                  const hasStarted = !!prog && (
                                      prog.completed ||
                                      correctAnswers > 0 ||
                                      incorrectAnswers > 0 ||
                                      (prog.pdfAnswers && Object.keys(prog.pdfAnswers).length > 0) ||
                                      Boolean(prog.studentNote) ||
                                      (prog.remainingIndices !== undefined && prog.remainingIndices.length < totalQ)
                                  );

                                  const totalAttempts = correctAnswers + incorrectAnswers;
                                  const accuracyPercent = isPdfReport && pdfGrading
                                      ? (pdfGrading.gradableCount > 0 ? pdfGrading.accuracyPercent : (isCompleted ? 100 : 0))
                                      : (totalAttempts > 0
                                          ? Math.min(100, Math.round((correctAnswers / totalAttempts) * 100))
                                          : (totalQ > 0 ? Math.min(100, Math.round((correctAnswers / totalQ) * 100)) : 0));

                                  return (
                                      <tr key={student.id} className="hover:bg-gray-50/50 transition-colors">
                                          <td className="p-4 font-semibold text-gray-800">{student.name}</td>
                                          <td className="p-4 text-gray-600 font-medium">{formatClassLabel(student.classLevel)}</td>
                                          <td className="p-4 text-amber-700 font-bold text-sm tabular-nums">%{percent}</td>
                                          <td className="p-4 tabular-nums">
                                              {hasStarted ? (
                                                  <span className={`font-bold text-sm ${
                                                      accuracyPercent >= 85 ? 'text-emerald-600' :
                                                      accuracyPercent >= 50 ? 'text-amber-500' : 'text-red-500'
                                                  }`}>
                                                      %{accuracyPercent}
                                                  </span>
                                              ) : (
                                                  <span className="text-gray-400 font-medium text-sm">-</span>
                                              )}
                                          </td>
                                          <td className="p-4 tabular-nums">
                                              {hasStarted ? (
                                                  isPdfReport && pdfFieldList.length === 0 ? (
                                                      <span className="text-emerald-600 font-bold text-xs">
                                                          {isCompleted ? 'PDF İncelendi' : 'Devam Ediyor'}
                                                      </span>
                                                  ) : (
                                                      <div className="font-semibold text-xs flex items-center gap-1.5">
                                                          <span className="text-emerald-600">D:{correctAnswers}</span>
                                                          <span className="text-gray-300 font-normal">|</span>
                                                          <span className="text-red-500">Y:{incorrectAnswers}</span>
                                                          <span className="text-gray-300 font-normal">|</span>
                                                          <span className="text-emerald-500">T:{totalQ}</span>
                                                      </div>
                                                  )
                                              ) : (
                                                  <span className="text-gray-400 font-medium text-[13px]">Başlamadı</span>
                                              )}
                                          </td>
                                           <td className="p-4">
                                               {hasStarted ? (() => {
                                                   const efficiencyScore =
                                                       totalAttempts > 0
                                                           ? Math.min(100, Math.round((correctAnswers / totalAttempts) * 100))
                                                           : (isPdfReport && isCompleted ? 100 : 0);
                                                   return (
                                                       <div className="flex flex-col gap-1">
                                                           <div className="flex items-center gap-2">
                                                               <span className={`font-black text-sm tabular-nums ${
                                                                   efficiencyScore >= 90 ? 'text-emerald-600' :
                                                                   efficiencyScore >= 75 ? 'text-teal-600' :
                                                                   efficiencyScore >= 50 ? 'text-amber-500' :
                                                                   'text-red-500'
                                                               }`}>
                                                                   %{efficiencyScore}
                                                               </span>
                                                               {incorrectAnswers === 0 && isCompleted ? (
                                                                   <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded font-black tracking-wider flex items-center gap-0.5">
                                                                       🏆 HATASIZ
                                                                   </span>
                                                               ) : (
                                                                   <span className="text-[10px] text-gray-400 font-mono">
                                                                       ({correctAnswers}/{totalAttempts || totalQ})
                                                                   </span>
                                                               )}
                                                           </div>
                                                           <div className="w-28 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                               <div className={`h-full rounded-full transition-all ${
                                                                   efficiencyScore >= 90 ? 'bg-emerald-500' :
                                                                   efficiencyScore >= 75 ? 'bg-teal-500' :
                                                                   efficiencyScore >= 50 ? 'bg-amber-500' :
                                                                   'bg-red-500'
                                                               }`} style={{ width: `${Math.min(100, Math.max(0, efficiencyScore))}%` }}></div>
                                                           </div>
                                                       </div>
                                                   );
                                               })() : (
                                                   <span className="text-gray-400 font-medium text-sm">-</span>
                                               )}
                                           </td>
                                           {isPdfReport && (
                                               <td className="p-4 text-right whitespace-nowrap">
                                                   {hasStarted ? (
                                                       <button
                                                           type="button"
                                                           onClick={() =>
                                                               setInspectingPdfStudent({
                                                                   student,
                                                                   assignment: reportAssignment,
                                                                   progress: prog,
                                                               })
                                                           }
                                                           className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold transition-colors cursor-pointer"
                                                       >
                                                           <Eye size={13} /> Yanıtları Gör
                                                       </button>
                                                   ) : (
                                                       <span className="text-xs text-gray-400">-</span>
                                                   )}
                                               </td>
                                           )}
                                      </tr>
                                  );
                              })}
                              {assignedStudents.length === 0 && (
                                  <tr>
                                      <td colSpan={reportAssignment.type === 'pdf' ? 7 : 6} className="p-8 text-center text-gray-400 italic">
                                          {reportFilterClass 
                                              ? `${formatClassLabel(reportFilterClass)} sınıfında bu ödeve atanmış kayıtlı öğrenci bulunmuyor.`
                                              : 'Bu ödevin atandığı sınıflarda kayıtlı öğrenci bulunmuyor.'}
                                      </td>
                                  </tr>
                              )}
                          </tbody>
                      </table>
                  </div>
              ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-12 text-gray-400 text-center">
                      <BarChart2 size={48} className="mb-4 opacity-50"/>
                      <p className="font-semibold text-gray-700">Raporları görüntülemek için yukarıdan bir ödev seçin.</p>
                      {reportFilterClass && assignmentsForSelectedClass.length > 0 && (
                          <div className="mt-4 flex flex-col items-center">
                              <p className="text-xs text-gray-500 mb-2">{formatClassLabel(reportFilterClass)} sınıfı için {assignmentsForSelectedClass.length} ödev bulundu:</p>
                              <div className="flex flex-wrap gap-2 justify-center max-w-lg">
                                  {assignmentsForSelectedClass.map((a: any) => (
                                      <button 
                                          key={a.id} 
                                          onClick={() => setSelectedReportAssignment(a.id)}
                                          className="text-xs font-bold px-3 py-1.5 bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors cursor-pointer"
                                      >
                                          {a.title}
                                      </button>
                                  ))}
                              </div>
                          </div>
                      )}
                  </div>
              )}
          </div>
      )}

      {homeworkTab === 'badges' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-8 animate-in fade-in slide-in-from-bottom-2">
              <div className="flex items-center justify-between">
                <div>
                   <h3 className="font-bold text-xl text-emerald-900">Rozet Yönetimi</h3>
                   <p className="text-sm text-gray-500 mt-1">Öğrencileri ödüllendirmek için başarı rozetleri tanımlayın.</p>
                </div>
                <button 
                    onClick={() => handleUpdateBadges([...badges, { id: Date.now(), title: 'Yeni Rozet', threshold: 50, emoji: '🏆' }])}
                    className="bg-orange-500 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-orange-600 transition-all text-sm flex items-center gap-2"
                >
                    <PlusCircle size={18}/> Yeni Rozet Ekle
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(badges || []).map((badge: any, index: number) => (
                    <div key={badge.id} className="p-6 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col gap-4 relative group">
                        <button 
                            onClick={() => handleUpdateBadges(badges.filter((_, i) => i !== index))}
                            className="absolute top-2 right-2 p-1.5 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                        >
                            <Trash2 size={16}/>
                        </button>
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-sm border border-gray-100">
                                <input 
                                    className="w-full text-center bg-transparent outline-none"
                                    value={badge.emoji}
                                    onChange={e => {
                                        const newBadges = [...badges];
                                        newBadges[index].emoji = e.target.value;
                                        handleUpdateBadges(newBadges);
                                    }}
                                />
                            </div>
                            <div className="flex-1">
                                <input 
                                    className="w-full bg-transparent font-bold text-gray-800 outline-none border-b border-transparent focus:border-emerald-300"
                                    value={badge.title}
                                    placeholder="Rozet Adı"
                                    onChange={e => {
                                        const newBadges = [...badges];
                                        newBadges[index].title = e.target.value;
                                        handleUpdateBadges(newBadges);
                                    }}
                                />
                                <div className="mt-2 flex items-center gap-2">
                                    <Star size={14} className="text-orange-500"/>
                                    <input 
                                        type="number"
                                        className="w-16 bg-transparent text-xs font-black text-orange-600 outline-none border-b border-transparent focus:border-orange-300"
                                        value={badge.threshold}
                                        onChange={e => {
                                            const newBadges = [...badges];
                                            newBadges[index].threshold = parseInt(e.target.value) || 0;
                                            handleUpdateBadges(newBadges);
                                        }}
                                    />
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">DOĞRU EŞİĞİ</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
                {(!badges || badges.length === 0) && (
                    <div className="col-span-full">
                        <EmptyState
                            icon={<Award size={22} />}
                            title="Henüz hiç rozet tanımlanmamış"
                            description="Öğrencilerin doğru soru eşiklerine göre kazanacağı başarı rozetlerini yukarıdan ekleyebilirsiniz."
                            accent="amber"
                            compact
                        />
                    </div>
                )}
              </div>
          </div>
      )}

      {/* Teacher Report: Inspect Student PDF Answers Modal */}
      {inspectingPdfStudent && (() => {
          const { student, assignment, progress } = inspectingPdfStudent;
          const fields: PdfInteractiveField[] = Array.isArray(assignment?.pdfFields)
              ? assignment.pdfFields
              : (Array.isArray(assignment?.questions) ? assignment.questions : []);
          const evalResult = evaluatePdfAnswers(fields, progress?.pdfAnswers || {});
          const isCompleted = Boolean(progress?.completed);
          const updatedAtFormatted = progress?.updatedAt
              ? new Date(progress.updatedAt).toLocaleString('tr-TR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                })
              : null;

          const getFieldTypeLabel = (type: string) => {
              if (type === 'coktanSecmeli') return 'Çoktan Seçmeli';
              if (type === 'bosluk') return 'Boşluk Doldurma';
              if (type === 'eslestirme') return 'Eşleştirme';
              return 'Soru';
          };

          return (
              <ModalBackdrop
                  onClose={() => setInspectingPdfStudent(null)}
                  className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
              >
                  <div
                      onMouseDown={(e) => e.stopPropagation()}
                      className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-3xl max-h-[88dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
                  >
                      {/* Header */}
                      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4 bg-gray-50/70">
                          <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-bold text-lg text-gray-900 truncate">
                                      {student?.name || 'Öğrenci'}
                                  </h3>
                                  {student?.classLevel && (
                                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-gray-200/70 text-gray-700">
                                          {formatClassLabel(student.classLevel)}
                                      </span>
                                  )}
                                  <span
                                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                                          isCompleted
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                              : 'bg-amber-50 text-amber-700 border-amber-200'
                                      }`}
                                  >
                                      {isCompleted ? 'Tamamlandı' : 'Taslak / Devam Ediyor'}
                                  </span>
                              </div>
                              <p className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="font-semibold text-gray-700">{assignment?.title || 'PDF Ödevi'}</span>
                                  {updatedAtFormatted && (
                                      <>
                                          <span>•</span>
                                          <span>Son kayıt: {updatedAtFormatted}</span>
                                      </>
                                  )}
                              </p>
                          </div>
                          <button
                              type="button"
                              onClick={() => setInspectingPdfStudent(null)}
                              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer shrink-0"
                              aria-label="Kapat"
                          >
                              <X size={18} />
                          </button>
                      </div>

                      {/* Body */}
                      <div className="flex-1 overflow-y-auto p-6 space-y-5">
                          {/* Summary KPI Strip */}
                          {fields.length === 0 ? (
                              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                                  <CheckCircle size={20} className="text-emerald-600 shrink-0" />
                                  <div>
                                      <div className="text-sm font-bold text-emerald-900">
                                          {isCompleted ? 'PDF İncelendi ve Tamamlandı' : 'PDF Ödevi Görüntülendi'}
                                      </div>
                                      <p className="text-xs text-emerald-700 mt-0.5">
                                          Bu PDF ödevinde etkileşimli yanıt alanı bulunmuyor.
                                      </p>
                                  </div>
                              </div>
                          ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                          Yanıtlanan
                                      </div>
                                      <div className="text-xl font-black text-gray-900 mt-1 tabular-nums">
                                          {evalResult.answeredFields}
                                          <span className="text-sm font-semibold text-gray-400">/{evalResult.totalFields}</span>
                                      </div>
                                  </div>
                                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                                          Doğru
                                      </div>
                                      <div className="text-xl font-black text-emerald-700 mt-1 tabular-nums">
                                          {evalResult.correctCount}
                                      </div>
                                  </div>
                                  <div className="p-3.5 rounded-xl bg-red-50/70 border border-red-200">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-red-700">
                                          Yanlış
                                      </div>
                                      <div className="text-xl font-black text-red-600 mt-1 tabular-nums">
                                          {evalResult.incorrectCount}
                                      </div>
                                  </div>
                                  <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-200">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-orange-700">
                                          Başarı Oranı
                                      </div>
                                      <div className="text-xl font-black text-orange-600 mt-1 tabular-nums">
                                          {evalResult.gradableCount > 0 ? `%${evalResult.accuracyPercent}` : 'Manuel'}
                                      </div>
                                  </div>
                              </div>
                          )}

                          {/* Student Note (if any) */}
                          {progress?.studentNote && String(progress.studentNote).trim().length > 0 && (
                              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1">
                                      Öğrenci Notu
                                  </div>
                                  <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                                      {progress.studentNote}
                                  </p>
                              </div>
                          )}

                          {/* Per-question Breakdown */}
                          {evalResult.details.length > 0 && (
                              <div className="space-y-2.5">
                                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                                      Soru Bazlı Yanıt Dökümü
                                  </h4>
                                  <div className="space-y-2.5">
                                      {evalResult.details.map((d) => {
                                          const statusStyle =
                                              !d.hasKey
                                                  ? 'bg-gray-100 text-gray-700 border-gray-200'
                                                  : d.isCorrect
                                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                  : !d.answered
                                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                  : 'bg-red-50 text-red-700 border-red-200';
                                          const statusText = !d.hasKey
                                              ? 'Öğretmen İncelemesi'
                                              : d.type === 'eslestirme' && typeof d.subTotal === 'number'
                                              ? `${d.subCorrect ?? 0}/${d.subTotal} Doğru`
                                              : d.isCorrect
                                              ? 'Doğru'
                                              : !d.answered
                                              ? 'Boş'
                                              : 'Yanlış';

                                          return (
                                              <div
                                                  key={d.fieldId}
                                                  className="p-4 rounded-xl border border-gray-200 bg-white hover:border-gray-300 transition-colors"
                                              >
                                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                          <span className="w-6 h-6 rounded-lg bg-orange-100 text-orange-700 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                                                              {d.order}
                                                          </span>
                                                          <span className="font-semibold text-sm text-gray-900">
                                                              {d.label}
                                                          </span>
                                                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                                                              {getFieldTypeLabel(d.type)}
                                                          </span>
                                                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 tabular-nums">
                                                              Sayfa {d.pageNumber}
                                                          </span>
                                                      </div>
                                                      <span
                                                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 tabular-nums ${statusStyle}`}
                                                      >
                                                          {statusText}
                                                      </span>
                                                  </div>

                                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5 text-xs">
                                                      <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-100">
                                                          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                                                              Öğrenci Yanıtı
                                                          </div>
                                                          <div className="font-semibold text-gray-800 break-words">
                                                              {d.studentDisplay}
                                                          </div>
                                                      </div>
                                                      {d.hasKey && (
                                                          <div className="p-2.5 rounded-lg bg-emerald-50/40 border border-emerald-100">
                                                              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 mb-1">
                                                                  Beklenen Cevap
                                                              </div>
                                                              <div className="font-semibold text-emerald-900 break-words">
                                                                  {d.expectedDisplay}
                                                              </div>
                                                          </div>
                                                      )}
                                                  </div>
                                              </div>
                                          );
                                      })}
                                  </div>
                              </div>
                          )}
                      </div>

                      {/* Footer */}
                      <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50/70 flex items-center justify-between gap-3">
                          <button
                              type="button"
                              onClick={() => handleDownloadExcel(assignment)}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                              <Download size={14} /> PDF İndir
                          </button>
                          <button
                              type="button"
                              onClick={() => setInspectingPdfStudent(null)}
                              className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                              Kapat
                          </button>
                      </div>
                  </div>
              </ModalBackdrop>
          );
      })()}
  </div>
);
};
