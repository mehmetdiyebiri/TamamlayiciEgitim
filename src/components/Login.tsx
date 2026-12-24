import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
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
  Wrench,
  Layers,
  Smartphone,
  Award,
  FileText,
  TrendingUp,
  ListChecks,
  HeartHandshake,
  Landmark,
  HelpCircle,
  ChevronDown,
  KeyRound,
  MousePointerClick,
  LogIn
} from 'lucide-react';
import { RahleIcon } from './rahle/RahleIcon';
import { ModalBackdrop } from './ui/Modals';
import { PrintButton } from './ui/ActionExportButton';

type AboutTabId = 'overview' | 'arif' | 'alim' | 'pusula' | 'rahle' | 'benefits' | 'guide';
type StakeholderRoleId = 'student' | 'teacher' | 'parent' | 'principal' | 'regional';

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
    tagline: 'Değerler Eğitimi, Rehberlik ve Gelişim Takibi',
    summary:
      'Okul içi değerler eğitimini, öğrenci davranış ve gelişim takibini, rehberlik envanterlerini, kulüp çalışmalarını ve Öğrenci Bugün Yapılacaklarım akışını tek merkezde birleştirir.',
    audience: 'Okul İdaresi · Sınıf & Branş Öğretmenleri · Rehber Öğretmenler · Öğrenciler',
    outputs: ['Gelişim Kartı PDF', 'Davranış & Sözleşme Formları', 'Rehberlik & RİBA Raporları', 'Günlük Görev & Portfolyo'],
    accentText: 'text-blue-700',
    accentBorder: 'border-blue-200',
    accentSoftBg: 'bg-blue-50/70',
    accentBg: 'bg-blue-600',
    features: [
      {
        title: 'Değerlendirme ve Gelişim Kartı',
        desc: 'Haftalık değerler hedefi, telafi planlaması ve dönemlik öğrenci gelişim kartlarının hazırlanarak müdür onaylı PDF çıktısının alınması.'
      },
      {
        title: 'Öğrenci Bugün Yapılacaklarım',
        desc: 'Öğrencinin gün içindeki aktif ödevlerini, kulüp görevlerini, değerler hedeflerini ve hatırlatmalarını tek sade kontrol listesinde görmesi.'
      },
      {
        title: 'Davranış Notu ve Sözleşmeler',
        desc: 'Olumlu/olumsuz davranış kriterleri, Yeşil/Sarı/Kırmızı Kart uygulaması, gözlem puanları ve Öğrenci-Veli-Okul Sözleşmeleri.'
      },
      {
        title: 'Rehberlik Servisi ve Dış Anketler',
        desc: 'Çoklu Zekâ, RİBA, Öğrenme Stilleri, Burdon Dikkat, ABKO, Holland, Yaşam Pencerem ölçekleri ve dış linkli rehberlik anketleri.'
      },
      {
        title: 'Kulüpler ve Sosyal Etkinlik Yönetimi',
        desc: 'Kulüp ve çalışma grupları kurma, yönetim kurulu tanımlama, öğrencilere görev gönderme, tamamlama takibi ve puanlama.'
      },
      {
        title: 'Öğrenci Portfolyosu ve Dijital Defter',
        desc: 'Öğrencinin tüm yıl biriken akademik, davranışsal, rehberlik ve kulüp başarılarının bütüncül portfolyoda arşivlenmesi.'
      }
    ]
  },
  {
    id: 'alim',
    name: 'ALİM',
    tagline: 'Okuryazarlık, Edebiyat, MİT ve Bireysel Destek Sistemi',
    summary:
      'Öğrencilerin kelime bilgisini, edebiyat üretimlerini, zihinden işlem hızını ve okuduğunu anlama/hızlı okuma becerilerini geliştirir; dinamik ödev ve BEP süreçlerini yönetir.',
    audience: 'Branş Öğretmenleri · Özel Eğitim Öğretmenleri · Öğrenciler',
    outputs: ['Hızlı Okuma (WPM) Karnesi', 'Edebiyat Portfolyosu', 'Kelime & MİT Tanı Analizi', 'BEP Gelişim Kayıtları'],
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    accentSoftBg: 'bg-emerald-50/70',
    accentBg: 'bg-emerald-600',
    features: [
      {
        title: 'Edebiyat Modülü',
        desc: 'Şiir ve metin ezberleri, özgün eser yazımı, senaryo çalışmaları, öğretmen değerlendirmesi ve okul vitriniyle edebiyat portfolyosu oluşturma.'
      },
      {
        title: 'Hızlı Okuma Egzersizleri (WPM)',
        desc: 'Göz takip antrenmanları, blok okuma çalışmaları ve dakika başına kelime hızı (WPM) ile anlama oranı gelişim grafikleri.'
      },
      {
        title: 'Kelimelik Çalışmaları',
        desc: 'Sınıf veya öğrenci bazlı kelime ödevleri; öğrencinin yanlış yaptığı kelimeleri tekrar havuzuna alarak kalıcı öğrenmeyi pekiştirme.'
      },
      {
        title: 'MİT (Matematik & Zihinden İşlem Tanı)',
        desc: 'Matematik ve temel işlem becerilerini ölçen zamanlı tanı testleri, tamamlama oranları ve sınıf geneli başarı analizleri.'
      },
      {
        title: 'Makale Okulu ve Dinamik Ödevlendirme',
        desc: 'Okuma metinleri üzerinden açık uçlu yorumlama soruları, test/boşluk doldurma ödevleri ve otomatik rozet kazanımı.'
      },
      {
        title: 'BEP Modülü ve Genel Kültür',
        desc: 'Özel eğitim öğrencileri için Bireyselleştirilmiş Eğitim Programı (BEP) hedef takibi ve destekleyici genel kültür test havuzu.'
      }
    ]
  },
  {
    id: 'pusula',
    name: 'PUSULA',
    tagline: 'Öğrenci Koçluğu, PDF Sınav Analizi ve Çalışma Takibi',
    summary:
      'Hedef odaklı çalışma disiplinini kurar; PDF sınav analizleri, LGS/TYT/AYT deneme net grafikleri, eksik kazanım takibi, haftalık planlama ve koçluk görüşmelerini tek ekranda toplar.',
    audience: 'Öğrenci Koçları · Rehber Öğretmenler · Okul Yönetimi · Öğrenciler',
    outputs: ['Pusula PDF Sınav Analizi', 'Eksik Kazanım & Şube Karnesi', 'Deneme Net & Hedef Raporu', 'Koçluk Görüşme Arşivi'],
    accentText: 'text-purple-700',
    accentBorder: 'border-purple-200',
    accentSoftBg: 'bg-purple-50/70',
    accentBg: 'bg-purple-600',
    features: [
      {
        title: 'Pusula PDF Sınav Analizi',
        desc: 'Deneme ve yazılı sınav PDF sonuçlarını otomatik ayrıştırma, soru/kazanım başarı yüzdelerini çıkarma ve resmi A4 analiz raporu üretme.'
      },
      {
        title: 'Deneme Sınavı ve Net Grafikleri',
        desc: 'LGS, TYT ve AYT deneme sonuçlarını ders bazlı kaydetme, net gelişimini grafiklerle izleme ve şube bazlı kıyaslama.'
      },
      {
        title: 'Eksik Kazanım ve Öğrenci Dönütü',
        desc: 'Sınav sonrası en çok zorlanılan kazanımları otomatik tespit etme ve öğrenciye özel çalışma/telafi dönütü sunma.'
      },
      {
        title: 'Haftalık Program ve Bugün Yapılacaklarım',
        desc: 'Günlük ders ve soru hedefleri tanımlama; öğrencinin bugünkü çalışma bloklarını anlık işaretleyerek ilerlemesini takip etmesi.'
      },
      {
        title: 'Konu, Kaynak ve Koçluk Görüşmeleri',
        desc: 'Müfredat konu tamamlanma durumu, kaynak kitap takibi ve birebir koçluk görüşme notlarının düzenli arşivlenmesi.'
      }
    ]
  },
  {
    id: 'rahle',
    name: 'RAHLE',
    tagline: 'Hafızlık, Sure/Dua ve Yüzünden Takip Yönetim Sistemi',
    summary:
      'İmam Hatip Ortaokulları ve Kur’an Kursları için 30 cüz hafızlık ezberini, Sure/Dua ezber takibini, yüzünden hazırlık aşamalarını ve deneme cüzünü Diyanet HETS standartlarında yönetir.',
    audience: 'Kur’an Kursu Yöneticileri · Hafızlık Öğreticileri · Hafızlık Öğrencileri',
    outputs: ['HETS Aylık Ezber Çizelgesi PDF', 'Sure/Dua Tamamlama Raporu', 'Yüzünden Hazırlık Karnesi', 'Deneme Cüzü Değerlendirmesi'],
    accentText: 'text-amber-700',
    accentBorder: 'border-amber-200',
    accentSoftBg: 'bg-amber-50/70',
    accentBg: 'bg-amber-600',
    features: [
      {
        title: '30 Cüz Aylık Ders ve HETS Çizelgesi',
        desc: 'Günlük cüz, sayfa ve has aralığı girişi; Çiğ, Pişkin, Dönüş, İcazet aşamaları, hata/galed kaydı ve 1-31 gün HETS matrisi.'
      },
      {
        title: 'Sure / Dua Ezber Takibi',
        desc: 'Müfredat ve kurs programına uygun sure ve duaların öğrenci bazlı ezberlenme durumu, tamamlanma yüzdesi ve hızlı toplu işaretleme.'
      },
      {
        title: 'Yüzünden Okuma ve Hazırlık Takibi',
        desc: 'Harf talimi, mahreç, tecvid ve yüzünden hatim hazırlık aşamalarının adım adım kayıt altına alınması ve resmi PDF çıktısı.'
      },
      {
        title: 'Hafızlık Havuzu ve Rahle Sınıfları',
        desc: 'Okul sınıflarından bağımsız Kız/Erkek Rahle sınıfları kurma, hafızlık öğrenci havuzunu ve deneme cüzü potansiyelini yönetme.'
      },
      {
        title: 'Öğrenci Dönüşleri Ekranı',
        desc: 'Öğrencinin kendi hesabından günlük verdiği dersleri, cüz ilerlemesini, sure/dua durumunu ve hocasının notlarını anlık izlemesi.'
      }
    ]
  }
];

const OVERVIEW_VALUE_HIGHLIGHTS = [
  {
    id: 'projects',
    title: '4 Bütünleşik Proje',
    subtitle: 'ARİF, ALİM, PUSULA, RAHLE',
    icon: Layers,
    iconBg: 'bg-blue-50 text-blue-700 border-blue-100',
  },
  {
    id: 'tymm',
    title: 'TYMM Uyumlu',
    subtitle: 'Akl-ı, Kalb-i, Zevk-i ve Ruh-ı Selim',
    icon: ShieldCheck,
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  {
    id: 'modules',
    title: '15+ Akıllı Modül',
    subtitle: 'Edebiyat, MIT, Hızlı Okuma, PDF Sınav Analizi, HETS',
    icon: Sparkles,
    iconBg: 'bg-purple-50 text-purple-700 border-purple-100',
  },
  {
    id: 'devices',
    title: 'Web & Mobil Uyumlu',
    subtitle: 'Her cihazdan kesintisiz erişim',
    icon: Smartphone,
    iconBg: 'bg-amber-50 text-amber-700 border-amber-100',
  },
];

const ProjectMiniMockup: React.FC<{
  projectId: 'arif' | 'alim' | 'pusula' | 'rahle';
  compact?: boolean;
}> = ({ projectId, compact = false }) => {
  if (projectId === 'arif') {
    const items = [
      { label: 'Sorumluluk & Görev', value: 92, color: 'bg-blue-600' },
      { label: 'Yardımlaşma & Empati', value: 88, color: 'bg-sky-500' },
      ...(compact ? [] : [{ label: 'Adalet & Saygı', value: 95, color: 'bg-indigo-600' }]),
    ];
    return (
      <div className="rounded-xl border border-blue-200/80 bg-slate-50/90 p-3 space-y-2.5 select-none">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
            <span className="text-[10px] font-bold text-slate-700 truncate">ARİF · Değerler Gelişim Kartı</span>
          </div>
          <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold whitespace-nowrap">
            Yeşil Kart +12
          </span>
        </div>

        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-slate-600">{item.label}</span>
                <span className="font-bold text-slate-900 tabular-nums">%{item.value}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.value}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold">
            <Award size={10} />
            Örnek Öğrenci Rozeti
          </span>
          <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-slate-500">
            <ListChecks size={10} className="text-blue-600" />
            Bugün: 3/3 Tamam
          </span>
        </div>
      </div>
    );
  }

  if (projectId === 'alim') {
    return (
      <div className="rounded-xl border border-emerald-200/80 bg-slate-50/90 p-3 space-y-2.5 select-none">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            <span className="text-[10px] font-bold text-slate-700 truncate">ALİM · Okuryazarlık &amp; Edebiyat</span>
          </div>
          <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold whitespace-nowrap">
            +28% Hız Artışı
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-white border border-slate-200/80 p-2">
            <div className="text-[9px] font-semibold text-slate-400">Hızlı Okuma</div>
            <div className="text-xs font-extrabold text-emerald-700 tabular-nums mt-0.5">214 WPM</div>
            <div className="h-1 w-full bg-slate-100 rounded-full mt-1.5 overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full w-[86%]" />
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 p-2">
            <div className="text-[9px] font-semibold text-slate-400">Kelimelik</div>
            <div className="text-xs font-extrabold text-slate-900 tabular-nums mt-0.5">186 Doğru</div>
            <div className="h-1 w-full bg-slate-100 rounded-full mt-1.5 overflow-hidden">
              <div className="h-full bg-teal-500 rounded-full w-[92%]" />
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 p-2">
            <div className="text-[9px] font-semibold text-slate-400">Edebiyat</div>
            <div className="text-xs font-extrabold text-indigo-700 tabular-nums mt-0.5">6 Eser</div>
            <div className="h-1 w-full bg-slate-100 rounded-full mt-1.5 overflow-hidden">
              <div className="h-full bg-indigo-500 rounded-full w-[80%]" />
            </div>
          </div>
        </div>

        {!compact && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 text-[9px]">
            <span className="font-semibold text-slate-600">MİT Matematik Tanı: <strong className="text-slate-900">%89</strong></span>
            <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-bold">
              Makale &amp; BEP Aktif
            </span>
          </div>
        )}
      </div>
    );
  }

  if (projectId === 'pusula') {
    const bars = [
      { label: 'D1', val: 58.5, h: 48 },
      { label: 'D2', val: 64.0, h: 62 },
      { label: 'D3', val: 71.2, h: 78 },
      { label: 'D4', val: 76.8, h: 94 },
    ];
    return (
      <div className="rounded-xl border border-purple-200/80 bg-slate-50/90 p-3 space-y-2.5 select-none">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-purple-600 shrink-0" />
            <span className="text-[10px] font-bold text-slate-700 truncate">PUSULA · Deneme &amp; PDF Analiz</span>
          </div>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-bold whitespace-nowrap">
            <TrendingUp size={10} />
            76.8 Net
          </span>
        </div>

        <div className="grid grid-cols-[1fr_1.25fr] gap-2.5 items-end">
          <div className="rounded-lg bg-white border border-slate-200/80 p-2">
            <div className="text-[9px] font-semibold text-slate-400 mb-1.5">Deneme Net Trendi</div>
            <div className="flex items-end justify-between gap-1.5 h-11 px-1">
              {bars.map((b, idx) => (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end">
                  <div
                    className={`w-full rounded-t-sm ${idx === bars.length - 1 ? 'bg-purple-600' : 'bg-purple-200'}`}
                    style={{ height: `${b.h}%` }}
                  />
                  <span className="text-[8px] font-bold text-slate-500">{b.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="rounded-lg bg-rose-50/90 border border-rose-200/80 px-2 py-1.5">
              <div className="text-[8px] font-bold text-rose-600 uppercase tracking-wide">Eksik Kazanım</div>
              <div className="text-[9.5px] font-bold text-rose-900 truncate mt-0.5">Üslü İfadeler · %42</div>
            </div>
            <div className="rounded-lg bg-white border border-slate-200/80 px-2 py-1.5 flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-700 truncate">
                <FileText size={10} className="text-purple-600 shrink-0" />
                PDF Sınav Analizi
              </span>
              <span className="text-[8.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                A4 Hazır
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // RAHLE
  return (
    <div className="rounded-xl border border-amber-200/80 bg-slate-50/90 p-3 space-y-2.5 select-none">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-amber-600 shrink-0" />
          <span className="text-[10px] font-bold text-slate-700 truncate">RAHLE · 30 Cüz HETS Takibi</span>
        </div>
        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-bold whitespace-nowrap">
          18 / 30 Cüz
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-slate-600">Hafızlık İlerlemesi (Dönüş)</span>
          <span className="font-extrabold text-amber-700 tabular-nums">%60</span>
        </div>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-xs ${
                idx < 6 ? 'bg-amber-500' : idx === 6 ? 'bg-amber-200' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/70">
        <div className="rounded-lg bg-white border border-amber-200/70 px-2 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[9px] font-semibold text-slate-600 truncate">Sure / Dua</span>
          <span className="text-[9.5px] font-extrabold text-emerald-700 tabular-nums">%88</span>
        </div>
        <div className="rounded-lg bg-white border border-amber-200/70 px-2 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[9px] font-semibold text-slate-600 truncate">Yüzünden</span>
          <span className="text-[9.5px] font-extrabold text-amber-700 tabular-nums">%95</span>
        </div>
      </div>
    </div>
  );
};

interface StakeholderRoleSpec {
  id: StakeholderRoleId;
  label: string;
  headline: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  accentSoftBg: string;
  pillActiveClass: string;
  benefits: { title: string; desc: string }[];
  modules: { label: string; badgeClass: string }[];
  dailyFlow: { step: string; detail: string }[];
}

const STAKEHOLDER_ROLES: StakeholderRoleSpec[] = [
  {
    id: 'student',
    label: 'Öğrenci',
    headline: 'Günlük hedeflerini tek ekranda gör, kendi hızında geliş',
    subtitle: 'Ödev, okuma hızı, edebiyat üretimi, deneme analizi ve hafızlık takibi tek hesapta toplanır.',
    icon: GraduationCap,
    accentBg: 'bg-emerald-600',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    accentSoftBg: 'bg-emerald-50/70',
    pillActiveClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    benefits: [
      {
        title: 'Bugün Yapılacaklarım Akışı',
        desc: 'Aktif ödevler, kulüp görevleri, haftalık çalışma blokları ve eksik kazanımlar tek günlük listede görünür.'
      },
      {
        title: 'Etkileşimli Beceri & Rozet Gelişimi',
        desc: 'Hızlı Okuma (WPM), Kelimelik, Edebiyat Modülü ve MİT alıştırmalarıyla pratik yapıp başarı rozetleri kazanır.'
      },
      {
        title: 'Deneme & Yazılı Eksik Kazanım Dönütü',
        desc: 'Sınav sonrası hangi ders ve kazanımda zorlandığını net grafiklerle görerek hedefe odaklanır.'
      },
      {
        title: 'Kişisel Portfolyo ve Hafızlık Dönüşleri',
        desc: 'Değerler puanlarını, dijital defterini ve Rahle günlük cüz/Sure-Dua ilerlemesini anlık izler.'
      }
    ],
    modules: [
      { label: 'Bugün Yapılacaklarım', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
      { label: 'ALİM · Hızlı Okuma & Kelimelik', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'ALİM · Edebiyat & MİT', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
      { label: 'PUSULA · Deneme & Program', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
      { label: 'RAHLE · Cüz & Sure/Dua', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' }
    ],
    dailyFlow: [
      { step: 'Bugün Yapılacaklarım’ı açar', detail: 'Günün ödev, görev ve çalışma bloklarını tek bakışta görür.' },
      { step: 'Egzersiz ve görevlerini tamamlar', detail: 'Kelimelik, Hızlı Okuma, Edebiyat veya deneme hedeflerini işaretler.' },
      { step: 'Gelişimini ve rozetlerini izler', detail: 'Eksik kazanım dönütü, WPM artışı ve günlük puanlarını anlık takip eder.' }
    ]
  },
  {
    id: 'teacher',
    label: 'Öğretmen',
    headline: 'Kırtasiyeyi azalt, ölçme ve rehberliği saniyeler içinde yönet',
    subtitle: 'Sınıf değerlendirmeleri, PDF sınav analizleri, ödev takibi ve HETS çizelgeleri tek panelde.',
    icon: Users,
    accentBg: 'bg-blue-600',
    accentText: 'text-blue-700',
    accentBorder: 'border-blue-200',
    accentSoftBg: 'bg-blue-50/70',
    pillActiveClass: 'bg-blue-600 text-white border-blue-600 shadow-xs',
    benefits: [
      {
        title: 'Tek Tıkla Resmi A4 PDF Raporlar',
        desc: 'Yazılı/PDF sınav analizi, gelişim kartı, sözleşme ve HETS çizelgeleri müdür onay bloğuyla hazır çıkar.'
      },
      {
        title: 'Zengin Akademik Görev ve Değerlendirme',
        desc: 'Edebiyat, Makale Okulu, Kelimelik, MİT ve test ödevlerini sınıf veya öğrenci bazlı hızlıca atar.'
      },
      {
        title: 'Davranış, Rehberlik ve BEP Takibi',
        desc: 'Yeşil/Sarı/Kırmızı kartlar, RİBA/rehberlik ölçekleri ve özel eğitim BEP hedefleri tek yerde arşivlenir.'
      },
      {
        title: 'Hafızlık ve Sure/Dua Toplu İşaretleme',
        desc: 'Rahle sınıflarında günlük cüz, hata/galed, Sure/Dua ve yüzünden hazırlık kayıtlarını hızla işler.'
      }
    ],
    modules: [
      { label: 'ARİF · Gelişim & Davranış', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
      { label: 'PUSULA · PDF Sınav Analizi', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
      { label: 'ALİM · Ödev, Edebiyat & BEP', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'RAHLE · HETS & Sure/Dua', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
      { label: 'Rehberlik & RİBA', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
    ],
    dailyFlow: [
      { step: 'Sınıfı ve modülü seçer', detail: 'Kendi şubesini veya görevli olduğu kulüp / Rahle sınıfını açar.' },
      { step: 'Değerlendirme veya sınav girer', detail: 'Ödev, davranış puanı, PDF sınav sonucu veya günlük ezber kaydını işler.' },
      { step: 'Tek tıkla müdür onaylı PDF alır', detail: 'Resmi analiz çıktısını indirir; öğrenci ve veliye dönüt anında yansır.' }
    ]
  },
  {
    id: 'parent',
    label: 'Veli',
    headline: 'Çocuğunuzun akademik, ahlaki ve hafızlık yolculuğunu şeffafça izleyin',
    subtitle: 'Ödevden Hızlı Okuma veli raporuna, davranış karnesinden hafızlık cüz takibine kadar her adım elinizin altında.',
    icon: HeartHandshake,
    accentBg: 'bg-rose-600',
    accentText: 'text-rose-700',
    accentBorder: 'border-rose-200',
    accentSoftBg: 'bg-rose-50/70',
    pillActiveClass: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    benefits: [
      {
        title: 'Ödev ve Deneme Başarısını Anlık Takip',
        desc: 'Çocuğunun tamamladığı/bekleyen ödevlerini, yazılı notlarını, deneme netlerini ve eksik kazanımlarını şeffafça görür.'
      },
      {
        title: 'Hızlı Okuma Veli Raporu & Okuryazarlık',
        desc: 'Dakika başına okuma hızı (WPM), anlama yüzdesi, Kelimelik ve Edebiyat gelişimini özel veli raporuyla inceler.'
      },
      {
        title: 'Değerler, Davranış Karnesi ve Hafızlık İlerlemesi',
        desc: 'ARİF değerler/davranış kartlarını, sosyal kulüp katılımını ve RAHLE 30 cüz, Sure/Dua ve yüzünden ilerlemesini düzenli izler.'
      },
      {
        title: 'Öğretmen ve Rehberlik ile Güçlü İletişim',
        desc: 'Öğretmen geri bildirimleri, koçluk notları ve rehberlik yönlendirmeleriyle evde bilinçli destek sağlar.'
      }
    ],
    modules: [
      { label: 'Hızlı Okuma Veli Raporu', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'ARİF · Değerler & Davranış Karnesi', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
      { label: 'PUSULA · Deneme & Eksik Kazanım', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
      { label: 'RAHLE · Cüz, Sure/Dua & Yüzünden', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
      { label: 'Rehberlik & Öğretmen Notları', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' }
    ],
    dailyFlow: [
      { step: 'Güncel gelişim özetini açar', detail: 'Öğrenci hesabı veya paylaşılan PDF/veli raporu üzerinden güncel durumu görür.' },
      { step: 'Ödev, okuma ve hafızlığı inceler', detail: 'Hızlı Okuma WPM raporu, deneme netleri, davranış kartı ve cüz ilerlemesini kontrol eder.' },
      { step: 'Öğretmen ve rehberlikle eşgüdüm kurar', detail: 'Eksik kazanım ve koçluk notlarına göre çocuğunu evde hedefe yönelik destekler.' }
    ]
  },
  {
    id: 'principal',
    label: 'Okul İdaresi',
    headline: 'Tüm şubeleri, projeleri ve resmi çıktıları tek merkezden yönetin',
    subtitle: 'Sınıf/öğrenci yapısı, aktif modül seçimi, öğretmen performansı ve arşivleme tam kontrol altında.',
    icon: Building2,
    accentBg: 'bg-indigo-600',
    accentText: 'text-indigo-700',
    accentBorder: 'border-indigo-200',
    accentSoftBg: 'bg-indigo-50/70',
    pillActiveClass: 'bg-indigo-600 text-white border-indigo-600 shadow-xs',
    benefits: [
      {
        title: 'Esnek Proje ve Modül Yönetimi',
        desc: 'Okulun kademesine ve ihtiyacına göre ARİF, ALİM, PUSULA ve RAHLE modüllerini dilediği gibi açıp kapatır.'
      },
      {
        title: 'Şube Karnesi, Devam ve Davranış İzleme',
        desc: 'Okul genelinde devamsızlık, davranış kartları, yazılı/LGS başarı ortalamaları ve BEP süreçlerini canlı takip eder.'
      },
      {
        title: 'Yönetici Onaylı Resmi Evrak Standardı',
        desc: 'Okul müdürü ve müdür yardımcısı bilgileri tüm PDF karne, sınav analizi ve sözleşmelere otomatik eklenir.'
      },
      {
        title: 'Güvenli Eğitim Yılı Geçişi ve Arşiv',
        desc: 'Toplu Excel öğrenci/sınıf aktarımı, nakil, mezuniyet ve yıl sonu arşivleme işlemlerini kayıpsız yürütür.'
      }
    ],
    modules: [
      { label: 'Okul Yönetici Paneli', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
      { label: 'ARİF · Şube & Performans', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
      { label: 'PUSULA · Şube Karnesi', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
      { label: 'ALİM · Okuryazarlık & BEP', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'RAHLE · Kurs & Hafızlık', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' }
    ],
    dailyFlow: [
      { step: 'Okul özet ekranını kontrol eder', detail: 'Günlük veri akışını, devamsızlık ve davranış uyarılarını tek bakışta izler.' },
      { step: 'Şube ve öğretmen raporlarını inceler', detail: 'Sınav kazanım eksiklerini, ödev oranlarını ve aktif projeleri değerlendirir.' },
      { step: 'Kurul ve zümre için çıktı alır', detail: 'Şube karnesi, resmi PDF analizleri ve dönem sonu arşivlerini hazırlar.' }
    ]
  },
  {
    id: 'regional',
    label: 'İl / İlçe MEM',
    headline: 'Bağlı tüm okulları canlı verilerle kıyaslayın, resmi brifing alın',
    subtitle: 'Valilik, Kaymakamlık ve Kurum Müdürleri toplantıları için anlık izleme ve karar-destek paneli.',
    icon: Landmark,
    accentBg: 'bg-slate-900',
    accentText: 'text-slate-800',
    accentBorder: 'border-slate-300',
    accentSoftBg: 'bg-slate-100/80',
    pillActiveClass: 'bg-slate-900 text-white border-slate-900 shadow-xs',
    benefits: [
      {
        title: 'Gerçek Veri Odaklı Yönetici Özeti',
        desc: 'Bağlı okulların veri doluluk oranı, son veri giriş tarihi ve pasif kurum uyarılarını sıfır tahmini veriyle izler.'
      },
      {
        title: 'İlçe Karnesi ve Kademe Kıyaslama',
        desc: 'İlçeleri ve benzer okul türlerini (İlkokul, Ortaokul, Lise, İHO, Özel Eğitim) adil biçimde karşılaştırır.'
      },
      {
        title: 'Hedef Eşikleri (KPI) ve Risk Haritası',
        desc: 'Ödev, Hızlı Okuma (WPM), BEP ve devamsızlık eşiklerini belirleyip destek gereken okulları anında filtreler.'
      },
      {
        title: 'Tek Tıkla Resmi PDF Brifing & Çok Sekmeli Excel',
        desc: 'İmza/onay bloklu A4 brifing PDF’i ve 8 sekmeli kurumsal Excel raporunu toplantı öncesi saniyeler içinde indirir.'
      }
    ],
    modules: [
      { label: 'İlçe Karnesi & Okul Karnesi', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300' },
      { label: 'KPI Hedef Eşikleri', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { label: 'Aylık Trend & Zümre Kazanımları', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
      { label: 'Risk & Pasif Okul Takibi', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
      { label: 'Resmi PDF Brifing & Excel', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' }
    ],
    dailyFlow: [
      { step: 'Dönem, ilçe ve kademe filtresini seçer', detail: 'Yönetici Özeti şeridinde öncelikli okulları ve pasif kurumları anında görür.' },
      { step: 'Okul karnesine ve kazanımlara iner', detail: 'İlgili okula tıklayarak canlı okul özetini ve zümre kazanım analizini inceler.' },
      { step: 'Resmi PDF brifing ve Excel indirir', detail: 'Valilik, Kaymakamlık veya müdürler kurulu toplantısına hazır dokümanla çıkar.' }
    ]
  }
];

const LOGIN_GUIDE_STEPS = [
  {
    step: '01',
    title: 'Giriş Kategorisini Seç',
    desc: 'Giriş ekranındaki ilk alandan Okul Girişi, İlçe Millî Eğitim veya İl Millî Eğitim kategorisini belirleyin.',
    icon: MousePointerClick,
    accentClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    step: '02',
    title: 'Okulunu / Kurumunu Seç',
    desc: 'Açılan listeden bağlı olduğunuz okulu veya Millî Eğitim müdürlüğünü seçerek kurum ekranını hazırlayın.',
    icon: School,
    accentClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    step: '03',
    title: 'Okulunun Verdiği Bilgilerle Giriş Yap',
    desc: 'Okul idaresi veya öğretmeninizin ilettiği kullanıcı adı ve şifreyi yazarak “Sisteme Giriş Yap” butonuna tıklayın.',
    icon: LogIn,
    accentClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Kullanıcı adım ve şifremi nereden alabilirim / unutursam ne yapmalıyım?',
    answer:
      'Kullanıcı adı ve şifreler okul yönetimi (müdür/müdür yardımcısı) veya sınıf rehber öğretmeniniz tarafından oluşturulur. Şifrenizi unutursanız okul idaresinden ya da sınıf öğretmeninizden tek tıkla yeni şifre tanımlanmasını isteyebilirsiniz; giriş yaptıktan sonra profil bölümünden şifrenizi güncelleyebilirsiniz.',
  },
  {
    question: 'Veliler öğrencinin gelişimini nasıl takip edebilir?',
    answer:
      'Veliler; çocuğunun öğrenci hesabı üzerinden Bugün Yapılacaklarım listesini, ödev ve deneme sonuçlarını, davranış/değerler puanlarını ve Rahle hafızlık ilerlemesini birlikte izleyebilir. Ayrıca öğretmenlerin tek tıkla oluşturduğu Hızlı Okuma Veli Raporu, Gelişim Kartı ve PDF Sınav Analizi karneleriyle süreci şeffafça takip edebilirler.',
  },
  {
    question: 'Telefon veya tabletten kullanabilir miyim?',
    answer:
      'Evet. MaarifMerkezi.Com tamamen duyarlı (web ve mobil uyumlu) tasarıma sahiptir. Herhangi bir uygulama mağazası kurulumu gerekmeden akıllı telefon, tablet, etkileşimli tahta veya bilgisayar tarayıcısından kesintisiz şekilde kullanabilirsiniz.',
  },
  {
    question: 'Okulumuzda tüm 4 proje (ARİF, ALİM, PUSULA, RAHLE) açık olmak zorunda mı?',
    answer:
      'Hayır. Her okul kendi kademesine ve ihtiyacına göre dilediği projeleri aktif edebilir. Örneğin bir ilkokul ARİF ve ALİM modüllerini kullanırken, bir İmam Hatip Ortaokulu dört projeyi (RAHLE dâhil) birlikte aktif edebilir; kullanılmayan projeler ekranı kalabalıklaştırmaz.',
  },
  {
    question: 'Okulumuzu veya kurumumuzu MaarifMerkezi’ne nasıl dahil edebiliriz?',
    answer:
      'Okul idaresi veya İl/İlçe Millî Eğitim yöneticileri sistem yöneticisi üzerinden kurum tanımlama talebinde bulunabilir. Kurum hesabı açıldıktan sonra Excel ile sınıf ve öğrenci listeleri dakikalar içinde yüklenerek aynı gün aktif kullanıma geçilebilir.',
  },
];

interface KvkkSectionSpec {
  number: string;
  title: string;
  intro?: string;
  bullets?: { label?: string; text: string }[];
  note?: string;
}

const KVKK_SECTIONS: KvkkSectionSpec[] = [
  {
    number: '01',
    title: 'Veri Sorumlusu',
    intro:
      '6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) uyarınca; MaarifMerkezi.Com web ve mobil platformu kapsamında okul ve kurum hesaplarına girilen öğrenci, veli, öğretmen ve yönetici kişisel verilerinin işlenmesinde sorumluluk çerçevesi aşağıdaki şekilde düzenlenmiştir:',
    bullets: [
      {
        label: 'Kurumsal Veri Sorumlusu:',
        text: 'Öğrenci, öğretmen, sınıf ve eğitim-öğretim süreçlerine ilişkin kayıtların oluşturulması, güncellenmesi ve mevzuata uygun yönetimi bakımından ilgili Okul Müdürlüğü ile yetki sınırları dâhilinde bağlı İlçe / İl Millî Eğitim Müdürlüğü veri sorumlusu sıfatını haizdir.',
      },
      {
        label: 'Platform İşletmecisi:',
        text: 'MaarifMerkezi.Com teknik altyapısının sunulması, barındırma, güvenlik ve destek hizmetleri bakımından ilgili kurumların talimatları doğrultusunda veri işleyen / platform işletmecisi olarak faaliyet gösterir.',
      },
      {
        label: 'İletişim:',
        text: 'KVKK kapsamındaki tüm soru ve başvurularınız için ilgili okul/kurum müdürlüğüne veya [kvkk@maarifmerkezi.com] adresine yazılı olarak ulaşabilirsiniz.',
      },
    ],
  },
  {
    number: '02',
    title: 'İşlenen Kişisel Veri Kategorileri',
    intro:
      'Platformda yalnızca kurum tarafından aktif edilen projeler ve kullanıcının yetki rolü doğrultusunda aşağıdaki veri kategorileri işlenir:',
    bullets: [
      {
        label: 'Kimlik ve Kurumsal Bilgiler:',
        text: 'Ad-soyad, kullanıcı adı, rol/unvan, bağlı okul/ilçe/il bilgisi, sınıf/şube, öğrenci numarası ve cinsiyet/kademe eşleştirmeleri.',
      },
      {
        label: 'Akademik ve Eğitsel Veriler:',
        text: 'ARİF (değerler eğitimi, davranış notu/kartları, ödev, kulüp, dijital defter ve portfolyo), ALİM (Kelimelik, Hızlı Okuma WPM/anlama, Edebiyat Modülü, Makale Okulu, MİT matematik tanı ve genel kültür), PUSULA (LGS/TYT/AYT deneme, yazılı sınav ve kazanım analizleri, haftalık çalışma ve koçluk kayıtları) ile RAHLE (30 cüz hafızlık, HETS çizelgesi, Sure/Dua ve yüzünden hazırlık takibi).',
      },
      {
        label: 'Sınırlı ve Yetkili Erişimli Özel Nitelikli Veriler:',
        text: 'Yalnızca yetkili özel eğitim/rehberlik personeli ve okul idaresince erişilebilen Bireyselleştirilmiş Eğitim Programı (BEP) hedef kayıtları ile rehberlik envanter/gözlem verileri.',
      },
      {
        label: 'İşlem Güvenliği Verileri:',
        text: 'Oturum bilgileri, giriş/işlem tarih-saat kayıtları ve kurumsal denetim günlükleri (audit log).',
      },
    ],
  },
  {
    number: '03',
    title: 'Kişisel Verilerin İşlenme Amaçları',
    bullets: [
      {
        text: 'Türkiye Yüzyılı Maarif Modeli doğrultusunda öğrencilerin akademik, sosyal, kültürel, ahlaki ve hafızlık gelişim süreçlerinin bütüncül olarak takip edilmesi.',
      },
      {
        text: 'Gelişim karnesi, şube karnesi, yazılı/PDF sınav kazanım analizi, HETS çizelgesi ve İl/İlçe MEM resmî brifing raporlarının üretilmesi.',
      },
      {
        text: 'Hızlı Okuma veli raporu, ödev, sınav ve davranış geri bildirimleri aracılığıyla velilerin şeffaf ve düzenli bilgilendirilmesi.',
      },
      {
        text: 'Rol bazlı erişim kontrolü, hesap güvenliğinin sağlanması, yetkisiz erişimlerin önlenmesi ve kurumsal denetim süreçlerinin yürütülmesi.',
      },
      {
        text: 'Eğitim-öğretim yılı geçişi, sınıf yükseltme, nakil, mezuniyet arşivleme ve veri yedekleme işlemlerinin kayıpsız yürütülmesi.',
      },
    ],
  },
  {
    number: '04',
    title: 'Toplama Yöntemi ve Hukuki Sebepler',
    intro:
      'Kişisel veriler; okul idaresi, öğretmenler, rehberlik servisleri, hafızlık öğreticileri ve öğrenciler tarafından platform ekranları, Excel aktarım araçları veya sınav belgeleri aracılığıyla elektronik ortamda toplanır ve KVKK’nın 5. ve 6. maddeleri uyarınca işlenir:',
    bullets: [
      {
        label: 'Kanunlarda Açıkça Öngörülmesi ve Hukuki Yükümlülük (md. 5/2-a, ç):',
        text: '1739 sayılı Millî Eğitim Temel Kanunu, ilgili MEB yönetmelikleri ve resmî eğitim-öğretim izleme mevzuatından doğan yükümlülüklerin yerine getirilmesi.',
      },
      {
        label: 'Hakkın Tesisi ve Meşru Menfaat (md. 5/2-e, f):',
        text: 'Eğitim hizmetlerinin güvenli, ölçülebilir ve denetlenebilir biçimde sunulması, sistem güvenliği ve kullanıcı haklarının korunması.',
      },
      {
        label: 'Açık Rıza ve Veli / Vasi Onayı (md. 5/1 ve md. 6):',
        text: 'BEP ve rehberlik kayıtları gibi özel nitelikli kişisel veriler ile yapay zekâ destekli belge/sınav ayrıştırma veya bulut altyapısı aktarımlarında mevzuatça gerekli hâllerde ilgili kişinin — 18 yaş altı öğrenciler için veli/vasinin — açık rızasına dayanılır.',
      },
    ],
  },
  {
    number: '05',
    title: 'Verilerin Aktarılması ve Altyapı',
    intro:
      'MaarifMerkezi.Com üzerinde işlenen hiçbir kişisel veri reklam, pazarlama veya ticari amaçla üçüncü kişilere kesinlikle satılmaz, kiralanmaz ve paylaşılmaz.',
    bullets: [
      {
        label: 'Yetkili Eğitim Kurumları:',
        text: 'Veriler yalnızca görev ve yetki sınırları dâhilinde ilgili Okul Müdürlüğü ile bağlı İlçe ve İl Millî Eğitim Müdürlüklerinin izleme ekranlarına yansıtılır.',
      },
      {
        label: 'Kanunen Yetkili Kamu Kurumları:',
        text: 'Mevzuattan doğan yasal talepler doğrultusunda yalnızca kanunen yetkili kamu kurum ve kuruluşlarıyla paylaşılabilir.',
      },
      {
        label: 'Teknik Altyapı Sağlayıcıları:',
        text: 'Barındırma, bulut veritabanı, yedekleme ve isteğe bağlı yapay zekâ destekli PDF/belge ayrıştırma hizmetleri kapsamında, KVKK’nın 8. ve 9. maddelerinde öngörülen hukuki ve teknik güvenlik tedbirleri alınarak sınırlı ve amaçla bağlı teknik aktarım yapılabilir.',
      },
    ],
  },
  {
    number: '06',
    title: 'Veri Güvenliği ve Saklama Süresi',
    bullets: [
      {
        label: 'Teknik ve İdari Tedbirler:',
        text: 'Tüm veri trafiği HTTPS/TLS şifrelemesi ile korunur; her okul/kurumun verileri mantıksal olarak izole edilir ve sıkı rol bazlı erişim kontrolü uygulanır.',
      },
      {
        label: 'Saklama ve İmha:',
        text: 'Kişisel veriler, ilgili MEB mevzuatı ve kurumsal saklama politikalarında öngörülen süre boyunca veya işlenme amacının gerektirdiği müddetçe muhafaza edilir; süre sonunda mevzuata uygun olarak silinir, yok edilir veya anonim hâle getirilir.',
      },
    ],
  },
  {
    number: '07',
    title: 'KVKK Madde 11 Kapsamındaki Haklarınız',
    intro:
      'KVKK’nın 11. maddesi uyarınca ilgili kişi (18 yaşından küçük öğrenciler için veli veya vasi) veri sorumlusuna başvurarak aşağıdaki 9 hakka sahiptir:',
    bullets: [
      { text: '1. Kişisel verilerinin işlenip işlenmediğini öğrenme,' },
      { text: '2. Kişisel verileri işlenmişse buna ilişkin bilgi talep etme,' },
      { text: '3. Kişisel verilerin işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme,' },
      { text: '4. Yurt içinde veya yurt dışında kişisel verilerin aktarıldığı üçüncü kişileri bilme,' },
      { text: '5. Kişisel verilerin eksik veya yanlış işlenmiş olması hâlinde bunların düzeltilmesini isteme,' },
      { text: '6. KVKK’nın 7. maddesinde öngörülen şartlar çerçevesinde kişisel verilerin silinmesini veya yok edilmesini isteme,' },
      { text: '7. (5) ve (6) numaralı bentler uyarınca yapılan işlemlerin, kişisel verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,' },
      { text: '8. İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle kişinin kendisi aleyhine bir sonucun ortaya çıkmasına itiraz etme,' },
      { text: '9. Kişisel verilerin kanuna aykırı olarak işlenmesi sebebiyle zarara uğraması hâlinde zararın giderilmesini talep etme.' },
    ],
  },
  {
    number: '08',
    title: 'Başvuru Yöntemi',
    intro:
      'Yukarıda sıralanan haklarınıza ilişkin taleplerinizi; Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ hükümlerine uygun olarak kimliğinizi tevsik edici bilgilerle birlikte:',
    bullets: [
      {
        label: 'Kuruma Doğrudan Başvuru:',
        text: 'İlgili Okul Müdürlüğü veya bağlı İlçe / İl Millî Eğitim Müdürlüğüne yazılı dilekçe ile,',
      },
      {
        label: 'Elektronik Başvuru:',
        text: 'Platform işletmecisine [kvkk@maarifmerkezi.com] e-posta adresi üzerinden yazılı olarak iletebilirsiniz.',
      },
    ],
    note:
      'Başvurularınız, talebin niteliğine göre en kısa sürede ve en geç 30 (otuz) gün içinde ücretsiz olarak sonuçlandırılır (işlemin ayrıca bir maliyet gerektirmesi hâlinde Kişisel Verileri Koruma Kurulu tarafından belirlenen tarife uygulanır).',
  },
];

export const Login = ({ state, actions }: any) => {
  const { loginSchoolId, loginCategory, schools, loginUsername, loginPassword, loginError, appTheme, themeColors, platformAnnouncement, maintenanceMode } = state;
  const { setLoginSchoolId, setLoginCategory, setLoginUsername, setLoginPassword, handleLogin } = actions;
  const isMaintenanceActive = Boolean(maintenanceMode?.isActive);

  const [isAboutModalOpen, setIsAboutModalOpen] = React.useState(false);
  const [isKvkkModalOpen, setIsKvkkModalOpen] = React.useState(false);
  const [activeAboutTab, setActiveAboutTab] = React.useState<AboutTabId>('overview');
  const [activeStakeholderRole, setActiveStakeholderRole] = React.useState<StakeholderRoleId>('student');
  const [openFaqIndex, setOpenFaqIndex] = React.useState<number | null>(0);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [customLogo, setCustomLogo] = React.useState(() => {
    return localStorage.getItem('maarif_platform_logo') || '';
  });

  const readCachedKvkkConfig = () => {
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

  const [kvkkConfig, setKvkkConfig] = React.useState(readCachedKvkkConfig);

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
      setKvkkConfig(readCachedKvkkConfig());
    };
    window.addEventListener('storage', handleStorage);

    // Canlı Firestore senkronizasyonu
    let isSubscribed = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        if (!isSubscribed) return;
        unsubscribe = onSnapshot(doc(db, 'platform_settings', 'branding'), (docSnap) => {
          if (!isSubscribed) return;
          if (docSnap.exists()) {
            const data = docSnap.data() || {};
            if (data.logoUrl) {
              setCustomLogo(data.logoUrl);
              localStorage.setItem('maarif_platform_logo', data.logoUrl);
            } else if (data.logoUrl === '') {
              setCustomLogo('');
              localStorage.removeItem('maarif_platform_logo');
            }
            const nextKvkk = {
              kvkkControllerTitle: typeof data.kvkkControllerTitle === 'string' ? data.kvkkControllerTitle.trim() : '',
              kvkkContactEmail: typeof data.kvkkContactEmail === 'string' ? data.kvkkContactEmail.trim() : '',
              kvkkAddress: typeof data.kvkkAddress === 'string' ? data.kvkkAddress.trim() : '',
            };
            setKvkkConfig(nextKvkk);
            try {
              localStorage.setItem('maarif_platform_kvkk', JSON.stringify(nextKvkk));
            } catch {
              // ignore storage errors
            }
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

  const hasDynamicKvkkContact = Boolean(
    kvkkConfig.kvkkControllerTitle.trim() ||
    kvkkConfig.kvkkContactEmail.trim() ||
    kvkkConfig.kvkkAddress.trim()
  );

  const resolvedKvkkSections = React.useMemo<KvkkSectionSpec[]>(() => {
    const controllerTitle = kvkkConfig.kvkkControllerTitle.trim();
    const contactEmail = kvkkConfig.kvkkContactEmail.trim();
    const address = kvkkConfig.kvkkAddress.trim();
    const effectiveEmail = contactEmail || '[kvkk@maarifmerkezi.com]';

    return KVKK_SECTIONS.map((sec) => {
      const updatedBullets = sec.bullets?.map((b) => ({
        ...b,
        text: b.text.replace(/\[kvkk@maarifmerkezi\.com\]/g, effectiveEmail),
      }));

      if (sec.number === '01' && updatedBullets) {
        const extraBullets: { label?: string; text: string }[] = [];
        if (controllerTitle) {
          extraBullets.push({
            label: 'Veri Sorumlusu Ünvanı:',
            text: controllerTitle,
          });
        }
        if (address) {
          extraBullets.push({
            label: 'İletişim / Tebligat Adresi:',
            text: address,
          });
        }
        return {
          ...sec,
          bullets: [...extraBullets, ...updatedBullets],
        };
      }

      if (sec.number === '08' && updatedBullets) {
        const extraBullets: { label?: string; text: string }[] = [];
        if (address) {
          extraBullets.push({
            label: 'Yazılı Tebligat Adresi:',
            text: controllerTitle ? `${controllerTitle} — ${address}` : address,
          });
        }
        return {
          ...sec,
          bullets: [...updatedBullets, ...extraBullets],
        };
      }

      return {
        ...sec,
        bullets: updatedBullets,
      };
    });
  }, [kvkkConfig]);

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
    <div className="h-screen w-screen max-h-screen bg-[#F8FAFC] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden selection:bg-blue-100 selection:text-blue-900 font-inter print:h-auto print:w-auto print:max-h-none print:block print:bg-white print:p-0 print:overflow-visible">
      {/* Centered Compact Login Card */}
      <div className="bg-white p-5 sm:p-7 md:p-8 rounded-[32px] sm:rounded-[40px] shadow-[0_20px_70px_rgba(0,0,0,0.06)] border border-gray-100 w-full max-w-md sm:max-w-lg max-h-[96vh] flex flex-col justify-between overflow-y-auto scrollbar-none animate-in fade-in zoom-in-95 duration-500 print:hidden">
        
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
          <div className="pt-1 sm:pt-2 space-y-2">
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full text-white font-[950] text-xs sm:text-sm py-3.5 sm:py-4 rounded-xl sm:rounded-2xl hover:shadow-xl hover:shadow-blue-500/25 transition-all active:scale-[0.98] shadow-md shadow-blue-500/15 uppercase tracking-wider cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed" 
              style={{ backgroundColor: themeColors[appTheme][600] }}
            >
              {isSubmitting ? 'GİRİŞ YAPILIYOR...' : 'SİSTEME GİRİŞ YAP'}
            </button>
            <p className="text-[11px] font-medium text-slate-500 text-center leading-snug">
              Öğrenci, öğretmen, yönetici ve <span className="font-bold text-slate-700">veli</span> girişleri bu ekrandan yapılır (veli kullanıcı adı: <span className="font-mono font-semibold text-slate-600">veli_...</span>).
            </p>
          </div>
        </form>

        {/* Footer: About Trigger & KVKK Disclosure Link */}
        <div className="mt-3 sm:mt-4 pt-3 border-t border-gray-100/80 shrink-0 space-y-2">
          <button
            type="button"
            onClick={() => {
              setActiveAboutTab('overview');
              setIsAboutModalOpen(true);
            }}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50/90 hover:bg-slate-100/90 border border-slate-200/80 hover:border-slate-300/90 transition-all select-none focus:outline-none cursor-pointer group"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-white border border-slate-200/80 shadow-2xs"
                style={{ color: themeColors[appTheme][600] }}
              >
                <Sparkles size={13} />
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-700 group-hover:text-slate-900 truncate">
                <span style={{ color: themeColors[appTheme][600] }}>MaarifMerkezi Nedir?</span>
                <span className="text-slate-400 mx-1.5">·</span>
                <span className="font-semibold text-slate-600">Öğrenci, Öğretmen ve Veli Rehberi</span>
              </span>
            </span>
            <ArrowRight
              size={14}
              className="text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all shrink-0"
            />
          </button>

          <div className="flex items-center justify-center pt-0.5">
            <button
              type="button"
              onClick={() => setIsKvkkModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100/80 transition-colors select-none focus:outline-none cursor-pointer"
            >
              <ShieldCheck size={13} className="text-slate-400 shrink-0" />
              <span>KVKK Aydınlatma Metni</span>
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
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[90dvh] max-h-[90dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
          >
            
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
            <div className="flex items-center border-b border-slate-200 overflow-x-auto bg-white px-4 sm:px-8 scrollbar-none shrink-0 gap-1">
              {[
                { id: 'overview', label: 'Genel Bakış ve 4 Proje' },
                { id: 'arif', label: 'ARİF' },
                { id: 'alim', label: 'ALİM' },
                { id: 'pusula', label: 'PUSULA' },
                { id: 'rahle', label: 'RAHLE' },
                { id: 'benefits', label: 'Kimler İçin?' },
                { id: 'guide', label: 'Nasıl Başlarım & SSS' }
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
                    className={`px-3.5 sm:px-4 py-3.5 text-xs sm:text-[13px] font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none ${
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
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-8 space-y-8 bg-[#F8FAFC]">
              
              {/* TAB 1: GENEL BAKIŞ VE 4 PROJE ÖZETİ */}
              {activeAboutTab === 'overview' && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 space-y-4">
                    <p className="text-xs font-semibold text-slate-500">
                      Türkiye Yüzyılı Maarif Modeli Uyumlu Bütünleşik Platform
                    </p>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight max-w-3xl text-balance">
                      Tek bir okul hesabıyla değerler eğitimini, akademik becerileri, öğrenci koçluğunu ve hafızlık takibini yönetin.
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
                      MaarifMerkezi.Com; bir okulun tüm paydaşlarını (İl ve İlçe Millî Eğitim Müdürlükleri, okul idarecileri, öğretmenler, rehberlik servisleri, hafızlık öğreticileri, veliler ve öğrenciler) tek çatı altında buluşturan dört entegre projeden oluşur. Her proje kendi uzmanlık alanına odaklanırken aynı öğrenci ve sınıf altyapısını paylaşır.
                    </p>
                  </div>

                  {/* 4'lü Değer Şeridi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {OVERVIEW_VALUE_HIGHLIGHTS.map((item) => {
                      const HighlightIcon = item.icon;
                      return (
                        <div
                          key={item.id}
                          className="bg-white p-4 rounded-2xl border border-slate-200 flex items-start gap-3"
                        >
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${item.iconBg}`}>
                            <HighlightIcon size={17} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-[13px] font-bold text-slate-900 leading-snug">
                              {item.title}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500 leading-relaxed mt-0.5">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 4 Projects Overview Grid */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">
                          Platformdaki 4 Proje Modülü
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Her projenin arayüz önizlemesini ve tüm özelliklerini incelemek için ilgili kartı seçebilirsiniz.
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
                            className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                          >
                            <div className="space-y-3.5">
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

                              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                {proj.summary}
                              </p>

                              {/* Mini UI Mockup Preview */}
                              <ProjectMiniMockup projectId={proj.id} compact />

                              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                                {proj.features.slice(0, 3).map((feat) => (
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
                    {/* Project Header Card + Live Mini UI Mockup */}
                    <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 space-y-5">
                      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 items-start">
                        <div className="space-y-4">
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

                          <p className="text-sm text-slate-600 leading-relaxed">
                            {proj.summary}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Örnek Arayüz Görünümü
                          </div>
                          <ProjectMiniMockup projectId={proj.id} />
                        </div>
                      </div>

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

              {/* TAB 6: İNTERAKTİF "KİMLER İÇİN?" (PAYDAŞ KAZANIMLARI) */}
              {activeAboutTab === 'benefits' && (() => {
                const selectedRole =
                  STAKEHOLDER_ROLES.find((r) => r.id === activeStakeholderRole) || STAKEHOLDER_ROLES[0];
                const RoleIcon = selectedRole.icon;

                return (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    {/* Header + 5 Role Pill Tabs */}
                    <div className="bg-white p-5 sm:p-7 rounded-2xl border border-slate-200 space-y-5">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-500">
                          Rol Bazlı Kullanım ve Somut Paydaş Kazanımları
                        </p>
                        <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                          MaarifMerkezi Kimler İçin Ne Sağlar?
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                          Rolünüzü seçerek platformun size özel kazanımlarını, kullandığınız temel modülleri ve örnek bir günlük kullanım akışını inceleyin.
                        </p>
                      </div>

                      {/* 5 Interactive Role Pill Buttons */}
                      <div className="flex items-center gap-2 flex-wrap pt-1" role="tablist" aria-label="Paydaş rolleri">
                        {STAKEHOLDER_ROLES.map((role) => {
                          const PillIcon = role.icon;
                          const isSelected = role.id === selectedRole.id;
                          return (
                            <button
                              key={role.id}
                              type="button"
                              role="tab"
                              aria-selected={isSelected}
                              onClick={() => setActiveStakeholderRole(role.id)}
                              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? role.pillActiveClass
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                            >
                              <PillIcon size={14} />
                              <span>{role.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Role Showcase Card */}
                    <div
                      key={selectedRole.id}
                      className="bg-white p-5 sm:p-7 rounded-2xl border border-slate-200 space-y-6 animate-in fade-in duration-200"
                    >
                      {/* Role Banner */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                        <div className="flex items-start gap-3.5">
                          <div className={`w-11 h-11 rounded-xl ${selectedRole.accentBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                            <RoleIcon size={22} />
                          </div>
                          <div className="space-y-1">
                            <span className={`text-[11px] font-bold uppercase tracking-wider ${selectedRole.accentText}`}>
                              {selectedRole.label} Profili
                            </span>
                            <h4 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                              {selectedRole.headline}
                            </h4>
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {selectedRole.subtitle}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* 4 Concrete Benefits */}
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Somut 4 Kazanım
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {selectedRole.benefits.map((b) => (
                            <div
                              key={b.title}
                              className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-start gap-3"
                            >
                              <CheckCircle2 size={16} className={`${selectedRole.accentText} mt-0.5 shrink-0`} />
                              <div className="space-y-1 min-w-0">
                                <div className="text-sm font-bold text-slate-900 leading-snug">
                                  {b.title}
                                </div>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {b.desc}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Core Modules Used */}
                      <div className="space-y-2.5 pt-2 border-t border-slate-100">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Kullandığı Temel Modüller
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedRole.modules.map((mod) => (
                            <span
                              key={mod.label}
                              className={`inline-flex items-center px-3 py-1 rounded-lg border text-xs font-bold ${mod.badgeClass}`}
                            >
                              {mod.label}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* 3-Step Example 1 Day Flow */}
                      <div className="space-y-3 pt-3 border-t border-slate-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            {selectedRole.label} İçin Örnek 1 Gün Akışı
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">3 Kısa Adım</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {selectedRole.dailyFlow.map((item, idx) => (
                            <div
                              key={item.step}
                              className={`relative p-4 rounded-xl border ${selectedRole.accentBorder} ${selectedRole.accentSoftBg} space-y-1.5`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center justify-center w-6 h-6 rounded-lg ${selectedRole.accentBg} text-white text-[11px] font-extrabold tabular-nums`}>
                                  {idx + 1}
                                </span>
                                {idx < selectedRole.dailyFlow.length - 1 && (
                                  <ArrowRight size={14} className="text-slate-400 hidden md:block" />
                                )}
                              </div>
                              <div className="text-xs sm:text-[13px] font-bold text-slate-900 pt-1">
                                {item.step}
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {item.detail}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Compact TYMM Alignment Strip */}
                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                          <ShieldCheck size={17} />
                        </div>
                        <h4 className="text-sm sm:text-base font-bold text-slate-900">
                          Türkiye Yüzyılı Maarif Modeli (TYMM) Bütüncül Uyumu
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <strong className="font-bold text-slate-900 block mb-0.5">Akl-ı Selim (ALİM &amp; PUSULA)</strong>
                          Analitik düşünme, okuryazarlık, MİT, edebiyat ve deneme/kazanım gelişimi.
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <strong className="font-bold text-slate-900 block mb-0.5">Kalb-i &amp; Zevk-i Selim (ARİF)</strong>
                          Değerler eğitimi, davranış kültürü, rehberlik ve sosyal kulüp çalışmaları.
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <strong className="font-bold text-slate-900 block mb-0.5">Ruh-ı Selim (RAHLE)</strong>
                          Kur’an-ı Kerim, tecvid, Sure/Dua ve 30 cüz hafızlık eğitiminde düzenli takip.
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 7: NASIL BAŞLARIM & SIK SORULAN SORULAR */}
              {activeAboutTab === 'guide' && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  {/* 3-Step Login Guide */}
                  <div className="bg-white p-5 sm:p-7 rounded-2xl border border-slate-200 space-y-5">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500">
                        Hızlı Başlangıç Rehberi
                      </p>
                      <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                        3 Adımda MaarifMerkezi’ne Giriş Yapın
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                        Giriş kartındaki alanları sırasıyla doldurarak saniyeler içinde kendi kurum panelinize ulaşabilirsiniz.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {LOGIN_GUIDE_STEPS.map((item, idx) => {
                        const StepIcon = item.icon;
                        return (
                          <div
                            key={item.step}
                            className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200 flex flex-col justify-between gap-3 relative"
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${item.accentClass}`}>
                                  <StepIcon size={18} />
                                </div>
                                <span className="text-xs font-black tracking-wider text-slate-400 tabular-nums">
                                  ADIM {item.step}
                                </span>
                              </div>
                              <h4 className="text-sm sm:text-base font-bold text-slate-900">
                                {idx + 1}. {item.title}
                              </h4>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {item.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-xl bg-blue-50/70 border border-blue-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-blue-950">
                      <KeyRound size={15} className="text-blue-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>İpucu:</strong> Öğrenci, öğretmen ve okul yöneticileri aynı <strong>Okul Girişi</strong> kategorisinden kendi kullanıcı adı ve şifreleriyle giriş yapar; sistem yetkinize göre panelinizi otomatik açar.
                      </span>
                    </div>
                  </div>

                  {/* Interactive FAQ Accordion (5 Questions) */}
                  <div className="bg-white p-5 sm:p-7 rounded-2xl border border-slate-200 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <HelpCircle size={18} />
                      </div>
                      <div>
                        <h4 className="text-base sm:text-lg font-bold text-slate-900">
                          Sık Sorulan Sorular
                        </h4>
                        <p className="text-xs text-slate-500">
                          Cevabını görmek istediğiniz soruya tıklayın.
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                      {FAQ_ITEMS.map((faq, idx) => {
                        const isOpen = openFaqIndex === idx;
                        return (
                          <div key={faq.question} className="transition-colors">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                              className={`w-full px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                                isOpen ? 'bg-slate-50/90' : 'hover:bg-slate-50/60'
                              }`}
                            >
                              <span className="flex items-start gap-3 min-w-0">
                                <span
                                  className="text-xs font-extrabold tabular-nums mt-0.5 shrink-0"
                                  style={{ color: themeColors[appTheme][600] }}
                                >
                                  {String(idx + 1).padStart(2, '0')}.
                                </span>
                                <span className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                                  {faq.question}
                                </span>
                              </span>
                              <ChevronDown
                                size={16}
                                className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                                  isOpen ? 'rotate-180 text-slate-700' : ''
                                }`}
                              />
                            </button>
                            {isOpen && (
                              <div className="px-4 sm:px-5 pb-4 pt-1 pl-11 sm:pl-12 text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50/50 animate-in fade-in duration-150">
                                {faq.answer}
                              </div>
                            )}
                          </div>
                        );
                      })}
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

      {/* ------------------------------------------------------------------- */}
      {/* 6698 SAYILI KVKK AYDINLATMA METNİ MODALI                            */}
      {/* ------------------------------------------------------------------- */}
      {isKvkkModalOpen && (
        <>
          <ModalBackdrop
            onClose={() => setIsKvkkModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 print:hidden"
          >
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
            >
              {/* KVKK Modal Header */}
              <div className="flex items-center justify-between px-5 py-4 sm:px-7 sm:py-5 border-b border-slate-200 bg-slate-50/80 shrink-0 gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                    style={{ backgroundColor: themeColors[appTheme][600] }}
                  >
                    <ShieldCheck size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="kvkk-modal-title"
                      className="text-base sm:text-xl font-bold tracking-tight text-slate-900 truncate"
                    >
                      6698 Sayılı KVKK Aydınlatma Metni
                    </h2>
                    <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                      MaarifMerkezi.Com · Kişisel Verilerin Korunması ve İşlenmesi
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsKvkkModalOpen(false)}
                  aria-label="Kapat"
                  className="w-9 h-9 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* KVKK Scrollable Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-7 space-y-4 bg-[#F8FAFC]">
                {/* Top Summary Notice */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText size={16} />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Bu aydınlatma metni, <strong className="font-semibold text-slate-900">6698 sayılı Kişisel Verilerin Korunması Kanunu</strong>’nun 10. maddesi ile Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, <strong className="font-semibold text-slate-900">MaarifMerkezi.Com</strong> kullanıcılarını bilgilendirmek amacıyla hazırlanmıştır.
                  </p>
                </div>

                {/* Dynamic KVKK Controller Contact Card (shown when configured in Platform Ayarları) */}
                {hasDynamicKvkkContact && (
                  <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Kurumsal KVKK İletişim Bilgileri
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      {kvkkConfig.kvkkControllerTitle.trim() && (
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Veri Sorumlusu Ünvanı
                          </div>
                          <div className="font-semibold text-slate-900 mt-0.5 break-words">
                            {kvkkConfig.kvkkControllerTitle.trim()}
                          </div>
                        </div>
                      )}
                      {kvkkConfig.kvkkContactEmail.trim() && (
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            İletişim E-posta / KEP
                          </div>
                          <div className="font-semibold text-slate-900 mt-0.5 break-all">
                            {kvkkConfig.kvkkContactEmail.trim()}
                          </div>
                        </div>
                      )}
                      {kvkkConfig.kvkkAddress.trim() && (
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 sm:col-span-3">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Adres
                          </div>
                          <div className="font-semibold text-slate-900 mt-0.5 break-words">
                            {kvkkConfig.kvkkAddress.trim()}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 8 Structured KVKK Sections */}
                <div className="space-y-3.5">
                  {resolvedKvkkSections.map((sec) => (
                    <section
                      key={sec.number}
                      className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 space-y-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[11px] font-extrabold text-white shrink-0 tabular-nums"
                          style={{ backgroundColor: themeColors[appTheme][600] }}
                        >
                          {sec.number}
                        </span>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                          {sec.title}
                        </h3>
                      </div>

                      {sec.intro && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {sec.intro}
                        </p>
                      )}

                      {sec.bullets && sec.bullets.length > 0 && (
                        <ul className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {sec.bullets.map((b, i) => (
                            <li key={i} className="flex items-start gap-2.5">
                              <span
                                className="w-1.5 h-1.5 rounded-full mt-2 shrink-0"
                                style={{ backgroundColor: themeColors[appTheme][600] }}
                              />
                              <span>
                                {b.label && (
                                  <strong className="font-semibold text-slate-900 mr-1">
                                    {b.label}
                                  </strong>
                                )}
                                {b.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {sec.note && (
                        <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                          {sec.note}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              </div>

              {/* KVKK Modal Footer */}
              <div className="px-5 py-3.5 sm:px-7 sm:py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
                <span className="text-[11px] sm:text-xs font-medium text-slate-500">
                  6698 Sayılı KVKK · MaarifMerkezi.Com
                </span>
                <div className="flex items-center gap-2.5">
                  <PrintButton
                    onClick={() => window.print()}
                    label="Yazdır"
                    title="KVKK Aydınlatma Metnini Yazdır"
                    iconSize={14}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setIsKvkkModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl font-bold text-xs text-white transition-all cursor-pointer active:scale-95"
                    style={{ backgroundColor: themeColors[appTheme][600] }}
                  >
                    Okudum, Kapat
                  </button>
                </div>
              </div>
            </div>
          </ModalBackdrop>

          {/* Clean Printable KVKK Document (Only visible when printing while modal is open) */}
          <div className="hidden print:block p-8 bg-white text-slate-900 space-y-5 font-inter">
            <div className="border-b-2 border-slate-900 pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                MaarifMerkezi.Com · Kişisel Verilerin Korunması ve İşlenmesi
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 mt-1">
                6698 Sayılı KVKK Aydınlatma Metni
              </h1>
            </div>
            {hasDynamicKvkkContact && (
              <div className="p-3 border border-slate-300 rounded-lg text-xs space-y-1">
                {kvkkConfig.kvkkControllerTitle.trim() && (
                  <div>
                    <strong className="font-semibold text-slate-900">Veri Sorumlusu Ünvanı: </strong>
                    {kvkkConfig.kvkkControllerTitle.trim()}
                  </div>
                )}
                {kvkkConfig.kvkkContactEmail.trim() && (
                  <div>
                    <strong className="font-semibold text-slate-900">İletişim E-posta / KEP: </strong>
                    {kvkkConfig.kvkkContactEmail.trim()}
                  </div>
                )}
                {kvkkConfig.kvkkAddress.trim() && (
                  <div>
                    <strong className="font-semibold text-slate-900">Adres: </strong>
                    {kvkkConfig.kvkkAddress.trim()}
                  </div>
                )}
              </div>
            )}
            <div className="space-y-4">
              {resolvedKvkkSections.map((sec) => (
                <div key={sec.number} className="space-y-1.5 break-inside-avoid">
                  <h2 className="text-sm font-bold text-slate-900">
                    {sec.number}. {sec.title}
                  </h2>
                  {sec.intro && <p className="text-xs text-slate-700 leading-relaxed">{sec.intro}</p>}
                  {sec.bullets && (
                    <ul className="space-y-1 pl-4 list-disc text-xs text-slate-700 leading-relaxed">
                      {sec.bullets.map((b, i) => (
                        <li key={i}>
                          {b.label && <strong className="font-semibold text-slate-900">{b.label} </strong>}
                          {b.text}
                        </li>
                      ))}
                    </ul>
                  )}
                  {sec.note && <p className="text-[11px] text-slate-600">{sec.note}</p>}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

    </div>
  );
};
