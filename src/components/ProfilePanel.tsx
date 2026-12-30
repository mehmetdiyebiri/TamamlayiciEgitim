import React, { useEffect, useState } from 'react';
import { User, Save, Trophy } from 'lucide-react';
import { HolisticPerformanceCard } from './ui/HolisticPerformanceCard';
import { StudentWeeklyReadingSummaryCard } from './ui/StudentWeeklyReadingSummaryCard';

export const ProfilePanel = ({ state, actions }: any) => {
  const { currentUser, profileForm } = state;
  const { setProfileForm, handleProfileUpdate } = actions;
  const [isSaving, setIsSaving] = useState(false);

  const onSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await handleProfileUpdate();
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
      if (currentUser) {
          setProfileForm({
              name: currentUser.name || '',
              username: currentUser.username || '',
              password: ''
          });
      }
  }, [currentUser.id]); // Only re-run if the active user changes

  const isStudent = currentUser?.role === 'student' || currentUser?.role === 'öğrenci';
  const studentDisplayName = currentUser?.name || currentUser?.username || '';

  const personalInfoCard = (
    <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden text-center p-8 sm:p-10">
      <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 border border-blue-100 shadow-inner">
          <User className="text-blue-600" size={36} />
      </div>
      
      <h2 className="text-2xl font-black text-blue-900 mb-2 tracking-tight">Kişisel Bilgilerim</h2>
      {isStudent && currentUser?.classLevel && (
        <p className="text-xs font-bold text-blue-600 bg-blue-50 inline-block px-3 py-1 rounded-full mb-6 border border-blue-100">
          {String(currentUser.classLevel).replace('_', '-')} Sınıfı
        </p>
      )}
      {!isStudent && <div className="mb-8" />}
      
      <div className="space-y-4 text-left">
          <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] block mb-1.5 px-1">AD SOYAD</label>
              <input 
                  type="text" 
                  value={profileForm.name} 
                  onChange={e=>setProfileForm({...profileForm, name:e.target.value})} 
                  className="w-full bg-transparent outline-none font-black text-gray-800 text-base px-1"
              />
          </div>
          <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] block mb-1.5 px-1">KULLANICI ADI</label>
              <input 
                  type="text" 
                  value={profileForm.username} 
                  onChange={e=>setProfileForm({...profileForm, username:e.target.value})} 
                  className="w-full bg-transparent outline-none font-black text-gray-800 text-base px-1"
              />
          </div>
          <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] block mb-1.5 px-1">ŞİFRE</label>
              <input 
                  type="password" 
                  value={profileForm.password} 
                  onChange={e=>setProfileForm({...profileForm, password:e.target.value})} 
                  placeholder="••••"
                  className="w-full bg-transparent outline-none font-black text-gray-800 text-base px-1 placeholder:text-gray-900"
              />
          </div>
      </div>

      <div className="mt-8">
          <button 
              type="button"
              onClick={onSave}
              disabled={isSaving}
              className="w-full bg-blue-600 text-white py-4 rounded-[20px] font-black hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-xl shadow-blue-100 flex items-center justify-center gap-3 text-sm cursor-pointer"
          >
              <Save size={18}/> {isSaving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </button>
      </div>
    </div>
  );

  if (isStudent) {
    const canShowHolisticScore = state?.studentVisibility?.showHolisticScore !== false;
    return (
      <div className="max-w-6xl mx-auto py-6 sm:py-8 px-1 sm:px-2 animate-in fade-in slide-in-from-bottom-6 duration-500">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Student 100-Point Holistic Performance Card (Read-Only) */}
          <div className="lg:col-span-8 bg-white rounded-[32px] shadow-sm border border-gray-100 p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
                  <Trophy size={18} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-gray-900 leading-tight">
                    {canShowHolisticScore ? 'Performans Göstergelerim' : 'Haftalık Çalışma Özetim'}
                  </h2>
                  <p className="text-xs font-medium text-gray-500">
                    {canShowHolisticScore
                      ? 'Yıl boyu tüm modüllerdeki görev tamamlama ilerlemeniz (100 puan üzerinden salt okunur özet).'
                      : 'Bu hafta tamamladığın okuma ve çalışma özetini buradan takip edebilirsin.'}
                  </p>
                </div>
              </div>
            </div>

            {canShowHolisticScore && (
              <HolisticPerformanceCard
                state={state}
                studentName={studentDisplayName}
                className={currentUser?.classLevel || ''}
                studentUser={currentUser}
                title="Genel Platform Performansım"
                subtitle={`${studentDisplayName} · 12 modül bütüncül ilerleme`}
              />
            )}

            <StudentWeeklyReadingSummaryCard
              schoolId={state?.activeSchoolId || 'default'}
              studentName={studentDisplayName}
              className={currentUser?.classLevel || ''}
              classesMap={state?.classes}
            />
          </div>

          {/* Personal Information Card */}
          <div className="lg:col-span-4">
            {personalInfoCard}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 max-w-2xl py-8">
      {personalInfoCard}
    </div>
  );
};

