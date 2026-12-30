import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Star } from 'lucide-react';

export const PINNED_TABS_EVENT = 'maarif_pinned_tabs_changed';

export function readPinnedTabs(storageKey: string): string[] {
  if (typeof window === 'undefined' || !storageKey) return [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function togglePinnedTab(storageKey: string, tabId: string): string[] {
  const current = readPinnedTabs(storageKey);
  const next = current.includes(tabId)
    ? current.filter((id) => id !== tabId)
    : [...current, tabId];
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PINNED_TABS_EVENT, { detail: { storageKey, pinned: next } }));
  } catch {}
  return next;
}

export interface GroupedNavTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  activeIcon?: React.ReactNode;
  badgeCount?: number;
  isActive?: boolean;
  activeBorderClass?: string;
  activeIconClass?: string;
  secondary?: boolean;
  /** Keep this tab inside the "Diğer Modüller" dropdown unless the user explicitly pins it. */
  forceOverflow?: boolean;
}

interface GroupedProjectNavProps {
  storageKey: string;
  tabs: GroupedNavTabItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  accent?: 'blue' | 'amber' | 'emerald' | 'purple' | 'rose';
  maxPrimaryTabs?: number;
  trailingSlot?: React.ReactNode;
  centered?: boolean;
  enablePinning?: boolean;
}

const ACCENT_STYLES: Record<
  NonNullable<GroupedProjectNavProps['accent']>,
  {
    activeBorder: string;
    activeIcon: string;
    menuActiveRow: string;
    menuActiveBadge: string;
    moreActiveBtn: string;
  }
> = {
  blue: {
    activeBorder: 'border-blue-600 text-blue-700',
    activeIcon: 'text-blue-600',
    menuActiveRow: 'bg-blue-50 text-blue-800',
    menuActiveBadge: 'bg-blue-600 text-white',
    moreActiveBtn: 'border-blue-600 text-blue-700',
  },
  amber: {
    activeBorder: 'border-amber-600 text-amber-700',
    activeIcon: 'text-amber-600',
    menuActiveRow: 'bg-amber-50 text-amber-900',
    menuActiveBadge: 'bg-amber-600 text-white',
    moreActiveBtn: 'border-amber-600 text-amber-700',
  },
  emerald: {
    activeBorder: 'border-emerald-600 text-emerald-700',
    activeIcon: 'text-emerald-600',
    menuActiveRow: 'bg-emerald-50 text-emerald-800',
    menuActiveBadge: 'bg-emerald-600 text-white',
    moreActiveBtn: 'border-emerald-600 text-emerald-700',
  },
  purple: {
    activeBorder: 'border-purple-600 text-purple-700',
    activeIcon: 'text-purple-600',
    menuActiveRow: 'bg-purple-50 text-purple-800',
    menuActiveBadge: 'bg-purple-600 text-white',
    moreActiveBtn: 'border-purple-600 text-purple-700',
  },
  rose: {
    activeBorder: 'border-rose-600 text-rose-700',
    activeIcon: 'text-rose-600',
    menuActiveRow: 'bg-rose-50 text-rose-800',
    menuActiveBadge: 'bg-rose-600 text-white',
    moreActiveBtn: 'border-rose-600 text-rose-700',
  },
};

export const GroupedProjectNav: React.FC<GroupedProjectNavProps> = ({
  storageKey,
  tabs,
  activeTab,
  onSelectTab,
  accent = 'blue',
  maxPrimaryTabs = 8,
  trailingSlot,
  centered = false,
  enablePinning = true,
}) => {
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => readPinnedTabs(storageKey));
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPinnedIds(readPinnedTabs(storageKey));
  }, [storageKey]);

  useEffect(() => {
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail.storageKey === storageKey) {
        setPinnedIds(readPinnedTabs(storageKey));
      }
    };
    window.addEventListener(PINNED_TABS_EVENT, handleSync);
    return () => window.removeEventListener(PINNED_TABS_EVENT, handleSync);
  }, [storageKey]);

  useEffect(() => {
    if (!menuOpen) return;
    const updatePosition = () => {
      const btn = moreBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = 280;
      const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
      setMenuPos({ top: rect.bottom + 6, left });
    };
    updatePosition();
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        moreBtnRef.current &&
        !moreBtnRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        moreBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [menuOpen]);

  const accentStyle = ACCENT_STYLES[accent];
  const hasForcedOverflow = useMemo(
    () => tabs.some((t) => t.forceOverflow && !pinnedIds.includes(t.id)),
    [tabs, pinnedIds]
  );
  const shouldGroup = tabs.length > maxPrimaryTabs || hasForcedOverflow;

  const { primaryTabs, overflowTabs } = useMemo(() => {
    const pinnedSet = new Set(pinnedIds);
    const orderedPinned = pinnedIds
      .map((id) => tabs.find((t) => t.id === id))
      .filter(Boolean) as GroupedNavTabItem[];
    const unpinnedPrimary = tabs.filter(
      (t) => !pinnedSet.has(t.id) && !t.secondary && !t.forceOverflow
    );
    const unpinnedSecondary = tabs.filter(
      (t) => !pinnedSet.has(t.id) && t.secondary && !t.forceOverflow
    );
    const forcedOverflow = tabs.filter(
      (t) => !pinnedSet.has(t.id) && Boolean(t.forceOverflow)
    );

    const eligibleForBar = [...orderedPinned, ...unpinnedPrimary, ...unpinnedSecondary];

    if (!shouldGroup) {
      return { primaryTabs: eligibleForBar, overflowTabs: [] as GroupedNavTabItem[] };
    }

    const slotsForPrimary = Math.max(4, maxPrimaryTabs - 1);
    const primarySlice = eligibleForBar.slice(0, slotsForPrimary);
    const overflowSlice = [...forcedOverflow, ...eligibleForBar.slice(slotsForPrimary)];
    return {
      primaryTabs: primarySlice,
      overflowTabs: overflowSlice,
    };
  }, [tabs, pinnedIds, shouldGroup, maxPrimaryTabs]);

  const activeOverflowTab = useMemo(
    () => overflowTabs.find((t) => (typeof t.isActive === 'boolean' ? t.isActive : t.id === activeTab)),
    [overflowTabs, activeTab]
  );

  const overflowBadgeTotal = useMemo(
    () => overflowTabs.reduce((acc, t) => acc + (t.badgeCount || 0), 0),
    [overflowTabs]
  );

  const handleTogglePin = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const updated = togglePinnedTab(storageKey, tabId);
    setPinnedIds(updated);
  };

  return (
    <div className={`flex items-center w-full gap-6 ${centered ? 'justify-center' : 'justify-between'}`}>
      <div className={`flex items-center gap-5 sm:gap-6 ${centered ? 'justify-center' : ''}`}>
        {primaryTabs.map((tab) => {
          const isActive = typeof tab.isActive === 'boolean' ? tab.isActive : tab.id === activeTab;
          const isPinned = pinnedIds.includes(tab.id);
          return (
            <div key={tab.id} className="relative group flex items-center shrink-0">
              <button
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex items-center gap-2 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${
                  isActive
                    ? tab.activeBorderClass || accentStyle.activeBorder
                    : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'
                } ${enablePinning ? 'pr-5' : ''}`}
              >
                <span className={isActive ? tab.activeIconClass || accentStyle.activeIcon : 'text-gray-400'} aria-hidden="true">
                  {isActive && tab.activeIcon ? tab.activeIcon : tab.icon}
                </span>
                <span>{tab.label}</span>
                {tab.badgeCount && tab.badgeCount > 0 ? (
                  <span className="bg-red-500 text-white text-[10px] min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center font-black tabular-nums">
                    {tab.badgeCount}
                  </span>
                ) : null}
              </button>
              {enablePinning && (
                <button
                  type="button"
                  onClick={(e) => handleTogglePin(e, tab.id)}
                  aria-label={
                    isPinned
                      ? `${tab.label} sekmesini sık kullanılanlardan çıkar`
                      : `${tab.label} sekmesini sık kullanılanlara ekle`
                  }
                  title={isPinned ? 'Sık kullanılanlardan çıkar' : 'Öne sabitle'}
                  className={`absolute right-0 top-1/2 -translate-y-1/2 p-0.5 rounded-md transition-all cursor-pointer ${
                    isPinned
                      ? 'text-amber-500 opacity-100 hover:text-amber-600'
                      : 'text-gray-300 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-amber-500'
                  }`}
                >
                  <Star size={12} fill={isPinned ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}

        {shouldGroup && overflowTabs.length > 0 && (
          <div className="relative shrink-0">
            <button
              ref={moreBtnRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={
                activeOverflowTab
                  ? `Diğer Modüller menüsü (aktif: ${activeOverflowTab.label})`
                  : 'Diğer Modüller menüsünü aç'
              }
              className={`flex items-center gap-2 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 cursor-pointer ${
                activeOverflowTab
                  ? activeOverflowTab.activeBorderClass || accentStyle.moreActiveBtn
                  : menuOpen
                  ? 'border-gray-400 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              <span>{activeOverflowTab ? activeOverflowTab.label : 'Diğer Modüller'}</span>
              {overflowBadgeTotal > 0 && (
                <span className="bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-black tabular-nums">
                  {overflowBadgeTotal}
                </span>
              )}
              <ChevronDown
                size={15}
                className={`transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {menuOpen && menuPos && (
              <div
                ref={menuRef}
                role="menu"
                aria-label="Diğer Modüller"
                style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                className="fixed z-50 w-[280px] max-h-[70vh] overflow-y-auto bg-white border border-gray-200 rounded-2xl shadow-xl p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="px-2.5 py-1.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-gray-100 mb-1">
                  <span>Diğer Modüller ({overflowTabs.length})</span>
                  {enablePinning && <span className="text-amber-600 normal-case font-semibold">★ Sabitle</span>}
                </div>
                {overflowTabs.map((tab) => {
                  const isActive = typeof tab.isActive === 'boolean' ? tab.isActive : tab.id === activeTab;
                  const isPinned = pinnedIds.includes(tab.id);
                  return (
                    <div
                      key={tab.id}
                      className={`flex items-center gap-1 rounded-xl transition-colors ${
                        isActive ? accentStyle.menuActiveRow : 'hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onSelectTab(tab.id);
                        }}
                        className="flex-1 flex items-center justify-between gap-2 px-2.5 py-2.5 text-left text-xs font-bold cursor-pointer min-w-0"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className={isActive ? accentStyle.activeIcon : 'text-gray-400'} aria-hidden="true">
                            {isActive && tab.activeIcon ? tab.activeIcon : tab.icon}
                          </span>
                          <span className="truncate">{tab.label}</span>
                        </span>
                        {tab.badgeCount && tab.badgeCount > 0 ? (
                          <span className="bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-black tabular-nums shrink-0">
                            {tab.badgeCount}
                          </span>
                        ) : null}
                      </button>
                      {enablePinning && (
                        <button
                          type="button"
                          onClick={(e) => handleTogglePin(e, tab.id)}
                          aria-label={
                            isPinned
                              ? `${tab.label} sekmesini sık kullanılanlardan çıkar`
                              : `${tab.label} sekmesini öne sabitle`
                          }
                          title={isPinned ? 'Sık kullanılanlardan çıkar' : 'Üst menüye sabitle'}
                          className={`p-2 rounded-lg transition-colors shrink-0 cursor-pointer ${
                            isPinned
                              ? 'text-amber-500 hover:text-amber-600'
                              : 'text-gray-300 hover:text-amber-500'
                          }`}
                        >
                          <Star size={14} fill={isPinned ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {trailingSlot && <div className="ml-auto shrink-0">{trailingSlot}</div>}
    </div>
  );
};
