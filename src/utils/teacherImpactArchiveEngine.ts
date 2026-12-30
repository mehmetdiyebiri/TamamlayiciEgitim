export type AlimModuleId =
    | 'homework'
    | 'kelimelik'
    | 'genel_kultur'
    | 'makale'
    | 'mit'
    | 'hizli_okuma';

export type ImpactLevel = 'high' | 'medium' | 'needs_improvement' | 'pending';

export interface StudyImpactInput {
    expectedStudentCount: number;
    completedStudentCount: number;
    /** Average success score in 0..100 (or null if no scored submissions yet) */
    avgSuccessRate: number | null;
    /** Number of questions / words / learning outcomes where students struggled */
    struggledItemCount: number;
    /** Total questions / words / outcomes evaluated (optional, used for ratio context) */
    totalItemCount?: number;
}

export interface StudyImpactMetrics {
    expectedStudentCount: number;
    completedStudentCount: number;
    participationRate: number; // 0..100
    avgSuccessRate: number | null; // 0..100 or null when pending
    struggledItemCount: number;
    totalItemCount: number;
    impactScore: number | null; // 0..100 or null when pending
    impactLevel: ImpactLevel;
}

export interface ImpactBadgeMeta {
    level: ImpactLevel;
    label: string;
    shortLabel: string;
    badgeClass: string;
    dotClass: string;
}

export interface TeacherEfficiencyNote {
    key: string; // `${module}:${itemId}`
    module: AlimModuleId;
    itemId: string;
    note: string;
    updatedAt: string;
    updatedBy: string;
}

export interface TeacherArchiveItem {
    /** Unique archive entry ID, e.g. `${module}:${sourceId}` */
    id: string;
    sourceId: string;
    module: AlimModuleId;
    /** Subject / module display label, e.g. 'Ödevler', 'Kelimelik', 'Genel Kültür', 'Makale & Sözel Mantık', 'M.İ.T Matematik', 'Hızlı Okuma' */
    subject: string;
    /** Grade level ('5' | '6' | '7' | '8' | 'Tümü') */
    gradeLevel: string;
    /** Academic / calendar year string, e.g. '2026' or '2025-2026' */
    year: string;
    title: string;
    subtitle?: string;
    targetClasses: string[];
    targetType?: 'class' | 'student' | 'all';
    targetStudent?: string;
    dueDate?: string;
    itemCount: number;
    itemCountLabel: string;
    createdAt: string;
    createdBy: string;
    teacherKey: string;
    pinned?: boolean;
    impact: StudyImpactMetrics;
    personalNote?: string;
    /** Serializable payload used for 1-click "Kopyala & Yeni Sınıfa Gönder" */
    clonePayload: Record<string, any>;
}

export interface TeacherArchiveFilters {
    subject?: string; // 'Tümü' or specific subject
    module?: AlimModuleId | 'all';
    gradeLevel?: string; // 'Tümü' | '5' | '6' | '7' | '8'
    impactLevel?: ImpactLevel | 'all';
    year?: string; // 'Tümü' or specific year
    searchQuery?: string;
    pinnedOnly?: boolean;
}

export const ALIM_MODULE_LABELS: Record<AlimModuleId, string> = {
    homework: 'Ödevler',
    kelimelik: 'Kelimelik',
    genel_kultur: 'Genel Kültür',
    makale: 'Makale & Sözel Mantık',
    mit: 'M.İ.T Matematik',
    hizli_okuma: 'Hızlı Okuma',
};

export function clampPercent(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Normalizes a teacher identifier (username or full name) into a stable,
 * ASCII-safe key so archive records remain scoped to the logged-in teacher.
 */
export function normalizeTeacherKey(raw?: string | null): string {
    const str = String(raw || '').trim().toLocaleLowerCase('tr-TR');
    if (!str) return 'anonymous_teacher';
    return str
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ı/g, 'i')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'anonymous_teacher';
}

export function resolveTeacherKeyFromUser(user?: any): string {
    if (!user) return 'anonymous_teacher';
    return normalizeTeacherKey(user.username || user.id || user.email || user.name);
}

export function resolveTeacherDisplayName(user?: any): string {
    if (!user) return 'Öğretmen';
    return String(user.name || user.username || 'Öğretmen').trim();
}

export function isItemOwnedByTeacher(
    createdBy: string | undefined | null,
    currentUser: any
): boolean {
    if (!currentUser) return false;
    const ownerNorm = normalizeTeacherKey(createdBy);
    if (!createdBy || ownerNorm === 'anonymous_teacher') {
        // Legacy records without createdBy are visible to admins
        return currentUser.role === 'admin' || currentUser.role === 'superadmin';
    }
    const candidates = [
        currentUser.username,
        currentUser.name,
        currentUser.id,
        currentUser.email,
    ]
        .filter(Boolean)
        .map((c) => normalizeTeacherKey(c));

    if (candidates.includes(ownerNorm)) return true;
    // Allow partial name match when full name vs short username is stored
    const rawOwner = String(createdBy).trim().toLocaleLowerCase('tr-TR');
    const rawName = String(currentUser.name || '').trim().toLocaleLowerCase('tr-TR');
    if (rawName && rawOwner && (rawOwner === rawName || rawOwner.includes(rawName) || rawName.includes(rawOwner))) {
        return true;
    }
    return false;
}

/**
 * Computes the automatic Etki Derecesi (Impact Score) & badge classification
 * from real student participation, average success, and struggled-item count.
 */
export function computeStudyImpactMetrics(input: StudyImpactInput): StudyImpactMetrics {
    const expected = Math.max(0, Math.round(input.expectedStudentCount || 0));
    const completed = Math.max(0, Math.round(input.completedStudentCount || 0));
    const totalItems = Math.max(0, Math.round(input.totalItemCount || 0));
    const struggled = Math.max(0, Math.round(input.struggledItemCount || 0));

    const participationRate =
        expected > 0
            ? clampPercent((completed / expected) * 100)
            : completed > 0
            ? 100
            : 0;

    if (completed === 0 || input.avgSuccessRate === null || !Number.isFinite(input.avgSuccessRate)) {
        return {
            expectedStudentCount: expected,
            completedStudentCount: completed,
            participationRate,
            avgSuccessRate: null,
            struggledItemCount: struggled,
            totalItemCount: totalItems,
            impactScore: null,
            impactLevel: 'pending',
        };
    }

    const avgSuccessRate = clampPercent(input.avgSuccessRate);

    // Weighted composite: 40% participation + 60% average success,
    // minus a modest penalty if >= 35% of questions/outcomes caused wide struggle.
    let rawScore = participationRate * 0.4 + avgSuccessRate * 0.6;
    if (totalItems > 0 && struggled > 0) {
        const struggleRatio = Math.min(1, struggled / totalItems);
        if (struggleRatio >= 0.35) {
            rawScore -= Math.round(struggleRatio * 12);
        }
    } else if (struggled >= 3) {
        rawScore -= Math.min(10, struggled * 2);
    }

    const impactScore = clampPercent(rawScore);

    let impactLevel: ImpactLevel;
    if (impactScore >= 75 && avgSuccessRate >= 65 && participationRate >= 50) {
        impactLevel = 'high';
    } else if (impactScore >= 50) {
        impactLevel = 'medium';
    } else {
        impactLevel = 'needs_improvement';
    }

    return {
        expectedStudentCount: expected,
        completedStudentCount: completed,
        participationRate,
        avgSuccessRate,
        struggledItemCount: struggled,
        totalItemCount: totalItems,
        impactScore,
        impactLevel,
    };
}

export function getImpactBadgeMeta(level: ImpactLevel): ImpactBadgeMeta {
    switch (level) {
        case 'high':
            return {
                level: 'high',
                label: 'Yüksek Etki',
                shortLabel: 'Yüksek',
                badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                dotClass: 'bg-emerald-500',
            };
        case 'medium':
            return {
                level: 'medium',
                label: 'Orta Etki',
                shortLabel: 'Orta',
                badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
                dotClass: 'bg-amber-500',
            };
        case 'needs_improvement':
            return {
                level: 'needs_improvement',
                label: 'Geliştirilmeli',
                shortLabel: 'Geliştirilmeli',
                badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
                dotClass: 'bg-rose-500',
            };
        default:
            return {
                level: 'pending',
                label: 'Veri Bekleniyor',
                shortLabel: 'Bekliyor',
                badgeClass: 'bg-slate-50 text-slate-600 border-slate-200',
                dotClass: 'bg-slate-400',
            };
    }
}

export function extractGradeLevelFromClasses(classes?: string[], fallbackGrade?: number | string): string {
    if (fallbackGrade !== undefined && fallbackGrade !== null && String(fallbackGrade).trim()) {
        const m = String(fallbackGrade).match(/[5-8]/);
        if (m) return m[0];
    }
    if (Array.isArray(classes) && classes.length > 0) {
        const grades = new Set<string>();
        classes.forEach((cls) => {
            const m = String(cls || '').match(/[5-8]/);
            if (m) grades.add(m[0]);
        });
        if (grades.size === 1) return Array.from(grades)[0];
        if (grades.size > 1) return Array.from(grades).sort().join('-');
    }
    return 'Tümü';
}

export function extractYearFromDate(isoOrDate?: string | null, fallbackAcademicYear?: string): string {
    if (fallbackAcademicYear && String(fallbackAcademicYear).trim()) {
        return String(fallbackAcademicYear).trim();
    }
    if (isoOrDate) {
        const m = String(isoOrDate).match(/\b(20\d{2})\b/);
        if (m) return m[1];
        const parsed = new Date(isoOrDate);
        if (!Number.isNaN(parsed.getTime())) {
            return String(parsed.getFullYear());
        }
    }
    return String(new Date().getFullYear());
}

/**
 * Counts how many individual questions/words/outcomes had a high error rate (>= 40%)
 * across student submissions. Falls back to counting low-scoring submissions when
 * item-level breakdown is unavailable.
 */
export function countStruggledItemsFromAnswerMaps(
    itemIds: string[],
    correctAnswers: Record<string, string>,
    studentAnswerMaps: Array<Record<string, any>>,
    errorThreshold: number = 0.4
): number {
    if (itemIds.length === 0 || studentAnswerMaps.length === 0) return 0;
    let struggled = 0;
    itemIds.forEach((itemId) => {
        let attempts = 0;
        let errors = 0;
        const expected = String(correctAnswers[itemId] ?? '').trim().toLocaleLowerCase('tr-TR');
        studentAnswerMaps.forEach((ansMap) => {
            if (!ansMap || typeof ansMap !== 'object') return;
            const raw = ansMap[itemId];
            if (raw === undefined || raw === null || raw === '') return;
            attempts += 1;
            const actual = String(raw).trim().toLocaleLowerCase('tr-TR');
            if (expected && actual !== expected) {
                errors += 1;
            }
        });
        if (attempts > 0 && errors / attempts >= errorThreshold) {
            struggled += 1;
        }
    });
    return struggled;
}

export function filterTeacherArchiveItems(
    items: TeacherArchiveItem[],
    filters: TeacherArchiveFilters
): TeacherArchiveItem[] {
    const query = String(filters.searchQuery || '').trim().toLocaleLowerCase('tr-TR');
    return items.filter((item) => {
        if (filters.module && filters.module !== 'all' && item.module !== filters.module) {
            return false;
        }
        if (filters.subject && filters.subject !== 'Tümü' && item.subject !== filters.subject) {
            return false;
        }
        if (filters.gradeLevel && filters.gradeLevel !== 'Tümü') {
            const gradeStr = String(item.gradeLevel || '');
            if (gradeStr !== filters.gradeLevel && !gradeStr.split('-').includes(filters.gradeLevel)) {
                return false;
            }
        }
        if (filters.impactLevel && filters.impactLevel !== 'all') {
            if (item.impact.impactLevel !== filters.impactLevel) {
                return false;
            }
        }
        if (filters.year && filters.year !== 'Tümü' && item.year !== filters.year) {
            return false;
        }
        if (filters.pinnedOnly && !item.pinned) {
            return false;
        }
        if (query) {
            const haystack = [
                item.title,
                item.subtitle,
                item.subject,
                item.personalNote,
                ...(item.targetClasses || []),
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('tr-TR');
            if (!haystack.includes(query)) return false;
        }
        return true;
    });
}

export function makeNoteKey(module: AlimModuleId, itemId: string): string {
    return `${module}:${itemId}`;
}
