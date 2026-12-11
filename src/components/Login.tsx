import React from 'react';
import {
  School,
  AlertTriangle,
  X,
  Compass,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  BookOpen,
  GraduationCap,
  Users,
  Shield,
  ArrowRight,
  Building2,
  Megaphone,
  Wrench
} from 'lucide-react';
import { RahleIcon } from './rahle/RahleIcon';
import { ModalBackdrop } from './ui/Modals';

type AboutTabId = 'overview' | 'arif' | 'alim' | 'pusula' | 'rahle' | 'benefits';

interface ProjectDetailSpec {
  id: 'arif' | 'alim' | 'pusula' | 'rahle';
  name: string;
  tagline: string;
  summary: string;
  audience: string;
  outputs: string[];
  accentText: string;
  accentBorder: string;
  accentSoftBg: string;
  accentBg: string;
  features: { title: string; desc: string }[];
}

const PROJECTS_DATA: ProjectDetailSpec[] = [
  {
    id: 'arif',
    name: 'ARİF',
    tagline: 'Değerler Eğitimi, Rehberlik ve Sınav Analizi',
    summary:
      'Okul içi değerler eğitimini, öğrenci davranış ve gelişim takibini, rehberlik envanterlerini, kulüp çalışmalarını ve MEB uyumlu yazılı sınav analizlerini tek merkezde birleştirir.',
    audience: 'Okul İdaresi · Sınıf & Branş Öğretmenleri · Rehber Öğretmenler · Öğrenciler',
    outputs: ['Gelişim Kartı PDF', 'Davranış & Sözleşme Formları', 'Yazılı Sınav Analiz PDF', 'Rehberlik & RİBA Raporları'],
    accentText: 'text-blue-700',
    accentBorder: 'border-blue-200',
    accentSoftBg: 'bg-blue-50/70',
    accentBg: 'bg-blue-600',
    features: [
      {
        title: 'Değerlendirme ve Gelişim Kartı',
        desc: 'Haftalık hedef ve görev takibi, telafi planlaması ile dönemlik öğrenci gelişim kartlarının hazırlanması ve okul müdürü onaylı PDF çıktısı alınması.'
      },
      {
        title: 'Davranış Notu ve Sözleşmeler',
        desc: 'Olumlu/olumsuz davranış kriterleri, manuel gözlem ve puan girişleri, Yeşil/Sarı/Kırmızı Kart uygulaması ile Sözlü Uyarı ve Öğrenci-Veli-Okul Sözleşmeleri.'
      },
      {
        title: 'Rehberlik Servisi ve Dış Anketler',
        desc: 'Çoklu Zekâ, RİBA (İlkokul/Ortaokul/Lise), Öğrenme Stilleri, Burdon Dikkat, ABKO, Holland, Yaşam Pencerem, ŞAA/ŞSA/ŞMA ölçekleri ve dış linkli anketler.'
      },
      {
        title: 'Kulüpler ve Gruplar Yönetimi',
        desc: 'Kulüp ve çalışma grubu oluşturma, üye ve yönetim kurulu tanımlama, öğrencilere görev gönderme, tamamlama takibi ve görev puanlama.'
      },
      {
        title: 'Yazılı Sınav Analizi ve Dönütler',
        desc: 'Soru ve kazanım bazlı hızlı puan girişi, sınıf başarı istatistikleri, resmi A4 PDF çıktısı ve öğrencilere özel eksik kazanım dönüt ekranı.'
      },
      {
        title: 'Öğrenci Portfolyosu ve Dijital Defter',
        desc: 'Öğrencinin tüm yıl boyunca biriken akademik, davranışsal, rehberlik ve kulüp kayıtlarının tek bütüncül portfolyoda arşivlenmesi.'
      }
    ]
  },
  {
    id: 'alim',
    name: 'ALİM',
    tagline: 'Akademik Beceri, Ödev ve Bireysel Destek Sistemi',
    summary:
      'Öğrencilerin kelime bilgisini, zihinden işlem hızını, okuduğunu anlama ve hızlı okuma becerilerini etkileşimli alıştırmalarla geliştirir; dinamik ödev ve BEP süreçlerini yönetir.',
    audience: 'Branş Öğretmenleri · Özel Eğitim Öğretmenleri · Öğrenciler',
    outputs: ['Ödev Başarı Karnesi', 'Kelime & MİT İlerleme Takibi', 'BEP Gelişim Kayıtları', 'Başarı Rozetleri'],
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    accentSoftBg: 'bg-emerald-50/70',
    accentBg: 'bg-emerald-600',
    features: [
      {
        title: 'Kelimelik Çalışmaları',
        desc: 'Sınıf veya öğrenci bazlı kelime ödevleri oluşturma; öğrencinin yanlış yaptığı kelimeleri tekrar havuzuna alarak kalıcı öğrenmeyi pekiştirme.'
      },
      {
        title: 'MİT (Zihinden İşlem ve Tanı)',
        desc: 'Matematik ve temel işlem becerilerini ölçen zamanlı tanı testleri ve öğretmen panelinden takip edilebilen sınıf geneli analiz ekranları.'
      },
      {
        title: 'Dinamik Ödevlendirme ve Rozetler',
        desc: 'Çoktan seçmeli Test, Doğru/Yanlış ve Boşluk Doldurma türlerinde son tarihli ödevler, ilerleme çubukları ve tamamlama rozetleri.'
      },
      {
        title: 'Makale Okulu',
        desc: 'Okuma metinleri üzerinden açık uçlu anlama ve yorumlama soruları yöneltme, öğrenci cevaplarını inceleyip puanlama.'
      },
      {
        title: 'Hızlı Okuma Egzersizleri',
        desc: 'Göz takip antrenmanları, blok okuma çalışmaları ve öğrencinin okuma hızını geliştiren pratik egzersizler.'
      },
      {
        title: 'BEP Modülü ve Genel Kültür',
        desc: 'Özel eğitim öğrencileri için Bireyselleştirilmiş Eğitim Programı (BEP) takibi ile desteklenmiş genel kültür test havuzu.'
      }
    ]
  },
  {
    id: 'pusula',
    name: 'PUSULA',
    tagline: 'Öğrenci Koçluğu, LGS/Deneme ve Çalışma Takibi',
    summary:
      'Öğrencinin hedef odaklı çalışma disiplinini kuran; haftalık çalışma programını, deneme net analizlerini, konu/kaynak ilerlemesini ve koçluk görüşmelerini yöneten takip sistemidir.',
    audience: 'Öğrenci Koçları · Rehber Öğretmenler · Okul Yönetimi · Öğrenciler',
    outputs: ['Deneme Net & Hedef Raporu', 'Haftalık Çalışma Çizelgesi', 'Koçluk Görüşme Arşivi', 'İl/İlçe Özet İzleme'],
    accentText: 'text-purple-700',
    accentBorder: 'border-purple-200',
    accentSoftBg: 'bg-purple-50/70',
    accentBg: 'bg-purple-600',
    features: [
      {
        title: 'Genel Durum ve Hedef Yönetimi',
        desc: 'Öğrencinin hedef okul ve puan profilini, haftalık ders çalışma performansını ve deneme net ortalamalarını tek ekranda izleme.'
      },
      {
        title: 'Haftalık Çalışma Programı',
        desc: 'Günlük ve haftalık ders/konu planları oluşturma; öğrencinin tamamladığı çalışma bloklarını anlık işaretleyebilmesi.'
      },
      {
        title: 'Deneme Sınavı ve Net Analizi',
        desc: 'Deneme sonuçlarını ders ve konu bazlı kaydetme, net grafiklerini takip etme ve PDF sınav verilerini içeri aktarma.'
      },
      {
        title: 'Konu ve Kaynak Takibi',
        desc: 'Müfredat konularının tamamlanma durumunu ve öğrencinin çözdüğü kaynak kitap/test ilerlemesini düzenli izleme.'
      },
      {
        title: 'Koçluk Görüşmeleri ve Notlar',
        desc: 'Öğretmen ile öğrenci arasında yapılan birebir koçluk görüşmelerini, hedefleri ve gelişim notlarını kayıt altında tutma.'
      }
    ]
  },
  {
    id: 'rahle',
    name: 'RAHLE',
    tagline: 'Hafızlık Takip ve Kur’an Eğitimi Yönetim Sistemi',
    summary:
      'İmam Hatip Ortaokulları ve Kur’an Kursları için hafızlık hazırlık, yüzünden okuma, deneme cüzü ve günlük/aylık ezber süreçlerini Diyanet HETS standartlarında yönetir.',
    audience: 'Kur’an Kursu Yöneticileri · Hafızlık Öğreticileri · Hafızlık Öğrencileri',
    outputs: ['HETS Aylık Ezber Çizelgesi PDF', 'Yüzünden Hazırlık Raporu', 'Deneme Cüzü Değerlendirmesi', 'Cinsiyet & Sınıf Bazlı Takip'],
    accentText: 'text-amber-700',
    accentBorder: 'border-amber-200',
    accentSoftBg: 'bg-amber-50/70',
    accentBg: 'bg-amber-600',
    features: [
      {
        title: 'Hafızlık Havuzu ve Rahle Sınıfları',
        desc: 'Okul sınıflarından bağımsız Kız/Erkek Rahle sınıfları kurma, hafızlık öğrenci havuzunu yönetme ve sadece Rahle’ye özel öğrenci kaydı açma.'
      },
      {
        title: 'Yüzünden Okuma ve Hazırlık',
        desc: 'Harf talimi, mahreç, tecvid ve yüzünden okuma aşamalarının öğrenci bazlı kaydı, puanlanması ve resmi PDF çıktısı alınması.'
      },
      {
        title: 'Deneme Cüzü ve Potansiyel Ölçümü',
        desc: 'Hafızlık öncesi öğrencinin ezber yatkınlığını, günlük sayfa kapasitesini ve hazırlık potansiyelini ölçen takip ekranı.'
      },
      {
        title: 'Aylık Ders Takip ve HETS Çizelgesi',
        desc: 'Günlük cüz, sayfa, okunan sayfa adedi ve has aralığı girişi; Zayıf/Orta/İyi/Pekiyi değerlendirmesi, hata/galed kaydı ve 1-31 gün HETS matrisi.'
      },
      {
        title: 'Öğrenci Dönüşleri Ekranı',
        desc: 'Öğrencinin kendi hesabından günlük verdiği dersleri, başarı ortalamasını, hata kayıtlarını ve hocasının gözlem notlarını takip etmesi.'
      }
    ]
  }
];

export const Login = ({ state, actions }: any) => {
  const { loginSchoolId, loginCategory, schools, loginUsername, loginPassword, loginError, appTheme, themeColors, platformAnnouncement, maintenanceMode } = state;
  const { setLoginSchoolId, setLoginCategory, setLoginUsername, setLoginPassword, handleLogin } = actions;
  const isMaintenanceActive = Boolean(maintenanceMode?.isActive);

  const [isAboutModalOpen, setIsAboutModalOpen] = React.useState(false);
  const [activeAboutTab, setActiveAboutTab] = React.useState<AboutTabId>('overview');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [customLogo, setCustomLogo] = React.useState(() => {
    return localStorage.getItem('maarif_platform_logo') || '';
  });

  const onFormSubmit = async (e: React.FormEvent) => {
    if (isSubmitting) {
      e.preventDefault();
      return;
    }
    setIsSubmitting(true);
    try {
      await handleLogin(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  React.useEffect(() => {
    const handleStorage = () => {
      setCustomLogo(localStorage.getItem('maarif_platform_logo') || '');
    };
    window.addEventListener('storage', handleStorage);

    // Canlı Firestore senkronizasyonu
    let isSubscribed = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        const { doc, onSnapshot } = await import('firebase/firestore');
        const { db } = await import('../lib/firebase');
        if (!isSubscribed) return;
        unsubscribe = onSnapshot(doc(db, 'platform_settings', 'branding'), (docSnap) => {
          if (!isSubscribed) return;
          if (docSnap.exists() && docSnap.data()?.logoUrl) {
            const url = docSnap.data().logoUrl;
            setCustomLogo(url);
            localStorage.setItem('maarif_platform_logo', url);
          } else if (docSnap.exists() && docSnap.data()?.logoUrl === '') {
            setCustomLogo('');
            localStorage.removeItem('maarif_platform_logo');
          }
        }, (err) => {
          console.warn("Branding listener notice:", err);
        });
      } catch (err) {
        console.warn("Branding init error:", err);
      }
    })();

    return () => {
      isSubscribed = false;
      window.removeEventListener('storage', handleStorage);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const selectedSchool = schools.find((s: any) => s.id === loginSchoolId);
  const activeLogo = customLogo || selectedSchool?.logoUrl || '/logo.png';

  const filteredChoices = React.useMemo(() => {
    if (loginCategory === 'superadmin') return [{ id: 'superadmin', name: 'Sistem Yöneticisi' }];
    return schools.filter((s: any) => {
      if (loginCategory === 'il') return s.type === 'il';
      if (loginCategory === 'ilce') return s.type === 'ilce';
      return s.type === 'okul' || !s.type; // Fallback for schools without type
    });
  }, [loginCategory, schools]);

  React.useEffect(() => {
    if (isMaintenanceActive) {
      if (loginCategory !== 'superadmin') {
        setLoginCategory('superadmin');
      }
      setLoginSchoolId('superadmin');
    } else if (loginCategory === 'superadmin') {
      setLoginSchoolId('superadmin');
    } else {
      setLoginSchoolId('');
    }
  }, [loginCategory, isMaintenanceActive, setLoginCategory, setLoginSchoolId]);

  const activeAnnouncementText = platformAnnouncement?.isActive ? (platformAnnouncement?.text || '').trim() : '';

  return (
    <div className="h-screen w-screen max-h-screen bg-[#F8FAFC] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden selection:bg-blue-100 selection:text-blue-900 font-inter">
      {/* Centered Compact Login Card */}
      <div className="bg-white p-5 sm:p-7 md:p-8 rounded-[32px] sm:rounded-[40px] shadow-[0_20px_70px_rgba(0,0,0,0.06)] border border-gray-100 w-full max-w-md sm:max-w-lg max-h-[96vh] flex flex-col justify-between overflow-y-auto scrollbar-none animate-in fade-in zoom-in-95 duration-500">
        
        {/* Top Announcement Section (Above Logo) */}
        {activeAnnouncementText && (
          <div className="mb-3 sm:mb-4 bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-50 border border-blue-200/80 text-blue-950 px-4 py-3 rounded-2xl flex items-start gap-2.5 shadow-2xs shrink-0 animate-in fade-in slide-in-from-top-2 duration-300">
            <Megaphone size={16} className="text-blue-600 shrink-0 mt-0.5" />
            <p className="text-xs font-bold leading-relaxed whitespace-pre-wrap text-left">{activeAnnouncementText}</p>
          </div>
        )}

        {/* Top Logo Section (Enlarged by 100% preserving aspect ratio) */}
        <div className="text-center mb-3 sm:mb-4 shrink-0">
          <div className="flex items-center justify-center">
            {activeLogo ? (
              <div className="w-full flex items-center justify-center px-1 transition-all">
                <img 
                  src={activeLogo} 
                  alt="Logo" 
                  className="h-32 sm:h-40 md:h-48 max-h-[26vh] w-auto max-w-full object-contain filter drop-shadow-sm select-none"
                  onError={() => {
                    setCustomLogo('');
                  }}
                />
              </div>
            ) : (
              <div 
                className="w-28 h-28 sm:w-36 sm:h-36 rounded-[32px] flex items-center justify-center shadow-xl shadow-blue-500/15 ring-4 ring-white" 
                style={{ backgroundColor: themeColors[appTheme][600] }}
              >
                <School className="text-white" size={56} />
              </div>
            )}
          </div>
        </div>

        {/* Maintenance Mode Alert */}
        {isMaintenanceActive && (
          <div className="mb-3.5 bg-amber-50 border border-amber-200 text-amber-950 px-4 py-3 rounded-2xl flex items-center gap-3 shadow-2xs shrink-0 animate-in fade-in">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Wrench size={16} />
            </div>
            <div className="text-xs font-black tracking-tight text-amber-900 text-left">
              {maintenanceMode?.message || 'Şu anda bakım ve güncelleme çalışması yapılmaktadır.'}
            </div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={onFormSubmit} className="space-y-3 sm:space-y-3.5 shrink-0">
          {/* Giriş Kategorisi */}
          <div className="space-y-1">
            <label className="text-[11px] sm:text-xs font-bold text-gray-500 ml-1">Giriş Kategorisi</label>
            <div className="relative group">
              <select 
                value={loginCategory} 
                onChange={(e) => setLoginCategory(e.target.value)} 
                disabled={isMaintenanceActive}
                className={`w-full h-11 sm:h-12 border px-4 rounded-xl sm:rounded-2xl outline-none transition-all text-xs sm:text-[13px] font-bold appearance-none shadow-2xs ${
                  isMaintenanceActive
                    ? 'bg-amber-50/70 border-amber-200 text-amber-900 cursor-not-allowed'
                    : 'bg-gray-50 border-gray-200/80 text-gray-700 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/5 cursor-pointer group-hover:bg-gray-100/50'
                }`}
              >
                <option value="okul" disabled={isMaintenanceActive}>OKUL GİRİŞİ</option>
                <option value="ilce" disabled={isMaintenanceActive}>İLÇE MİLLİ EĞİTİM GİRİŞİ</option>
                <option value="il" disabled={isMaintenanceActive}>İL MİLLİ EĞİTİM GİRİŞİ</option>
                <option value="superadmin">SİSTEM YÖNETİCİSİ</option>
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                <svg width="10" height="6" viewBox="0 0 12 8" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 1L6 6L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              </div>
            </div>
          </div>

          {/* Okul / Kurum Seçimi */}
          <div className="space-y-1">
            <label className="text-[11px] sm:text-xs font-bold text-gray-500 ml-1">Okul / Kurum Seçimi</label>
            <div className="relative group">
              <select 
                value={loginSchoolId} 
                onChange={(e) => setLoginSchoolId(e.target.value)} 
                disabled={loginCategory === 'superadmin'}
                className={`w-full h-11 sm:h-12 border px-4 rounded-xl sm:rounded-2xl outline-none transition-all text-xs sm:text-[13px] font-bold appearance-none shadow-2xs ${loginCategory === 'superadmin' ? 'bg-gray-100 border-transparent text-gray-400 cursor-not-allowed' : 'bg-gray-50 border-gray-200/80 text-gray-700 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/5 cursor-pointer group-hover:bg-gray-100/50'}`}
              >
                <option value="">-- Seçim Yapınız --</option>
                {filteredChoices.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {loginCategory === 'superadmin' && <option value="superadmin">Sistem Yöneticisi</option>}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                <svg width="10" height="6" viewBox="0 0 12 8" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 1L6 6L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              </div>
            </div>
          </div>

          {/* Kullanıcı Adı & Şifre */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <label className="text-[11px] sm:text-xs font-bold text-gray-500 ml-1">Kullanıcı Adı</label>
              <input 
                type="text" 
                value={loginUsername} 
                onChange={e=>setLoginUsername(e.target.value)} 
                className="w-full h-11 sm:h-12 bg-gray-50 border border-gray-200/80 px-4 rounded-xl sm:rounded-2xl outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/5 transition-all text-xs sm:text-[13px] font-bold text-gray-800 shadow-2xs hover:bg-gray-100/50" 
                autoCapitalize="none" 
                placeholder="Kullanıcı adınız"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] sm:text-xs font-bold text-gray-500 ml-1">Şifre</label>
              <input 
                type="password" 
                value={loginPassword} 
                onChange={e=>setLoginPassword(e.target.value)} 
                className="w-full h-11 sm:h-12 bg-gray-50 border border-gray-200/80 px-4 rounded-xl sm:rounded-2xl outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/5 transition-all text-xs sm:text-[13px] font-bold text-gray-800 shadow-2xs hover:bg-gray-100/50" 
                placeholder="••••••••"
              />
            </div>
          </div>

          {/* Error Message */}
          {loginError && (
            <div className="text-red-500 text-xs font-bold bg-red-50 p-2.5 rounded-xl flex items-center gap-2 border border-red-100 animate-shake">
              <AlertTriangle size={15}/> {loginError}
            </div>
          )}

          {/* Login Submit Button */}
          <div className="pt-1 sm:pt-2">
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full text-white font-[950] text-xs sm:text-sm py-3.5 sm:py-4 rounded-xl sm:rounded-2xl hover:shadow-xl hover:shadow-blue-500/25 transition-all active:scale-[0.98] shadow-md shadow-blue-500/15 uppercase tracking-wider cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed" 
              style={{ backgroundColor: themeColors[appTheme][600] }}
            >
              {isSubmitting ? 'GİRİŞ YAPILIYOR...' : 'SİSTEME GİRİŞ YAP'}
            </button>
          </div>
        </form>

        {/* Footer: About Trigger */}
        <div className="mt-3 sm:mt-4 pt-3 border-t border-gray-100/80 shrink-0">
          <div className="text-center">
            <button 
              type="button" 
              onClick={() => {
                setActiveAboutTab('overview');
                setIsAboutModalOpen(true);
              }}
              className="text-xs font-[800] tracking-wide transition-all select-none hover:underline inline-flex items-center gap-1.5 focus:outline-none cursor-pointer"
              style={{ color: themeColors[appTheme][600] }}
            >
              <Sparkles size={13} />
              <span>MaarifMerkezi Nedir?</span>
            </button>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* MAARİF MERKEZİ NEDİR? — 4 PROJE (ARİF, ALİM, PUSULA, RAHLE) MODALI */}
      {/* ------------------------------------------------------------------- */}
      {isAboutModalOpen && (
        <ModalBackdrop
          onClose={() => setIsAboutModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[90vh] max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 sm:px-8 sm:py-5 border-b border-slate-200 bg-slate-50/70 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                  style={{ backgroundColor: themeColors[appTheme][600] }}
                >
                  <School size={20} />
                </div>
                <div className="min-w-0">
                  <h2 id="about-modal-title" className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate">
                    MaarifMerkezi.Com Nedir?
                  </h2>
                  <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5 truncate">
                    <span>ARİF</span>
                    <span aria-hidden="true">·</span>
                    <span>ALİM</span>
                    <span aria-hidden="true">·</span>
                    <span>PUSULA</span>
                    <span aria-hidden="true">·</span>
                    <span>RAHLE</span>
                    <span aria-hidden="true">·</span>
                    <span className="hidden sm:inline">Bütüncül Okul Yönetim ve Gelişim Platformu</span>
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setIsAboutModalOpen(false)}
                aria-label="Kapat"
                className="w-9 h-9 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Navigation (Single-Line Tabs) */}
            <div className="flex items-center border-b border-slate-200 overflow-x-auto bg-white px-6 sm:px-8 scrollbar-none shrink-0 gap-1">
              {[
                { id: 'overview', label: 'Genel Bakış ve 4 Proje' },
                { id: 'arif', label: 'ARİF' },
                { id: 'alim', label: 'ALİM' },
                { id: 'pusula', label: 'PUSULA' },
                { id: 'rahle', label: 'RAHLE' },
                { id: 'benefits', label: 'Paydaş Kazanımları' }
              ].map((tab) => {
                const isActive = activeAboutTab === tab.id;
                const tabColorMap: Record<string, string> = {
                  arif: '#2563EB',
                  alim: '#059669',
                  pusula: '#9333EA',
                  rahle: '#D97706'
                };
                const activeBorderColor = tabColorMap[tab.id] || themeColors[appTheme][600];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveAboutTab(tab.id as AboutTabId)}
                    className={`px-4 py-3.5 text-xs sm:text-[13px] font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none ${
                      isActive
                        ? 'text-slate-900 font-bold'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                    style={isActive ? { borderColor: activeBorderColor, color: activeBorderColor } : {}}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8 bg-[#F8FAFC]">
              
              {/* TAB 1: GENEL BAKIŞ VE 4 PROJE ÖZETİ */}
              {activeAboutTab === 'overview' && (
                <div className="space-y-8 animate-in fade-in duration-200">
                  <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 space-y-4">
                    <p className="text-xs font-semibold text-slate-500">
                      Türkiye Yüzyılı Maarif Modeli Uyumlu Bütünleşik Platform
                    </p>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight max-w-3xl text-balance">
                      Tek bir okul hesabıyla değerler eğitimini, akademik becerileri, öğrenci koçluğunu ve hafızlık takibini yönetin.
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
                      MaarifMerkezi.Com; bir okulun tüm paydaşlarını (İl ve İlçe Millî Eğitim Müdürlükleri, okul idarecileri, öğretmenler, rehberlik servisleri, hafızlık öğreticileri ve öğrenciler) tek çatı altında buluşturan dört entegre projeden oluşur. Her proje kendi uzmanlık alanına odaklanırken aynı öğrenci ve sınıf altyapısını paylaşır.
                    </p>
                  </div>

                  {/* 4 Projects Overview Grid */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">
                          Platformdaki 4 Proje Modülü
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Her projenin tüm özelliklerini incelemek için ilgili kartı seçebilirsiniz.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {PROJECTS_DATA.map((proj) => {
                        const ProjectIcon =
                          proj.id === 'arif'
                            ? Shield
                            : proj.id === 'alim'
                            ? BookOpen
                            : proj.id === 'pusula'
                            ? Compass
                            : null;
                        return (
                          <div
                            key={proj.id}
                            className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                  <div className={`text-xs font-semibold ${proj.accentText}`}>
                                    {proj.tagline}
                                  </div>
                                  <h5 className="text-xl font-bold text-slate-900 tracking-tight">
                                    {proj.name} Projesi
                                  </h5>
                                </div>
                                <div className={`w-10 h-10 rounded-xl ${proj.accentBg} text-white flex items-center justify-center shrink-0`}>
                                  {proj.id === 'rahle' ? (
                                    <RahleIcon size={20} className="text-white" />
                                  ) : (
                                    ProjectIcon && <ProjectIcon size={20} />
                                  )}
                                </div>
                              </div>

                              <p className="text-sm text-slate-600 leading-relaxed">
                                {proj.summary}
                              </p>

                              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                                {proj.features.slice(0, 4).map((feat) => (
                                  <div key={feat.title} className="flex items-start gap-2 text-xs text-slate-700">
                                    <CheckCircle2 size={14} className={`${proj.accentText} mt-0.5 shrink-0`} />
                                    <span>
                                      <strong className="font-semibold text-slate-900">{feat.title}:</strong> {feat.desc}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                              <span className="text-xs text-slate-500 truncate">
                                {proj.features.length} ana modül · PDF raporlama
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveAboutTab(proj.id)}
                                className={`inline-flex items-center gap-1.5 text-xs font-bold ${proj.accentText} hover:underline cursor-pointer whitespace-nowrap shrink-0`}
                              >
                                <span>{proj.name} Detayları</span>
                                <ArrowRight size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TABS 2-5: HER PROJE İÇİN AYRI DETAYLI ANLATIM (ARİF, ALİM, PUSULA, RAHLE) */}
              {(activeAboutTab === 'arif' ||
                activeAboutTab === 'alim' ||
                activeAboutTab === 'pusula' ||
                activeAboutTab === 'rahle') && (() => {
                const proj = PROJECTS_DATA.find((p) => p.id === activeAboutTab)!;
                const ProjectIcon =
                  proj.id === 'arif'
                    ? Shield
                    : proj.id === 'alim'
                    ? BookOpen
                    : proj.id === 'pusula'
                    ? Compass
                    : null;

                return (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    {/* Project Header Card */}
                    <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <div className={`w-12 h-12 rounded-xl ${proj.accentBg} text-white flex items-center justify-center shrink-0`}>
                            {proj.id === 'rahle' ? (
                              <RahleIcon size={24} className="text-white" />
                            ) : (
                              ProjectIcon && <ProjectIcon size={24} />
                            )}
                          </div>
                          <div className="space-y-1">
                            <p className={`text-xs font-semibold ${proj.accentText}`}>
                              {proj.tagline}
                            </p>
                            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
                              {proj.name} Projesi
                            </h3>
                          </div>
                        </div>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
                        {proj.summary}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
                        <div>
                          <div className="font-semibold text-slate-500 mb-1">Kimler Kullanır?</div>
                          <div className="font-medium text-slate-800">{proj.audience}</div>
                        </div>
                        <div>
                          <div className="font-semibold text-slate-500 mb-1">Öne Çıkan Çıktılar</div>
                          <div className="font-medium text-slate-800">{proj.outputs.join(' · ')}</div>
                        </div>
                      </div>
                    </div>

                    {/* Detailed Feature Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {proj.features.map((feat, idx) => (
                        <div
                          key={feat.title}
                          className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 tabular-nums">
                            <span className={proj.accentText}>{String(idx + 1).padStart(2, '0')}.</span>
                            <span aria-hidden="true">/</span>
                            <span>{proj.name} Modülü</span>
                          </div>
                          <h4 className="text-base font-bold text-slate-900">
                            {feat.title}
                          </h4>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {feat.desc}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Bottom Project Switcher */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveAboutTab('overview')}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        ← Tüm Projelere Dön
                      </button>
                      <div className="flex items-center gap-3">
                        {PROJECTS_DATA.filter((p) => p.id !== proj.id).map((other) => (
                          <button
                            key={other.id}
                            type="button"
                            onClick={() => setActiveAboutTab(other.id)}
                            className={`text-xs font-bold ${other.accentText} hover:underline cursor-pointer`}
                          >
                            {other.name} Projesini Gör
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 6: PAYDAŞ KAZANIMLARI VE MAARİF MODELİ */}
              {activeAboutTab === 'benefits' && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 space-y-2">
                    <p className="text-xs font-semibold text-slate-500">
                      Rol Bazlı Kullanım ve Kurumsal Mimari
                    </p>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                      Eğitim Paydaşlarına Sağladığı Somut Kazanımlar
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                      MaarifMerkezi.Com; okul içi bürokrasiyi azaltırken öğrenciyi çok yönlü destekler, yönetici ve öğretmenlere anlık takip kolaylığı sunar.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                          <Users size={18} />
                        </div>
                        <h4 className="text-base font-bold text-slate-900">Öğretmenler İçin</h4>
                      </div>
                      <ul className="space-y-2 text-sm text-slate-600">
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-blue-600 mt-1 shrink-0" />
                          <span>Yazılı sınav analizlerini, soru/kazanım istatistiklerini ve müdür onaylı A4 PDF çıktısını saniyeler içinde hazırlar.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-blue-600 mt-1 shrink-0" />
                          <span>Ödev, Kelimelik, Makale Okulu, davranış değerlendirme, kulüp görevleri ve haftalık hedefleri tek panelden yönetir.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-blue-600 mt-1 shrink-0" />
                          <span>Hafızlık öğreticileri için HETS standardında günlük/aylık ezber ve yüzünden hazırlık takibini kolaylaştırır.</span>
                        </li>
                      </ul>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                          <GraduationCap size={18} />
                        </div>
                        <h4 className="text-base font-bold text-slate-900">Öğrenciler İçin</h4>
                      </div>
                      <ul className="space-y-2 text-sm text-slate-600">
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-emerald-600 mt-1 shrink-0" />
                          <span>Yazılı sınavlarda eksik kaldığı kazanımları, aktif ödevlerini, kulüp görevlerini ve kazandığı puanları anlık görür.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-emerald-600 mt-1 shrink-0" />
                          <span>Kelimelik, MİT, Hızlı Okuma ve Genel Kültür modülleriyle kendi hızında pratik yapar ve rozetler kazanır.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-emerald-600 mt-1 shrink-0" />
                          <span>Pusula ile haftalık çalışma programını, Rahle ile günlük Kur’an/ezber dönüşlerini düzenli takip eder.</span>
                        </li>
                      </ul>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
                          <Building2 size={18} />
                        </div>
                        <h4 className="text-base font-bold text-slate-900">Okul Yönetimi, İl ve İlçe MEM İçin</h4>
                      </div>
                      <ul className="space-y-2 text-sm text-slate-600">
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-purple-600 mt-1 shrink-0" />
                          <span>Sınıf, öğrenci, nakil, mezuniyet ve eğitim-öğretim yılı geçiş işlemlerini güvenli arşivleme ile yönetir.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-purple-600 mt-1 shrink-0" />
                          <span>Okul müdürü ve müdür yardımcısı bilgileri tüm resmi PDF raporlara otomatik yansır.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-purple-600 mt-1 shrink-0" />
                          <span>İl ve İlçe yöneticileri bağlı okulların genel değerlendirme, rehberlik ve koçluk göstergelerini izleyebilir.</span>
                        </li>
                      </ul>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                          <ShieldCheck size={18} />
                        </div>
                        <h4 className="text-base font-bold text-slate-900">Türkiye Yüzyılı Maarif Modeli Uyumu</h4>
                      </div>
                      <ul className="space-y-2 text-sm text-slate-600">
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-amber-600 mt-1 shrink-0" />
                          <span><strong>Akl-ı Selim (ALİM &amp; PUSULA):</strong> Analitik düşünme, okuma becerileri, sınav/deneme ve konu takibi.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-amber-600 mt-1 shrink-0" />
                          <span><strong>Kalb-i Selim ve Zevk-i Selim (ARİF):</strong> Değerler eğitimi, davranış kültürü, rehberlik ve sosyal kulüp çalışmaları.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 size={15} className="text-amber-600 mt-1 shrink-0" />
                          <span><strong>Ruh-ı Selim (RAHLE):</strong> Kur’an-ı Kerim, tecvid ve hafızlık eğitiminde düzenli bireysel gelişim.</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-white shrink-0">
              <span className="text-xs font-medium text-slate-500">
                MaarifMerkezi.Com · ARİF · ALİM · PUSULA · RAHLE
              </span>
              <button
                type="button"
                onClick={() => setIsAboutModalOpen(false)}
                className="px-5 py-2.5 rounded-xl font-bold text-xs text-white transition-all cursor-pointer active:scale-95"
                style={{ backgroundColor: themeColors[appTheme][600] }}
              >
                Kapat
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}

    </div>
  );
};
