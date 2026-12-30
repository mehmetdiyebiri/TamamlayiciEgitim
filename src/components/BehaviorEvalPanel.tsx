import React from 'react';
import { Frown, Award, PlusCircle, MinusCircle, Meh, AlertTriangle, AlertOctagon, Undo2, Activity, X, FileText, Printer, AlertCircle, ShieldAlert } from 'lucide-react';
import { INITIAL_FORM_CONFIGS } from '../lib/constants';
import { buildActiveSchoolPortfolioList, formatClassLabel } from '../lib/utils';
import { QuickStudentEmptyState } from './ui/QuickStudentEmptyState';
import { ModalBackdrop } from './ui/Modals';
import { PrintButton } from './ui/ActionExportButton';
import { BehaviorCardIcon } from './ui/StatusIndicators';

export const BehaviorEvalPanel = ({ state, actions }: any) => {
  const {
    selectedStudent,
    selectedClass,
    activeSchoolId,
    behaviorConfig,
    activeBehaviorCard,
    behaviorLog,
    getBehaviorScore,
    schoolPortfolios = [],
    classes = {},
    users = [],
    currentUser,
    activeAcademicYear,
    viewingAcademicYear,
    academicArchives,
    schoolPrincipal = ''
  } = state;
  const {
    setActiveBehaviorCard,
    handleAddBehavior,
    handleAddCompensation,
    handleSoftDeleteBehavior,
    setSelectedClass,
    setSelectedStudent,
    getStudentAttendanceStatus,
    showToast
  } = actions;

  const [manualType, setManualType] = React.useState<'positive' | 'negative'>('positive');
  const [manualText, setManualText] = React.useState('');
  const [manualPoints, setManualPoints] = React.useState<string>('2');
  const [isManualSaving, setIsManualSaving] = React.useState(false);
  const [previewForm, setPreviewForm] = React.useState<{ title: string; html: string } | null>(null);
  const previewIframeRef = React.useRef<HTMLIFrameElement>(null);

  const handlePrintPreviewIframe = () => {
    const iframeWin = previewIframeRef.current?.contentWindow;
    if (iframeWin) {
      iframeWin.focus();
      iframeWin.print();
    } else {
      window.print();
    }
  };

  const parsedManualMagnitude = Math.max(0, Math.min(100, Math.abs(parseInt(manualPoints || '0', 10) || 0)));
  const signedManualScore = manualType === 'positive' ? parsedManualMagnitude : -parsedManualMagnitude;

  const handleSubmitManualBehavior = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualText.trim();
    if (!trimmed) {
      if (showToast) {
        showToast('Lütfen davranış için metin notu giriniz.', 'warning');
      }
      return;
    }
    setIsManualSaving(true);
    try {
      const targetCardId = manualType === 'positive' ? 'struggle_pos' : 'struggle_neg';
      const targetCard = behaviorConfig.cards.find((c: any) => c.id === targetCardId) || {
        id: targetCardId,
        name: manualType === 'positive' ? 'MANUEL OLUMLU' : 'MANUEL OLUMSUZ',
        score: signedManualScore
      };
      await handleAddBehavior(
        {
          text: trimmed,
          points: signedManualScore,
          isManual: true,
          cardId: targetCardId,
          customLabel: manualType === 'positive' ? 'MANUEL OLUMLU' : 'MANUEL OLUMSUZ'
        },
        targetCard
      );
      setManualText('');
    } finally {
      setIsManualSaving(false);
    }
  };

  const activeDisplayClasses =
    viewingAcademicYear &&
    viewingAcademicYear !== activeAcademicYear &&
    academicArchives?.[viewingAcademicYear]?.classes
      ? academicArchives[viewingAcademicYear].classes
      : classes;

  const canSelectStudent =
    currentUser?.role !== 'student' &&
    currentUser?.role !== 'öğrenci' &&
    typeof setSelectedStudent === 'function';

  const handleSelectWarningStudent = (student: { fullName: string; className: string }) => {
    if (!canSelectStudent) return;
    if (student.className && typeof setSelectedClass === 'function') {
      setSelectedClass(student.className);
    }
    setSelectedStudent(student.fullName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderNegativeStatus = () => {
    const activePortfolioRoster = buildActiveSchoolPortfolioList({
      classes: activeDisplayClasses,
      schoolPortfolios,
      users,
      getStudentAttendanceStatus,
      selectedStudent,
      selectedBehaviorLog: behaviorLog || []
    });

    const studentStatusList = activePortfolioRoster.map((entry) => {
      let totalScore = 0;
      (entry.behaviorLog || []).forEach((log: any) => {
        if (!log.isDeleted) {
          totalScore += Number(log.score) || 0;
        }
      });
      return {
        id: `${entry.className}__${entry.fullName}`,
        fullName: entry.fullName,
        className: entry.className,
        classLabel: entry.classLabel || formatClassLabel(entry.className),
        score: totalScore
      };
    });

    const group1 = studentStatusList.filter((s) => s.score <= -5 && s.score > -10);
    const group2 = studentStatusList.filter((s) => s.score <= -10 && s.score > -20);
    const group3 = studentStatusList.filter((s) => s.score <= -20 && s.score > -30);
    const group4 = studentStatusList.filter((s) => s.score <= -30 && s.score > -40);
    const group5 = studentStatusList.filter((s) => s.score <= -40);

    const renderGroupList = (
      items: typeof studentStatusList,
      scoreColorClass: string
    ) => {
      if (items.length === 0) {
        return <div className="text-xs text-gray-400 text-center py-2 italic">Öğrenci Yok</div>;
      }

      return items
        .slice()
        .sort((a, b) => (a.score - b.score) || a.fullName.localeCompare(b.fullName, 'tr'))
        .map((s) => {
          const isSelected = s.fullName === selectedStudent;
          return (
            <div
              key={s.id}
              onClick={canSelectStudent ? () => handleSelectWarningStudent(s) : undefined}
              role={canSelectStudent ? 'button' : undefined}
              tabIndex={canSelectStudent ? 0 : undefined}
              onKeyDown={canSelectStudent ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectWarningStudent(s);
                }
              } : undefined}
              title={canSelectStudent ? `${s.fullName} öğrencisinin davranış değerlendirmesine git` : undefined}
              className={`flex flex-col gap-1 text-xs p-2 rounded-lg transition-colors border ${
                isSelected
                  ? 'bg-red-50/90 border-red-200'
                  : 'border-transparent hover:bg-red-50 hover:border-red-100'
              } ${canSelectStudent ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="font-semibold text-gray-700 leading-snug">{s.fullName}</span>
                {s.classLabel && (
                  <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {s.classLabel}
                  </span>
                )}
              </div>
              <span className={`font-black ${scoreColorClass}`}>{s.score} Puan</span>
            </div>
          );
        });
    };

    return (
      <div className="mt-8 animate-in fade-in">
        <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
            <AlertOctagon className="text-red-600" size={24} />
            Davranış Takip Uyarı Listesi
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden flex flex-col">
               <div className="bg-red-50 px-4 py-3 border-b border-red-100 text-center">
                   <h4 className="font-bold text-red-800 text-sm leading-tight inline-flex items-center justify-center gap-1.5">
                     <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                     <span>Sözlü Uyarı Alacaklar</span>
                   </h4>
                   <div className="text-[10px] text-red-600 font-bold opacity-80 mt-1">Seviye 1 • (-5 ile -10 Arası)</div>
               </div>
               <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-64">
                   {renderGroupList(group1, 'text-red-600')}
               </div>
            </div>

            <div className="bg-white rounded-2xl border border-red-200 shadow-sm overflow-hidden flex flex-col">
               <div className="bg-red-100 px-4 py-3 border-b border-red-200 text-center">
                   <h4 className="font-bold text-red-900 text-sm leading-tight inline-flex items-center justify-center gap-1.5">
                     <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                     <span>Öğrenci Sözleşmesi Yapılacaklar</span>
                   </h4>
                   <div className="text-[10px] text-red-700 font-bold opacity-80 mt-1">Seviye 2 • (-10 ile -20 Arası)</div>
               </div>
               <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-64">
                   {renderGroupList(group2, 'text-red-600')}
               </div>
            </div>

            <div className="bg-white rounded-2xl border border-red-300 shadow-sm overflow-hidden flex flex-col">
               <div className="bg-red-200 px-4 py-3 border-b border-red-300 text-center">
                   <h4 className="font-bold text-red-900 text-sm leading-tight inline-flex items-center justify-center gap-1.5">
                     <ShieldAlert size={14} className="shrink-0" aria-hidden="true" />
                     <span>Öğrenci-Veli-Okul Sözleşmesi</span>
                   </h4>
                   <div className="text-[10px] text-red-700 font-bold opacity-80 mt-1">Seviye 3 • (-20 ile -30 Arası)</div>
               </div>
               <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-64">
                   {renderGroupList(group3, 'text-red-600')}
               </div>
            </div>

            <div className="bg-white rounded-2xl border border-red-400 shadow-sm overflow-hidden flex flex-col">
               <div className="bg-red-300 px-4 py-3 border-b border-red-400 text-center">
                   <h4 className="font-bold text-red-950 text-sm leading-tight inline-flex items-center justify-center gap-1.5">
                     <AlertOctagon size={14} className="shrink-0" aria-hidden="true" />
                     <span>İdare Tarafından Son Uyarı</span>
                   </h4>
                   <div className="text-[10px] text-red-900 font-bold opacity-85 mt-1">Seviye 4 • (-30 ile -40 Arası)</div>
               </div>
               <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-64">
                   {renderGroupList(group4, 'text-red-700')}
               </div>
            </div>

            <div className="bg-white rounded-2xl border border-red-500 shadow-sm overflow-hidden flex flex-col">
               <div className="bg-red-500 px-4 py-3 border-b border-red-600 text-center">
                   <h4 className="font-bold text-white text-sm leading-tight inline-flex items-center justify-center gap-1.5">
                     <AlertOctagon size={14} className="shrink-0" aria-hidden="true" />
                     <span>Disiplin Kuruluna Yönlendirilecekler</span>
                   </h4>
                   <div className="text-[10px] text-red-100 font-bold opacity-95 mt-1">Seviye 5 • (-40 ve altı)</div>
               </div>
               <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-64">
                   {renderGroupList(group5, 'text-red-700')}
               </div>
            </div>
        </div>
      </div>
    );
  };

  if (!selectedStudent) {
    return (
      <div className="space-y-6">
        <QuickStudentEmptyState
          icon={<Frown size={28} />}
          title="Öğrenci Seçiniz"
          description="Davranış notunu görüntülemek ve değerlendirmek için aşağıdan sınıf ve öğrenci seçin veya son çalıştığınız öğrencilerden birine tıklayın."
          classes={classes || {}}
          activeSchoolId={activeSchoolId}
          selectedClass={selectedClass}
          accent="blue"
          onSelectStudent={(cls, student) => {
            setSelectedClass?.(cls);
            setSelectedStudent?.(student);
          }}
        />
        
        {renderNegativeStatus()}
      </div>
    );
  }

  const activeCardObj = behaviorConfig.cards.find((c: any) => c.id === activeBehaviorCard);
  const activeBehaviors = behaviorConfig.behaviors[activeBehaviorCard] || [];

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      <div className="flex justify-between items-center">
         <h2 className="text-2xl font-black text-blue-900">Davranış Değerlendirmesi: {selectedStudent}</h2>
         <div className="bg-white px-5 py-2.5 rounded-xl border border-gray-200 shadow-sm font-bold text-sm">
             Davranış Puanı: <span className={getBehaviorScore >= 0 ? 'text-green-600' : 'text-red-600'}>{getBehaviorScore}</span>
         </div>
      </div>



      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
          <div className="lg:col-span-2 space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-y-4 gap-x-2 pb-4 mt-2 w-full overflow-visible">
          <div className="flex flex-wrap gap-3 p-1">
              {behaviorConfig.cards.filter((c:any) => ['struggle_pos', 'struggle_neg'].includes(c.id)).map((card: any) => {
                  const isActive = activeBehaviorCard === card.id;
                  return (
                      <button 
                          key={card.id} 
                          onClick={() => setActiveBehaviorCard(card.id)} 
                          className={`flex items-center gap-2 px-5 py-3 rounded-[20px] font-bold text-sm transition-all whitespace-nowrap shadow-sm border ${isActive ? 'bg-white text-gray-800 border-gray-300 ring-2 ring-gray-100 scale-105 transform' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}
                      >
                          {card.id === 'struggle_pos' && <PlusCircle size={16}/>}
                          {card.id === 'struggle_neg' && <MinusCircle size={16}/>}
                          {card.name}
                      </button>
                  )
              })}
          </div>
          <div className="flex flex-wrap gap-3 p-1 justify-end">
              {behaviorConfig.cards.filter((c:any) => ['white', 'yellow', 'red'].includes(c.id)).map((card: any) => {
                  const isActive = activeBehaviorCard === card.id;
                  let activeClass = '';
                  if (card.id === 'white') activeClass = 'bg-emerald-500 text-white border-emerald-600 shadow-md shadow-emerald-200 scale-105 transform';
                  if (card.id === 'yellow') activeClass = 'bg-yellow-400 text-yellow-900 border-yellow-500 shadow-md shadow-yellow-200 scale-105 transform';
                  if (card.id === 'red') activeClass = 'bg-red-500 text-white border-red-600 shadow-md shadow-red-200 scale-105 transform';

                  return (
                      <button 
                          key={card.id} 
                          onClick={() => setActiveBehaviorCard(card.id)} 
                          className={`flex items-center gap-2 px-5 py-3 rounded-[20px] font-bold text-sm transition-all whitespace-nowrap shadow-sm border ${isActive ? activeClass : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                      >
                          {card.id === 'white' && <Award size={16}/>}
                          {card.id === 'yellow' && <AlertTriangle size={16}/>}
                          {card.id === 'red' && <AlertOctagon size={16}/>}
                          {card.name}
                      </button>
                  )
              })}
          </div>
      </div>
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-white">
                      <h3 className="font-bold text-gray-900 flex items-center gap-2">Değerlendirme Kriterleri</h3>
                      <span className="text-xs font-black text-gray-800 px-2 py-1">Taban Puan: {activeCardObj?.score}</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                      {activeBehaviors.map((b: any, idx: number) => (
                          <div key={b.id || idx} className="p-4 flex justify-between items-center hover:bg-gray-50 transition-colors">
                              <div>
                                  <div className="font-bold text-gray-800 text-sm mb-1">{b.text}</div>
                                  <div className="text-xs text-gray-500">{b.task}</div>
                              </div>
                              {(() => {
                                  const textVal = b.text || '';
                                  const taskVal = b.task || '';
                                  const isAutoBehavior = b.isAuto || textVal.includes("Haftalık +20 Puan Başarısı") || textVal.includes("Aylık +50 Puan Başarısı") || taskVal.includes("Otomatik Alır");
                                  return (
                                      <button 
                                          onClick={() => handleAddBehavior(b, activeCardObj)} 
                                          disabled={isAutoBehavior}
                                          className={`shrink-0 ml-4 px-5 py-2.5 rounded-[12px] text-xs font-bold transition-all ${isAutoBehavior ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-100' : 'bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-100 hover:border-blue-200 shadow-sm'}`}
                                      >
                                          {isAutoBehavior ? 'OTOMATİK' : 'UYGULA'}
                                      </button>
                                  );
                              })()}
                          </div>
                      ))}
                      {activeBehaviors.length === 0 && (
                          <div className="p-8 text-center text-gray-400 text-sm font-medium">Bu karta ait davranış kriteri bulunmuyor.</div>
                      )}
                  </div>
              </div>
              
              {activeCardObj?.compensation !== undefined && activeCardObj?.compensation !== 0 && (
                  <div className="bg-orange-50 rounded-2xl shadow-sm border border-orange-100 p-5 flex justify-between items-center">
                      <div>
                          <h4 className="font-bold text-orange-800 text-sm flex items-center gap-2"><Undo2 size={16}/> Telafi Görevi</h4>
                          <p className="text-xs text-orange-600 mt-1">Öğrenci telafi görevini tamamladığında puanı iade edilir.</p>
                      </div>
                      <button onClick={() => {
                          const enforcedCard = { ...activeCardObj };
                          if (enforcedCard.id === 'yellow') enforcedCard.compensation = 2;
                          if (enforcedCard.id === 'red') enforcedCard.compensation = 5;
                          handleAddCompensation(enforcedCard);
                      }} className="bg-orange-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm shadow-orange-200 hover:bg-orange-600 transition-colors">
                          Telafi Ekle (+{activeCardObj.id === 'yellow' ? 2 : activeCardObj.id === 'red' ? 5 : activeCardObj.compensation})
                      </button>
                  </div>
              )}

              {/* Manuel Ekstra Davranış Notu Girişi */}
              {canSelectStudent && (
                <form
                  onSubmit={handleSubmitManualBehavior}
                  className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden"
                >
                  <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
                    <div>
                      <h3 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
                        {manualType === 'positive' ? (
                          <PlusCircle size={18} className="text-emerald-600" />
                        ) : (
                          <MinusCircle size={18} className="text-rose-600" />
                        )}
                        Manuel Ekstra Davranış Girişi
                      </h3>
                      <p className="text-xs text-gray-500 font-medium mt-0.5">
                        Listede olmayan özel olumlu veya olumsuz davranışları metin notu ve puanıyla kaydedin.
                      </p>
                    </div>
                    <div className="inline-flex p-1 bg-white rounded-xl border border-gray-200 shadow-2xs shrink-0 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setManualType('positive')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                          manualType === 'positive'
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : 'text-gray-500 hover:text-gray-800'
                        }`}
                      >
                        <PlusCircle size={14} /> Olumlu (+)
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualType('negative')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                          manualType === 'negative'
                            ? 'bg-rose-500 text-white shadow-sm'
                            : 'text-gray-500 hover:text-gray-800'
                        }`}
                      >
                        <MinusCircle size={14} /> Olumsuz (-)
                      </button>
                    </div>
                  </div>

                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-600 block">
                        Davranış Metin Notu / Açıklama
                      </label>
                      <textarea
                        rows={2}
                        value={manualText}
                        onChange={(e) => setManualText(e.target.value)}
                        placeholder={
                          manualType === 'positive'
                            ? 'Örn: Arkadaşına derslerinde destek oldu, sınıfta örnek sorumluluk üstlendi...'
                            : 'Örn: Uyarıya rağmen derste düzeni bozucu tutum sergiledi...'
                        }
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3.5 text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all resize-y min-h-[76px]"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
                      <div className="space-y-1.5 flex-1">
                        <label className="text-xs font-bold text-gray-600 block">
                          Puan Değeri ({manualType === 'positive' ? 'Eklenecek Puan' : 'Düşülecek Puan'})
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative w-28">
                            <span
                              className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black ${
                                manualType === 'positive' ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {manualType === 'positive' ? '+' : '-'}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={manualPoints}
                              onChange={(e) => setManualPoints(e.target.value)}
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-7 pr-3 py-2 text-sm font-black text-gray-900 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {[1, 2, 3, 5, 10].map((preset) => {
                              const isSelectedPreset = parsedManualMagnitude === preset;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setManualPoints(String(preset))}
                                  className={`px-2.5 py-2 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                                    isSelectedPreset
                                      ? manualType === 'positive'
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                        : 'bg-rose-50 border-rose-300 text-rose-700'
                                      : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                                  }`}
                                >
                                  {manualType === 'positive' ? `+${preset}` : `-${preset}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isManualSaving || !manualText.trim()}
                        className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-black text-white shadow-sm transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0 ${
                          manualType === 'positive'
                            ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
                            : 'bg-rose-600 hover:bg-rose-700 shadow-rose-200'
                        }`}
                      >
                        {isManualSaving
                          ? 'Kaydediliyor...'
                          : `Kaydet (${signedManualScore > 0 ? `+${signedManualScore}` : signedManualScore} Puan)`}
                      </button>
                    </div>
                  </div>
                </form>
              )}
          </div>

          <div className="lg:col-span-1 flex flex-col gap-6">
              
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="p-4 bg-gray-50 border-b border-gray-100">
                      <h3 className="font-bold text-gray-800 flex items-center gap-2"><FileText size={16} className="text-gray-400"/> Davranış Formları</h3>
                  </div>
                  <div className="p-4 flex flex-col gap-2">
                      {Object.entries(behaviorConfig?.forms || INITIAL_FORM_CONFIGS).map(([key, form]: [string, any]) => (
                          <button 
                              key={key}
                              onClick={() => {
                                  const renderPreview = (autoPrint: boolean) => `
                                      <html>
                                          <head>
                                              <title>${form.title}</title>
                                              <style>
                                                  body { font-family: 'Inter', sans-serif; padding: 40px; color: #111827; background: #ffffff; }
                                                  h1 { text-align: center; font-size: 24px; margin-bottom: 20px; text-transform: uppercase; }
                                                  .content { font-size: 16px; line-height: 1.6; margin-bottom: 40px; white-space: pre-wrap; }
                                                  .desc { font-size: 14px; margin-bottom: 30px; font-style: italic; color: #4B5563; }
                                                  .list { margin-bottom: 30px; }
                                                  .list h3 { font-size: 16px; margin-bottom: 10px; text-transform: uppercase; }
                                                  .list ul { list-style-type: none; padding-left: 0; }
                                                  .list li { margin-bottom: 8px; padding-left: 20px; position: relative; }
                                                  .list li::before { content: "•"; position: absolute; left: 0; }
                                                  .footer { margin-top: 50px; font-size: 14px; font-weight: bold; border-top: 1px solid #E5E7EB; padding-top: 20px; }
                                                  .signatures { display: flex; justify-content: space-between; margin-top: 80px; }
                                                  .sig-box { text-align: center; }
                                                  .sig-title { font-weight: bold; margin-bottom: 30px; }
                                                  .sig-line { width: 150px; border-bottom: 1px solid #111827; margin: 0 auto; }
                                                  @media print {
                                                      .page-break { page-break-before: always; }
                                                  }
                                              </style>
                                          </head>
                                          <body>
                                              <div style="text-align: center; margin-bottom: 20px;">
                                                  <div style="font-weight: bold; font-size: 14px;">T.C.</div>
                                                  <div style="font-weight: bold; font-size: 14px;">MİLLİ EĞİTİM BAKANLIĞI</div>
                                                  <div style="font-weight: bold; font-size: 14px; margin-top: 5px;">Göynük İmam Hatip Ortaokulu Müdürlüğü</div>
                                              </div>
                                              <h1>${form.title}</h1>
                                              ${form.description ? `<div class="desc">${form.description}</div>` : ''}
                                              ${form.content ? `<div class="content">${
                                                form.content.replace('{studentName}', selectedStudent)
                                                            .replace('{date}', new Date().toLocaleDateString('tr-TR'))
                                                            .replace('{teacherName}', '.......................................................')
                                              }</div>` : ''}
                                              ${form.schoolRights || form.schoolResponsibilities ? `
                                                  <div class="list">
                                                      <h2 style="font-size: 18px; border-bottom: 2px solid #3B82F6; padding-bottom: 5px; margin-top: 30px;">OKULUN HAK VE SORUMLULUKLARI</h2>
                                                      ${form.schoolRights ? `<h3>HAKLAR</h3><ul>${form.schoolRights.map((r:string) => `<li>${r}</li>`).join('')}</ul>` : ''}
                                                      ${form.schoolResponsibilities ? `<h3>SORUMLULUKLAR</h3><ul>${form.schoolResponsibilities.map((r:string) => `<li>${r}</li>`).join('')}</ul>` : ''}
                                                  </div>
                                               ` : ''}
                                               ${form.studentRights || form.studentResponsibilities ? `
                                                  <div class="list">
                                                      <h2 style="font-size: 18px; border-bottom: 2px solid #3B82F6; padding-bottom: 5px; margin-top: 30px;">ÖĞRENCİNİN HAK VE SORUMLULUKLARI</h2>
                                                      ${form.studentRights ? `<h3>HAKLAR</h3><ul>${form.studentRights.map((r:string) => `<li>${r}</li>`).join('')}</ul>` : ''}
                                                      ${form.studentResponsibilities ? `<h3>SORUMLULUKLAR</h3><ul>${form.studentResponsibilities.map((r:string) => `<li>${r}</li>`).join('')}</ul>` : ''}
                                                  </div>
                                               ` : ''}
                                               ${form.parentRights || form.parentResponsibilities ? `
                                                  <div class="list">
                                                      <h2 style="font-size: 18px; border-bottom: 2px solid #3B82F6; padding-bottom: 5px; margin-top: 30px;">VELİNİN HAK VE SORUMLULUKLARI</h2>
                                                      ${form.parentRights ? `<h3>HAKLAR</h3><ul>${form.parentRights.map((r:string) => `<li>${r}</li>`).join('')}</ul>` : ''}
                                                      ${form.parentResponsibilities ? `<h3>SORUMLULUKLAR</h3><ul>${form.parentResponsibilities.map((r:string) => `<li>${r}</li>`).join('')}</ul>` : ''}
                                                  </div>
                                               ` : ''}
                                              ${form.footer ? `<div class="footer">${form.footer}</div>` : ''}
                                              <div class="signatures">
                                                  <div class="sig-box"><div class="sig-title">Öğrenci</div><div class="sig-line"></div></div>
                                                  <div class="sig-box"><div class="sig-title">Veli</div><div class="sig-line"></div></div>
                                                  <div class="sig-box">
                                                      <div class="sig-title" style="${String(schoolPrincipal || '').trim() ? 'margin-bottom: 6px;' : ''}">Okul Müdürü</div>
                                                      ${String(schoolPrincipal || '').trim()
                                                          ? `<div style="font-weight: 700; font-size: 13px; margin-bottom: 18px;">${String(schoolPrincipal).trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}</div>`
                                                          : ''}
                                                      <div class="sig-line"></div>
                                                  </div>
                                              </div>

                                              ${form.page2 ? `
                                                  <div class="page-break"></div>
                                                  <div style="text-align: center; margin-bottom: 20px;">
                                                      <div style="font-weight: bold; font-size: 14px;">T.C.</div>
                                                      <div style="font-weight: bold; font-size: 14px;">MİLLİ EĞİTİM BAKANLIĞI</div>
                                                      <div style="font-weight: bold; font-size: 14px; margin-top: 5px;">Göynük İmam Hatip Ortaokulu Müdürlüğü</div>
                                                  </div>
                                                  ${form.page2}
                                              ` : ''}

                                              ${autoPrint ? '<script>window.print();</script>' : ''}
                                          </body>
                                      </html>
                                  `;
                                  let opened = false;
                                  try {
                                      const win = window.open('', '_blank');
                                      if (win && win.document) {
                                          win.document.write(renderPreview(true));
                                          win.document.close();
                                          opened = true;
                                      }
                                  } catch {
                                      opened = false;
                                  }
                                  if (!opened) {
                                      setPreviewForm({
                                          title: form.title || 'Davranış Formu',
                                          html: renderPreview(false)
                                      });
                                  }
                              }}
                              className="w-full text-left bg-gray-50 hover:bg-blue-50 border border-gray-100 hover:border-blue-200 transition-all rounded-xl p-3 flex items-center justify-between group"
                          >
                              <span className="text-sm font-bold text-gray-700 group-hover:text-blue-700">{form.title}</span>
                              <Printer size={16} className="text-gray-400 group-hover:text-blue-500" />
                          </button>
                      ))}
                  </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex-1 flex flex-col min-h-[300px]">
                  <div className="p-4 bg-gray-50 border-b border-gray-100">
                      <h3 className="font-bold text-gray-800 flex items-center gap-2"><Activity size={16} className="text-gray-400"/> Davranış Geçmişi</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      {behaviorLog.filter((l: any) => !l.isDeleted).slice().reverse().map((log: any) => {
                          const c = behaviorConfig.cards.find((card: any) => card.id === log.card);
                          const isComp = log.type === 'compensation';
                          const cardLabel = isComp
                            ? 'TELAFİ'
                            : log.customLabel ||
                              (log.isManual ? (log.score >= 0 ? 'MANUEL OLUMLU' : 'MANUEL OLUMSUZ') : c?.name) ||
                              'Kayıt';
                          return (
                              <div key={log.id} className={`p-3 rounded-xl border text-sm relative group ${isComp ? 'bg-orange-50 border-orange-100' : 'bg-white border-gray-100 hover:border-gray-200'}`}>
                                  <div className="flex justify-between items-start mb-1.5 gap-2">
                                      <div className={`inline-flex items-center gap-1.5 font-bold text-xs ${isComp ? 'text-orange-600' : log.isManual ? (log.score >= 0 ? 'text-emerald-700' : 'text-rose-700') : 'text-gray-800'}`}>
                                          <BehaviorCardIcon cardId={log.card} isCompensation={isComp} isManual={log.isManual} score={log.score} size={13} className="shrink-0" />
                                          <span>{cardLabel}</span>
                                      </div>
                                      <div className={`font-black tabular-nums ${log.score > 0 ? 'text-green-600' : log.score < 0 ? 'text-red-600' : 'text-gray-500'}`}>
                                          {log.score > 0 ? '+' : ''}{log.score}
                                      </div>
                                  </div>
                                  <div className="text-gray-600 font-medium leading-tight mb-2 whitespace-pre-wrap">{log.description}</div>
                                  <div className="flex justify-between items-center text-[10px] text-gray-400 font-semibold">
                                      <span>{new Date(log.date).toLocaleDateString('tr-TR')}</span>
                                      <span>{log.addedBy}</span>
                                  </div>
                                  <button type="button" onClick={() => handleSoftDeleteBehavior(log.id)} aria-label="Davranış kaydını sil" title="Sil" className="absolute -top-2 -right-2 min-w-[36px] min-h-[36px] bg-white border border-gray-200 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:border-red-200 shadow-sm opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"><X size={14} aria-hidden="true"/></button>
                              </div>
                          )
                      })}
                      {behaviorLog.filter((l: any) => !l.isDeleted).length === 0 && (
                          <div className="text-center text-gray-400 text-sm py-8 font-medium italic">Kayıt bulunmuyor.</div>
                      )}
                  </div>
              </div>
          </div>
      </div>
      
      {renderNegativeStatus()}

      {previewForm && (
        <ModalBackdrop
          onClose={() => setPreviewForm(null)}
          className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-gray-200 w-full max-w-4xl h-[90dvh] max-h-[90dvh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h3 className="font-black text-gray-900 text-base truncate flex items-center gap-2">
                  <FileText size={18} className="text-blue-600 shrink-0" />
                  <span className="truncate">{previewForm.title}</span>
                </h3>
                <p className="text-xs text-gray-500 font-medium mt-0.5">
                  Belge önizlemesi — inceleyip doğrudan yazdırabilirsiniz.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <PrintButton
                  onClick={handlePrintPreviewIframe}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setPreviewForm(null)}
                  aria-label="Belge önizlemesini kapat"
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-2 rounded-xl bg-white border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
                  title="Kapat"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-full min-h-[600px]">
                <iframe
                  ref={previewIframeRef}
                  title={previewForm.title}
                  srcDoc={previewForm.html}
                  className="w-full h-full min-h-[600px] border-0"
                />
              </div>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
