import {
  EdebiyatBadgeId,
  EdebiyatCreativeGenre,
  EdebiyatDifficulty,
  EdebiyatGenre,
  EdebiyatGrade,
  EdebiyatTradition,
  EdebiyatWork,
} from '../../types/edebiyat';

export const EDEBIYAT_GRADES: EdebiyatGrade[] = [5, 6, 7, 8];
export const TOTAL_EDEBIYAT_WORKS_COUNT = 72;

const gradeWorksCache = new Map<EdebiyatGrade, EdebiyatWork[]>();
const gradeWorksPromiseCache = new Map<EdebiyatGrade, Promise<EdebiyatWork[]>>();

export async function loadEdebiyatWorksByGrade(grade: EdebiyatGrade): Promise<EdebiyatWork[]> {
  const cached = gradeWorksCache.get(grade);
  if (cached) return cached;

  const existingPromise = gradeWorksPromiseCache.get(grade);
  if (existingPromise) return existingPromise;

  const loader = (async () => {
    let works: EdebiyatWork[] = [];
    if (grade === 5) {
      works = (await import('./grade5Works')).GRADE_5_WORKS;
    } else if (grade === 6) {
      works = (await import('./grade6Works')).GRADE_6_WORKS;
    } else if (grade === 7) {
      works = (await import('./grade7Works')).GRADE_7_WORKS;
    } else {
      works = (await import('./grade8Works')).GRADE_8_WORKS;
    }
    gradeWorksCache.set(grade, works);
    return works;
  })();

  gradeWorksPromiseCache.set(grade, loader);
  return loader;
}

export async function loadAllEdebiyatWorks(): Promise<EdebiyatWork[]> {
  const chunks = await Promise.all(EDEBIYAT_GRADES.map((g) => loadEdebiyatWorksByGrade(g)));
  return chunks.flat();
}

export const EDEBIYAT_GENRE_META: Record<
  EdebiyatGenre,
  {
    label: string;
    shortLabel: string;
    lengthGuide: string;
    badgeClass: string;
  }
> = {
  siir: {
    label: 'Şiir',
    shortLabel: 'Şiir',
    lengthGuide: 'Uzun şiirlerden en az 2, en fazla 4 kıtalık seçkin bölüm alınmalıdır.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  kitap_alintisi: {
    label: 'Kitap Alıntısı',
    shortLabel: 'Alıntı',
    lengthGuide: 'Anlam bütünlüğü olan 3 paragraflık seçkin bölüm eklenmelidir.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  retorik: {
    label: 'Retorik & Hitabe',
    shortLabel: 'Retorik',
    lengthGuide: 'Konuşma ve hitabelerden etkileyici 2 paragraflık bölüm alınmalıdır.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  vecize: {
    label: 'Vecize & Atasözü',
    shortLabel: 'Vecize',
    lengthGuide: 'Vecize, özdeyiş ve atasözleri kısaltılmadan tam metin alınmalıdır.',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
};

export const EDEBIYAT_TRADITION_META: Record<
  EdebiyatTradition,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  turk_islam: {
    label: 'Türk & İslam Edebiyatı',
    shortLabel: 'Türk-İslam',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  dunya: {
    label: 'Dünya Edebiyatı',
    shortLabel: 'Dünya',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
};

export const EDEBIYAT_DIFFICULTY_META: Record<
  EdebiyatDifficulty,
  { label: string; badgeClass: string }
> = {
  1: { label: 'Başlangıç', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  2: { label: 'Gelişim', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  3: { label: 'Derinlik', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const EDEBIYAT_CREATIVE_GENRE_META: Record<
  EdebiyatCreativeGenre,
  { label: string; placeholder: string }
> = {
  siir: {
    label: 'Şiir',
    placeholder: 'Kıtalar hâlinde, imgeleri ve ahengiyle özgün şiirini buraya yaz...',
  },
  deneme: {
    label: 'Deneme',
    placeholder: 'Eserlerden aldığın ilhamla samimi düşüncelerini ve yorumlarını paylaş...',
  },
  hitabe: {
    label: 'Hitabe / Konuşma',
    placeholder: 'Dinleyicilere seslenen etkili ve ikna edici hitabeni buraya yaz...',
  },
  hikaye: {
    label: 'Kısa Hikâye',
    placeholder: 'Karakterleri, mekânı ve mesajıyla özgün hikâyeni buraya kurgula...',
  },
};

export interface EdebiyatBadgeInfo {
  id: EdebiyatBadgeId;
  label: string;
  shortDesc: string;
  chipClass: string;
}

export const EDEBIYAT_BADGES: EdebiyatBadgeInfo[] = [
  {
    id: 'kelam_ustasi',
    label: 'Kelâm Ustası',
    shortDesc: 'Söz ve vecizeleri bağlamına uygun ustalıkla kullanır.',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'siir_hafizi',
    label: 'Şiir Hâfızı',
    shortDesc: 'Klasik şiirleri ezberler ve ahengiyle yorumlar.',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'ozgun_kalem',
    label: 'Özgün Kalem',
    shortDesc: 'Edebi eserlerden ilham alarak özgün metinler üretir.',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'hitabet_yildizi',
    label: 'Hitabet Yıldızı',
    shortDesc: 'Etkili, ikna edici ve zarif bir hitabet üslubu kurar.',
    chipClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'edebiyat_seckini',
    label: 'Edebiyat Seçkini',
    shortDesc: 'Sınıf Sergisinde örnek gösterilen nitelikli eser sahibi.',
    chipClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
];

export const EDEBIYAT_BADGE_MAP: Record<EdebiyatBadgeId, EdebiyatBadgeInfo> = EDEBIYAT_BADGES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<EdebiyatBadgeId, EdebiyatBadgeInfo>
);

export function computeRubricTotalScore(
  anlamScore: number,
  uslupScore: number,
  ozgunlukScore: number
): number {
  const clamp = (v: number) => Math.max(1, Math.min(5, Math.round(Number(v) || 1)));
  const sum = clamp(anlamScore) + clamp(uslupScore) + clamp(ozgunlukScore);
  return Math.round((sum / 15) * 100);
}

export function extractGradeFromClassLabel(classLabel?: string): EdebiyatGrade {
  const raw = String(classLabel || '');
  const match = raw.match(/\b([5-8])\b/) || raw.match(/([5-8])/);
  if (match) {
    const parsed = Number(match[1]);
    if (parsed === 5 || parsed === 6 || parsed === 7 || parsed === 8) {
      return parsed;
    }
  }
  return 5;
}
