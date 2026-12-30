import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import React from 'react';
import { Shield, LogOut, School, MessageSquare, User, CheckCircle, Users, GraduationCap, LayoutList, ArrowRight, Ban, Edit2, Trash2, Plus, Lock, Link as LinkIcon, Camera, Upload, CheckCircle2, Megaphone, Wrench, Power, AlertTriangle, Database, ClipboardList, Search, X, Sparkles, FlaskConical, History, Globe2, RefreshCw, ChevronDown } from 'lucide-react';
import { SuperAdminBackupPanel, checkAndRunScheduledGlobalBackup } from './SuperAdminBackupPanel';
import { SuperAdminAuditLogsPanel } from './SuperAdminAuditLogsPanel';
import { SuperAdminErrorLogsPanel } from './SuperAdminErrorLogsPanel';
import { SuperAdminChangelogPanel } from './SuperAdminChangelogPanel';
import { MinistryCoordinatorPanel } from './regional/egm/MinistryCoordinatorPanel';
import { canSchoolUseDemoData } from '../utils/studentIdentity';

export const SuperAdminPanel = ({ state, actions }: any) => {
  const { currentUser, schools, schoolStats, isRefreshingSchoolStats, superAdmins, superAdminTab, newSchoolName, newSa, saPasswordForm, tickets, platformAnnouncement, maintenanceMode } = state;
  const { setCurrentUser, logout, setSuperAdminTab, setSupportView, setNewSchoolName, handleCreateSchool, handleImpersonate, handleToggleSchoolStatus, handleToggleSchoolAi, handleToggleSchoolDemoData, requestPrompt, handleDeleteSchool, setNewSa, handleAddSuperAdmin, handleDeleteSuperAdmin, setSaPasswordForm, handleSaPasswordChange, renderSupportContent, handleUpdateSchoolLinks, handleSaveAnnouncement, handleToggleMaintenance, refreshSchoolStats } = actions;

  const [creationType, setCreationType] = React.useState('okul');
  const [parentIlId, setParentIlId] = React.useState('');
  const [parentIlceId, setParentIlceId] = React.useState('');
  const [activeProjects, setActiveProjects] = React.useState<string[]>(['arif', 'alim', 'pusula', 'rahle']);
  const [isSpecialEducation, setIsSpecialEducation] = React.useState(false);
  const [editingLinks, setEditingLinks] = React.useState<string | null>(null);
  const [editLinkIlId, setEditLinkIlId] = React.useState('');
  const [editLinkIlceId, setEditLinkIlceId] = React.useState('');
  const [schoolSearch, setSchoolSearch] = React.useState('');
  const [schoolTypeFilter, setSchoolTypeFilter] = React.useState<'all' | 'il' | 'ilce' | 'okul'>('all');
  const [schoolStatusFilter, setSchoolStatusFilter] = React.useState<'all' | 'active' | 'passive'>('all');

  const SYSTEM_SUB_TABS = ['announcement', 'maintenance', 'branding', 'logs', 'error_logs', 'backup'] as const;
  const isSystemTabActive = (SYSTEM_SUB_TABS as readonly string[]).includes(superAdminTab);
  const [isSystemMenuOpen, setIsSystemMenuOpen] = React.useState(false);

  const openPrimaryTab = (tab: string) => {
    setIsSystemMenuOpen(false);
    setSuperAdminTab(tab);
  };

  const handleToggleSystemMenu = () => {
    if (isSystemTabActive) {
      setIsSystemMenuOpen(true);
      return;
    }
    setIsSystemMenuOpen((prev) => !prev);
  };

  const showSystemSubmenu = isSystemTabActive || isSystemMenuOpen;

  const [announcementText, setAnnouncementText] = React.useState(platformAnnouncement?.text || '');
  const [announcementActive, setAnnouncementActive] = React.useState(platformAnnouncement?.isActive !== false);
  const [isAnnouncementSaving, setIsAnnouncementSaving] = React.useState(false);

  const [maintenanceText, setMaintenanceText] = React.useState(
    maintenanceMode?.message || 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.'
  );
  const [isMaintenanceSaving, setIsMaintenanceSaving] = React.useState(false);

  React.useEffect(() => {
    setAnnouncementText(platformAnnouncement?.text || '');
    setAnnouncementActive(platformAnnouncement?.isActive !== false);
  }, [platformAnnouncement?.text, platformAnnouncement?.isActive]);

  React.useEffect(() => {
    if (maintenanceMode?.message) {
      setMaintenanceText(maintenanceMode.message);
    }
  }, [maintenanceMode?.message]);

  React.useEffect(() => {
    if (!schools || schools.length === 0) return;
    checkAndRunScheduledGlobalBackup(schools);
    const intervalId = setInterval(() => {
      checkAndRunScheduledGlobalBackup(schools);
    }, 30000);
    return () => clearInterval(intervalId);
  }, [schools]);

  const [customLogo, setCustomLogo] = React.useState(() => {
    return localStorage.getItem('maarif_platform_logo') || '';
  });
  const [logoUrlInput, setLogoUrlInput] = React.useState('');
  const [logoSaveSuccess, setLogoSaveSuccess] = React.useState(false);
  const [logoError, setLogoError] = React.useState<string | null>(null);
  const [isLogoSaving, setIsLogoSaving] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const readCachedKvkk = () => {
    try {
      const raw = localStorage.getItem('maarif_platform_kvkk');
      if (!raw) return { kvkkControllerTitle: '', kvkkContactEmail: '', kvkkAddress: '' };
      const parsed = JSON.parse(raw);
      return {
        kvkkControllerTitle: typeof parsed?.kvkkControllerTitle === 'string' ? parsed.kvkkControllerTitle : '',
        kvkkContactEmail: typeof parsed?.kvkkContactEmail === 'string' ? parsed.kvkkContactEmail : '',
        kvkkAddress: typeof parsed?.kvkkAddress === 'string' ? parsed.kvkkAddress : '',
      };
    } catch {
      return { kvkkControllerTitle: '', kvkkContactEmail: '', kvkkAddress: '' };
    }
  };

  const initialKvkk = React.useMemo(() => readCachedKvkk(), []);
  const [kvkkControllerTitle, setKvkkControllerTitle] = React.useState(initialKvkk.kvkkControllerTitle);
  const [kvkkContactEmail, setKvkkContactEmail] = React.useState(initialKvkk.kvkkContactEmail);
  const [kvkkAddress, setKvkkAddress] = React.useState(initialKvkk.kvkkAddress);
  const [isKvkkSaving, setIsKvkkSaving] = React.useState(false);
  const [kvkkSaveSuccess, setKvkkSaveSuccess] = React.useState(false);
  const [kvkkError, setKvkkError] = React.useState<string | null>(null);

  const optimizeImage = (dataUrl: string, maxWidth = 800, maxHeight = 400): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          try {
            resolve(canvas.toDataURL('image/webp', 0.92));
          } catch {
            resolve(canvas.toDataURL('image/png'));
          }
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  const persistLogo = async (logoData: string) => {
    setCustomLogo(logoData);
    if (logoData) {
      localStorage.setItem('maarif_platform_logo', logoData);
    } else {
      localStorage.removeItem('maarif_platform_logo');
    }
    window.dispatchEvent(new Event('storage'));

    // Firebase Firestore'a kaydet: Vercel canlı dağıtımında ve tüm cihazlarda kalıcı olur
    try {
      await setDoc(doc(db, 'platform_settings', 'branding'), {
        logoUrl: logoData,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.warn("Firestore logo kaydı hatası:", err);
    }
  };

  const handleSaveKvkkSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isKvkkSaving) return;
    setKvkkError(null);
    setKvkkSaveSuccess(false);

    const payload = {
      kvkkControllerTitle: kvkkControllerTitle.trim().slice(0, 200),
      kvkkContactEmail: kvkkContactEmail.trim().slice(0, 150),
      kvkkAddress: kvkkAddress.trim().slice(0, 300),
    };

    setIsKvkkSaving(true);
    try {
      await setDoc(doc(db, 'platform_settings', 'branding'), {
        ...payload,
        kvkkUpdatedAt: new Date().toISOString(),
      }, { merge: true });

      setKvkkControllerTitle(payload.kvkkControllerTitle);
      setKvkkContactEmail(payload.kvkkContactEmail);
      setKvkkAddress(payload.kvkkAddress);
      try {
        localStorage.setItem('maarif_platform_kvkk', JSON.stringify(payload));
        window.dispatchEvent(new Event('storage'));
      } catch {
        // ignore storage errors
      }
      setKvkkSaveSuccess(true);
      actions?.showToast?.('KVKK iletişim bilgileri güncellendi.', 'success');
      setTimeout(() => setKvkkSaveSuccess(false), 3000);
    } catch (err) {
      console.warn('Firestore KVKK kaydı hatası:', err);
      setKvkkError('KVKK bilgileri kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.');
      actions?.showToast?.('KVKK bilgileri kaydedilemedi.', 'error');
    } finally {
      setIsKvkkSaving(false);
    }
  };

  React.useEffect(() => {
    const handleStorage = () => {
      setCustomLogo(localStorage.getItem('maarif_platform_logo') || '');
    };
    window.addEventListener('storage', handleStorage);

    let isMounted = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'platform_settings', 'branding'));
        if (snap.exists() && isMounted) {
          const data = snap.data() || {};
          if (data.logoUrl) {
            setCustomLogo(data.logoUrl);
            localStorage.setItem('maarif_platform_logo', data.logoUrl);
          }
          const loadedKvkk = {
            kvkkControllerTitle: typeof data.kvkkControllerTitle === 'string' ? data.kvkkControllerTitle : '',
            kvkkContactEmail: typeof data.kvkkContactEmail === 'string' ? data.kvkkContactEmail : '',
            kvkkAddress: typeof data.kvkkAddress === 'string' ? data.kvkkAddress : '',
          };
          setKvkkControllerTitle(loadedKvkk.kvkkControllerTitle);
          setKvkkContactEmail(loadedKvkk.kvkkContactEmail);
          setKvkkAddress(loadedKvkk.kvkkAddress);
          try {
            localStorage.setItem('maarif_platform_kvkk', JSON.stringify(loadedKvkk));
          } catch {
            // ignore storage errors
          }
        }
      } catch (e) {
        console.warn("Branding yükleme uyarısı:", e);
      }
    })();

    return () => {
      isMounted = false;
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo görseli en fazla 5MB olmalıdır.");
      actions?.showToast?.("Logo görseli en fazla 5MB olmalıdır.", "error");
      return;
    }
    setIsLogoSaving(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const base64 = event.target?.result as string;
        const optimized = await optimizeImage(base64);
        await persistLogo(optimized);
        setLogoSaveSuccess(true);
        setTimeout(() => setLogoSaveSuccess(false), 3000);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLogoSaving(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveUrl = async () => {
    if (logoUrlInput.trim()) {
      setIsLogoSaving(true);
      try {
        await persistLogo(logoUrlInput.trim());
        setLogoUrlInput('');
        setLogoSaveSuccess(true);
        setTimeout(() => setLogoSaveSuccess(false), 3000);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLogoSaving(false);
      }
    }
  };

  const handleResetLogo = async () => {
    setIsLogoSaving(true);
    try {
      await persistLogo('');
      setLogoSaveSuccess(false);
    } finally {
      setIsLogoSaving(false);
    }
  };

  const ilList = schools.filter((s: any) => s.type === 'il');
  const ilceList = schools.filter((s: any) => s.type === 'ilce' && (!parentIlId || s.parentId === parentIlId));

  const onCreateOrganization = () => {
    handleCreateSchool({
        name: newSchoolName,
        type: creationType,
        parentId: parentIlId || null,
        districtId: creationType === 'okul' ? parentIlceId || null : null,
        isSpecialEducation: isSpecialEducation,
        activeProjects: creationType === 'okul' ? activeProjects : ['arif', 'alim', 'pusula', 'rahle']
    });
    setParentIlId('');
    setParentIlceId('');
    setNewSchoolName('');
    setActiveProjects(['arif', 'alim', 'pusula', 'rahle']);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-inter text-gray-800 py-6">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-8 mt-2 transition-all">
            <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-5 gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    {customLogo ? (
                        <div className="w-10 h-10 rounded-xl bg-white p-1 border border-gray-200 shadow-sm flex items-center justify-center overflow-hidden shrink-0">
                            <img src={customLogo} alt="Logo" className="w-full h-full object-contain" />
                        </div>
                    ) : (
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-sm shrink-0">
                            <Shield size={22} className="text-blue-600"/>
                        </div>
                    )}
                    <h2 className="text-xl sm:text-2xl font-black text-blue-900 truncate">Süper Yönetici Paneli</h2>
                </div>
                <div className="flex items-center gap-3 sm:gap-4 flex-wrap justify-end">
                    <button
                        type="button"
                        onClick={() => setSuperAdminTab('maintenance')}
                        className={`flex items-center gap-2 text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl border transition-all cursor-pointer ${
                            maintenanceMode?.isActive
                                ? 'bg-amber-500 text-white border-amber-600 shadow-md shadow-amber-500/20 animate-pulse'
                                : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                        }`}
                    >
                        <Wrench size={15} />
                        <span>{maintenanceMode?.isActive ? 'BAKIM MODU AKTİF' : 'Bakım & Güncelleme'}</span>
                    </button>
                    <div className="text-sm font-semibold text-gray-600 hidden md:block">{currentUser.name}</div>
                    <button onClick={() => (logout ? logout() : setCurrentUser(null))} className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-gray-900 transition-colors bg-gray-50 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-100 cursor-pointer"><LogOut size={16}/> Çıkış</button>
                </div>
            </div>
            
            <div className="mb-8">
                <div className="flex items-center gap-5 xl:gap-7 border-b border-gray-200 overflow-x-auto pb-px">
                    <button
                        type="button"
                        onClick={() => openPrimaryTab('schools')}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'schools' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                    >
                        <School size={18} /> Kurumlar
                    </button>
                    <button
                        type="button"
                        onClick={() => openPrimaryTab('ministry_egm')}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'ministry_egm' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                    >
                        <Globe2 size={18} /> Bakanlık &amp; Bölge
                    </button>
                    <button
                        type="button"
                        onClick={handleToggleSystemMenu}
                        aria-expanded={showSystemSubmenu}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                            isSystemTabActive
                                ? 'border-blue-600 text-blue-600'
                                : isSystemMenuOpen
                                    ? 'border-blue-400 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'
                        }`}
                    >
                        <ClipboardList size={18} />
                        <span>Sistem</span>
                        {maintenanceMode?.isActive ? (
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" title="Bakım modu aktif" />
                        ) : platformAnnouncement?.isActive && platformAnnouncement?.text?.trim() ? (
                            <span className="w-2 h-2 rounded-full bg-emerald-500" title="Aktif duyuru yayında" />
                        ) : null}
                        <ChevronDown size={15} className={`transition-transform duration-200 ${showSystemSubmenu ? 'rotate-180' : ''}`} />
                    </button>
                    <button
                        type="button"
                        onClick={() => openPrimaryTab('changelog')}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'changelog' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                    >
                        <History size={18} /> Change Log
                    </button>
                    <button
                        type="button"
                        onClick={() => { openPrimaryTab('support'); setSupportView('list'); }}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'support' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                    >
                        <MessageSquare size={18} /> Destek Talepleri
                        {tickets.filter((t: any) => t.status !== 'closed').length > 0 && (
                            <span className="bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-sm shadow-red-200 animate-pulse ml-1">
                                {tickets.filter((t: any) => t.status !== 'closed').length}
                            </span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => openPrimaryTab('admins')}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'admins' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                    >
                        <Shield size={18} /> Yöneticiler
                    </button>
                    <button
                        type="button"
                        onClick={() => openPrimaryTab('profile')}
                        className={`pb-3.5 text-sm font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'profile' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                    >
                        <User size={18} /> Profilim
                    </button>
                </div>

                {showSystemSubmenu && (
                    <div className="flex items-center gap-5 xl:gap-6 px-3 bg-slate-50/70 border-b border-gray-200 rounded-b-xl overflow-x-auto">
                        <button
                            type="button"
                            onClick={() => setSuperAdminTab('announcement')}
                            className={`py-3 text-[13px] font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'announcement' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                        >
                            <Megaphone size={16} /> Duyuru Ekle
                            {platformAnnouncement?.isActive && platformAnnouncement?.text?.trim() && (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 ml-0.5" title="Aktif duyuru yayında" />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSuperAdminTab('maintenance')}
                            className={`py-3 text-[13px] font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'maintenance' ? 'border-amber-600 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                        >
                            <Wrench size={16} /> Bakım &amp; Güncelleme
                            {maintenanceMode?.isActive && (
                                <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md ml-0.5">AKTİF</span>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setSuperAdminTab('branding')}
                            className={`py-3 text-[13px] font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'branding' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                        >
                            <Camera size={16} /> Platform Ayarları
                        </button>
                        <button
                            type="button"
                            onClick={() => setSuperAdminTab('logs')}
                            className={`py-3 text-[13px] font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'logs' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                        >
                            <ClipboardList size={16} /> Sistem Logları
                        </button>
                        <button
                            type="button"
                            onClick={() => setSuperAdminTab('error_logs')}
                            className={`py-3 text-[13px] font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'error_logs' ? 'border-rose-600 text-rose-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                        >
                            <AlertTriangle size={16} /> Hata Kayıtları
                        </button>
                        <button
                            type="button"
                            onClick={() => setSuperAdminTab('backup')}
                            className={`py-3 text-[13px] font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${superAdminTab === 'backup' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'}`}
                        >
                            <Database size={16} /> Yedekleme (Backup)
                        </button>
                    </div>
                )}
            </div>

            {superAdminTab === 'schools' && (
                <div className="animate-in fade-in space-y-10">
                    <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                        <h3 className="font-bold text-blue-900 mb-4 tracking-tight">Kurum Yönetimi</h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                            <button onClick={() => setCreationType('il')} className={`p-4 rounded-xl border-2 transition-all text-sm font-bold flex flex-col items-center gap-2 ${creationType === 'il' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                                <LayoutList size={20}/> Yeni İl Ekle
                            </button>
                            <button onClick={() => setCreationType('ilce')} className={`p-4 rounded-xl border-2 transition-all text-sm font-bold flex flex-col items-center gap-2 ${creationType === 'ilce' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                                <LayoutList size={20}/> Yeni İlçe Ekle
                            </button>
                            <button onClick={() => setCreationType('okul')} className={`p-4 rounded-xl border-2 transition-all text-sm font-bold flex flex-col items-center gap-2 ${creationType === 'okul' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                                <School size={20}/> Yeni Okul Ekle
                            </button>
                        </div>

                        <div className="space-y-4 max-w-2xl">
                            <div className="flex flex-col md:flex-row gap-3">
                                <input type="text" placeholder={`${creationType === 'okul' ? 'Okul' : creationType === 'ilce' ? 'İlçe' : 'İl'} Adı`} value={newSchoolName} onChange={e=>setNewSchoolName(e.target.value)} className="border border-gray-200 p-3 rounded-xl flex-1 outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold"/>
                                
                                {creationType !== 'il' && (
                                    <div className="flex-1 space-y-1">
                                        <label className="text-[10px] font-black text-gray-400 uppercase ml-1">İl MEM (Opsiyonel)</label>
                                        <select value={parentIlId} onChange={e => { setParentIlId(e.target.value); setParentIlceId(''); }} className="w-full border border-gray-200 p-3 rounded-xl outline-none text-sm font-semibold bg-white focus:border-blue-500">
                                            <option value="">-- İl Seçin --</option>
                                            {ilList.map((il: any) => <option key={il.id} value={il.id}>{il.name}</option>)}
                                        </select>
                                    </div>
                                )}

                                {creationType === 'okul' && (
                                    <div className="flex-1 space-y-1">
                                        <label className="text-[10px] font-black text-gray-400 uppercase ml-1">İlçe MEM (Opsiyonel)</label>
                                        <select value={parentIlceId} onChange={e => setParentIlceId(e.target.value)} className="w-full border border-gray-200 p-3 rounded-xl outline-none text-sm font-semibold bg-white focus:border-blue-500">
                                            <option value="">-- İlçe Seçin --</option>
                                            {schools.filter((s: any) => s.type === 'ilce' && (!parentIlId || s.parentId === parentIlId)).map((ic: any) => <option key={ic.id} value={ic.id}>{ic.name}</option>)}
                                        </select>
                                    </div>
                                )}

                                <div className="flex items-end">
                                    <button onClick={onCreateOrganization} className="bg-blue-600 text-white px-8 py-3.5 rounded-xl font-bold hover:bg-blue-700 shadow-sm shadow-blue-200 transition text-sm whitespace-nowrap">Oluştur</button>
                                </div>
                            </div>
                            
                            {creationType === 'okul' && (
                                <div className="flex gap-4 items-center">
                                    <label className="text-sm font-bold text-gray-700">Özel Eğitim Okulu mu?:</label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={isSpecialEducation} onChange={(e) => { setIsSpecialEducation(e.target.checked); if(e.target.checked) setActiveProjects(['alim']); }} className="w-4 h-4 text-blue-600 rounded" />
                                        <span className="text-sm font-semibold">Evet</span>
                                    </label>
                                </div>
                            )}
                            {creationType === 'okul' && !isSpecialEducation && (
                                <div className="flex gap-4 items-center">
                                    <label className="text-sm font-bold text-gray-700">Aktif Projeler:</label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={activeProjects.includes('arif')} onChange={(e) => {
                                            if (e.target.checked) setActiveProjects(prev => [...prev, 'arif']);
                                            else setActiveProjects(prev => prev.filter(p => p !== 'arif'));
                                        }} className="w-4 h-4 text-blue-600 rounded" />
                                        <span className="text-sm font-semibold text-blue-900">ARİF</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={activeProjects.includes('alim')} onChange={(e) => {
                                            if (e.target.checked) setActiveProjects(prev => [...prev, 'alim']);
                                            else setActiveProjects(prev => prev.filter(p => p !== 'alim'));
                                        }} className="w-4 h-4 text-emerald-600 rounded" />
                                        <span className="text-sm font-semibold text-emerald-900">ALİM</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={activeProjects.includes('pusula')} onChange={(e) => {
                                            if (e.target.checked) setActiveProjects(prev => [...prev, 'pusula']);
                                            else setActiveProjects(prev => prev.filter(p => p !== 'pusula'));
                                        }} className="w-4 h-4 text-purple-600 rounded" />
                                        <span className="text-sm font-semibold text-purple-900">PUSULA (Koçluk)</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={activeProjects.includes('rahle')} onChange={(e) => {
                                            if (e.target.checked) setActiveProjects(prev => [...prev, 'rahle']);
                                            else setActiveProjects(prev => prev.filter(p => p !== 'rahle'));
                                        }} className="w-4 h-4 text-amber-600 rounded" />
                                        <span className="text-sm font-semibold text-amber-900">RAHLE (Hafızlık)</span>
                                    </label>
                                </div>
                            )}

                            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                                {creationType === 'il' && <p className="text-xs text-blue-700 font-medium flex items-center gap-2"><CheckCircle size={14}/> Yeni İl Müdürlüğü için varsayılan giriş: <b>ilrapor / ilrapor</b></p>}
                                {creationType === 'ilce' && <p className="text-xs text-blue-700 font-medium flex items-center gap-2"><CheckCircle size={14}/> Yeni İlçe Müdürlüğü için varsayılan giriş: <b>ilcerapor / ilcerapor</b></p>}
                                {creationType === 'okul' && <p className="text-xs text-blue-700 font-medium flex items-center gap-2"><CheckCircle size={14}/> Yeni Okul için varsayılan giriş: <b>okul / okul</b> (veya belirlenen ad)</p>}
                            </div>
                        </div>
                    </div>

                    {(() => {
                        const normalizedQuery = schoolSearch.trim().toLocaleLowerCase('tr-TR');
                        const hasActiveSchoolFilter = Boolean(normalizedQuery) || schoolTypeFilter !== 'all' || schoolStatusFilter !== 'all';
                        const filteredSortedSchools = [...schools]
                            .filter((school: any) => {
                                const resolvedType = school.type === 'il' || school.type === 'ilce' ? school.type : 'okul';
                                if (schoolTypeFilter !== 'all' && resolvedType !== schoolTypeFilter) return false;
                                const isActive = school.isActive !== false;
                                if (schoolStatusFilter === 'active' && !isActive) return false;
                                if (schoolStatusFilter === 'passive' && isActive) return false;
                                if (normalizedQuery) {
                                    const parentOrg = school.parentId ? schools.find((s: any) => s.id === school.parentId) : null;
                                    const districtOrg = school.districtId ? schools.find((s: any) => s.id === school.districtId) : null;
                                    const haystack = `${school.name || ''} ${parentOrg?.name || ''} ${districtOrg?.name || ''}`.toLocaleLowerCase('tr-TR');
                                    if (!haystack.includes(normalizedQuery)) return false;
                                }
                                return true;
                            })
                            .sort((a: any, b: any) => {
                                const getPriority = (type: string) => {
                                    if (type === 'il') return 1;
                                    if (type === 'ilce') return 2;
                                    return 3;
                                };
                                const pA = getPriority(a.type);
                                const pB = getPriority(b.type);
                                if (pA !== pB) return pA - pB;

                                const aActive = a.isActive !== false;
                                const bActive = b.isActive !== false;
                                if (aActive !== bActive) return aActive ? -1 : 1;
                                
                                return (a.name || '').localeCompare(b.name || '', 'tr');
                            });

                        return (
                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h3 className="font-bold text-lg text-blue-900 flex items-center gap-2 uppercase tracking-tighter">
                                Kayıtlı Kurumlar
                                <span className="bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full text-xs">
                                    {hasActiveSchoolFilter ? `${filteredSortedSchools.length} / ${schools.length}` : schools.length}
                                </span>
                            </h3>
                            {hasActiveSchoolFilter && (
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-xl">
                                        {filteredSortedSchools.length} / {schools.length} kurum gösteriliyor
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSchoolSearch('');
                                            setSchoolTypeFilter('all');
                                            setSchoolStatusFilter('all');
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-bold text-gray-600 hover:text-gray-900 bg-white hover:bg-gray-100 border border-gray-200 px-3 py-1 rounded-xl transition-colors cursor-pointer"
                                    >
                                        <X size={13} /> Filtreyi Temizle
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Single-row Search & Filter Bar */}
                        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 mb-6 bg-gray-50/80 p-3 rounded-2xl border border-gray-200">
                            <div className="relative flex-1 min-w-0">
                                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                <input
                                    type="text"
                                    value={schoolSearch}
                                    onChange={(e) => setSchoolSearch(e.target.value)}
                                    placeholder="Kurum, il veya ilçe adı ara..."
                                    className="w-full pl-10 pr-9 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-800 placeholder:text-gray-400 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition"
                                />
                                {schoolSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setSchoolSearch('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 rounded-lg transition-colors cursor-pointer"
                                        title="Aramayı temizle"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                                <select
                                    value={schoolTypeFilter}
                                    onChange={(e) => setSchoolTypeFilter(e.target.value as 'all' | 'il' | 'ilce' | 'okul')}
                                    aria-label="Kurum türü filtresi"
                                    className="flex-1 md:flex-none px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 cursor-pointer transition"
                                >
                                    <option value="all">Kurum Türü: Tümü</option>
                                    <option value="il">İl</option>
                                    <option value="ilce">İlçe</option>
                                    <option value="okul">Okul</option>
                                </select>
                                <select
                                    value={schoolStatusFilter}
                                    onChange={(e) => setSchoolStatusFilter(e.target.value as 'all' | 'active' | 'passive')}
                                    aria-label="Durum filtresi"
                                    className="flex-1 md:flex-none px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 cursor-pointer transition"
                                >
                                    <option value="all">Durum: Tümü</option>
                                    <option value="active">Aktif</option>
                                    <option value="passive">Pasif</option>
                                </select>
                                {typeof refreshSchoolStats === 'function' && (
                                    <button
                                        type="button"
                                        onClick={() => refreshSchoolStats(schools)}
                                        disabled={Boolean(isRefreshingSchoolStats)}
                                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-blue-50 text-gray-700 hover:text-blue-700 border border-gray-200 hover:border-blue-200 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait shrink-0"
                                        title="Tüm kurumların öğrenci, öğretmen ve sınıf sayılarını Firebase'den canlı olarak yenile"
                                    >
                                        <RefreshCw size={14} className={isRefreshingSchoolStats ? 'animate-spin text-blue-600' : ''} />
                                        <span className="hidden sm:inline">{isRefreshingSchoolStats ? 'Yenileniyor...' : 'Verileri Yenile'}</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {filteredSortedSchools.map((school: any) => {
                                const isActive = school.isActive !== false;
                                const parentOrg = school.parentId ? schools.find((s: any) => s.id === school.parentId) : null;
                                const districtOrg = school.districtId ? schools.find((s: any) => s.id === school.districtId) : null;
                                return (
                                <div key={school.id} className={`border p-4 sm:p-5 rounded-2xl flex flex-col justify-between gap-3.5 transition-all duration-200 min-w-0 ${isActive ? 'bg-white border-gray-200 hover:border-gray-300 shadow-xs' : 'bg-gray-50 border-gray-100 opacity-75 grayscale-[30%]'}`}>
                                    <div className="flex items-start gap-3.5 min-w-0">
                                        <div className={`p-3 rounded-xl shrink-0 ${isActive ? (school.type === 'il' ? 'bg-orange-50 text-orange-600' : school.type === 'ilce' ? 'bg-green-50 text-green-600' : 'bg-blue-50 text-blue-600') : 'bg-gray-200 text-gray-400'}`}>
                                            {school.type === 'il' ? <LayoutList size={18}/> : school.type === 'ilce' ? <LayoutList size={18}/> : <School size={18}/>}
                                        </div>
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className={`text-[10px] font-extrabold uppercase tracking-wider ${school.type === 'il' ? 'text-orange-700' : school.type === 'ilce' ? 'text-emerald-700' : 'text-blue-700'}`}>
                                                    {school.type === 'il' ? 'İL MEM' : school.type === 'ilce' ? 'İLÇE MEM' : 'OKUL'}
                                                </span>
                                                {!isActive && (
                                                    <>
                                                        <span className="text-gray-300">·</span>
                                                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Pasif</span>
                                                    </>
                                                )}
                                                {(parentOrg || districtOrg) && (
                                                    <>
                                                        <span className="text-gray-300">·</span>
                                                        <span className="text-[10px] font-semibold text-gray-400 truncate max-w-full">
                                                            {parentOrg?.name}
                                                            {parentOrg && districtOrg ? ' / ' : ''}
                                                            {districtOrg?.name}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                            <div className="font-bold text-sm text-gray-900 leading-snug line-clamp-2 break-words" title={school.name}>
                                                {school.name}
                                            </div>
                                            {schoolStats[school.id] ? (
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-gray-500 pt-0.5 tabular-nums">
                                                    <span className="inline-flex items-center gap-1"><Users size={11}/> {schoolStats[school.id].studentCount} Öğr.</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="inline-flex items-center gap-1"><GraduationCap size={11}/> {schoolStats[school.id].teacherCount} Öğrt.</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="inline-flex items-center gap-1"><LayoutList size={11}/> {schoolStats[school.id].classCount} Snf.</span>
                                                    {schoolStats[school.id].schoolCount !== undefined && (
                                                        <>
                                                            <span className="text-gray-300">·</span>
                                                            <span className="inline-flex items-center gap-1"><School size={11}/> {schoolStats[school.id].schoolCount} Okul</span>
                                                        </>
                                                    )}
                                                </div>
                                            ) : (!school.type || school.type === 'okul') && (
                                                <div className="text-[11px] text-gray-400 flex items-center gap-1 animate-pulse pt-0.5">Yükleniyor...</div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100">
                                        <button
                                            type="button"
                                            onClick={() => handleImpersonate(school)}
                                            className="bg-purple-50 text-purple-700 hover:bg-purple-100 px-3.5 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                                        >
                                            <ArrowRight size={13}/> Panele Geç
                                        </button>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {school.id !== 'default' && (
                                                <button type="button" onClick={() => handleToggleSchoolStatus(school.id, school.isActive)} className={`p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors cursor-pointer ${isActive ? 'hover:text-gray-700' : 'hover:text-green-600'}`} title={isActive ? "Pasife Al" : "Aktifleştir"}>
                                                    {isActive ? <Ban size={15}/> : <CheckCircle size={15}/>}
                                                </button>
                                            )}
                                            {(!school.type || school.type === 'okul') && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleSchoolAi?.(school.id, school.aiEnabled !== false)}
                                                    className={`p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer ${school.aiEnabled !== false ? 'text-emerald-600 hover:text-emerald-700' : 'text-gray-300 hover:text-gray-500'}`}
                                                    title={`Yapay Zekâ Özellikleri: ${school.aiEnabled !== false ? 'Açık (kapatmak için tıklayın)' : 'Kapalı (açmak için tıklayın)'}`}
                                                >
                                                    <Sparkles size={15} />
                                                </button>
                                            )}
                                            {(!school.type || school.type === 'okul') && (() => {
                                                const autoByName = canSchoolUseDemoData({ name: school.name });
                                                const explicitOn = school.allowDemoData === true;
                                                const effectiveOn = explicitOn || autoByName;
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleSchoolDemoData?.(school.id, explicitOn)}
                                                        className={`p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer ${effectiveOn ? 'text-amber-600 hover:text-amber-700' : 'text-gray-300 hover:text-gray-500'}`}
                                                        title={
                                                            explicitOn
                                                                ? 'Demo / Örnek Veri İzni: Açık (kapatmak için tıklayın)'
                                                                : autoByName
                                                                    ? 'Demo / Örnek Veri İzni: Kurum adı "Deneme/Demo" içerdiği için otomatik açık (kalıcı açmak için tıklayın)'
                                                                    : 'Demo / Örnek Veri İzni: Kapalı (açmak için tıklayın)'
                                                        }
                                                    >
                                                        <FlaskConical size={15} />
                                                    </button>
                                                );
                                            })()}
                                            {school.type !== 'il' && (
                                                <button type="button" onClick={() => { setEditingLinks(editingLinks === school.id ? null : school.id); setEditLinkIlId(school.parentId || ''); setEditLinkIlceId(school.districtId || ''); }} className={`p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer ${editingLinks === school.id ? 'text-blue-600 bg-blue-50' : 'text-gray-400 hover:text-blue-500'}`} title="Bağlantıları Düzenle">
                                                    <LinkIcon size={15}/>
                                                </button>
                                            )}
                                            <button type="button" onClick={()=>requestPrompt("Kurumun yeni adını giriniz:", school.name, async (newName: string) => { if(newName && newName.trim() !== school.name) { actions.handleEditSchoolName(school.id, newName.trim()); } })} className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-gray-100 transition cursor-pointer" title="Düzenle">
                                                <Edit2 size={15}/>
                                            </button>
                                            {school.id !== 'default' && (
                                                <button type="button" onClick={()=>handleDeleteSchool(school.id)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer" title="Sil">
                                                    <Trash2 size={15}/>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {editingLinks === school.id && (
                                        <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-100 mt-2 animate-in slide-in-from-top-2 duration-200">
                                            <div className="flex flex-col gap-4">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="space-y-1.5">
                                                        <label className="text-[10px] font-black text-blue-900 uppercase tracking-widest ml-1">İl MEM Bağlantısı</label>
                                                        <select value={editLinkIlId} onChange={e => { setEditLinkIlId(e.target.value); setEditLinkIlceId(''); }} className="w-full bg-white border border-blue-200 p-3 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-blue-500/10">
                                                            <option value="">-- Bağlı Değil --</option>
                                                            {ilList.map((il: any) => <option key={il.id} value={il.id}>{il.name}</option>)}
                                                        </select>
                                                    </div>
                                                    {(!school.type || school.type === 'okul') && (
                                                        <div className="space-y-1.5">
                                                            <label className="text-[10px] font-black text-blue-900 uppercase tracking-widest ml-1">İlçe MEM Bağlantısı</label>
                                                            <select value={editLinkIlceId} onChange={e => setEditLinkIlceId(e.target.value)} className="w-full bg-white border border-blue-200 p-3 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-blue-500/10">
                                                                <option value="">-- Bağlı Değil --</option>
                                                                {schools.filter((s: any) => s.type === 'ilce' && (!editLinkIlId || s.parentId === editLinkIlId)).map((ic: any) => <option key={ic.id} value={ic.id}>{ic.name}</option>)}
                                                            </select>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="flex justify-end gap-2 pt-2">
                                                    <button onClick={() => setEditingLinks(null)} className="px-5 py-2.5 bg-white border border-gray-200 text-gray-500 rounded-xl text-xs font-bold hover:bg-gray-50 transition-colors">Vazgeç</button>
                                                    <button onClick={async () => {
                                                        await handleUpdateSchoolLinks(school.id, { 
                                                            parentId: editLinkIlId || null,
                                                            districtId: (!school.type || school.type === 'okul') ? (editLinkIlceId || null) : null
                                                        });
                                                        setEditingLinks(null);
                                                    }} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all">Bağlantıları Güncelle</button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                );
                            })}
                            {filteredSortedSchools.length === 0 && (
                                <div className="md:col-span-2 p-10 bg-gray-50/70 border border-dashed border-gray-200 rounded-2xl text-center">
                                    <School size={36} className="mx-auto mb-3 text-gray-300" />
                                    <p className="text-sm font-bold text-gray-600">
                                        {hasActiveSchoolFilter ? 'Seçilen arama veya filtre kriterlerine uygun kurum bulunamadı.' : 'Henüz kayıtlı kurum bulunmuyor.'}
                                    </p>
                                    {hasActiveSchoolFilter && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSchoolSearch('');
                                                setSchoolTypeFilter('all');
                                                setSchoolStatusFilter('all');
                                            }}
                                            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            <X size={14} /> Filtreyi Temizle
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                        );
                    })()}
                </div>
            )}

            {superAdminTab === 'admins' && (
                <div className="animate-in fade-in space-y-8">
                    <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                        <h3 className="font-bold text-blue-900 mb-4">Süper Yönetici Ekle</h3>
                        <div className="flex flex-wrap gap-3">
                            <input placeholder="Ad Soyad" value={newSa.name} onChange={e=>setNewSa({...newSa, name:e.target.value})} className="border border-gray-200 p-3 rounded-xl flex-1 min-w-[200px] outline-none text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition"/>
                            <input placeholder="Kullanıcı Adı" value={newSa.username} onChange={e=>setNewSa({...newSa, username:e.target.value})} className="border border-gray-200 p-3 rounded-xl flex-1 min-w-[200px] outline-none text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition"/>
                            <input placeholder="Şifre" type="password" value={newSa.password} onChange={e=>setNewSa({...newSa, password:e.target.value})} className="border border-gray-200 p-3 rounded-xl flex-1 min-w-[200px] outline-none text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition"/>
                            <button onClick={handleAddSuperAdmin} className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 shadow-sm shadow-blue-200 transition text-sm">Kaydet</button>
                        </div>
                    </div>

                    <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 text-gray-500 uppercase tracking-wider text-[11px] font-bold">
                                <tr><th className="p-5 border-b border-gray-100">Ad Soyad</th><th className="p-5 border-b border-gray-100">Kullanıcı Adı</th><th className="p-5 border-b border-gray-100 text-right">İşlem</th></tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {superAdmins.map((sa: any) => (
                                    <tr key={sa.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="p-5 font-semibold text-gray-900">{sa.name} {sa.id === currentUser.id && <span className="ml-2 text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md uppercase tracking-wider">Sen</span>}</td>
                                        <td className="p-5 text-gray-500">{sa.username}</td>
                                        <td className="p-5 text-right">
                                            {sa.id !== currentUser.id && (
                                                <button onClick={()=>handleDeleteSuperAdmin(sa.id)} className="text-gray-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition" title="Yöneticiyi Sil"><Trash2 size={18}/></button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {superAdminTab === 'support' && renderSupportContent(true)}

            {superAdminTab === 'announcement' && (
                <div className="animate-in fade-in max-w-2xl mx-auto py-4 space-y-6">
                    <div className="bg-white border border-gray-100 rounded-3xl shadow-sm p-8 space-y-6">
                        <div className="flex items-center gap-4 pb-6 border-b border-gray-100">
                            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <Megaphone size={26} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-gray-900 tracking-tight">Giriş Ekranı Duyurusu</h3>
                                <p className="text-xs font-semibold text-gray-400 mt-0.5">Buradan eklediğiniz duyuru giriş ekranındaki logonun hemen üzerinde görüntülenir.</p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black uppercase tracking-wider text-gray-600 block">Önizleme (Giriş Kartı Üst Alanı)</label>
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                                {announcementActive && announcementText.trim() ? (
                                    <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-50 border border-blue-200/80 text-blue-900 px-4 py-3 rounded-2xl flex items-start gap-2.5 shadow-2xs">
                                        <Megaphone size={16} className="text-blue-600 shrink-0 mt-0.5" />
                                        <p className="text-xs font-bold leading-relaxed whitespace-pre-wrap">{announcementText}</p>
                                    </div>
                                ) : (
                                    <div className="text-xs font-semibold text-gray-400 text-center py-2">
                                        Şu anda giriş ekranında aktif bir duyuru görünmüyor.
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">Duyuru Metni</label>
                            <textarea
                                value={announcementText}
                                onChange={(e) => setAnnouncementText(e.target.value)}
                                rows={4}
                                placeholder="Örn: Değerli yöneticilerimiz, 2026-2027 eğitim dönemi sınav modülü güncellenmiştir..."
                                className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm font-semibold text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all resize-none"
                            />
                        </div>

                        <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={announcementActive}
                                onChange={(e) => setAnnouncementActive(e.target.checked)}
                                className="w-4 h-4 text-blue-600 rounded"
                            />
                            <span className="text-xs font-bold text-gray-700">Duyuruyu giriş ekranında aktif olarak göster</span>
                        </label>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <button
                                type="button"
                                disabled={isAnnouncementSaving}
                                onClick={async () => {
                                    setIsAnnouncementSaving(true);
                                    try {
                                        await handleSaveAnnouncement({ text: announcementText, isActive: announcementActive });
                                    } finally {
                                        setIsAnnouncementSaving(false);
                                    }
                                }}
                                className="px-6 py-3.5 rounded-xl bg-blue-600 text-white font-bold text-xs uppercase tracking-wider hover:bg-blue-700 shadow-sm shadow-blue-200 transition-all cursor-pointer disabled:opacity-50"
                            >
                                {isAnnouncementSaving ? 'Kaydediliyor...' : 'Duyuruyu Yayınla / Güncelle'}
                            </button>
                            {(platformAnnouncement?.text || announcementText) && (
                                <button
                                    type="button"
                                    disabled={isAnnouncementSaving}
                                    onClick={async () => {
                                        setIsAnnouncementSaving(true);
                                        try {
                                            setAnnouncementText('');
                                            setAnnouncementActive(false);
                                            await handleSaveAnnouncement({ text: '', isActive: false });
                                        } finally {
                                            setIsAnnouncementSaving(false);
                                        }
                                    }}
                                    className="px-5 py-3.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 font-bold text-xs uppercase tracking-wider hover:bg-rose-100 transition-all cursor-pointer flex items-center gap-1.5"
                                >
                                    <Trash2 size={14} /> Duyuruyu Kaldır
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {superAdminTab === 'maintenance' && (
                <div className="animate-in fade-in max-w-2xl mx-auto py-4 space-y-6">
                    <div className={`border rounded-3xl shadow-sm p-8 space-y-6 transition-all ${maintenanceMode?.isActive ? 'bg-amber-50/40 border-amber-200' : 'bg-white border-gray-100'}`}>
                        <div className="flex items-center justify-between gap-4 pb-6 border-b border-gray-100 flex-wrap">
                            <div className="flex items-center gap-4">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${maintenanceMode?.isActive ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-slate-100 text-slate-600'}`}>
                                    <Wrench size={26} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-gray-900 tracking-tight">Bakım &amp; Güncelleme Yönetimi</h3>
                                    <p className="text-xs font-semibold text-gray-400 mt-0.5">Sistemi bakım moduna alın veya yeniden kullanıma açın</p>
                                </div>
                            </div>
                            <span className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border ${
                                maintenanceMode?.isActive
                                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}>
                                {maintenanceMode?.isActive ? 'BAKIM MODU AKTİF' : 'SİSTEM ÇEVRİMİÇİ'}
                            </span>
                        </div>

                        <div className={`p-5 rounded-2xl border space-y-2 ${maintenanceMode?.isActive ? 'bg-amber-100/60 border-amber-200 text-amber-900' : 'bg-blue-50/60 border-blue-100 text-blue-900'}`}>
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
                                <AlertTriangle size={16} className={maintenanceMode?.isActive ? 'text-amber-700' : 'text-blue-600'} />
                                <span>Bakım Modu Nasıl Çalışır?</span>
                            </div>
                            <ul className="text-xs font-semibold space-y-1.5 pl-6 list-disc opacity-90">
                                <li>Site bakıma alındığında o anda sisteme giriş yapmış olan tüm okul, ilçe, il, öğretmen ve öğrenci oturumları otomatik olarak kapatılır (Log out).</li>
                                <li>Giriş ekranında <strong>&ldquo;Şu anda bakım ve güncelleme çalışması yapılmaktadır.&rdquo;</strong> uyarısı görüntülenir.</li>
                                <li>Bakım süresince yalnızca <strong>Sistem Yöneticisi</strong> giriş yaparak siteyi tekrar aktif hale getirebilir.</li>
                            </ul>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">Giriş Ekranı Bakım Mesajı</label>
                            <input
                                type="text"
                                value={maintenanceText}
                                onChange={(e) => setMaintenanceText(e.target.value)}
                                placeholder="Şu anda bakım ve güncelleme çalışması yapılmaktadır."
                                className="w-full bg-white border border-gray-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-gray-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            {maintenanceMode?.isActive ? (
                                <button
                                    type="button"
                                    disabled={isMaintenanceSaving}
                                    onClick={async () => {
                                        setIsMaintenanceSaving(true);
                                        try {
                                            await handleToggleMaintenance(false, maintenanceText);
                                        } finally {
                                            setIsMaintenanceSaving(false);
                                        }
                                    }}
                                    className="px-7 py-4 rounded-2xl bg-emerald-600 text-white font-black text-xs uppercase tracking-wider hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                >
                                    <Power size={17} /> Bakımı Bitir ve Siteyi Tekrar Aktif Et
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled={isMaintenanceSaving}
                                    onClick={async () => {
                                        setIsMaintenanceSaving(true);
                                        try {
                                            await handleToggleMaintenance(true, maintenanceText);
                                        } finally {
                                            setIsMaintenanceSaving(false);
                                        }
                                    }}
                                    className="px-7 py-4 rounded-2xl bg-amber-600 text-white font-black text-xs uppercase tracking-wider hover:bg-amber-700 shadow-lg shadow-amber-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                >
                                    <Wrench size={17} /> Siteyi Bakıma Al
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {superAdminTab === 'branding' && (
                <div className="animate-in fade-in max-w-2xl mx-auto py-6 space-y-6">
                    <div className="bg-white border border-gray-100 rounded-3xl shadow-sm p-8 space-y-6">
                        <div className="flex items-center gap-4 pb-6 border-b border-gray-100">
                            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <Camera size={26} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-gray-900 tracking-tight">Platform & Kurum Logosu Yönetimi</h3>
                                <p className="text-xs font-semibold text-gray-400 mt-0.5">Giriş ekranı, üst bar ve öğrenci/öğretmen arayüzlerindeki logoyu belirleyin</p>
                            </div>
                        </div>

                        {logoSaveSuccess && (
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-xs font-bold animate-in fade-in">
                                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                                <span>Platform logosu başarıyla güncellendi!</span>
                            </div>
                        )}

                        {logoError && (
                            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-800 text-xs font-bold animate-in fade-in">
                                <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                                <span>{logoError}</span>
                            </div>
                        )}

                        {/* Önizleme */}
                        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col sm:flex-row items-center gap-6">
                            <div className="w-64 sm:w-80 h-44 rounded-2xl bg-white p-3 border border-slate-200 shadow-sm flex items-center justify-center shrink-0 overflow-hidden">
                                {customLogo ? (
                                    <img src={customLogo} alt="Logo Önizleme" className="max-h-full max-w-full w-auto h-auto object-contain" />
                                ) : (
                                    <div className="w-24 h-24 rounded-2xl bg-blue-600 flex items-center justify-center text-white">
                                        <School size={56} />
                                    </div>
                                )}
                            </div>
                            <div className="flex-1 text-center sm:text-left space-y-1">
                                <span className="text-[11px] font-black uppercase tracking-wider text-gray-400">Aktif Logo Durumu</span>
                                <div className="text-base font-bold text-gray-800">
                                    {customLogo ? "Özel Kurum / Platform Logosu Devrede" : "Varsayılan Maarif Simgesi Aktif"}
                                </div>
                                <p className="text-xs text-gray-500">
                                    Bu logo giriş sayfasında ve kullanıcı panellerinde kurumunuzun resmi simgesi olarak görünür.
                                </p>
                                {customLogo && (
                                    <button
                                        type="button"
                                        onClick={handleResetLogo}
                                        className="mt-2 text-xs font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                        <Trash2 size={13} /> Varsayılan Simgeye Sıfırla
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Seçenek 1: Dosya Yükleme */}
                        <div className="space-y-2">
                            <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">
                                1. Cihazınızdan Logo Dosyası Yükleyin
                            </label>
                            <input 
                                type="file" 
                                ref={fileInputRef} 
                                onChange={handleFileUpload} 
                                accept="image/png,image/jpeg,image/svg+xml,image/webp" 
                                className="hidden" 
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full p-6 border-2 border-dashed border-gray-200 hover:border-blue-500 hover:bg-blue-50/40 rounded-2xl flex flex-col items-center justify-center gap-2 text-center transition-all cursor-pointer group"
                            >
                                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-110 flex items-center justify-center transition-transform">
                                    <Upload size={22} />
                                </div>
                                <span className="text-sm font-bold text-gray-700 group-hover:text-blue-600">Logo Dosyası Seç (PNG, SVG, JPG, WebP)</span>
                                <span className="text-[11px] font-medium text-gray-400">Şeffaf arka planlı kare veya yatay logo önerilir (Maksimum 3MB)</span>
                            </button>
                        </div>

                        {/* Seçenek 2: Web Bağlantısı (URL) */}
                        <div className="space-y-2">
                            <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">
                                2. Veya İnternet Görsel Bağlantısı (URL) Girin
                            </label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                                        <LinkIcon size={16} />
                                    </div>
                                    <input 
                                        type="url" 
                                        value={logoUrlInput} 
                                        onChange={(e) => setLogoUrlInput(e.target.value)} 
                                        placeholder="https://kurumunuz.meb.k12.tr/logo.png" 
                                        className="w-full h-12 pl-11 pr-4 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSaveUrl}
                                    disabled={!logoUrlInput.trim()}
                                    className="px-5 h-12 rounded-xl bg-blue-600 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all cursor-pointer shrink-0"
                                >
                                    Kaydet
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* KVKK Dinamik İletişim Bilgileri */}
                    <form onSubmit={handleSaveKvkkSettings} className="bg-white border border-gray-100 rounded-3xl shadow-sm p-8 space-y-5">
                        <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
                            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                <Shield size={26} />
                            </div>
                            <div>
                                <h3 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight">
                                    KVKK Aydınlatma Metni İletişim Bilgileri
                                </h3>
                                <p className="text-xs font-semibold text-gray-400 mt-0.5">
                                    İsteğe bağlı · Doldurulan alanlar giriş ekranındaki KVKK Aydınlatma Metni&apos;nde otomatik olarak gösterilir
                                </p>
                            </div>
                        </div>

                        {kvkkSaveSuccess && (
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-xs font-bold animate-in fade-in">
                                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                                <span>KVKK iletişim bilgileri başarıyla kaydedildi!</span>
                            </div>
                        )}

                        {kvkkError && (
                            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-800 text-xs font-bold animate-in fade-in">
                                <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                                <span>{kvkkError}</span>
                            </div>
                        )}

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">
                                    KVKK Veri Sorumlusu Ünvanı
                                </label>
                                <input
                                    type="text"
                                    maxLength={200}
                                    value={kvkkControllerTitle}
                                    onChange={(e) => setKvkkControllerTitle(e.target.value)}
                                    placeholder="Örn: MaarifMerkezi Eğitim Teknolojileri / Kurum Ünvanı (boş bırakılabilir)"
                                    className="w-full h-11 px-4 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">
                                    KVKK İletişim E-posta / KEP
                                </label>
                                <input
                                    type="text"
                                    maxLength={150}
                                    value={kvkkContactEmail}
                                    onChange={(e) => setKvkkContactEmail(e.target.value)}
                                    placeholder="Örn: kvkk@maarifmerkezi.com veya kurum@hs01.kep.tr"
                                    className="w-full h-11 px-4 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-black uppercase tracking-wider text-gray-700 block">
                                    KVKK Adres
                                </label>
                                <textarea
                                    rows={2}
                                    maxLength={300}
                                    value={kvkkAddress}
                                    onChange={(e) => setKvkkAddress(e.target.value)}
                                    placeholder="Örn: Yazılı başvuru / tebligat adresi (boş bırakılabilir)"
                                    className="w-full p-3.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all resize-none"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                            <p className="text-[11px] font-medium text-gray-400">
                                Boş bırakılan alanlarda KVKK metnindeki varsayılan ibareler korunur.
                            </p>
                            <button
                                type="submit"
                                disabled={isKvkkSaving}
                                className="px-5 h-11 rounded-xl bg-blue-600 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all cursor-pointer shrink-0"
                            >
                                {isKvkkSaving ? 'Kaydediliyor...' : 'KVKK Bilgilerini Kaydet'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {superAdminTab === 'logs' && (
                <SuperAdminAuditLogsPanel schools={schools} />
            )}

            {superAdminTab === 'error_logs' && (
                <SuperAdminErrorLogsPanel schools={schools} />
            )}

            {superAdminTab === 'backup' && (
                <SuperAdminBackupPanel state={state} actions={actions} />
            )}

            {superAdminTab === 'ministry_egm' && (
                <MinistryCoordinatorPanel
                    schools={schools}
                    currentUser={currentUser}
                    onToast={actions?.showToast}
                />
            )}

            {superAdminTab === 'changelog' && (
                <SuperAdminChangelogPanel
                    currentUser={currentUser}
                    schools={schools}
                    schoolStats={schoolStats}
                />
            )}

            {superAdminTab === 'profile' && (
                <div className="animate-in fade-in max-w-md mx-auto py-8">
                    <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-8 text-center">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-400">
                            <Lock size={28}/>
                        </div>
                        <h3 className="font-bold text-xl mb-6 text-gray-900">Güvenlik Ayarları</h3>
                        <div className="space-y-4 text-left">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">Mevcut Şifre</label>
                                <input type="password" value={saPasswordForm.current} onChange={e=>setSaPasswordForm({...saPasswordForm, current:e.target.value})} className="w-full border border-gray-200 bg-gray-50 p-3.5 rounded-xl mt-1.5 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 transition text-sm"/>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">Yeni Şifre</label>
                                <input type="password" value={saPasswordForm.new} onChange={e=>setSaPasswordForm({...saPasswordForm, new:e.target.value})} className="w-full border border-gray-200 bg-gray-50 p-3.5 rounded-xl mt-1.5 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 transition text-sm"/>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">Yeni Şifre (Tekrar)</label>
                                <input type="password" value={saPasswordForm.confirm} onChange={e=>setSaPasswordForm({...saPasswordForm, confirm:e.target.value})} className="w-full border border-gray-200 bg-gray-50 p-3.5 rounded-xl mt-1.5 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 transition text-sm"/>
                            </div>
                            <button onClick={handleSaPasswordChange} className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-sm hover:bg-blue-700 shadow-sm shadow-blue-200 transition mt-6">Şifreyi Güncelle</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};
