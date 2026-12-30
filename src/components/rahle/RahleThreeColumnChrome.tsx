import React, { useRef, useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Timer,
  BookOpen,
  Sparkles,
  Award,
  ScrollText,
  Trophy,
  Languages,
  GraduationCap,
  Crown,
  Sliders,
  Upload,
  Check,
  X,
  Pencil,
  Megaphone,
  Pin,
  TrendingUp,
  ChevronRight,
  Menu,
  Moon,
  Star,
  BookMarked,
  Clock,
  Users
} from 'lucide-react';
import { RahleStudentProfile } from '../../types/rahle';
import {
  calculateHafizlikStats,
  calculateYuzundenHatimStats,
  PAGES_PER_HATIM
} from '../../utils/rahleData';
import {
  MonthlyLeagueEvaluation,
  MotivationThemeClasses,
  StudentMotivationProfile
} from '../../utils/rahleMotivation';
import {
  compressCourseLogoFile,
  RahleAnnouncement,
  RahleCourseConfig
} from '../../utils/rahleCourseConfigService';
import { RahleIcon } from './RahleIcon';
import { LeagueBadgeIcon, RahleDailyStatusIcon } from '../ui/StatusIndicators';
import { PINNED_TABS_EVENT, readPinnedTabs, togglePinnedTab } from '../ui/GroupedProjectNav';

export type RahleTabId =
  | 'dashboard'
  | 'monthly'
  | 'daily'
  | 'prep'
  | 'suredua'
  | 'deneme'
  | 'matrix'
  | 'history'
  | 'hadis'
  | 'diniquiz'
  | 'arapca'
  | 'hafiztakip'
  | 'ligler'
  | 'kuranplatform'
  | 'rahle_admin';

export interface RahleLeaderboardItem {
  studentName: string;
  className: string;
  monthlyPoints: number;
  leagueId: 'hilal' | 'yildiz' | 'bedir';
  leagueShortName: string;
  leagueBadgeClass: string;
  memorizedPct: number;
  completedCuz: number;
}

export interface RahleActivityItem {
  studentName: string;
  className: string;
  lastDate: string;
  latestDetail: string;
  weeklyLessons: number;
  memorizedPct: number;
}

interface RahleLeftSidebarProps {
  courseConfig: RahleCourseConfig;
  activeTab: RahleTabId;
  onSelectTab: (tab: RahleTabId) => void;
  isStudent: boolean;
  isYuzundenStudent?: boolean;
  canEditIdentity: boolean;
  onQuickSaveIdentity?: (courseName: string, courseLogoDataUrl: string) => Promise<void>;
  studentTheme?: MotivationThemeClasses | null;
  selectedStudentName?: string | null;
  onClearStudentSelection?: () => void;
  totalStudentsCount?: number;
  pinStorageKey?: string;
  showToast?: (msg: string, type?: string) => void;
}

interface NavGroup {
  title: string;
  items: Array<{
    id: RahleTabId;
    label: string;
    icon: React.ReactNode;
    accent?: 'manager';
  }>;
}

export const RahleLeftSidebar: React.FC<RahleLeftSidebarProps> = ({
  courseConfig,
  activeTab,
  onSelectTab,
  isStudent,
  isYuzundenStudent = false,
  canEditIdentity,
  onQuickSaveIdentity,
  studentTheme,
  selectedStudentName,
  onClearStudentSelection,
  totalStudentsCount,
  pinStorageKey,
  showToast
}) => {
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draftName, setDraftName] = useState(courseConfig.courseName);
  const [draftLogo, setDraftLogo] = useState(courseConfig.courseLogoDataUrl);
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => (pinStorageKey ? readPinnedTabs(pinStorageKey) : []));
  const fileRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!pinStorageKey) {
      setPinnedIds([]);
      return;
    }
    setPinnedIds(readPinnedTabs(pinStorageKey));
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail.storageKey === pinStorageKey) {
        setPinnedIds(readPinnedTabs(pinStorageKey));
      }
    };
    window.addEventListener(PINNED_TABS_EVENT, handleSync);
    return () => window.removeEventListener(PINNED_TABS_EVENT, handleSync);
  }, [pinStorageKey]);

  const handleTogglePin = (e: React.MouseEvent, tabId: RahleTabId) => {
    e.stopPropagation();
    if (!pinStorageKey) return;
    setPinnedIds(togglePinnedTab(pinStorageKey, tabId));
  };

  const openIdentityEditor = () => {
    setDraftName(courseConfig.courseName);
    setDraftLogo(courseConfig.courseLogoDataUrl);
    setEditingIdentity(true);
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressCourseLogoFile(file, 180);
      setDraftLogo(compressed);
    } catch (err: any) {
      showToast?.(err?.message || 'Logo yüklenemedi.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSaveInlineIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuickSaveIdentity) return;
    setSavingIdentity(true);
    try {
      await onQuickSaveIdentity(draftName.trim() || 'Rahle Hafızlık Kursu', draftLogo);
      setEditingIdentity(false);
      showToast?.('Kurs logosu ve adı güncellendi.', 'success');
    } catch {
      showToast?.('Kurs kimliği kaydedilemedi.', 'error');
    } finally {
      setSavingIdentity(false);
    }
  };

  const navGroups: NavGroup[] = isStudent
    ? [
        {
          title: isYuzundenStudent ? 'Kur’an & Hazırlık Takibim' : 'Hafızlık Takibim',
          items: [
            { id: 'dashboard', label: 'Genel Durum & Karnem', icon: <LayoutDashboard size={16} /> },
            { id: 'monthly', label: 'Ders Takip', icon: <CalendarDays size={16} /> },
            { id: 'prep', label: 'Yüzünden Hazırlık', icon: <Timer size={16} /> }
          ]
        },
        {
          title: 'Kur’an & Eğitim',
          items: [
            { id: 'kuranplatform', label: 'Kur’an Platformu', icon: <BookOpen size={16} /> },
            { id: 'suredua', label: 'Sure / Dua', icon: <BookMarked size={16} /> },
            { id: 'arapca', label: 'Arapça Kelime', icon: <Languages size={16} /> },
            { id: 'hadis', label: 'Hadis Köşesi', icon: <ScrollText size={16} /> },
            { id: 'diniquiz', label: 'Dini Yarışma', icon: <Trophy size={16} /> }
          ]
        }
      ]
    : [
        {
          title: 'Genel & Takip',
          items: [
            { id: 'dashboard', label: 'Genel Durum', icon: <LayoutDashboard size={16} /> },
            { id: 'monthly', label: 'Ders Takip', icon: <CalendarDays size={16} /> },
            { id: 'prep', label: 'Yüzünden Hazırlık', icon: <Timer size={16} /> }
          ]
        },
        {
          title: 'Eğitim & Müfredat',
          items: [
            { id: 'suredua', label: 'Sure / Dua', icon: <BookMarked size={16} /> },
            { id: 'arapca', label: 'Arapça Kelime', icon: <Languages size={16} /> },
            { id: 'hadis', label: 'Hadis Köşesi', icon: <ScrollText size={16} /> },
            { id: 'diniquiz', label: 'Dini Genel Kültür', icon: <Trophy size={16} /> }
          ]
        },
        {
          title: 'Yönetim & Analiz',
          items: [
            { id: 'hafiztakip', label: 'Hafız Takip', icon: <GraduationCap size={16} /> },
            { id: 'ligler', label: 'Aylık Ligler', icon: <Crown size={16} /> },
            { id: 'rahle_admin', label: 'Rahle Yönetici Bölümü', icon: <Sliders size={16} />, accent: 'manager' }
          ]
        }
      ];

  const isNavItemActive = (id: RahleTabId) => {
    if (id === 'monthly') return activeTab === 'monthly' || activeTab === 'daily' || activeTab === 'matrix' || activeTab === 'history';
    if (id === 'prep') return activeTab === 'prep' || activeTab === 'deneme';
    return activeTab === id;
  };

  const handleSelectNavItem = (id: RahleTabId) => {
    onSelectTab(id);
    setMobileDrawerOpen(false);
  };

  const sidebarBody = (
    <div className="space-y-4">
      {/* Top Course Identity Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
        {!editingIdentity ? (
          <>
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center overflow-hidden shrink-0">
                {courseConfig.courseLogoDataUrl ? (
                  <img
                    src={courseConfig.courseLogoDataUrl}
                    alt={courseConfig.courseName}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <RahleIcon className="w-7 h-7 text-amber-700" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-teal-700">
                  Kurum Kimliği
                </div>
                <h2 className="text-sm font-black text-slate-900 leading-snug line-clamp-2">
                  {courseConfig.courseName}
                </h2>
                <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                  {courseConfig.courseSubtitle}
                </p>
              </div>
            </div>

            {canEditIdentity && !isStudent && (
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={openIdentityEditor}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Pencil size={12} />
                  <span>Logo &amp; Ad Düzenle</span>
                </button>
              </div>
            )}

            {!isStudent && selectedStudentName && onClearStudentSelection && (
              <button
                type="button"
                onClick={() => {
                  onClearStudentSelection();
                  setMobileDrawerOpen(false);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200/80 text-teal-900 text-xs font-bold transition-colors cursor-pointer"
              >
                <span className="truncate">Aktif: {selectedStudentName}</span>
                <span className="text-[10px] font-black uppercase shrink-0 text-teal-700">Tüm Kurs</span>
              </button>
            )}

            {!isStudent && !selectedStudentName && typeof totalStudentsCount === 'number' && (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] font-bold text-slate-600 tabular-nums">
                <span className="flex items-center gap-1.5">
                  <Users size={13} className="text-teal-600" />
                  Hafızlık Havuzu
                </span>
                <span className="text-slate-900 font-black">{totalStudentsCount} öğrenci</span>
              </div>
            )}
          </>
        ) : (
          <form onSubmit={handleSaveInlineIdentity} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">Kurs Kimliğini Düzenle</span>
              <button
                type="button"
                onClick={() => setEditingIdentity(false)}
                aria-label="Kurs kimliği düzenlemeyi kapat"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                {draftLogo ? (
                  <img src={draftLogo} alt="Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <RahleIcon className="w-6 h-6 text-amber-600" />
                )}
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer"
                >
                  <Upload size={12} />
                  <span>Logo Seç</span>
                </button>
                {draftLogo && (
                  <button
                    type="button"
                    onClick={() => setDraftLogo('')}
                    className="text-[10px] font-bold text-rose-600 hover:underline text-left cursor-pointer"
                  >
                    Logoyu kaldır
                  </button>
                )}
              </div>
            </div>

            <input
              type="text"
              required
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Kurs adı..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-amber-500"
            />

            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingIdentity(false)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={savingIdentity}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Check size={13} />
                <span>{savingIdentity ? '...' : 'Kaydet'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Grouped Vertical Navigation Menu */}
      <nav aria-label="Rahle Menü" className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs space-y-4">
        {pinStorageKey && pinnedIds.length > 0 && (() => {
          const allFlatItems = navGroups.flatMap((g) => g.items);
          const pinnedItems = pinnedIds
            .map((id) => allFlatItems.find((it) => it.id === id))
            .filter(Boolean) as NavGroup['items'];
          if (pinnedItems.length === 0) return null;
          return (
            <div className="space-y-1 pb-2 border-b border-slate-100">
              <div className="px-3 pb-1 text-[10px] font-black uppercase tracking-wider text-amber-600 flex items-center gap-1">
                <Star size={10} fill="currentColor" aria-hidden="true" />
                <span>Sık Kullanılanlar</span>
              </div>
              {pinnedItems.map((item) => {
                const active = isNavItemActive(item.id);
                const activeClass = isStudent && studentTheme
                  ? `${studentTheme.primaryButtonClass} shadow-xs`
                  : item.accent === 'manager'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-amber-600 text-white shadow-xs';
                return (
                  <div key={`pin_${item.id}`} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSelectNavItem(item.id)}
                      className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer min-w-0 ${
                        active ? activeClass : 'bg-amber-50/60 text-slate-700 hover:bg-amber-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={active ? 'text-white' : 'text-amber-600'} aria-hidden="true">
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {active && <ChevronRight size={13} className="shrink-0 opacity-85" aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleTogglePin(e, item.id)}
                      aria-label={`${item.label} sekmesini sık kullanılanlardan çıkar`}
                      title="Sık kullanılanlardan çıkar"
                      className="p-1.5 rounded-lg text-amber-500 hover:text-amber-600 hover:bg-amber-50 shrink-0 cursor-pointer"
                    >
                      <Star size={12} fill="currentColor" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })()}
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {group.title}
            </div>
            {group.items.map((item) => {
              const active = isNavItemActive(item.id);
              const isPinned = pinnedIds.includes(item.id);
              const activeClass = isStudent && studentTheme
                ? `${studentTheme.primaryButtonClass} shadow-xs`
                : item.accent === 'manager'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-amber-600 text-white shadow-xs';
              const idleClass =
                item.accent === 'manager'
                  ? 'text-teal-800 hover:bg-teal-50'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900';

              return (
                <div key={item.id} className="group flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleSelectNavItem(item.id)}
                    className={`flex-1 flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-w-0 ${
                      active ? activeClass : idleClass
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={active ? 'text-white' : item.accent === 'manager' ? 'text-teal-600' : 'text-slate-400'} aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {active && <ChevronRight size={14} className="shrink-0 opacity-85" aria-hidden="true" />}
                  </button>
                  {pinStorageKey && (
                    <button
                      type="button"
                      onClick={(e) => handleTogglePin(e, item.id)}
                      aria-label={
                        isPinned
                          ? `${item.label} sekmesini sık kullanılanlardan çıkar`
                          : `${item.label} sekmesini sık kullanılanlara ekle`
                      }
                      title={isPinned ? 'Sık kullanılanlardan çıkar' : 'Sık kullanılanlara ekle'}
                      className={`p-1.5 rounded-lg shrink-0 transition-all cursor-pointer ${
                        isPinned
                          ? 'text-amber-500 opacity-100 hover:bg-amber-50'
                          : 'text-slate-300 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-amber-500 hover:bg-slate-100'
                      }`}
                    >
                      <Star size={12} fill={isPinned ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Mobile Compact Bar + Drawer Trigger */}
      <div className="lg:hidden flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/80 px-3.5 py-2.5 shadow-2xs print:hidden">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Rahle menüsünü aç"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer shrink-0"
        >
          <Menu size={16} aria-hidden="true" />
          <span>Rahle Menü</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          {courseConfig.courseLogoDataUrl ? (
            <img
              src={courseConfig.courseLogoDataUrl}
              alt={courseConfig.courseName}
              className="w-7 h-7 rounded-lg object-contain bg-amber-50 border border-amber-100 p-0.5 shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <RahleIcon className="w-4 h-4 text-amber-700" />
            </div>
          )}
          <span className="text-xs font-black text-slate-900 truncate">{courseConfig.courseName}</span>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-[290px] max-w-[85vw] bg-slate-50 h-full overflow-y-auto p-4 shadow-2xl border-r border-slate-200">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
              <span className="text-xs font-black uppercase tracking-wider text-amber-800">Rahle Panel Menüsü</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Rahle menüsünü kapat"
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            {sidebarBody}
          </div>
        </div>
      )}

      {/* Desktop Sticky Left Column */}
      <aside className="hidden lg:block sticky top-20 self-start print:hidden">
        {sidebarBody}
      </aside>
    </>
  );
};

// ============================================================================
// RIGHT COLUMN: LIVE FEED (DUYURULAR + EN BAŞARILI ÖĞRENCİLER + ÇALIŞMA İLERLEMESİ)
// ============================================================================

interface RahleRightFeedProps {
  courseConfig: RahleCourseConfig;
  isStudent: boolean;
  onOpenManagerAnnouncements?: () => void;
  // Staff feeds
  topStudents?: RahleLeaderboardItem[];
  recentActivities?: RahleActivityItem[];
  onSelectStudentFromFeed?: (className: string, studentName: string) => void;
  onOpenLeagues?: () => void;
  // Student feeds
  isYuzundenStudent?: boolean;
  studentProfile?: RahleStudentProfile;
  studentMotivation?: StudentMotivationProfile;
  studentLeague?: MonthlyLeagueEvaluation;
  showMonthlyLeagues?: boolean;
  onOpenTab?: (tab: RahleTabId) => void;
}

const ANN_TONE_STYLES: Record<
  RahleAnnouncement['tone'],
  { card: string; title: string; badge: string }
> = {
  amber: {
    card: 'bg-amber-50/80 border-amber-200/90',
    title: 'text-amber-950',
    badge: 'bg-amber-100 text-amber-900'
  },
  teal: {
    card: 'bg-teal-50/80 border-teal-200/90',
    title: 'text-teal-950',
    badge: 'bg-teal-100 text-teal-900'
  },
  emerald: {
    card: 'bg-emerald-50/80 border-emerald-200/90',
    title: 'text-emerald-950',
    badge: 'bg-emerald-100 text-emerald-900'
  },
  rose: {
    card: 'bg-rose-50/80 border-rose-200/90',
    title: 'text-rose-950',
    badge: 'bg-rose-100 text-rose-900'
  }
};

export const RahleRightFeed: React.FC<RahleRightFeedProps> = ({
  courseConfig,
  isStudent,
  onOpenManagerAnnouncements,
  topStudents = [],
  recentActivities = [],
  onSelectStudentFromFeed,
  onOpenLeagues,
  isYuzundenStudent = false,
  studentProfile,
  studentMotivation,
  studentLeague,
  showMonthlyLeagues = true,
  onOpenTab
}) => {
  const visibleAnnouncements = [...(courseConfig.announcements || [])]
    .filter((a) => {
      if (isStudent) return a.audience === 'all' || a.audience === 'students';
      return true;
    })
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    })
    .slice(0, 5);

  const studentRecentEntries = React.useMemo(() => {
    if (!isStudent || !studentProfile) return [];
    return Object.values(studentProfile.dailyEntries || {})
      .filter((e) => e && (e.status === 'okudu' || e.status === 'yuzune_okudu'))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);
  }, [isStudent, studentProfile]);

  const studentRecentYuzundenReadings = React.useMemo(() => {
    if (!isStudent || !studentProfile) return [];
    const fromTracker = (studentProfile.yuzundenDailyReadings || [])
      .filter((r) => r && Number(r.pagesRead) > 0)
      .map((r) => ({
        id: r.id || `trk_${r.date}`,
        date: r.date,
        label: `${r.pagesRead} Sayfa Yüzünden`,
        tag: `${r.pagesRead} syf`,
        tone: 'emerald' as const
      }));
    const fromDaily = Object.values(studentProfile.dailyEntries || {})
      .filter((e) => e && e.status === 'yuzune_okudu')
      .map((e) => ({
        id: `yo_${e.date}`,
        date: e.date,
        label: e.yuzunePageCount ? `${e.yuzunePageCount} Sayfa (Hoca Dersi)` : 'Hoca ile Yüzünden Ders',
        tag: 'YO',
        tone: 'sky' as const
      }));
    return [...fromTracker, ...fromDaily]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);
  }, [isStudent, studentProfile]);

  const studentYuzundenHatimStats = React.useMemo(() => {
    if (!isStudent || !studentProfile) return null;
    return calculateYuzundenHatimStats(
      studentProfile.yuzundenDailyReadings,
      studentProfile.yuzundenPriorHatims
    );
  }, [isStudent, studentProfile]);

  const studentStats = React.useMemo(() => {
    if (!isStudent || !studentProfile) return null;
    return calculateHafizlikStats(studentProfile);
  }, [isStudent, studentProfile]);

  return (
    <aside className="space-y-4 lg:sticky lg:top-20 self-start print:hidden">
      {/* 1. Colorful Duyurular Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        <div className="bg-gradient-to-r from-amber-500 to-teal-600 px-4 py-3 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone size={16} className="shrink-0" />
            <h3 className="text-xs font-black tracking-wide uppercase truncate">Duyurular</h3>
          </div>
          {!isStudent && onOpenManagerAnnouncements && (
            <button
              type="button"
              onClick={onOpenManagerAnnouncements}
              className="px-2 py-0.5 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
            >
              + Yönet
            </button>
          )}
        </div>

        <div className="p-3.5 space-y-2.5">
          {visibleAnnouncements.length === 0 ? (
            <div className="text-center py-5 px-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 space-y-1.5">
              <div className="text-xs font-bold text-slate-600">Aktif duyuru bulunmuyor</div>
              <p className="text-[11px] text-slate-400">
                {isStudent
                  ? 'Kursunuzdan yeni bir duyuru paylaşıldığında burada görünecek.'
                  : 'Rahle Yönetici Bölümünden kurs duyurusu ekleyebilirsiniz.'}
              </p>
            </div>
          ) : (
            visibleAnnouncements.map((ann) => {
              const style = ANN_TONE_STYLES[ann.tone] || ANN_TONE_STYLES.amber;
              return (
                <div
                  key={ann.id}
                  className={`p-3 rounded-xl border space-y-1 ${style.card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className={`text-xs font-black leading-snug flex items-center gap-1.5 ${style.title}`}>
                      {ann.pinned && <Pin size={11} className="shrink-0" />}
                      <span>{ann.title}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">{ann.message}</p>
                  <div className="text-[10px] font-semibold text-slate-500 tabular-nums pt-0.5">
                    {new Date(ann.createdAt).toLocaleDateString('tr-TR', {
                      day: '2-digit',
                      month: 'short'
                    })}{' '}
                    • {ann.createdBy}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. STAFF VIEW: En Başarılı Öğrenciler + Çalışma İlerlemesi */}
      {!isStudent ? (
        <>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                  <Trophy size={14} />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900">En Başarılı Öğrenciler</h3>
                  <p className="text-[10px] font-semibold text-slate-400">Aylık lig puanına göre</p>
                </div>
              </div>
              {onOpenLeagues && (
                <button
                  type="button"
                  onClick={onOpenLeagues}
                  className="text-[11px] font-bold text-amber-700 hover:text-amber-800 cursor-pointer"
                >
                  Tümü
                </button>
              )}
            </div>

            {topStudents.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">Henüz aylık puan verisi yok.</div>
            ) : (
              <div className="space-y-2">
                {topStudents.map((item, idx) => (
                  <button
                    key={`${item.className}_${item.studentName}`}
                    type="button"
                    onClick={() => onSelectStudentFromFeed?.(item.className, item.studentName)}
                    className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-slate-50/70 hover:bg-amber-50/60 border border-slate-200/60 hover:border-amber-200 transition-all text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black tabular-nums shrink-0 ${
                          idx === 0
                            ? 'bg-amber-500 text-white'
                            : idx === 1
                            ? 'bg-teal-600 text-white'
                            : idx === 2
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{item.studentName}</div>
                        <div className="text-[10px] font-semibold text-slate-500 truncate tabular-nums">
                          {item.className} • %{item.memorizedPct}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="text-xs font-black text-amber-800 tabular-nums">{item.monthlyPoints}p</div>
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-black ${item.leagueBadgeClass}`}>
                        <LeagueBadgeIcon leagueId={item.leagueId} size={9} />
                        <span>{item.leagueShortName}</span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center">
                <TrendingUp size={14} />
              </div>
              <div>
                <h3 className="text-xs font-black text-slate-900">Çalışma İlerlemesi</h3>
                <p className="text-[10px] font-semibold text-slate-400">En aktif öğrenciler &amp; son dersler</p>
              </div>
            </div>

            {recentActivities.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">Henüz son çalışma kaydı yok.</div>
            ) : (
              <div className="space-y-2.5">
                {recentActivities.map((act) => (
                  <button
                    key={`${act.className}_${act.studentName}`}
                    type="button"
                    onClick={() => onSelectStudentFromFeed?.(act.className, act.studentName)}
                    className="w-full p-2.5 rounded-xl bg-slate-50/70 hover:bg-teal-50/50 border border-slate-200/60 hover:border-teal-200 transition-all text-left space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">{act.studentName}</span>
                      <span className="text-[10px] font-black text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded-md tabular-nums shrink-0">
                        {act.weeklyLessons} ders/hf
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{act.latestDetail}</span>
                      <span className="text-[10px] font-semibold text-slate-400 tabular-nums shrink-0">
                        {act.lastDate ? act.lastDate.slice(5).split('-').reverse().join('.') : '-'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-teal-500"
                        style={{ width: `${Math.max(4, act.memorizedPct)}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : isYuzundenStudent ? (
        /* 3A. YÜZÜNDEN / HAZIRLIK STUDENT VIEW: Hatim Özeti + Son Yüzünden Çalışmalarım */
        <>
          {studentYuzundenHatimStats && (
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-500" />
              <div className="p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Yüzünden İlerlemem
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-black bg-emerald-50 text-emerald-800 border-emerald-200">
                    <BookOpen size={11} />
                    Hazırlık
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                    <span className="text-slate-700">{studentYuzundenHatimStats.currentHatimNumber}. Hatim</span>
                    <span className="text-amber-700">%{studentYuzundenHatimStats.currentHatimPct}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-600 transition-all"
                      style={{ width: `${Math.max(4, studentYuzundenHatimStats.currentHatimPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug tabular-nums">
                    {studentYuzundenHatimStats.pagesInCurrentHatim}/{PAGES_PER_HATIM} sayfa • {studentYuzundenHatimStats.completedHatims} hatim tamamlandı
                  </p>
                </div>

                {onOpenTab && (
                  <button
                    type="button"
                    onClick={() => onOpenTab('prep')}
                    className="w-full py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>Yüzünden Sayfa Ekle</span>
                    <ChevronRight size={13} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Recent Yüzünden Readings */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <Clock size={14} />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900">Son Çalışmalarım</h3>
                  <p className="text-[10px] font-semibold text-slate-400 tabular-nums">
                    Toplam {studentYuzundenHatimStats?.totalPagesRead || 0} yüzünden sayfa
                  </p>
                </div>
              </div>
              {onOpenTab && (
                <button
                  type="button"
                  onClick={() => onOpenTab('monthly')}
                  className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  Takip
                </button>
              )}
            </div>

            {studentRecentYuzundenReadings.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">
                Henüz kayıtlı yüzünden okuman bulunmuyor.
              </div>
            ) : (
              <div className="space-y-2">
                {studentRecentYuzundenReadings.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-500 font-semibold tabular-nums">
                        {item.date ? item.date.split('-').reverse().join('.') : '-'}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black border shrink-0 tabular-nums ${
                        item.tone === 'emerald'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-sky-50 text-sky-800 border-sky-200'
                      }`}
                    >
                      {item.tag}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        /* 3B. HAFIZLIK STUDENT VIEW: Ünvan & Aylık Lig Durumu + Son Çalışmalarım */
        <>
          {studentMotivation && (
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
              <div className={`h-1.5 w-full ${studentMotivation.tier.stripeClass}`} />
              <div className="p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {showMonthlyLeagues && studentLeague ? 'Motivasyon & Lig Durumum' : 'Motivasyon Durumum'}
                  </span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-black ${studentMotivation.tier.badgeClass}`}>
                    <Sparkles size={11} />
                    {studentMotivation.tier.title}
                  </span>
                </div>

                {/* Cüz Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                    <span className="text-slate-700">{studentMotivation.completedCuz}/30 Cüz</span>
                    <span className={studentMotivation.tier.textAccentClass}>%{studentMotivation.percentage}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${studentMotivation.tier.progressBarClass}`}
                      style={{ width: `${Math.max(4, studentMotivation.percentage)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {studentMotivation.nextTier
                      ? `${studentMotivation.nextTier.title} ünvanı için ${studentMotivation.remainingPagesToNext} sayfa kaldı.`
                      : 'Zirve ünvanındasın, maşallah!'}
                  </p>
                </div>

                {/* Monthly League Box */}
                {showMonthlyLeagues && studentLeague && (
                  <div className={`p-3 rounded-xl border space-y-2 ${studentLeague.league.softSurfaceClass}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {studentLeague.league.id === 'bedir' ? (
                          <Crown size={15} className="text-amber-700" />
                        ) : studentLeague.league.id === 'yildiz' ? (
                          <Star size={15} className="text-indigo-700" />
                        ) : (
                          <Moon size={15} className="text-sky-700" />
                        )}
                        <span className="text-xs font-black text-slate-900">{studentLeague.league.name}</span>
                      </div>
                      <span className="text-xs font-black text-slate-900 tabular-nums">
                        {studentLeague.monthlyPoints} Puan
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${studentLeague.league.progressBarClass}`}
                        style={{ width: `${Math.max(5, studentLeague.progressToNextPct)}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-semibold text-slate-600 leading-snug">
                      {studentLeague.studentGuidance}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Student Recent Progress */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center">
                  <Clock size={14} />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900">Son Çalışmalarım</h3>
                  <p className="text-[10px] font-semibold text-slate-400">
                    {studentStats ? `${studentStats.effectiveDonus}. Dönüş • ${studentStats.totalMemorizedPages} sayfa` : 'Hafızlık akışım'}
                  </p>
                </div>
              </div>
              {onOpenTab && (
                <button
                  type="button"
                  onClick={() => onOpenTab('monthly')}
                  className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  Takip
                </button>
              )}
            </div>

            {studentRecentEntries.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">
                Henüz kayıtlı günlük dersin bulunmuyor.
              </div>
            ) : (
              <div className="space-y-2">
                {studentRecentEntries.map((entry) => (
                  <div
                    key={entry.date}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {entry.status === 'okudu'
                          ? `${entry.cuzNo || '-'}. Cüz • ${entry.pageNo || '-'}. Sayfa`
                          : 'Yüzüne Okuma Çalışması'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold tabular-nums">
                        {entry.date.split('-').reverse().join('.')}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border shrink-0 ${
                        entry.status === 'okudu'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-sky-50 text-sky-800 border-sky-200'
                      }`}
                    >
                      <RahleDailyStatusIcon status={entry.status} size={10} />
                      <span>{entry.status === 'okudu' ? 'Okudu' : 'Yüzüne'}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  );
};
