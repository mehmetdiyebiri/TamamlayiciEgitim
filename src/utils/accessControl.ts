export type ProjectKey = 'arif' | 'alim' | 'pusula' | 'rahle' | 'veli';

export type BranchPermissionKey =
  | 'turkce'
  | 'matematik'
  | 'ingilizce'
  | 'arapca'
  | 'din_kulturu'
  | 'fen'
  | 'sosyal'
  | 'rehber'
  | 'destek_egitim'
  | 'sube_rehber'
  | 'kuran_kursu';

export interface BranchPermissionRowMeta {
  key: BranchPermissionKey;
  label: string;
  shortHint: string;
  isRoleRow?: boolean;
}

export interface PermissionModuleColumnMeta {
  project: ProjectKey;
  tab: string;
  permKey: string; // `${project}:${tab}`
  label: string;
  shortLabel: string;
  groupLabel: string;
}

export interface BranchPermissionsConfig {
  /** Overrides apply only when true (or omitted with non-empty matrix/userExtras). */
  enabled?: boolean;
  /** Map: branchKey -> { "project:tab": boolean } */
  matrix: Record<string, Record<string, boolean>>;
  /** Map: userId (or normalized username/name) -> array of "project:tab" keys */
  userExtras: Record<string, string[]>;
  updatedAt?: string;
  updatedBy?: string;
}

export const BRANCH_PERMISSION_ROWS: BranchPermissionRowMeta[] = [
  { key: 'turkce', label: 'Türkçe', shortHint: 'Türkçe, Türk Dili ve Edebiyatı' },
  { key: 'matematik', label: 'Matematik', shortHint: 'İlköğretim Matematik, Matematik' },
  { key: 'ingilizce', label: 'İngilizce', shortHint: 'İngilizce, Yabancı Dil' },
  { key: 'arapca', label: 'Arapça', shortHint: 'Arapça' },
  { key: 'din_kulturu', label: 'Din Kültürü', shortHint: 'DKAB, İHO/İHL Meslek Dersleri' },
  { key: 'fen', label: 'Fen Bilimleri', shortHint: 'Fen Bilimleri, Fizik, Kimya, Biyoloji' },
  { key: 'sosyal', label: 'Sosyal Bilgiler', shortHint: 'Sosyal Bilgiler, İnkılap, Tarih, Coğrafya' },
  { key: 'rehber', label: 'Rehber Öğretmen', shortHint: 'PDR / Rehberlik ve Psikolojik Danışmanlık' },
  { key: 'destek_egitim', label: 'Destek Eğitim Öğretmeni', shortHint: 'Destek Eğitim, Özel Eğitim' },
  { key: 'sube_rehber', label: 'Şube Rehber Öğretmeni', shortHint: 'Sınıf danışmanı olarak atanan öğretmenler', isRoleRow: true },
  { key: 'kuran_kursu', label: "Kur'an Kursu Öğreticisi", shortHint: "Kur'an-ı Kerim / Hafızlık Öğreticisi" },
];

export const PERMISSION_MODULE_COLUMNS: PermissionModuleColumnMeta[] = [
  // ARİF
  { project: 'arif', tab: 'eval', permKey: 'arif:eval', label: 'Değerlendirme', shortLabel: 'Değerl.', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'veri_giris', permKey: 'arif:veri_giris', label: 'Veri Giriş Bölümü', shortLabel: 'Veri Giriş', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'devcard', permKey: 'arif:devcard', label: 'Gelişim Kartı', shortLabel: 'Gelişim K.', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'behavior', permKey: 'arif:behavior', label: 'Davranış Notu', shortLabel: 'Davranış', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'guidance', permKey: 'arif:guidance', label: 'Rehberlik', shortLabel: 'Rehberlik', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'sinav_analizi', permKey: 'arif:sinav_analizi', label: 'Sınav Analizi', shortLabel: 'Sınav A.', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'portfolio', permKey: 'arif:portfolio', label: 'Portfolyo', shortLabel: 'Portfolyo', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'talebe_profili', permKey: 'arif:talebe_profili', label: 'Talebe Profili', shortLabel: 'Talebe P.', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'socialclubs', permKey: 'arif:socialclubs', label: 'Kulüpler/Gruplar', shortLabel: 'Kulüpler', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'okul_gelisim', permKey: 'arif:okul_gelisim', label: 'Okul Gelişim', shortLabel: 'Okul Gel.', groupLabel: 'ARİF' },
  { project: 'arif', tab: 'dijitaldefter', permKey: 'arif:dijitaldefter', label: 'Dijital Defter', shortLabel: 'D. Defter', groupLabel: 'ARİF' },
  // ALİM
  { project: 'alim', tab: 'kelimelik', permKey: 'alim:kelimelik', label: 'Kelimelik', shortLabel: 'Kelimelik', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'mit', permKey: 'alim:mit', label: 'MİT', shortLabel: 'MİT', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'genelkultur', permKey: 'alim:genelkultur', label: 'Genel Kültür', shortLabel: 'G. Kültür', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'homework', permKey: 'alim:homework', label: 'Ödev', shortLabel: 'Ödev', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'makale', permKey: 'alim:makale', label: 'Makale Okulu', shortLabel: 'Makale', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'hizliokuma', permKey: 'alim:hizliokuma', label: 'Hızlı Okuma', shortLabel: 'H. Okuma', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'bep', permKey: 'alim:bep', label: 'BEP Modülü', shortLabel: 'BEP', groupLabel: 'ALİM' },
  { project: 'alim', tab: 'dijitaldefter', permKey: 'alim:dijitaldefter', label: 'Dijital Defter', shortLabel: 'D. Defter', groupLabel: 'ALİM' },
  // PUSULA
  { project: 'pusula', tab: 'dashboard', permKey: 'pusula:dashboard', label: 'Genel Durum', shortLabel: 'G. Durum', groupLabel: 'PUSULA' },
  { project: 'pusula', tab: 'resources', permKey: 'pusula:resources', label: 'Konu & Kaynak', shortLabel: 'Kaynak', groupLabel: 'PUSULA' },
  { project: 'pusula', tab: 'exams', permKey: 'pusula:exams', label: 'Deneme Analizi', shortLabel: 'Deneme', groupLabel: 'PUSULA' },
  { project: 'pusula', tab: 'plan', permKey: 'pusula:plan', label: 'Pusula Plan', shortLabel: 'Plan', groupLabel: 'PUSULA' },
  { project: 'pusula', tab: 'notes', permKey: 'pusula:notes', label: 'Pusula Koçluk', shortLabel: 'Koçluk', groupLabel: 'PUSULA' },
  // RAHLE
  { project: 'rahle', tab: 'dashboard', permKey: 'rahle:dashboard', label: 'Genel Durum', shortLabel: 'G. Durum', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'monthly', permKey: 'rahle:monthly', label: 'Aylık Takip', shortLabel: 'Takip', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'prep', permKey: 'rahle:prep', label: 'Yüzünden & Hazırlık', shortLabel: 'Hazırlık', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'deneme', permKey: 'rahle:deneme', label: 'Deneme Cüzü', shortLabel: 'Deneme C.', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'history', permKey: 'rahle:history', label: 'Dönüş Geçmişi', shortLabel: 'Dönüş', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'hafiztakip', permKey: 'rahle:hafiztakip', label: 'Hafız Takip', shortLabel: 'H. Takip', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'ligler', permKey: 'rahle:ligler', label: 'Aylık Ligler', shortLabel: 'Ligler', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'suredua', permKey: 'rahle:suredua', label: 'Sure / Dua', shortLabel: 'Sure/Dua', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'hadis', permKey: 'rahle:hadis', label: 'Hadis Köşesi', shortLabel: 'Hadis', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'diniquiz', permKey: 'rahle:diniquiz', label: 'Dini Genel Kültür', shortLabel: 'D. Quiz', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'arapca', permKey: 'rahle:arapca', label: 'Arapça Kelime', shortLabel: 'Arapça', groupLabel: 'RAHLE' },
  { project: 'rahle', tab: 'rahle_admin', permKey: 'rahle:rahle_admin', label: 'Rahle Yönetici', shortLabel: 'R. Yön.', groupLabel: 'RAHLE' },
  // VELİ
  { project: 'veli', tab: 'yasam_becerileri', permKey: 'veli:yasam_becerileri', label: 'Yaşam Becerileri', shortLabel: 'Yaşam B.', groupLabel: 'VELİ' },
];

export const makePermissionKey = (project: ProjectKey, tab: string): string => {
  const canonicalTab =
    project === 'rahle'
      ? tab === 'daily' || tab === 'matrix'
        ? 'monthly'
        : tab === 'yuzunden'
        ? 'prep'
        : tab
      : tab;
  return `${project}:${canonicalTab}`;
};

export interface UserAccessContext {
  isStudent: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  isClassAdvisor: boolean;
  advisorClasses: string[]; // Canonical keys matching `classes` object keys
  advisorClassLabels: string[]; // Clean display labels (e.g. "5-A")
  branchRaw: string;
  branchNormalized: string;
  isTurkishTeacher: boolean;
  isEnglishTeacher: boolean;
  isArabicTeacher: boolean;
  isMathTeacher: boolean;
  isGuidanceCounselor: boolean;
  isSupportEducationTeacher: boolean;
  isSpecialEducationSchool: boolean;
  userId?: string;
  username?: string;
  userName?: string;
  branchPermissions?: BranchPermissionsConfig | null;
}

export const normalizeTrText = (val: any): string =>
  String(val || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ');

export const normalizeClassKey = (val: any): string =>
  String(val || '')
    .replace(/^_+/, '')
    .replace(/[\s_/-]+/g, '')
    .toLocaleLowerCase('tr-TR');

export const cleanClassLabel = (val: any): string =>
  String(val || '')
    .replace(/^_+/, '')
    .trim();

export const isAdminRole = (role: any): boolean => {
  const r = normalizeTrText(role);
  return r === 'admin' || r === 'yönetici' || r === 'yonetici' || r === 'superadmin';
};

export const isStudentRole = (role: any): boolean => {
  const r = normalizeTrText(role);
  return r === 'student' || r === 'öğrenci' || r === 'ogrenci';
};

/**
 * Checks if a class advisor string stored in `classAdvisors[className]` matches a given user.
 */
export const doesAdvisorMatchUser = (advisorValue: any, user: any): boolean => {
  if (!advisorValue || !user) return false;
  const adv = normalizeTrText(advisorValue);
  if (!adv) return false;
  const candidates = [user.name, user.fullName, user.username, user.id]
    .map(normalizeTrText)
    .filter(Boolean);
  return candidates.includes(adv);
};

/**
 * Resolves all class keys (matching keys of `classes`) for which `user` is assigned as Şube Rehber Öğretmeni.
 */
export const getAdvisorClassKeysForUser = (
  user: any,
  classAdvisors: Record<string, string> | null | undefined,
  classes: Record<string, string[]> | null | undefined
): string[] => {
  if (!user || isStudentRole(user.role)) return [];

  const matchedNormalizedKeys = new Set<string>();
  const matchedRawKeys: string[] = [];

  // 1. Check school-level `classAdvisors` map (Firestore: system[_schoolId]/schoolData.classAdvisors)
  if (classAdvisors && typeof classAdvisors === 'object') {
    Object.entries(classAdvisors).forEach(([clsKey, assignedTeacher]) => {
      if (doesAdvisorMatchUser(assignedTeacher, user)) {
        matchedNormalizedKeys.add(normalizeClassKey(clsKey));
      }
    });
  }

  // 2. Also support optional direct user fields (`advisorClass` / `advisorClasses`) if present
  if (typeof user.advisorClass === 'string' && user.advisorClass.trim()) {
    matchedNormalizedKeys.add(normalizeClassKey(user.advisorClass));
  }
  if (Array.isArray(user.advisorClasses)) {
    user.advisorClasses.forEach((c: any) => {
      if (typeof c === 'string' && c.trim()) {
        matchedNormalizedKeys.add(normalizeClassKey(c));
      }
    });
  }

  if (matchedNormalizedKeys.size === 0) return [];

  // Map back to canonical keys in `classes` when available
  const classKeys = Object.keys(classes || {});
  const seen = new Set<string>();

  classKeys.forEach((clsKey) => {
    const norm = normalizeClassKey(clsKey);
    if (matchedNormalizedKeys.has(norm) && !seen.has(clsKey)) {
      seen.add(clsKey);
      matchedRawKeys.push(clsKey);
    }
  });

  // If `classes` hasn't loaded yet or has a key not in `classes`, retain the original key from `classAdvisors`
  if (matchedRawKeys.length === 0 && classAdvisors) {
    Object.entries(classAdvisors).forEach(([clsKey, assignedTeacher]) => {
      if (doesAdvisorMatchUser(assignedTeacher, user)) {
        const clean = cleanClassLabel(clsKey);
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          matchedRawKeys.push(clean);
        }
      }
    });
  }

  return matchedRawKeys;
};

/**
 * Resolves a teacher's normalized branch string to a canonical BranchPermissionKey row.
 */
export const resolveUserBranchKey = (
  branchOrCtx: string | Pick<UserAccessContext, 'branchNormalized' | 'isTurkishTeacher' | 'isEnglishTeacher' | 'isArabicTeacher' | 'isMathTeacher' | 'isGuidanceCounselor' | 'isSupportEducationTeacher'>
): BranchPermissionKey | null => {
  const norm =
    typeof branchOrCtx === 'string'
      ? normalizeTrText(branchOrCtx)
      : branchOrCtx.branchNormalized;

  if (typeof branchOrCtx !== 'string') {
    if (branchOrCtx.isGuidanceCounselor) return 'rehber';
    if (branchOrCtx.isSupportEducationTeacher) return 'destek_egitim';
    if (branchOrCtx.isTurkishTeacher) return 'turkce';
    if (branchOrCtx.isMathTeacher) return 'matematik';
    if (branchOrCtx.isEnglishTeacher) return 'ingilizce';
    if (branchOrCtx.isArabicTeacher) return 'arapca';
  } else {
    if (
      norm.includes('rehberlik') ||
      norm.includes('psikolojik danışman') ||
      norm.includes('psikolojik danisman') ||
      norm === 'pdr' ||
      norm.includes(' pdr')
    ) return 'rehber';
    if (
      norm.includes('destek eğitim') ||
      norm.includes('destek egitim') ||
      norm.includes('özel eğitim') ||
      norm.includes('ozel egitim')
    ) return 'destek_egitim';
    if (
      norm.includes('türkçe') ||
      norm.includes('turkce') ||
      norm.includes('türk dili ve edebiyatı') ||
      norm.includes('turk dili ve edebiyati')
    ) return 'turkce';
    if (norm.includes('matematik')) return 'matematik';
    if (norm.includes('ingilizce') || norm.includes('english')) return 'ingilizce';
    if (norm.includes('arapça') || norm.includes('arapca')) return 'arapca';
  }

  if (
    norm.includes("kur'an") ||
    norm.includes('kuran') ||
    norm.includes('hafızlık') ||
    norm.includes('hafizlik')
  ) return 'kuran_kursu';

  if (
    norm.includes('din kültürü') ||
    norm.includes('din kulturu') ||
    norm.includes('dkab') ||
    norm.includes('meslek ders') ||
    norm.includes('iho') ||
    norm.includes('ihl')
  ) return 'din_kulturu';

  if (
    norm.includes('fen bilimleri') ||
    norm.includes('fen ve teknoloji') ||
    norm.includes('fizik') ||
    norm.includes('kimya') ||
    norm.includes('biyoloji')
  ) return 'fen';

  if (
    norm.includes('sosyal bilgiler') ||
    norm.includes('inkılap') ||
    norm.includes('inkilap') ||
    norm.includes('tarih') ||
    norm.includes('coğrafya') ||
    norm.includes('cografya') ||
    norm.includes('felsefe')
  ) return 'sosyal';

  return null;
};

/**
 * Returns the built-in default access boolean for a specific branch/role row and project tab.
 */
const getDefaultAccessForBranchRow = (
  rowKey: BranchPermissionKey,
  project: ProjectKey,
  tab: string
): boolean => {
  const isTurkce = rowKey === 'turkce';
  const isIngilizce = rowKey === 'ingilizce';
  const isArapca = rowKey === 'arapca';
  const isMat = rowKey === 'matematik';
  const isRehber = rowKey === 'rehber';
  const isDestek = rowKey === 'destek_egitim';
  const isAdvisor = rowKey === 'sube_rehber';

  if (project === 'arif') {
    switch (tab) {
      case 'eval':
      case 'devcard':
      case 'behavior':
      case 'socialclubs':
      case 'sinav_analizi':
      case 'talebe_profili':
      case 'yasam_becerileri':
      case 'veri_giris':
      case 'okul_gelisim':
      case 'dijitaldefter':
        return true;
      case 'guidance':
        return isAdvisor || isRehber;
      case 'portfolio':
        return isAdvisor;
      default:
        return false;
    }
  }

  if (project === 'alim') {
    switch (tab) {
      case 'genelkultur':
      case 'homework':
      case 'dijitaldefter':
        return true;
      case 'kelimelik':
        return isTurkce || isIngilizce || isArapca;
      case 'mit':
        return isMat;
      case 'makale':
        return isTurkce;
      case 'hizliokuma':
        return isTurkce || isAdvisor;
      case 'bep':
        return isAdvisor || isDestek;
      default:
        return false;
    }
  }

  if (project === 'pusula') {
    switch (tab) {
      case 'dashboard':
      case 'resources':
      case 'exams':
        return true;
      case 'plan':
      case 'notes':
        return isAdvisor;
      default:
        return false;
    }
  }

  if (project === 'rahle') {
    return true;
  }

  if (project === 'veli') {
    return tab === 'yasam_becerileri';
  }

  return false;
};

/**
 * Generates a full default matrix reflecting the built-in accessControl rules for all branches & modules.
 */
export const createDefaultBranchPermissionMatrix = (): Record<string, Record<string, boolean>> => {
  const matrix: Record<string, Record<string, boolean>> = {};
  BRANCH_PERMISSION_ROWS.forEach((row) => {
    const rowMap: Record<string, boolean> = {};
    PERMISSION_MODULE_COLUMNS.forEach((col) => {
      rowMap[col.permKey] = getDefaultAccessForBranchRow(row.key, col.project, col.tab);
    });
    matrix[row.key] = rowMap;
  });
  return matrix;
};

export const createEmptyBranchPermissionsConfig = (): BranchPermissionsConfig => ({
  enabled: false,
  matrix: createDefaultBranchPermissionMatrix(),
  userExtras: {},
});

/**
 * Checks whether the given user has an explicit per-teacher extra permission grant for `permKey`.
 */
export const hasUserExtraPermission = (
  ctx: Pick<UserAccessContext, 'userId' | 'username' | 'userName' | 'branchPermissions'>,
  permKey: string
): boolean => {
  const extras = ctx.branchPermissions?.userExtras;
  if (!extras || typeof extras !== 'object') return false;

  const candidateKeys = [
    ctx.userId,
    ctx.username,
    ctx.userName,
    normalizeTrText(ctx.username),
    normalizeTrText(ctx.userName),
  ].filter((k): k is string => typeof k === 'string' && k.trim().length > 0);

  if (candidateKeys.length === 0) return false;

  const lowerCandidates = new Set(candidateKeys.map((k) => normalizeTrText(k)));
  for (const [storedKey, perms] of Object.entries(extras)) {
    if (!Array.isArray(perms) || perms.length === 0) continue;
    if (candidateKeys.includes(storedKey) || lowerCandidates.has(normalizeTrText(storedKey))) {
      if (perms.includes(permKey)) return true;
    }
  }
  return false;
};

/**
 * Computes full role, branch, and class-advisor access context for the active user.
 */
export const buildUserAccessContext = (
  currentUser: any,
  classAdvisors: Record<string, string> | null | undefined,
  classes: Record<string, string[]> | null | undefined,
  isSpecialEducationSchool = false,
  branchPermissions: BranchPermissionsConfig | null = null
): UserAccessContext => {
  const isStudent = isStudentRole(currentUser?.role);
  const isAdmin = !isStudent && isAdminRole(currentUser?.role);
  const isTeacher = !isStudent && !isAdmin;

  const branchRaw = String(currentUser?.branch || '').trim();
  const branchNormalized = normalizeTrText(branchRaw);

  const isTurkishTeacher =
    branchNormalized.includes('türkçe') ||
    branchNormalized.includes('turkce') ||
    branchNormalized.includes('türk dili ve edebiyatı') ||
    branchNormalized.includes('turk dili ve edebiyati');

  const isEnglishTeacher =
    branchNormalized.includes('ingilizce') ||
    branchNormalized.includes('english');

  const isArabicTeacher =
    branchNormalized.includes('arapça') ||
    branchNormalized.includes('arapca');

  const isMathTeacher = branchNormalized.includes('matematik');

  const isGuidanceCounselor =
    branchNormalized.includes('rehberlik') ||
    branchNormalized.includes('psikolojik danışman') ||
    branchNormalized.includes('psikolojik danisman') ||
    branchNormalized === 'pdr' ||
    branchNormalized.includes(' pdr');

  const isSupportEducationTeacher =
    branchNormalized.includes('destek eğitim') ||
    branchNormalized.includes('destek egitim') ||
    branchNormalized.includes('özel eğitim') ||
    branchNormalized.includes('ozel egitim');

  const advisorClasses = isTeacher
    ? getAdvisorClassKeysForUser(currentUser, classAdvisors, classes)
    : [];

  const advisorClassLabels = Array.from(
    new Set(advisorClasses.map(cleanClassLabel).filter(Boolean))
  );

  return {
    isStudent,
    isAdmin,
    isTeacher,
    isClassAdvisor: advisorClasses.length > 0,
    advisorClasses,
    advisorClassLabels,
    branchRaw,
    branchNormalized,
    isTurkishTeacher,
    isEnglishTeacher,
    isArabicTeacher,
    isMathTeacher,
    isGuidanceCounselor,
    isSupportEducationTeacher,
    isSpecialEducationSchool,
    userId: currentUser?.id ? String(currentUser.id) : undefined,
    username: currentUser?.username ? String(currentUser.username) : undefined,
    userName: currentUser?.name ? String(currentUser.name) : undefined,
    branchPermissions: branchPermissions || null,
  };
};

/**
 * Checks whether a non-student staff user can access a specific tab within a project.
 * First checks per-teacher extra grants and school-customized branch permissions (when configured),
 * otherwise falls back transparently to the built-in default branch matrix.
 * Students are intentionally unaffected (always returns true for students so existing student logic runs unchanged).
 */
export const canStaffAccessTab = (
  project: ProjectKey | null,
  tab: string,
  ctx: UserAccessContext,
  options?: { isKuranKursuAdmin?: boolean; branchPermissions?: BranchPermissionsConfig | null }
): boolean => {
  if (!project || !tab) return false;
  if (ctx.isStudent) return true;

  // Common utility tabs
  if (tab === 'profile' || tab === 'support') return true;
  if (tab === 'admin') {
    if (project === 'pusula' && options?.isKuranKursuAdmin) return false;
    return ctx.isAdmin;
  }

  // School Admin has full access to all modules
  if (ctx.isAdmin) return true;

  const effectivePerms = options?.branchPermissions ?? ctx.branchPermissions ?? null;
  const permKey = makePermissionKey(project, tab);
  const candidatePermKeys =
    project === 'veli' && tab === 'yasam_becerileri'
      ? [permKey, 'arif:yasam_becerileri']
      : [permKey];

  // 1. Per-teacher extra grant (independent of branch or advisor status)
  if (effectivePerms?.enabled !== false && effectivePerms?.userExtras) {
    const checkCtx = effectivePerms === ctx.branchPermissions ? ctx : { ...ctx, branchPermissions: effectivePerms };
    if (candidatePermKeys.some((pk) => hasUserExtraPermission(checkCtx, pk))) {
      return true;
    }
  }

  // 2. School-customized branch permission matrix (when enabled and defined)
  if (effectivePerms?.enabled !== false && effectivePerms?.matrix && typeof effectivePerms.matrix === 'object') {
    const matchedRows: BranchPermissionKey[] = [];
    const primaryBranchKey = resolveUserBranchKey(ctx);
    if (primaryBranchKey) matchedRows.push(primaryBranchKey);
    if (ctx.isClassAdvisor && !matchedRows.includes('sube_rehber')) {
      matchedRows.push('sube_rehber');
    }

    if (matchedRows.length > 0) {
      let hasExplicitEntry = false;
      let grantedByAnyRow = false;
      for (const rowKey of matchedRows) {
        const rowMap = effectivePerms.matrix[rowKey];
        if (!rowMap) continue;
        const matchedVal = candidatePermKeys
          .map((pk) => rowMap[pk])
          .find((v) => typeof v === 'boolean');
        if (typeof matchedVal === 'boolean') {
          hasExplicitEntry = true;
          if (matchedVal) {
            grantedByAnyRow = true;
            break;
          }
        }
      }
      if (hasExplicitEntry) {
        // Special education restriction still applies for default ALİM unless overridden by row matrix
        return grantedByAnyRow;
      }
    }
  }

  // 3. Built-in default branch matrix fallback
  if (project === 'arif') {
    switch (tab) {
      case 'eval':
      case 'devcard':
      case 'behavior':
      case 'socialclubs':
      case 'sinav_analizi':
      case 'talebe_profili':
      case 'yasam_becerileri':
      case 'veri_giris':
      case 'okul_gelisim':
      case 'dijitaldefter':
        return true;
      case 'guidance':
        return ctx.isClassAdvisor || ctx.isGuidanceCounselor;
      case 'portfolio':
        return ctx.isClassAdvisor;
      default:
        return false;
    }
  }

  if (project === 'alim') {
    if (ctx.isSpecialEducationSchool) {
      return tab === 'bep' || tab === 'profile' || tab === 'support';
    }
    switch (tab) {
      case 'genelkultur':
      case 'homework':
      case 'dijitaldefter':
        return true;
      case 'kelimelik':
        return ctx.isTurkishTeacher || ctx.isEnglishTeacher || ctx.isArabicTeacher;
      case 'mit':
        return ctx.isMathTeacher;
      case 'makale':
        return ctx.isTurkishTeacher;
      case 'hizliokuma':
        return ctx.isTurkishTeacher || ctx.isClassAdvisor;
      case 'bep':
        return ctx.isClassAdvisor || ctx.isSupportEducationTeacher;
      case 'teacherperf':
        return false; // Admin-only
      default:
        return false;
    }
  }

  if (project === 'pusula') {
    switch (tab) {
      case 'dashboard':
      case 'resources':
      case 'exams':
        return true;
      case 'plan':
      case 'notes':
        return ctx.isClassAdvisor;
      default:
        return false;
    }
  }

  if (project === 'rahle') {
    return true;
  }

  if (project === 'veli') {
    return tab === 'yasam_becerileri';
  }

  return false;
};

/**
 * Returns the first authorized tab for a staff user in a given project.
 */
export const getFirstAllowedStaffTab = (
  project: ProjectKey | null,
  ctx: UserAccessContext,
  options?: { branchPermissions?: BranchPermissionsConfig | null }
): string => {
  if (!project) return 'eval';
  if (project === 'arif') {
    const order = ['eval', 'okul_gelisim', 'veri_giris', 'talebe_profili', 'yasam_becerileri', 'devcard', 'behavior', 'guidance', 'socialclubs', 'sinav_analizi', 'portfolio', 'dijitaldefter', 'profile'];
    return order.find((t) => canStaffAccessTab('arif', t, ctx, options)) || 'profile';
  }
  if (project === 'alim') {
    if (ctx.isSpecialEducationSchool && !options?.branchPermissions?.enabled && !ctx.branchPermissions?.enabled) {
      return 'bep';
    }
    const order = ['kelimelik', 'mit', 'genelkultur', 'homework', 'makale', 'hizliokuma', 'bep', 'dijitaldefter', 'teacherperf', 'profile'];
    return order.find((t) => canStaffAccessTab('alim', t, ctx, options)) || (ctx.isSpecialEducationSchool ? 'bep' : 'profile');
  }
  if (project === 'pusula') {
    const order = ['dashboard', 'resources', 'exams', 'plan', 'notes', 'profile'];
    return order.find((t) => canStaffAccessTab('pusula', t, ctx, options)) || 'profile';
  }
  if (project === 'rahle') {
    const order = ['dashboard', 'monthly', 'prep', 'deneme', 'history', 'hafiztakip', 'ligler', 'suredua', 'hadis', 'diniquiz', 'arapca', 'rahle_admin', 'profile'];
    return order.find((t) => canStaffAccessTab('rahle', t, ctx, options)) || 'profile';
  }
  if (project === 'veli') {
    const order = ['yasam_becerileri', 'support', 'profile'];
    return order.find((t) => canStaffAccessTab('veli', t, ctx, options)) || 'profile';
  }
  return 'eval';
};

/**
 * Returns whether a given class belongs to the teacher's restricted advisor scope.
 */
export const isClassInAdvisorScope = (
  className: string | null | undefined,
  advisorClasses: string[]
): boolean => {
  if (!className || advisorClasses.length === 0) return false;
  const target = normalizeClassKey(className);
  return advisorClasses.some((c) => normalizeClassKey(c) === target);
};

/**
 * Filters a `classes` map (`Record<string, string[]>`) down to only the specified advisor classes.
 */
export const filterClassesMapToAdvisorScope = (
  classes: Record<string, string[]> | null | undefined,
  advisorClasses: string[]
): Record<string, string[]> => {
  const result: Record<string, string[]> = {};
  if (!classes || advisorClasses.length === 0) return result;
  Object.entries(classes).forEach(([clsKey, students]) => {
    if (isClassInAdvisorScope(clsKey, advisorClasses)) {
      result[clsKey] = students;
    }
  });
  return result;
};
