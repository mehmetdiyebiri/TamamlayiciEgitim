export type MitMathMode =
    | 'mind_maps'
    | 'digits'
    | 'multiplication_table'
    | 'exponents'
    | 'grade_special'
    | 'percentages'
    | 'square_roots';

export type PercentageSubCategory = 'pct_of_number' | 'pct_discount_raise' | 'pct_conversion';
export type SquareRootSubCategory = 'sqrt_perfect' | 'sqrt_approx' | 'sqrt_ab' | 'sqrt_ops';

export interface DecimalAlignmentGuide {
    operator: '+' | '−';
    topRaw: string;
    bottomRaw: string;
    topAligned: string;
    bottomAligned: string;
    paddedTopIndices: number[];
    paddedBottomIndices: number[];
    commaIndex: number;
}

export interface MitPracticeQuestion {
    q: string;
    ans: string;
    acceptedAnswers?: string[];
    answerFormat?: 'number' | 'fraction' | 'decimal' | 'percent' | 'radical' | 'range';
    op: '+' | '-' | '*' | '/' | 'frac' | 'root' | 'pow';
    opType: string;
    digitsA: number;
    digitsB: number;
    tip?: string;
    stepHints?: string[];
    inputHint?: string;
    decimalAlignment?: DecimalAlignmentGuide;
    percentVisual?: { percent: number; label: string };
}

export const PERCENTAGE_SUB_CATEGORIES: { id: PercentageSubCategory; label: string; shortDesc: string }[] = [
    {
        id: 'pct_of_number',
        label: 'Çokluğun Yüzdesini Bulma',
        shortDesc: 'Bir sayının %10, %15, %25, %50 gibi yüzdelerini zihinden ve adım adım hesapla.'
    },
    {
        id: 'pct_discount_raise',
        label: 'İndirim & Zam Problemleri',
        shortDesc: 'Günlük hayattan indirimli ve zamlı fiyat hesaplarını hızlıca çöz.'
    },
    {
        id: 'pct_conversion',
        label: 'Yüzde – Kesir – Ondalık Dönüşümü',
        shortDesc: 'Kesir, ondalık gösterim ve yüzde arasında pratik dönüşüm yap.'
    }
];

export const SQUARE_ROOT_SUB_CATEGORIES: { id: SquareRootSubCategory; label: string; shortDesc: string }[] = [
    {
        id: 'sqrt_perfect',
        label: 'Tam Kare Sayılar (√4 – √400)',
        shortDesc: 'Tam kare doğal sayıların karekök değerlerini refleks hızında bul.'
    },
    {
        id: 'sqrt_approx',
        label: 'Yaklaşık Değer Tahmini',
        shortDesc: 'Tam kare olmayan kareköklü sayıların en yakın olduğu tam sayıyı ve aralığını bul.'
    },
    {
        id: 'sqrt_ab',
        label: 'a√b Gösterimi',
        shortDesc: 'Karekök içindeki tam kare çarpanı kök dışına çıkararak a√b biçiminde yaz.'
    },
    {
        id: 'sqrt_ops',
        label: 'Kareköklü Temel İşlemler',
        shortDesc: 'Kareköklü sayılarda toplama, çıkarma, çarpma ve bölme kurallarını uygula.'
    }
];

function pickRandom<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Builds visual vertical decimal alignment metadata showing aligned commas
 * and highlighting trailing zeros (or added ",00") appended to missing decimal places.
 */
export function buildDecimalAlignmentGuide(
    topRaw: string,
    bottomRaw: string,
    operator: '+' | '−'
): DecimalAlignmentGuide {
    const splitDec = (s: string) => {
        const clean = s.trim().replace('.', ',');
        const idx = clean.indexOf(',');
        if (idx === -1) return { intPart: clean, fracPart: '', hadComma: false };
        return { intPart: clean.slice(0, idx), fracPart: clean.slice(idx + 1), hadComma: true };
    };

    const a = splitDec(topRaw);
    const b = splitDec(bottomRaw);

    const maxInt = Math.max(a.intPart.length, b.intPart.length);
    const maxFrac = Math.max(a.fracPart.length, b.fracPart.length, 1);

    const padOne = (part: { intPart: string; fracPart: string; hadComma: boolean }) => {
        const leadSpaces = ' '.repeat(maxInt - part.intPart.length);
        const missingFrac = maxFrac - part.fracPart.length;
        const paddedFrac = part.fracPart + '0'.repeat(missingFrac);
        const aligned = `${leadSpaces}${part.intPart},${paddedFrac}`;
        const paddedIndices: number[] = [];
        const commaPos = maxInt;

        if (!part.hadComma && maxFrac > 0) {
            paddedIndices.push(commaPos);
        }
        for (let i = 0; i < missingFrac; i++) {
            paddedIndices.push(commaPos + 1 + part.fracPart.length + i);
        }
        return { aligned, paddedIndices };
    };

    const top = padOne(a);
    const bottom = padOne(b);

    return {
        operator,
        topRaw: topRaw.replace('.', ','),
        bottomRaw: bottomRaw.replace('.', ','),
        topAligned: top.aligned,
        bottomAligned: bottom.aligned,
        paddedTopIndices: top.paddedIndices,
        paddedBottomIndices: bottom.paddedIndices,
        commaIndex: maxInt
    };
}

/**
 * Parses a numeric/fraction/mixed-number string into a floating-point value for equivalence checks.
 * Supports: "5/4", "1 1/4", "1,25", "1.25", "-3/2", "4"
 */
export function parseRationalValue(raw: string): number | null {
    const cleaned = raw
        .trim()
        .replace(/,/g, '.')
        .replace(/−/g, '-')
        .replace(/\s+/g, ' ');
    if (!cleaned) return null;

    // Mixed number: e.g. "1 1/4" or "-2 3/5"
    const mixedMatch = cleaned.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixedMatch) {
        const whole = Number(mixedMatch[1]);
        const num = Number(mixedMatch[2]);
        const den = Number(mixedMatch[3]);
        if (den === 0) return null;
        const sign = whole < 0 || cleaned.startsWith('-') ? -1 : 1;
        return sign * (Math.abs(whole) + num / den);
    }

    // Simple fraction: e.g. "5/4" or "-3/8"
    const fracMatch = cleaned.match(/^([+-]?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (fracMatch) {
        const num = Number(fracMatch[1]);
        const den = Number(fracMatch[2]);
        if (den === 0 || Number.isNaN(num) || Number.isNaN(den)) return null;
        return num / den;
    }

    // Plain decimal / integer
    if (/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) {
        const val = Number(cleaned);
        return Number.isNaN(val) ? null : val;
    }

    return null;
}

/**
 * Normalizes a radical answer such as "2√3", "2kök3", "2v3", "1√3", "√3", "2*√3"
 * into canonical form "{coeff}√{radicand}" or plain number if radicand is 1.
 */
export function normalizeRadicalAnswer(raw: string): string {
    let s = raw
        .trim()
        .toLowerCase()
        .replace(/−/g, '-')
        .replace(/kök|kok|sqrt|v/g, '√')
        .replace(/[*\s()]/g, '');

    if (!s.includes('√')) return s.replace(',', '.');

    const match = s.match(/^([+-]?\d*)√(\d+)$/);
    if (!match) return s;

    const coeffStr = match[1];
    const coeff = coeffStr === '' || coeffStr === '+' ? 1 : coeffStr === '-' ? -1 : Number(coeffStr);
    const rad = Number(match[2]);
    if (Number.isNaN(coeff) || Number.isNaN(rad)) return s;

    if (rad === 1) return String(coeff);
    if (coeff === 1) return `√${rad}`;
    if (coeff === -1) return `-√${rad}`;
    return `${coeff}√${rad}`;
}

/**
 * Normalizes a range answer like "4-5", "4 ve 5", "4 ile 5", "4, 5", "4 5" into "4-5".
 */
export function normalizeRangeAnswer(raw: string): string {
    const nums = raw.match(/\d+/g);
    if (!nums || nums.length !== 2) return raw.trim().replace(/\s+/g, '');
    const a = Number(nums[0]);
    const b = Number(nums[1]);
    return `${Math.min(a, b)}-${Math.max(a, b)}`;
}

/**
 * Universal flexible grader for all M.İ.T practice questions (fractions, mixed numbers,
 * decimals, percentages, a√b radicals, approximate ranges, and integers).
 */
export function checkMitPracticeAnswer(
    userRaw: string,
    question: Pick<MitPracticeQuestion, 'ans' | 'acceptedAnswers' | 'answerFormat'>
): boolean {
    const trimmed = userRaw.trim();
    if (!trimmed) return false;

    const targets = [question.ans, ...(question.acceptedAnswers || [])];
    const fmt = question.answerFormat;

    if (fmt === 'range') {
        const uNorm = normalizeRangeAnswer(trimmed);
        return targets.some((t) => normalizeRangeAnswer(t) === uNorm);
    }

    if (fmt === 'radical') {
        const uRad = normalizeRadicalAnswer(trimmed);
        if (targets.some((t) => normalizeRadicalAnswer(t) === uRad)) return true;
    }

    if (fmt === 'percent') {
        const stripPct = (s: string) => s.trim().replace(/%/g, '').replace(/\s+/g, '');
        const uVal = parseRationalValue(stripPct(trimmed));
        if (uVal !== null) {
            return targets.some((t) => {
                const tVal = parseRationalValue(stripPct(t));
                return tVal !== null && Math.abs(uVal - tVal) < 1e-6;
            });
        }
    }

    if (fmt === 'fraction' || fmt === 'decimal' || fmt === 'number' || !fmt) {
        const stripPctIfNeeded = (s: string) => s.trim().replace(/^%/, '').replace(/%$/, '');
        const uVal = parseRationalValue(stripPctIfNeeded(trimmed));
        if (uVal !== null) {
            const matchedNum = targets.some((t) => {
                const tVal = parseRationalValue(stripPctIfNeeded(t));
                return tVal !== null && Math.abs(uVal - tVal) < 1e-6;
            });
            if (matchedNum) return true;
        }
    }

    const basicNorm = (s: string) =>
        s.trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').replace(/−/g, '-').replace(/^\+/, '');
    const uBasic = basicNorm(trimmed);
    return targets.some((t) => basicNorm(t) === uBasic);
}

// ============================================================================
// 1. KESİRLERDE TOPLAMA VE ÇIKARMA (Madde 7)
// ============================================================================
interface FractionAddSubSeed {
    q: string;
    ans: string;
    acceptedAnswers?: string[];
    tip: string;
    stepHints: string[];
}

const FRACTION_ADD_SUB_POOL: FractionAddSubSeed[] = [
    {
        q: '1/2 + 1/4',
        ans: '3/4',
        tip: 'Payda eşitle: 2/4 + 1/4 = 3/4',
        stepHints: [
            '1. Adım (Payda Eşitleme): 2 ve 4’ün ortak katı 4’tür. 1/2 kesrini 2 ile genişlet → 2/4.',
            '2. Adım (Payları Topla): 2/4 + 1/4 = (2 + 1) / 4.',
            '3. Adım (Sonuç): 3/4 (en sade hâli).'
        ]
    },
    {
        q: '2/3 + 1/6',
        ans: '5/6',
        tip: 'Payda eşitle: 4/6 + 1/6 = 5/6',
        stepHints: [
            '1. Adım (Payda Eşitleme): 2/3 kesrini 2 ile genişlet → 4/6.',
            '2. Adım (Payları Topla): 4/6 + 1/6 = 5/6.',
            '3. Adım (Sonuç): 5/6.'
        ]
    },
    {
        q: '3/4 − 1/8',
        ans: '5/8',
        tip: 'Payda eşitle: 6/8 − 1/8 = 5/8',
        stepHints: [
            '1. Adım (Payda Eşitleme): 3/4 kesrini 2 ile genişlet → 6/8.',
            '2. Adım (Payları Çıkar): 6/8 − 1/8 = (6 − 1) / 8.',
            '3. Adım (Sonuç): 5/8.'
        ]
    },
    {
        q: '5/6 − 1/3',
        ans: '1/2',
        acceptedAnswers: ['3/6'],
        tip: '5/6 − 2/6 = 3/6 = 1/2',
        stepHints: [
            '1. Adım (Payda Eşitleme): 1/3 kesrini 2 ile genişlet → 2/6.',
            '2. Adım (Payları Çıkar): 5/6 − 2/6 = 3/6.',
            '3. Adım (Sadeleştir): 3/6 = 1/2 (her iki tarafı 3’e böl).'
        ]
    },
    {
        q: '2/5 + 3/10',
        ans: '7/10',
        tip: '4/10 + 3/10 = 7/10',
        stepHints: [
            '1. Adım (Payda Eşitleme): 2/5 kesrini 2 ile genişlet → 4/10.',
            '2. Adım (Payları Topla): 4/10 + 3/10 = 7/10.',
            '3. Adım (Sonuç): 7/10.'
        ]
    },
    {
        q: '1/3 + 1/4',
        ans: '7/12',
        tip: 'EKOK(3,4) = 12 ⇒ 4/12 + 3/12 = 7/12',
        stepHints: [
            '1. Adım (Payda Eşitleme): 3 ve 4’ün ortak katı 12’dir → 1/3 = 4/12, 1/4 = 3/12.',
            '2. Adım (Payları Topla): 4/12 + 3/12 = 7/12.',
            '3. Adım (Sonuç): 7/12.'
        ]
    },
    {
        q: '3/4 + 2/3',
        ans: '17/12',
        acceptedAnswers: ['1 5/12'],
        tip: '9/12 + 8/12 = 17/12 (veya 1 5/12)',
        stepHints: [
            '1. Adım (Payda Eşitleme): Ortak payda 12 → 3/4 = 9/12 ve 2/3 = 8/12.',
            '2. Adım (Payları Topla): 9/12 + 8/12 = 17/12.',
            '3. Adım (Tam Sayılı): 17/12 veya 1 5/12 olarak yazabilirsin.'
        ]
    },
    {
        q: '5/6 − 1/4',
        ans: '7/12',
        tip: '10/12 − 3/12 = 7/12',
        stepHints: [
            '1. Adım (Payda Eşitleme): EKOK(6,4) = 12 → 5/6 = 10/12 ve 1/4 = 3/12.',
            '2. Adım (Payları Çıkar): 10/12 − 3/12 = 7/12.',
            '3. Adım (Sonuç): 7/12.'
        ]
    },
    {
        q: '7/8 − 1/2',
        ans: '3/8',
        tip: '7/8 − 4/8 = 3/8',
        stepHints: [
            '1. Adım (Payda Eşitleme): 1/2 kesrini 4 ile genişlet → 4/8.',
            '2. Adım (Payları Çıkar): 7/8 − 4/8 = 3/8.',
            '3. Adım (Sonuç): 3/8.'
        ]
    },
    {
        q: '1 1/2 + 2 1/4',
        ans: '15/4',
        acceptedAnswers: ['3 3/4'],
        tip: 'Tamlar: 1+2=3, Kesirler: 2/4+1/4=3/4 ⇒ 3 3/4 (15/4)',
        stepHints: [
            '1. Adım (Tam Kısımları Topla): 1 + 2 = 3 tam.',
            '2. Adım (Kesirleri Eşitle): 1/2 + 1/4 = 2/4 + 1/4 = 3/4.',
            '3. Adım (Birleştir): 3 3/4 (veya bileşik kesirle 15/4).'
        ]
    },
    {
        q: '2 1/3 + 1 1/6',
        ans: '7/2',
        acceptedAnswers: ['3 1/2', '3 3/6', '21/6'],
        tip: 'Tamlar: 2+1=3, Kesirler: 2/6+1/6=3/6=1/2 ⇒ 3 1/2 (7/2)',
        stepHints: [
            '1. Adım (Tam Kısımlar): 2 + 1 = 3 tam.',
            '2. Adım (Payda Eşitle): 1/3 + 1/6 = 2/6 + 1/6 = 3/6 = 1/2.',
            '3. Adım (Birleştir): 3 1/2 veya 7/2.'
        ]
    },
    {
        q: '3 3/4 − 1 1/2',
        ans: '9/4',
        acceptedAnswers: ['2 1/4'],
        tip: 'Tamlar: 3−1=2, Kesirler: 3/4−2/4=1/4 ⇒ 2 1/4 (9/4)',
        stepHints: [
            '1. Adım (Payda Eşitle): 1 1/2 = 1 2/4.',
            '2. Adım (Tam ve Kesirleri Çıkar): (3 − 1) + (3/4 − 2/4) = 2 + 1/4.',
            '3. Adım (Sonuç): 2 1/4 veya 9/4.'
        ]
    },
    {
        q: '3 1/4 − 1 1/2',
        ans: '7/4',
        acceptedAnswers: ['1 3/4'],
        tip: 'Bileşiğe çevir: 13/4 − 6/4 = 7/4 (1 3/4)',
        stepHints: [
            '1. Adım (Bileşiğe Çevir / Bütün Boz): 3 1/4 = 13/4 ve 1 1/2 = 3/2 = 6/4.',
            '2. Adım (Payları Çıkar): 13/4 − 6/4 = 7/4.',
            '3. Adım (Sonuç): 7/4 veya 1 3/4.'
        ]
    },
    {
        q: '1 2/5 + 2 3/10',
        ans: '37/10',
        acceptedAnswers: ['3 7/10'],
        tip: 'Tamlar: 3, Kesirler: 4/10 + 3/10 = 7/10 ⇒ 3 7/10 (37/10)',
        stepHints: [
            '1. Adım (Tam Kısımlar): 1 + 2 = 3 tam.',
            '2. Adım (Payda Eşitle): 2/5 = 4/10 → 4/10 + 3/10 = 7/10.',
            '3. Adım (Sonuç): 3 7/10 veya 37/10.'
        ]
    },
    {
        q: '4 − 1 1/3',
        ans: '8/3',
        acceptedAnswers: ['2 2/3'],
        tip: '4 = 3 3/3 ⇒ 3 3/3 − 1 1/3 = 2 2/3 (8/3)',
        stepHints: [
            '1. Adım (Bütün Boz): 4 tam sayısını 3 3/3 olarak yaz.',
            '2. Adım (Çıkar): (3 − 1) + (3/3 − 1/3) = 2 2/3.',
            '3. Adım (Sonuç): 2 2/3 veya 8/3.'
        ]
    },
    {
        q: '2 1/2 − 3/4',
        ans: '7/4',
        acceptedAnswers: ['1 3/4'],
        tip: '2 1/2 = 5/2 = 10/4 ⇒ 10/4 − 3/4 = 7/4 (1 3/4)',
        stepHints: [
            '1. Adım (Bileşiğe Çevir): 2 1/2 = 5/2.',
            '2. Adım (Payda Eşitle): 5/2 = 10/4 → 10/4 − 3/4 = 7/4.',
            '3. Adım (Sonuç): 7/4 veya 1 3/4.'
        ]
    }
];

export function generateFractionAddSubQuestion(grade: 5 | 6 | 7 | 8 = 6): MitPracticeQuestion {
    const it = pickRandom(FRACTION_ADD_SUB_POOL);
    return {
        q: it.q,
        ans: it.ans,
        acceptedAnswers: it.acceptedAnswers,
        answerFormat: 'fraction',
        op: 'frac',
        opType: `${grade}. Sınıf Kesirlerde Toplama & Çıkarma`,
        digitsA: 2,
        digitsB: 2,
        tip: it.tip,
        stepHints: it.stepHints,
        inputHint: 'Kesir için / kullanabilirsin (örn: 3/4 veya 1 3/4)'
    };
}

// ============================================================================
// 2. ONDALIK İŞLEMLERDE TOPLAMA VE ÇIKARMA (Madde 8)
// ============================================================================
interface DecimalAddSubSeed {
    a: string;
    b: string;
    operator: '+' | '−';
    ans: string;
    tip: string;
    stepHints: string[];
}

const DECIMAL_ADD_SUB_POOL: DecimalAddSubSeed[] = [
    {
        a: '3,4',
        b: '1,25',
        operator: '+',
        ans: '4,65',
        tip: '3,40 + 1,25 = 4,65',
        stepHints: [
            '1. Adım (Virgül Hizala): Virgülleri alt alta getir.',
            '2. Adım (Eksik Basamağa 0 Ekle): 3,4 → 3,40 yap.',
            '3. Adım (Topla): 3,40 + 1,25 = 4,65.'
        ]
    },
    {
        a: '5',
        b: '1,35',
        operator: '−',
        ans: '3,65',
        tip: '5,00 − 1,35 = 3,65',
        stepHints: [
            '1. Adım (Gizli Virgülü Yaz): Doğal sayı 5 → 5,00 olur.',
            '2. Adım (Virgül Hizala): 5,00 altına 1,35 yaz.',
            '3. Adım (Çıkar): 5,00 − 1,35 = 3,65.'
        ]
    },
    {
        a: '7,5',
        b: '2,35',
        operator: '−',
        ans: '5,15',
        tip: '7,50 − 2,35 = 5,15',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 7,5 → 7,50.',
            '2. Adım (Hizalı Çıkar): 0,50 − 0,35 = 0,15 ve 7 − 2 = 5.',
            '3. Adım (Sonuç): 5,15.'
        ]
    },
    {
        a: '12,4',
        b: '3,75',
        operator: '+',
        ans: '16,15',
        tip: '12,40 + 3,75 = 16,15',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 12,4 → 12,40.',
            '2. Adım (Sütun Sütun Topla): 0,40 + 0,75 = 1,15 (elde 1 tam).',
            '3. Adım (Sonuç): 12 + 3 + 1,15 = 16,15.'
        ]
    },
    {
        a: '6',
        b: '2,4',
        operator: '−',
        ans: '3,6',
        tip: '6,0 − 2,4 = 3,6',
        stepHints: [
            '1. Adım (Gizli Virgül & Sıfır): 6 → 6,0.',
            '2. Adım (Hizalı Çıkar): 6,0 − 2,4 = 3,6.'
        ]
    },
    {
        a: '4,8',
        b: '0,25',
        operator: '+',
        ans: '5,05',
        tip: '4,80 + 0,25 = 5,05',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 4,8 → 4,80.',
            '2. Adım (Topla): 0,80 + 0,25 = 1,05 ⇒ 4 + 1,05 = 5,05.'
        ]
    },
    {
        a: '8,2',
        b: '3,45',
        operator: '−',
        ans: '4,75',
        tip: '8,20 − 3,45 = 4,75',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 8,2 → 8,20.',
            '2. Adım (Onluk Bozarak Çıkar): 8,20 − 3,45 = 4,75.'
        ]
    },
    {
        a: '10',
        b: '4,65',
        operator: '−',
        ans: '5,35',
        tip: '10,00 − 4,65 = 5,35',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 10 → 10,00.',
            '2. Adım (Çıkar): 10,00 − 4,65 = 5,35.'
        ]
    },
    {
        a: '2,6',
        b: '1,45',
        operator: '+',
        ans: '4,05',
        tip: '2,60 + 1,45 = 4,05',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 2,6 → 2,60.',
            '2. Adım (Topla): 2,60 + 1,45 = 4,05.'
        ]
    },
    {
        a: '9,1',
        b: '0,75',
        operator: '−',
        ans: '8,35',
        tip: '9,10 − 0,75 = 8,35',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 9,1 → 9,10.',
            '2. Adım (Çıkar): 9,10 − 0,75 = 8,35.'
        ]
    },
    {
        a: '15,5',
        b: '2,75',
        operator: '+',
        ans: '18,25',
        tip: '15,50 + 2,75 = 18,25',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 15,5 → 15,50.',
            '2. Adım (Topla): 15,50 + 2,75 = 18,25.'
        ]
    },
    {
        a: '4,05',
        b: '1,9',
        operator: '+',
        ans: '5,95',
        tip: '4,05 + 1,90 = 5,95',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 1,9 → 1,90.',
            '2. Adım (Topla): 4,05 + 1,90 = 5,95.'
        ]
    },
    {
        a: '6,3',
        b: '1,85',
        operator: '−',
        ans: '4,45',
        tip: '6,30 − 1,85 = 4,45',
        stepHints: [
            '1. Adım (Eksik Basamağa 0 Ekle): 6,3 → 6,30.',
            '2. Adım (Çıkar): 6,30 − 1,85 = 4,45.'
        ]
    },
    {
        a: '7',
        b: '0,85',
        operator: '−',
        ans: '6,15',
        tip: '7,00 − 0,85 = 6,15',
        stepHints: [
            '1. Adım (Gizli Virgül & Sıfır): 7 → 7,00.',
            '2. Adım (Çıkar): 7,00 − 0,85 = 6,15.'
        ]
    }
];

export function generateDecimalAddSubQuestion(grade: 5 | 6 | 7 | 8 = 6): MitPracticeQuestion {
    const it = pickRandom(DECIMAL_ADD_SUB_POOL);
    return {
        q: `${it.a} ${it.operator} ${it.b}`,
        ans: it.ans,
        answerFormat: 'decimal',
        op: 'frac',
        opType: `${grade}. Sınıf Ondalık Toplama & Çıkarma`,
        digitsA: 2,
        digitsB: 2,
        tip: it.tip,
        stepHints: it.stepHints,
        inputHint: 'Virgül veya nokta kullanabilirsin (örn: 3,65)',
        decimalAlignment: buildDecimalAlignmentGuide(it.a, it.b, it.operator)
    };
}

// ============================================================================
// 3. YÜZDELER ÇALIŞMA MODÜLÜ (Madde 9)
// ============================================================================
export function generatePercentageQuestion(subCat: PercentageSubCategory): MitPracticeQuestion {
    if (subCat === 'pct_of_number') {
        const pool = [
            { q: '200’ün %15’i kaçtır?', ans: '30', pct: 15, tip: '200 × 15 / 100 = 30', steps: ['%10’u = 20, %5’i = 10', '20 + 10 = 30'] },
            { q: '80’in %25’i kaçtır?', ans: '20', pct: 25, tip: '%25 çeyrektir: 80 ÷ 4 = 20', steps: ['%25 = 1/4 (çeyrek)', '80 ÷ 4 = 20'] },
            { q: '150’nin %20’si kaçtır?', ans: '30', pct: 20, tip: '%20 beşte biridir: 150 ÷ 5 = 30', steps: ['%20 = 1/5', '150 ÷ 5 = 30'] },
            { q: '240’ın %50’si kaçtır?', ans: '120', pct: 50, tip: '%50 yarısıdır: 240 ÷ 2 = 120', steps: ['%50 = 1/2 (yarısı)', '240 ÷ 2 = 120'] },
            { q: '300’ün %12’si kaçtır?', ans: '36', pct: 12, tip: '300 ÷ 100 = 3 ⇒ 3 × 12 = 36', steps: ['100’de 12 ise 300’de 3 × 12', '3 × 12 = 36'] },
            { q: '120’nin %35’i kaçtır?', ans: '42', pct: 35, tip: '%10 = 12 ⇒ %30 = 36, %5 = 6 ⇒ 42', steps: ['%10’u = 12 ⇒ %30’u = 36', '%5’i = 6 ⇒ 36 + 6 = 42'] },
            { q: '400’ün %5’i kaçtır?', ans: '20', pct: 5, tip: '4 × 5 = 20', steps: ['%10’u = 40', '%5’i yarısıdır = 20'] },
            { q: '60’ın %40’ı kaçtır?', ans: '24', pct: 40, tip: '6 × 4 = 24', steps: ['%10’u = 6', '%40’ı = 6 × 4 = 24'] },
            { q: '500’ün %18’i kaçtır?', ans: '90', pct: 18, tip: '5 × 18 = 90', steps: ['500 ÷ 100 = 5', '5 × 18 = 90'] },
            { q: '160’ın %75’i kaçtır?', ans: '120', pct: 75, tip: '%75 = 3/4 ⇒ (160 ÷ 4) × 3 = 120', steps: ['%75 = 3/4 demektir', '160 ÷ 4 = 40 ⇒ 40 × 3 = 120'] },
            { q: '250’nin %60’ı kaçtır?', ans: '150', pct: 60, tip: '25 × 6 = 150', steps: ['%10’u = 25', '%60’ı = 25 × 6 = 150'] }
        ];
        const it = pickRandom(pool);
        return {
            q: it.q,
            ans: it.ans,
            answerFormat: 'number',
            op: 'frac',
            opType: 'Yüzdeler • Çokluğun Yüzdesi',
            digitsA: 2,
            digitsB: 2,
            tip: it.tip,
            stepHints: it.steps,
            percentVisual: { percent: it.pct, label: `%${it.pct}` }
        };
    }

    if (subCat === 'pct_discount_raise') {
        const pool = [
            { q: '200 TL’lik ürüne %25 indirim yapılırsa yeni fiyat kaç TL olur?', ans: '150', pct: 25, tip: 'İndirim: 200÷4 = 50 TL ⇒ 200 − 50 = 150 TL', steps: ['İndirim tutarı: 200’ün %25’i = 50 TL', 'Yeni fiyat: 200 − 50 = 150 TL'] },
            { q: '150 TL’lik ürüne %20 zam yapılırsa yeni fiyat kaç TL olur?', ans: '180', pct: 20, tip: 'Zam: 150÷5 = 30 TL ⇒ 150 + 30 = 180 TL', steps: ['Zam tutarı: 150’nin %20’si = 30 TL', 'Yeni fiyat: 150 + 30 = 180 TL'] },
            { q: '400 TL’lik monta %15 indirim uygulanırsa kaç TL olur?', ans: '340', pct: 15, tip: 'İndirim: 4×15 = 60 TL ⇒ 400 − 60 = 340 TL', steps: ['%15 indirim = 4 × 15 = 60 TL', '400 − 60 = 340 TL'] },
            { q: '80 TL’lik kitaba %25 zam yapılırsa fiyatı kaç TL olur?', ans: '100', pct: 25, tip: 'Zam: 80÷4 = 20 TL ⇒ 80 + 20 = 100 TL', steps: ['%25 zam = 80 ÷ 4 = 20 TL', '80 + 20 = 100 TL'] },
            { q: '300 TL’lik ayakkabıya %10 indirim yapılırsa kaç TL olur?', ans: '270', pct: 10, tip: 'İndirim: 30 TL ⇒ 300 − 30 = 270 TL', steps: ['%10 indirim = 300 ÷ 10 = 30 TL', '300 − 30 = 270 TL'] },
            { q: '250 TL’lik çantaya %40 indirim yapılırsa kaç TL olur?', ans: '150', pct: 40, tip: 'İndirim: 25×4 = 100 TL ⇒ 250 − 100 = 150 TL', steps: ['%40 indirim = 25 × 4 = 100 TL', '250 − 100 = 150 TL'] },
            { q: '120 TL’lik ürüne %25 zam yapılırsa kaç TL olur?', ans: '150', pct: 25, tip: 'Zam: 30 TL ⇒ 120 + 30 = 150 TL', steps: ['%25 zam = 120 ÷ 4 = 30 TL', '120 + 30 = 150 TL'] },
            { q: '500 TL’lik tablete %30 indirim uygulanırsa kaç TL olur?', ans: '350', pct: 30, tip: 'İndirim: 150 TL ⇒ 500 − 150 = 350 TL', steps: ['%30 indirim = 5 × 30 = 150 TL', '500 − 150 = 350 TL'] },
            { q: '160 TL’lik kulaklığa %15 zam yapılırsa kaç TL olur?', ans: '184', pct: 15, tip: '%10=16, %5=8 ⇒ Zam 24 TL ⇒ 160 + 24 = 184 TL', steps: ['%10 = 16 TL, %5 = 8 TL → Zam = 24 TL', '160 + 24 = 184 TL'] },
            { q: '60 TL’lik deftere %20 indirim yapılırsa kaç TL olur?', ans: '48', pct: 20, tip: 'İndirim: 12 TL ⇒ 60 − 12 = 48 TL', steps: ['%20 indirim = 60 ÷ 5 = 12 TL', '60 − 12 = 48 TL'] }
        ];
        const it = pickRandom(pool);
        return {
            q: it.q,
            ans: it.ans,
            answerFormat: 'number',
            op: 'frac',
            opType: 'Yüzdeler • İndirim & Zam',
            digitsA: 2,
            digitsB: 2,
            tip: it.tip,
            stepHints: it.steps,
            inputHint: 'Sadece yeni fiyatı TL olarak yaz (örn: 150)',
            percentVisual: { percent: it.pct, label: `%${it.pct}` }
        };
    }

    // pct_conversion: Yüzde – Kesir – Ondalık Dönüşümü
    const pool: Array<{
        q: string;
        ans: string;
        acceptedAnswers?: string[];
        fmt: MitPracticeQuestion['answerFormat'];
        pct: number;
        tip: string;
        steps: string[];
        inputHint: string;
    }> = [
        { q: '3/4 kesri % kaçtır?', ans: '%75', acceptedAnswers: ['75'], fmt: 'percent', pct: 75, tip: '3×25 / 4×25 = 75/100 = %75', steps: ['Paydayı 100 yap: 4 × 25 = 100', 'Payı da 25 ile çarp: 3 × 25 = 75 ⇒ %75'], inputHint: 'Örn: %75 veya 75' },
        { q: '2/5 kesri % kaçtır?', ans: '%40', acceptedAnswers: ['40'], fmt: 'percent', pct: 40, tip: '2×20 / 5×20 = 40/100 = %40', steps: ['Paydayı 100 yap: 5 × 20 = 100', '2 × 20 = 40 ⇒ %40'], inputHint: 'Örn: %40 veya 40' },
        { q: '0,45 ondalık gösterimi % kaçtır?', ans: '%45', acceptedAnswers: ['45'], fmt: 'percent', pct: 45, tip: '0,45 = 45/100 = %45', steps: ['Ondalık sayıyı 100 ile çarp (virgül 2 sağa)', '0,45 × 100 = %45'], inputHint: 'Örn: %45 veya 45' },
        { q: '0,08 ondalık gösterimi % kaçtır?', ans: '%8', acceptedAnswers: ['8'], fmt: 'percent', pct: 8, tip: '0,08 = 8/100 = %8', steps: ['0,08 = yüzde 8 = 8/100', 'Sonuç: %8'], inputHint: 'Örn: %8 veya 8' },
        { q: '0,5 ondalık gösterimi % kaçtır?', ans: '%50', acceptedAnswers: ['50'], fmt: 'percent', pct: 50, tip: '0,5 = 0,50 = 50/100 = %50 (Dikkat: %5 değil!)', steps: ['Eksik basamağa 0 ekle: 0,5 = 0,50', '50/100 = %50'], inputHint: 'Örn: %50 veya 50' },
        { q: '9/20 kesri % kaçtır?', ans: '%45', acceptedAnswers: ['45'], fmt: 'percent', pct: 45, tip: '9×5 / 20×5 = 45/100 = %45', steps: ['20 × 5 = 100 olacak şekilde 5 ile genişlet', '9 × 5 = 45 ⇒ %45'], inputHint: 'Örn: %45 veya 45' },
        { q: '7/25 kesri % kaçtır?', ans: '%28', acceptedAnswers: ['28'], fmt: 'percent', pct: 28, tip: '7×4 / 25×4 = 28/100 = %28', steps: ['25 × 4 = 100 olacak şekilde 4 ile genişlet', '7 × 4 = 28 ⇒ %28'], inputHint: 'Örn: %28 veya 28' },
        { q: '%25 ifadesinin en sade kesir gösterimi nedir?', ans: '1/4', acceptedAnswers: ['25/100'], fmt: 'fraction', pct: 25, tip: '25/100 sadeleşir ⇒ 1/4', steps: ['%25 = 25/100', 'Pay ve paydayı 25’e böl → 1/4'], inputHint: 'Kesir olarak yaz (örn: 1/4)' },
        { q: '%60 ifadesinin ondalık gösterimi nedir?', ans: '0,6', acceptedAnswers: ['0,60'], fmt: 'decimal', pct: 60, tip: '%60 = 60/100 = 0,60 = 0,6', steps: ['%60 = 60/100', '100’e bölünce virgül 2 sola kayar: 0,6'], inputHint: 'Ondalık yaz (örn: 0,6)' },
        { q: '%75 ifadesinin en sade kesir gösterimi nedir?', ans: '3/4', acceptedAnswers: ['75/100'], fmt: 'fraction', pct: 75, tip: '75/100 → 25 ile sadeleştir ⇒ 3/4', steps: ['%75 = 75/100', 'Pay ve paydayı 25’e böl → 3/4'], inputHint: 'Kesir olarak yaz (örn: 3/4)' },
        { q: '%80 ifadesinin ondalık gösterimi nedir?', ans: '0,8', acceptedAnswers: ['0,80'], fmt: 'decimal', pct: 80, tip: '%80 = 80/100 = 0,8', steps: ['%80 = 80/100', 'Ondalık gösterim: 0,8'], inputHint: 'Ondalık yaz (örn: 0,8)' }
    ];
    const it = pickRandom(pool);
    return {
        q: it.q,
        ans: it.ans,
        acceptedAnswers: it.acceptedAnswers,
        answerFormat: it.fmt,
        op: 'frac',
        opType: 'Yüzdeler • Kesir & Ondalık Dönüşümü',
        digitsA: 2,
        digitsB: 2,
        tip: it.tip,
        stepHints: it.steps,
        inputHint: it.inputHint,
        percentVisual: { percent: it.pct, label: `%${it.pct}` }
    };
}

// ============================================================================
// 4. KAREKÖKLER ÇALIŞMA MODÜLÜ (Madde 9)
// ============================================================================
export function generateSquareRootQuestion(subCat: SquareRootSubCategory): MitPracticeQuestion {
    if (subCat === 'sqrt_perfect') {
        const squares = [4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225, 256, 289, 324, 361, 400];
        const sq = pickRandom(squares);
        const root = Math.round(Math.sqrt(sq));
        return {
            q: `√${sq}`,
            ans: String(root),
            answerFormat: 'number',
            op: 'root',
            opType: 'Karekökler • Tam Kare Sayılar',
            digitsA: 2,
            digitsB: 1,
            tip: `${root}² = ${sq} ⇒ √${sq} = ${root}`,
            stepHints: [
                `Hangi pozitif tam sayının karesi ${sq} eder?`,
                `${root} × ${root} = ${sq} olduğundan √${sq} = ${root}.`
            ]
        };
    }

    if (subCat === 'sqrt_approx') {
        const pool: Array<{ q: string; ans: string; fmt: 'number' | 'range'; tip: string; steps: string[]; inputHint: string }> = [
            { q: '√10 sayısı hangi tam sayıya en yakındır?', ans: '3', fmt: 'number', tip: '√9 < √10 < √16 (10 sayısı 9’a 1 birim, 16’ya 6 birim uzakta) ⇒ 3', steps: ['Komşu tam kareler: √9 = 3 ve √16 = 4', '10 sayısı 9’a daha yakın (|10−9|=1 < |16−10|=6) ⇒ 3'], inputHint: 'En yakın tam sayıyı yaz (örn: 3)' },
            { q: '√20 sayısı hangi tam sayıya en yakındır?', ans: '4', fmt: 'number', tip: '√16 < √20 < √25 ⇒ 20, 16’ya 4 birim, 25’e 5 birim uzakta ⇒ 4', steps: ['Komşu tam kareler: √16 = 4 ve √25 = 5', '20 − 16 = 4 < 25 − 20 = 5 ⇒ 4’e daha yakın'], inputHint: 'En yakın tam sayıyı yaz (örn: 4)' },
            { q: '√30 sayısı hangi tam sayıya en yakındır?', ans: '5', fmt: 'number', tip: '√25 < √30 < √36 ⇒ 30, 25’e 5 birim, 36’ya 6 birim uzakta ⇒ 5', steps: ['Komşu tam kareler: √25 = 5 ve √36 = 6', '30 − 25 = 5 < 36 − 30 = 6 ⇒ 5'], inputHint: 'En yakın tam sayıyı yaz' },
            { q: '√50 sayısı hangi tam sayıya en yakındır?', ans: '7', fmt: 'number', tip: '√49 < √50 < √64 ⇒ 50, 49’a sadece 1 birim uzakta ⇒ 7', steps: ['Komşu tam kareler: √49 = 7 ve √64 = 8', '50 sayısı 49’a çok yakın ⇒ 7'], inputHint: 'En yakın tam sayıyı yaz' },
            { q: '√60 sayısı hangi tam sayıya en yakındır?', ans: '8', fmt: 'number', tip: '√49 < √60 < √64 ⇒ 60, 64’e 4 birim uzakta ⇒ 8', steps: ['Komşu tam kareler: √49 = 7 ve √64 = 8', '64 − 60 = 4 < 60 − 49 = 11 ⇒ 8'], inputHint: 'En yakın tam sayıyı yaz' },
            { q: '√85 sayısı hangi tam sayıya en yakındır?', ans: '9', fmt: 'number', tip: '√81 < √85 < √100 ⇒ 85, 81’e 4 birim uzakta ⇒ 9', steps: ['Komşu tam kareler: √81 = 9 ve √100 = 10', '85 − 81 = 4 < 100 − 85 = 15 ⇒ 9'], inputHint: 'En yakın tam sayıyı yaz' },
            { q: '√115 sayısı hangi tam sayıya en yakındır?', ans: '11', fmt: 'number', tip: '√100 < √115 < √121 ⇒ 115, 121’e 6 birim uzakta ⇒ 11', steps: ['Komşu tam kareler: √100 = 10 ve √121 = 11', '121 − 115 = 6 < 115 − 100 = 15 ⇒ 11'], inputHint: 'En yakın tam sayıyı yaz' },
            { q: '√22 hangi iki ardışık tam sayı arasındadır?', ans: '4-5', fmt: 'range', tip: '√16 < √22 < √25 ⇒ 4 ile 5 arasında', steps: ['22’den küçük en büyük tam kare 16 (√16 = 4)', '22’den büyük en küçük tam kare 25 (√25 = 5) ⇒ 4-5'], inputHint: 'Aralığı tire ile yaz (örn: 4-5)' },
            { q: '√42 hangi iki ardışık tam sayı arasındadır?', ans: '6-7', fmt: 'range', tip: '√36 < √42 < √49 ⇒ 6 ile 7 arasında', steps: ['√36 = 6 ve √49 = 7', '36 < 42 < 49 olduğundan 6-7 arasında'], inputHint: 'Aralığı tire ile yaz (örn: 6-7)' },
            { q: '√74 hangi iki ardışık tam sayı arasındadır?', ans: '8-9', fmt: 'range', tip: '√64 < √74 < √81 ⇒ 8 ile 9 arasında', steps: ['√64 = 8 ve √81 = 9', '64 < 74 < 81 olduğundan 8-9 arasında'], inputHint: 'Aralığı tire ile yaz (örn: 8-9)' }
        ];
        const it = pickRandom(pool);
        return {
            q: it.q,
            ans: it.ans,
            answerFormat: it.fmt,
            op: 'root',
            opType: 'Karekökler • Yaklaşık Değer',
            digitsA: 2,
            digitsB: 1,
            tip: it.tip,
            stepHints: it.steps,
            inputHint: it.inputHint
        };
    }

    if (subCat === 'sqrt_ab') {
        const pool = [
            { q: '√8 ifadesinin a√b gösterimi', ans: '2√2', tip: '√(4 × 2) = 2√2', steps: ['8’in içindeki en büyük tam kare çarpan 4’tür: 8 = 4 × 2', '√4 = 2 olarak dışarı çıkar ⇒ 2√2'] },
            { q: '√12 ifadesinin a√b gösterimi', ans: '2√3', tip: '√(4 × 3) = 2√3', steps: ['12 = 4 × 3', '√4 = 2 dışarı çıkar ⇒ 2√3'] },
            { q: '√18 ifadesinin a√b gösterimi', ans: '3√2', tip: '√(9 × 2) = 3√2', steps: ['18 = 9 × 2', '√9 = 3 dışarı çıkar ⇒ 3√2'] },
            { q: '√20 ifadesinin a√b gösterimi', ans: '2√5', tip: '√(4 × 5) = 2√5', steps: ['20 = 4 × 5', '√4 = 2 dışarı çıkar ⇒ 2√5'] },
            { q: '√27 ifadesinin a√b gösterimi', ans: '3√3', tip: '√(9 × 3) = 3√3', steps: ['27 = 9 × 3', '√9 = 3 dışarı çıkar ⇒ 3√3'] },
            { q: '√32 ifadesinin a√b gösterimi', ans: '4√2', tip: '√(16 × 2) = 4√2', steps: ['32 = 16 × 2 (en büyük tam kare 16)', '√16 = 4 dışarı çıkar ⇒ 4√2'] },
            { q: '√45 ifadesinin a√b gösterimi', ans: '3√5', tip: '√(9 × 5) = 3√5', steps: ['45 = 9 × 5', '√9 = 3 dışarı çıkar ⇒ 3√5'] },
            { q: '√48 ifadesinin a√b gösterimi', ans: '4√3', tip: '√(16 × 3) = 4√3', steps: ['48 = 16 × 3', '√16 = 4 dışarı çıkar ⇒ 4√3'] },
            { q: '√50 ifadesinin a√b gösterimi', ans: '5√2', tip: '√(25 × 2) = 5√2', steps: ['50 = 25 × 2', '√25 = 5 dışarı çıkar ⇒ 5√2'] },
            { q: '√72 ifadesinin a√b gösterimi', ans: '6√2', tip: '√(36 × 2) = 6√2', steps: ['72 = 36 × 2', '√36 = 6 dışarı çıkar ⇒ 6√2'] },
            { q: '√75 ifadesinin a√b gösterimi', ans: '5√3', tip: '√(25 × 3) = 5√3', steps: ['75 = 25 × 3', '√25 = 5 dışarı çıkar ⇒ 5√3'] },
            { q: '√98 ifadesinin a√b gösterimi', ans: '7√2', tip: '√(49 × 2) = 7√2', steps: ['98 = 49 × 2', '√49 = 7 dışarı çıkar ⇒ 7√2'] }
        ];
        const it = pickRandom(pool);
        return {
            q: it.q,
            ans: it.ans,
            answerFormat: 'radical',
            op: 'root',
            opType: 'Karekökler • a√b Gösterimi',
            digitsA: 2,
            digitsB: 2,
            tip: it.tip,
            stepHints: it.steps,
            inputHint: 'Kök işareti için √ butonunu kullanabilir veya 2kök3 yazabilirsin'
        };
    }

    // sqrt_ops: Kareköklü Temel İşlemler
    const pool: Array<{ q: string; ans: string; fmt: 'number' | 'radical'; tip: string; steps: string[]; inputHint?: string }> = [
        { q: '2√3 + 5√3', ans: '7√3', fmt: 'radical', tip: 'Kök içleri aynı ⇒ katsayıları topla: (2+5)√3 = 7√3', steps: ['Kök içleri aynı (√3)', 'Katsayıları topla: 2 + 5 = 7 ⇒ 7√3'], inputHint: 'Örn: 7√3 (veya 7kök3)' },
        { q: '8√2 − 3√2', ans: '5√2', fmt: 'radical', tip: '(8−3)√2 = 5√2', steps: ['Kök içleri aynı (√2)', '8 − 3 = 5 ⇒ 5√2'], inputHint: 'Örn: 5√2' },
        { q: '√8 + √18', ans: '5√2', fmt: 'radical', tip: '2√2 + 3√2 = 5√2', steps: ['Önce a√b biçimine çevir: √8 = 2√2 ve √18 = 3√2', '2√2 + 3√2 = 5√2'], inputHint: 'Örn: 5√2' },
        { q: '√27 − √12', ans: '√3', fmt: 'radical', tip: '3√3 − 2√3 = 1√3 = √3', steps: ['√27 = 3√3 ve √12 = 2√3', '3√3 − 2√3 = √3'], inputHint: 'Örn: √3 veya 1√3' },
        { q: '√3 × √12', ans: '6', fmt: 'number', tip: '√(3 × 12) = √36 = 6', steps: ['Kök içlerini çarp: √(3 × 12) = √36', '√36 = 6'] },
        { q: '√2 × √8', ans: '4', fmt: 'number', tip: '√16 = 4', steps: ['√(2 × 8) = √16', '√16 = 4'] },
        { q: '√72 ÷ √2', ans: '6', fmt: 'number', tip: '√(72 ÷ 2) = √36 = 6', steps: ['Tek kök içinde böl: √(72 ÷ 2) = √36', '√36 = 6'] },
        { q: '√75 ÷ √3', ans: '5', fmt: 'number', tip: '√(75 ÷ 3) = √25 = 5', steps: ['√(75 ÷ 3) = √25', '√25 = 5'] },
        { q: '2√5 × 3√5', ans: '30', fmt: 'number', tip: '(2×3) × (√5×√5) = 6 × 5 = 30', steps: ['Katsayıları çarp: 2 × 3 = 6', 'Kökleri çarp: √5 × √5 = 5 ⇒ 6 × 5 = 30'] },
        { q: '6√10 ÷ 2√2', ans: '3√5', fmt: 'radical', tip: '(6÷2)√(10÷2) = 3√5', steps: ['Katsayıları böl: 6 ÷ 2 = 3', 'Kök içlerini böl: √(10 ÷ 2) = √5 ⇒ 3√5'], inputHint: 'Örn: 3√5' },
        { q: '√64 + √36', ans: '14', fmt: 'number', tip: '8 + 6 = 14', steps: ['√64 = 8 ve √36 = 6', '8 + 6 = 14'] },
        { q: '√169 − √49', ans: '6', fmt: 'number', tip: '13 − 7 = 6', steps: ['√169 = 13 ve √49 = 7', '13 − 7 = 6'] }
    ];
    const it = pickRandom(pool);
    return {
        q: it.q,
        ans: it.ans,
        answerFormat: it.fmt,
        op: 'root',
        opType: 'Karekökler • Temel İşlemler',
        digitsA: 2,
        digitsB: 2,
        tip: it.tip,
        stepHints: it.steps,
        inputHint: it.inputHint
    };
}

// ============================================================================
// 5. TEACHER ASSIGNMENT DEEP-LINK RESOLVER
// ============================================================================
export interface MitPracticeTarget {
    mode: MitMathMode;
    subCategory?: string;
    digitLevel?: 1 | 2 | 3;
}

export function resolveMitPracticeTargetFromTitle(title: string, grade: 5 | 6 | 7 | 8 = 6): MitPracticeTarget {
    const t = title.toLocaleLowerCase('tr-TR');

    if (t.includes('zihin harita') || t.includes('kavram harita')) {
        return { mode: 'mind_maps' };
    }
    if (t.includes('karekök') || t.includes('köklü') || t.includes('tam kare kök') || t.includes('a√b')) {
        if (t.includes('yaklaşık')) return { mode: 'square_roots', subCategory: 'sqrt_approx' };
        if (t.includes('a√b')) return { mode: 'square_roots', subCategory: 'sqrt_ab' };
        if (t.includes('işlem') || t.includes('çarpma') || t.includes('bölme') || t.includes('toplama')) {
            return { mode: 'square_roots', subCategory: 'sqrt_ops' };
        }
        return { mode: 'square_roots', subCategory: 'sqrt_perfect' };
    }
    if (t.includes('yüzde')) {
        if (t.includes('indirim') || t.includes('zam')) return { mode: 'percentages', subCategory: 'pct_discount_raise' };
        if (t.includes('dönüşüm') || t.includes('kesir/ondalık')) return { mode: 'percentages', subCategory: 'pct_conversion' };
        return { mode: 'percentages', subCategory: 'pct_of_number' };
    }
    if (t.includes('kesir') && (t.includes('toplama') || t.includes('çıkarma'))) {
        if (grade === 5) return { mode: 'grade_special', subCategory: 'g5_kesir_toplama_cikarma' };
        return { mode: 'grade_special', subCategory: 'g6_kesir_toplama_cikarma' };
    }
    if (t.includes('ondalık') && (t.includes('toplama') || t.includes('çıkarma'))) {
        if (grade === 5) return { mode: 'grade_special', subCategory: 'g5_ondalik' };
        return { mode: 'grade_special', subCategory: 'g6_ondalik_toplama_cikarma' };
    }
    if (t.includes('kesir') && (t.includes('çarpma') || t.includes('bölme') || t.includes('zihinden'))) {
        return { mode: 'grade_special', subCategory: grade === 5 ? 'g5_kesir_yuzde' : 'g6_kesir' };
    }
    if (t.includes('ondalık')) {
        return { mode: 'grade_special', subCategory: grade === 5 ? 'g5_ondalik' : 'g6_ondalik' };
    }
    if (t.includes('tam sayı')) {
        return { mode: 'grade_special', subCategory: 'g7_tam_sayi' };
    }
    if (t.includes('rasyonel')) {
        return { mode: 'grade_special', subCategory: grade === 8 ? 'g8_rasyonel_kok' : 'g7_rasyonel' };
    }
    if (t.includes('çarpım tablosu')) {
        return { mode: grade === 5 ? 'multiplication_table' : 'digits', digitLevel: 1 };
    }
    if (t.includes('üslü') || t.includes('negatif taban') || t.includes('kare & küp')) {
        if (t.includes('negatif')) return { mode: 'exponents', subCategory: 'negatif' };
        if (t.includes('kural')) return { mode: 'exponents', subCategory: 'ozellikler' };
        return { mode: 'exponents', subCategory: 'kare' };
    }
    if (t.includes('3 basamak')) return { mode: 'digits', digitLevel: 3 };
    if (t.includes('2 basamak')) return { mode: 'digits', digitLevel: 2 };

    return { mode: 'digits', digitLevel: 1 };
}
