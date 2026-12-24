export interface SchoolStudentVisibilitySettings {
  /** Öğrencilerin kendi ekranlarında sınıf/okul sıralaması görüp göremeyeceği (varsayılan: false / gizli). */
  showRankings: boolean;
  /** Öğrencilerin profil ekranında 100 puanlık bütüncül performans göstergesini görüp göremeyeceği. */
  showHolisticScore: boolean;
  /** Öğrencilerin Rahle ekranlarında Aylık Ligler (Hilal/Yıldız/Bedir) kartını görüp göremeyeceği. */
  showRahleMonthlyLeagues: boolean;
}

export const DEFAULT_STUDENT_VISIBILITY: SchoolStudentVisibilitySettings = {
  showRankings: false,
  showHolisticScore: true,
  showRahleMonthlyLeagues: true,
};

/**
 * Normalizes school-level `studentVisibility` settings with safe pedagogical defaults.
 * Rankings remain hidden by default until explicitly enabled by the school administrator.
 */
export function resolveStudentVisibility(
  schoolOrSettings: any
): SchoolStudentVisibilitySettings {
  const raw =
    schoolOrSettings && typeof schoolOrSettings === 'object'
      ? schoolOrSettings.studentVisibility && typeof schoolOrSettings.studentVisibility === 'object'
        ? schoolOrSettings.studentVisibility
        : schoolOrSettings
      : null;

  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STUDENT_VISIBILITY };
  }

  return {
    showRankings: raw.showRankings === true,
    showHolisticScore: raw.showHolisticScore !== false,
    showRahleMonthlyLeagues: raw.showRahleMonthlyLeagues !== false,
  };
}
