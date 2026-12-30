import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  EyeOff,
  GraduationCap,
  Layers,
  Target
} from 'lucide-react';
import { RahleStudentProfile } from '../../types/rahle';
import {
  MAHREC_REGIONS,
  TECVID_RULES
} from '../../data/rahleKuranPlatformData';
import {
  KuranPlatformStudentState,
  getTodayDateStr,
  loadLocalKuranPlatformState,
  saveKuranPlatformState,
  subscribeKuranPlatformState
} from '../../utils/rahleKuranPlatformService';
import { MotivationThemeClasses } from '../../utils/rahleMotivation';
import { MahrecKocuTab } from './kuran/MahrecKocuTab';
import { TecvidKocuTab } from './kuran/TecvidKocuTab';
import { SesliOgrenmeTab } from './kuran/SesliOgrenmeTab';
import { EzberTakibiTab } from './kuran/EzberTakibiTab';
import { GolgeliMushafTab } from './kuran/GolgeliMushafTab';

export type KuranPlatformSubTab = 'mahrec' | 'tecvid' | 'sesli' | 'ezber' | 'mushaf';

interface RahleKuranPlatformProps {
  schoolId: string;
  studentId?: string;
  profile: RahleStudentProfile;
  theme?: MotivationThemeClasses | null;
}

const SUB_TABS: {
  id: KuranPlatformSubTab;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
}[] = [
  { id: 'mahrec', label: 'Mahreç Koçu', icon: GraduationCap },
  { id: 'tecvid', label: 'Tecvid Koçu', icon: Layers },
  { id: 'sesli', label: 'Sesli Öğrenme', icon: AudioLines },
  { id: 'ezber', label: 'Ezber Takibi', icon: Target },
  { id: 'mushaf', label: 'Gölgeli Mushaf', icon: EyeOff }
];

export const RahleKuranPlatform: React.FC<RahleKuranPlatformProps> = ({
  schoolId,
  studentId,
  profile,
  theme
}) => {
  const safeSchoolId = schoolId || 'default';
  const studentName = profile.studentName || 'Öğrenci';
  const className = profile.className || 'Hafızlık Havuzu';

  const [activeSubTab, setActiveSubTab] = useState<KuranPlatformSubTab>('mahrec');
  const [platformState, setPlatformState] = useState<KuranPlatformStudentState>(() =>
    loadLocalKuranPlatformState(safeSchoolId, studentName, className, studentId)
  );

  useEffect(() => {
    setPlatformState(loadLocalKuranPlatformState(safeSchoolId, studentName, className, studentId));
    const unsub = subscribeKuranPlatformState(
      safeSchoolId,
      studentName,
      className,
      studentId,
      (remote) => {
        setPlatformState(remote);
      }
    );
    return () => unsub();
  }, [safeSchoolId, studentName, className, studentId]);

  const handleUpdateState = useCallback(
    (updater: (prev: KuranPlatformStudentState) => KuranPlatformStudentState) => {
      setPlatformState((prev) => {
        const next = updater(prev);
        saveKuranPlatformState(safeSchoolId, next, studentId);
        return next;
      });
    },
    [safeSchoolId, studentId]
  );

  const totalMahrecLetters = useMemo(
    () => MAHREC_REGIONS.reduce((acc, r) => acc + r.letters.length, 0),
    []
  );
  const masteredTecvidCount = useMemo(
    () =>
      TECVID_RULES.filter((r) => {
        const s = platformState.tecvidRuleScores?.[r.id];
        return s && s.total > 0 && s.correct / s.total >= 0.75;
      }).length,
    [platformState.tecvidRuleScores]
  );
  const todayRepeats = platformState.repeatCountsByDate?.[getTodayDateStr()] || 0;
  const flaggedCount = Object.keys(platformState.flaggedWords || {}).length;

  const accentText = theme?.textAccentClass || 'text-amber-700';
  const activeTabButtonCls =
    theme?.primaryButtonClass || 'bg-amber-600 text-white shadow-xs';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Clean Talvia-Style Platform Header + Single Top Sub-Module Tab Strip */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
              <BookOpen size={15} className={accentText} />
              <span>Rahle Etkileşimli Çalışma Stüdyosu</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">
              Kur’an Öğrenme Platformu
            </h1>
            <p className="text-sm text-gray-500 max-w-2xl">
              Mahreç haritası, renk kodlu tecvid alıştırmaları, sesli tekrar stüdyosu, Rahle senkronlu ezber sayacı ve Gölgeli Mushaf tek ekranda.
            </p>
          </div>

          {/* Quiet Unboxed Progress Metadata */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-gray-500 tabular-nums shrink-0">
            <span>
              Mahreç <strong className="text-gray-900">{platformState.practicedLetters.length}/{totalMahrecLetters}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Tecvid <strong className="text-gray-900">{masteredTecvidCount}/{TECVID_RULES.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Bugün <strong className={accentText}>{todayRepeats} tekrar</strong>
            </span>
            {flaggedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Zor Kelime <strong className="text-rose-700">{flaggedCount}</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Single Clean Top Segmented Tab Strip for 5 Sub-Modules */}
        <div
          role="tablist"
          aria-label="Kur'an Öğrenme Platformu Alt Modülleri"
          className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl overflow-x-auto"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex-1 min-w-fit flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? activeTabButtonCls
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/70'
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-Module Content */}
      {activeSubTab === 'mahrec' && (
        <MahrecKocuTab
          platformState={platformState}
          onUpdateState={handleUpdateState}
          theme={theme}
        />
      )}

      {activeSubTab === 'tecvid' && (
        <TecvidKocuTab
          platformState={platformState}
          onUpdateState={handleUpdateState}
          theme={theme}
        />
      )}

      {activeSubTab === 'sesli' && (
        <SesliOgrenmeTab
          platformState={platformState}
          onUpdateState={handleUpdateState}
          theme={theme}
        />
      )}

      {activeSubTab === 'ezber' && (
        <EzberTakibiTab
          profile={profile}
          schoolId={safeSchoolId}
          platformState={platformState}
          onUpdateState={handleUpdateState}
          theme={theme}
        />
      )}

      {activeSubTab === 'mushaf' && (
        <GolgeliMushafTab
          platformState={platformState}
          onUpdateState={handleUpdateState}
          theme={theme}
        />
      )}
    </div>
  );
};
