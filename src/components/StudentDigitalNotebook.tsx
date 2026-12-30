import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Search, Bot, User, Sparkles, BookOpen, Loader2, Save, Plus, Clock, FileText, ArrowRight, Trash2 } from 'lucide-react';
import { db } from '../lib/firebase';
import { ConfirmModal } from './ui/Modals';
import { QuickStudentEmptyState } from './ui/QuickStudentEmptyState';
import { sanitizeAiMessages } from '../utils/piiSanitizer';

export const StudentDigitalNotebook = ({ state, actions }: { state: any, actions?: any }) => {
  const { currentUser, selectedStudent, selectedClass, classes, activeSchoolId, aiEnabled: stateAiEnabled } = state;
  const isAiEnabled = stateAiEnabled !== false;
  const isStudent = currentUser?.role === 'student' || currentUser?.role === 'öğrenci';
  const [studentId, setStudentId] = useState<string | null>(isStudent ? currentUser?.id : null);
  const [studentName, setStudentName] = useState<string | null>(isStudent ? currentUser?.name || currentUser?.username : null);
  
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<any[]>([]);
  const [savedResearches, setSavedResearches] = useState<any[]>([]);
  
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [savingResearch, setSavingResearch] = useState(false);
  const [deleteResearchId, setDeleteResearchId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isStudent) {
      setStudentId(currentUser.id);
      setStudentName(currentUser.name || currentUser.username);
    } else {
      if (selectedStudent) {
        const fetchStudent = async () => {
            let foundId = null;
            let foundName = null;
            
            if (state.users) {
                const user = state.users.find((u: any) => (u.name === selectedStudent || u.username === selectedStudent) && u.role === 'student');
                if (user) {
                    foundId = user.id;
                    foundName = user.name || user.username;
                }
            }
            
            if (!foundId) {
                const userColName = activeSchoolId === 'default' ? 'users' : (activeSchoolId ? `users_${activeSchoolId}` : 'users');
                const q = query(collection(db, userColName), where('role', '==', 'student'));
                const snap = await getDocs(q);
                snap.forEach(d => {
                  const ud = d.data();
                  if (ud.name === selectedStudent || ud.username === selectedStudent) {
                    foundId = d.id;
                    foundName = ud.name || ud.username;
                  }
                });
            }
            
            setStudentId(foundId);
            setStudentName(foundName);
        };
        fetchStudent();
      } else {
        setStudentId(null);
        setStudentName(null);
      }
    }
  }, [selectedStudent, isStudent, activeSchoolId, currentUser]);

  useEffect(() => {
    if (!studentId) {
       setLoading(false);
       return;
    }
    const loadChat = async () => {
      setLoading(true);
      try {
        const docRef = doc(db, 'research_chats', studentId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.messages && Array.isArray(data.messages) && data.messages.length > 0) {
            setMessages(data.messages);
          } else {
            setMessages([{ role: 'model', text: 'Merhaba! Ben senin eğitim ve araştırma asistanınım. Hangi konuda araştırma yapmak istersin?' }]);
          }
          if (data.savedResearches) {
            setSavedResearches(data.savedResearches);
          }
        } else {
          setMessages([{ role: 'model', text: 'Merhaba! Ben senin eğitim ve araştırma asistanınım. Hangi konuda araştırma yapmak istersin?' }]);
        }
      } catch (err) {
        console.error("Error loading chat:", err);
      }
      setLoading(false);
    };
    loadChat();
  }, [studentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const saveState = async (newMessages: any[], newSaved: any[]) => {
    if (!studentId) return;
    try {
      const docRef = doc(db, 'research_chats', studentId);
      await setDoc(docRef, { messages: newMessages, savedResearches: newSaved }, { merge: true });
    } catch (err) {
      console.error("Error saving chat:", err);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || sending || !isAiEnabled) return;
    const userText = input.trim();
    setInput('');
    const newMsgs = [...messages, { role: 'user', text: userText }];
    setMessages(newMsgs);
    setSending(true);
    await saveState(newMsgs, savedResearches);

    try {
      const sanitizedMsgs = sanitizeAiMessages(newMsgs, [studentName, currentUser?.name]);
      const res = await fetch('/api/research-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: sanitizedMsgs })
      });
      const data = await res.json();
      if (data.text) {
        const finalMsgs = [...newMsgs, { role: 'model', text: data.text }];
        setMessages(finalMsgs);
        await saveState(finalMsgs, savedResearches);
      }
    } catch (err) {
      console.error("Chat error:", err);
      setMessages([...newMsgs, { role: 'model', text: 'Üzgünüm, bir hata oluştu. Lütfen tekrar dene.' }]);
    }
    setSending(false);
  };

  const handleSaveResearch = async () => {
     if (messages.length <= 1 || savingResearch) return; // Only default message
     setSavingResearch(true);
     try {
       let title = "İsimsiz Araştırma";
       if (isAiEnabled) {
         const sanitizedMsgs = sanitizeAiMessages(messages, [studentName, currentUser?.name]);
         const res = await fetch('/api/generate-title', {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ messages: sanitizedMsgs })
         });
         const data = await res.json();
         title = data.title || "İsimsiz Araştırma";
       }

       const newSaved = [{ id: Date.now().toString(), title, date: new Date().toISOString(), messages: [...messages] }, ...savedResearches];
       setSavedResearches(newSaved);
       await saveState(messages, newSaved);
     } catch (err) {
       console.error("Save research error:", err);
       const title = "İsimsiz Araştırma";
       const newSaved = [{ id: Date.now().toString(), title, date: new Date().toISOString(), messages: [...messages] }, ...savedResearches];
       setSavedResearches(newSaved);
       await saveState(messages, newSaved);
     }
     setSavingResearch(false);
  };

  const handleNewResearch = async () => {
     const newMsgs = [{ role: 'model', text: 'Merhaba! Ben senin eğitim ve araştırma asistanınım. Hangi konuda araştırma yapmak istersin?' }];
     setMessages(newMsgs);
     await saveState(newMsgs, savedResearches);
  };

  const handleLoadSaved = async (id: string) => {
     const found = savedResearches.find(r => r.id === id);
     if (found) {
        setMessages(found.messages);
        await saveState(found.messages, savedResearches);
     }
  };

  const executeDeleteResearch = async (id: string) => {
      const newSaved = savedResearches.filter(r => r.id !== id);
      setSavedResearches(newSaved);
      await saveState(messages, newSaved);
  };

  const handleDeleteResearch = async (id: string) => {
      if (actions?.requestConfirm) {
          actions.requestConfirm("Bu araştırmayı silmek istediğinize emin misiniz?", async () => {
              await executeDeleteResearch(id);
          });
      } else {
          setDeleteResearchId(id);
      }
  };

  if (!isStudent && !selectedStudent) {
    return (
      <div className="mt-6">
        <QuickStudentEmptyState
          icon={<BookOpen size={28} />}
          title="Öğrenci Seçiniz"
          description="Dijital Defter ve araştırma kayıtlarını görüntülemek için aşağıdan sınıf ve öğrenci seçin veya son çalıştığınız öğrencilerden birine tıklayın."
          classes={classes || {}}
          activeSchoolId={activeSchoolId}
          selectedClass={selectedClass}
          accent="blue"
          onSelectStudent={(cls, student) => {
            actions?.setSelectedClass?.(cls);
            actions?.setSelectedStudent?.(student);
          }}
        />
      </div>
    );
  }

  if (loading) {
    return <div className="p-12 text-center text-blue-600 font-bold flex items-center justify-center gap-3">
        <Loader2 className="animate-spin" size={24} />
        Asistan Yükleniyor...
    </div>;
  }

  if (!isStudent && selectedStudent) {
    return (
        <div className="max-w-5xl mx-auto mt-6 space-y-6 pb-12 animate-in fade-in duration-500">
          <div className="bg-white p-8 rounded-3xl border border-blue-100 shadow-sm">
            <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2 border-b border-gray-100 pb-4">
                <FileText className="text-blue-600" size={24} />
                Öğrencinin Yaptığı Araştırmalar (Dijital Defter)
            </h3>
            {savedResearches.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedResearches.map((r, idx) => (
                        <div key={idx} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                            <div className="font-bold text-gray-800 mb-1">{r.title || 'İsimsiz Araştırma'}</div>
                            <div className="text-xs text-gray-500">
                                {new Date(r.date).toLocaleDateString('tr-TR')}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-gray-500 text-center py-6 border border-dashed border-gray-200 rounded-2xl">
                    Öğrencinin henüz dijital defterde kaydettiği bir araştırma başlığı bulunmuyor.
                </div>
            )}
          </div>
        </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto mt-6 space-y-6 pb-12 animate-in fade-in duration-500">
        <div className="flex flex-col min-h-[460px] h-[calc(100dvh-180px)] max-h-[700px] bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white shrink-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
                <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-sm">
                    <Sparkles size={24} className="text-blue-100" />
                </div>
                <div>
                    <h2 className="text-xl font-black">
                        {!isStudent && studentName ? `${studentName} - Araştırma Asistanı` : 'Yapay Zeka Araştırma Asistanı'}
                    </h2>
                    <p className="text-blue-100 text-sm font-medium opacity-90">
                        Öğrenmek istediğin her şeyi sorabilir, birlikte araştırma yapabiliriz.
                    </p>
                </div>
            </div>
            {isStudent && (
                <div className="flex flex-wrap gap-2">
                    <button 
                        onClick={handleSaveResearch}
                        disabled={savingResearch}
                        className="bg-white text-blue-700 hover:bg-blue-50 px-4 py-2 rounded-xl font-bold text-sm transition-colors flex items-center gap-2 disabled:opacity-70 cursor-pointer"
                    >
                        {savingResearch ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} 
                        {savingResearch ? "Kaydediliyor..." : "Araştırmayı Kaydet"}
                    </button>
                    <button 
                        onClick={handleNewResearch}
                        className="bg-white text-blue-700 hover:bg-blue-50 px-4 py-2 rounded-xl font-bold text-sm transition-colors flex items-center gap-2 cursor-pointer"
                    >
                        <Plus size={16} /> Yeni Araştırma
                    </button>
                </div>
            )}
          </div>

          {/* Chat Area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
            {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-indigo-100 text-indigo-600' : 'bg-blue-100 text-blue-600'}`}>
                        {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                    </div>
                    <div className={`max-w-[75%] p-4 rounded-2xl shadow-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white border border-gray-100 text-gray-800 rounded-tl-none'}`}>
                        <div className="text-sm leading-relaxed prose prose-sm max-w-none prose-blue"><ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown></div>
                    </div>
                </div>
            ))}
            {sending && (
                <div className="flex gap-4 flex-row">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-blue-100 text-blue-600">
                        <Bot size={20} />
                    </div>
                    <div className="max-w-[75%] p-4 rounded-2xl shadow-sm bg-white border border-gray-100 text-gray-800 rounded-tl-none flex items-center gap-2">
                        <Loader2 size={16} className="animate-spin text-blue-600" />
                        <span className="text-sm text-gray-500 font-medium">Asistan düşünüyor...</span>
                    </div>
                </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          {isStudent && (
              <div className="p-4 bg-white border-t border-gray-100 shrink-0">
                {isAiEnabled ? (
                  <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-3 relative">
                      <input 
                          type="text" 
                          value={input}
                          onChange={e => setInput(e.target.value)}
                          placeholder="Ne hakkında araştırma yapmak istersin?"
                          className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-inner"
                          disabled={sending}
                      />
                      <button 
                          type="submit"
                          disabled={!input.trim() || sending}
                          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 text-white rounded-2xl px-6 flex items-center justify-center transition-colors shadow-sm cursor-pointer"
                      >
                          <Send size={20} />
                      </button>
                  </form>
                ) : (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-center text-xs font-semibold text-slate-600">
                    Bu kurumda yapay zekâ araştırma asistanı yönetici tarafından kapatılmıştır. Önceki kayıtlarınızı görüntülemeye devam edebilirsiniz.
                  </div>
                )}
              </div>
          )}
        </div>

        {/* Saved Researches */}
        {savedResearches.length > 0 && (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <FileText className="text-blue-600" size={20} />
                    Kaydedilen Araştırmalar
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedResearches.map(research => (
                        <div key={research.id} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl hover:border-blue-200 transition-colors flex flex-col">
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="font-bold text-gray-800 line-clamp-1">{research.title}</h4>
                                <span className="text-xs text-gray-400 flex items-center gap-1 shrink-0">
                                    <Clock size={12} />
                                    {new Date(research.date).toLocaleDateString('tr-TR')}
                                </span>
                            </div>
                            <p className="text-sm text-gray-500 line-clamp-2 mb-4 flex-1">
                                {research.messages.filter((m: any) => m.role === 'user').map((m: any) => m.text).join(' - ')}
                            </p>
                            <div className="mt-auto flex items-center justify-between">
                                <button 
                                    onClick={() => handleLoadSaved(research.id)}
                                    className="text-sm font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                                >
                                    Sohbeti Yükle <ArrowRight size={14} />
                                </button>
                                <button
                                    onClick={() => handleDeleteResearch(research.id)}
                                    className="text-red-500 hover:text-red-700 p-2 rounded-full hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Sil"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        )}

        <ConfirmModal
          isOpen={!!deleteResearchId}
          message="Bu araştırmayı silmek istediğinize emin misiniz?"
          confirmText="Evet, Sil"
          onConfirm={() => {
            if (deleteResearchId) {
              executeDeleteResearch(deleteResearchId);
            }
          }}
          onCancel={() => setDeleteResearchId(null)}
        />
    </div>
  );
};
