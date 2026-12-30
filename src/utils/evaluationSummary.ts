export interface TaskEvaluationItem {
  status?: 'YAPTI' | 'YAPMADI' | 'YAPAMADI' | null | string;
  score?: number | null;
  evaluator?: string;
}

export interface CategoryEvaluationMetrics {
  totalTasks: number;
  evaluatedCount: number;
  completedCount: number;
  notDoneCount: number;
  couldNotCount: number;
  completionRate: number; // 0 - 100
  avgRubric: number | null; // 1.0 - 5.0 (only scored YAPTI tasks, fallback to scored tasks if needed)
  rubricPercent: number; // 0 - 100 (for 5-scale bar)
  hasEvaluation: boolean;
}

export type RootCauseType =
  | 'beceri_eksikligi'
  | 'yuzeysel_gecistirme'
  | 'unutma_takipsizlik'
  | 'derinlestirme'
  | 'pekistirme';

export interface StructuredCategorySummary {
  hasEvaluation: boolean;
  metrics: CategoryEvaluationMetrics;
  rootCause: RootCauseType | null;
  gucluYon: string;
  gelisimAlani: string;
  onerilenAdim: string;
  plainText: string;
}

interface ParsedTaskRow {
  index: number;
  title: string;
  desc: string;
  status: 'YAPTI' | 'YAPMADI' | 'YAPAMADI' | null;
  score: number | null;
}

const stripLeadingNumbers = (raw: string): string =>
  raw
    .replace(/^\s*\d+\s*[.)\-:]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();

const extractTaskTitleAndDesc = (task: any, index: number): { title: string; desc: string } => {
  const raw = typeof task === 'string' ? task : String(task?.title || task?.name || '');
  const parts = raw.split(':');
  const rawTitle = stripLeadingNumbers(parts[0] || '');
  const desc = parts.length > 1 ? parts.slice(1).join(':').trim() : '';
  return {
    title: rawTitle || `Temel görev`,
    desc,
  };
};

/**
 * Strip digits/percentages from short task labels if any slipped into task names
 * so narrative prose stays strictly free of numeric UI metrics.
 */
const sanitizeTaskTitleForProse = (title: string): string => {
  const cleaned = title
    .replace(/%\s*\d+/g, '')
    .replace(/\b\d+\s*\/\s*\d+\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ');
  return words.length > 6 ? words.slice(0, 6).join(' ') : cleaned;
};

const inferBehaviorContext = (category: string, title: string, desc: string): string => {
  const haystack = `${category} ${title} ${desc}`.toLocaleLowerCase('tr-TR');

  if (haystack.includes('iletişim') || haystack.includes('dinle') || haystack.includes('konuş') || haystack.includes('söz')) {
    return 'sınıf içi iletişim ve akran etkileşimi ortamında';
  }
  if (haystack.includes('sorumluluk') || haystack.includes('ödev') || haystack.includes('görev') || haystack.includes('düzen')) {
    return 'günlük görev ve sorumluluk takibinde';
  }
  if (haystack.includes('zaman') || haystack.includes('plan') || haystack.includes('dakik') || haystack.includes('program')) {
    return 'zaman yönetimi ve planlı çalışma rutininde';
  }
  if (haystack.includes('sabır') || haystack.includes('azim') || haystack.includes('sebat') || haystack.includes('zorluk')) {
    return 'zorlayıcı görevlerde sabır ve kararlılık gerektiren durumlarda';
  }
  if (haystack.includes('dürüst') || haystack.includes('doğru') || haystack.includes('güven') || haystack.includes('etik')) {
    return 'etik tutum ve güven ilişkisi gerektiren ortamlarda';
  }
  if (haystack.includes('girişim') || haystack.includes('lider') || haystack.includes('inisiyatif') || haystack.includes('proje')) {
    return 'inisiyatif alma ve üretken grup etkinliklerinde';
  }
  if (haystack.includes('eleştirel') || haystack.includes('düşün') || haystack.includes('sorgula') || haystack.includes('analiz')) {
    return 'sorgulama ve problem çözme süreçlerinde';
  }
  if (haystack.includes('vatan') || haystack.includes('kültür') || haystack.includes('mill') || haystack.includes('toplum') || haystack.includes('yardım')) {
    return 'toplumsal duyarlılık ve ortak yaşam alanlarında';
  }
  if (haystack.includes('saygı') || haystack.includes('nezaket') || haystack.includes('empati') || haystack.includes('arkadaş')) {
    return 'sosyal ilişkiler ve sınıf içi etkileşimlerde';
  }
  if (haystack.includes('öz') || haystack.includes('denetim') || haystack.includes('duygu') || haystack.includes('öfke')) {
    return 'duygu düzenleme ve öz denetim gerektiren anlarda';
  }
  return 'sınıf içi uygulama ve günlük rutinlerde';
};

export const computeCategoryEvaluationMetrics = (
  catTasks: any[],
  getTaskEval: (taskIdx: number) => TaskEvaluationItem | null | undefined
): CategoryEvaluationMetrics => {
  const safeTasks = Array.isArray(catTasks) ? catTasks : [];
  let evaluatedCount = 0;
  let completedCount = 0;
  let notDoneCount = 0;
  let couldNotCount = 0;
  const yaptiScores: number[] = [];

  safeTasks.forEach((_task, idx) => {
    const ev = getTaskEval(idx);
    const status = ev?.status;
    if (status === 'YAPTI' || status === 'YAPMADI' || status === 'YAPAMADI') {
      evaluatedCount++;
      if (status === 'YAPTI') {
        completedCount++;
        const numScore = ev?.score !== null && ev?.score !== undefined ? Number(ev.score) : NaN;
        if (Number.isFinite(numScore) && numScore > 0) {
          yaptiScores.push(numScore);
        }
      } else if (status === 'YAPMADI') {
        notDoneCount++;
      } else if (status === 'YAPAMADI') {
        couldNotCount++;
      }
    }
  });

  const completionRate =
    safeTasks.length > 0 ? Math.round((completedCount / safeTasks.length) * 100) : 0;
  const avgRubric =
    yaptiScores.length > 0
      ? Number((yaptiScores.reduce((acc, v) => acc + v, 0) / yaptiScores.length).toFixed(1))
      : null;
  const rubricPercent = avgRubric !== null ? Math.min(100, Math.max(0, Math.round((avgRubric / 5) * 100))) : 0;

  return {
    totalTasks: safeTasks.length,
    evaluatedCount,
    completedCount,
    notDoneCount,
    couldNotCount,
    completionRate,
    avgRubric,
    rubricPercent,
    hasEvaluation: evaluatedCount > 0,
  };
};

export const generateStructuredCategorySummary = ({
  category,
  catTasks,
  getTaskEval,
}: {
  category: string;
  catTasks: any[];
  getTaskEval: (taskIdx: number) => TaskEvaluationItem | null | undefined;
}): StructuredCategorySummary => {
  const metrics = computeCategoryEvaluationMetrics(catTasks, getTaskEval);

  if (!metrics.hasEvaluation) {
    return {
      hasEvaluation: false,
      metrics,
      rootCause: null,
      gucluYon: '',
      gelisimAlani: '',
      onerilenAdim: '',
      plainText: '',
    };
  }

  const rows: ParsedTaskRow[] = (Array.isArray(catTasks) ? catTasks : []).map((task, idx) => {
    const ev = getTaskEval(idx);
    const { title, desc } = extractTaskTitleAndDesc(task, idx);
    const rawStatus = ev?.status;
    const status =
      rawStatus === 'YAPTI' || rawStatus === 'YAPMADI' || rawStatus === 'YAPAMADI'
        ? rawStatus
        : null;
    const numScore = ev?.score !== null && ev?.score !== undefined ? Number(ev.score) : null;
    return {
      index: idx,
      title: sanitizeTaskTitleForProse(title),
      desc,
      status,
      score: numScore && Number.isFinite(numScore) ? numScore : null,
    };
  });

  const evaluatedRows = rows.filter((r) => r.status !== null);
  const doneRows = evaluatedRows.filter((r) => r.status === 'YAPTI');
  const couldNotRows = evaluatedRows.filter((r) => r.status === 'YAPAMADI');
  const notDoneRows = evaluatedRows.filter((r) => r.status === 'YAPMADI');
  const superficialDoneRows = doneRows
    .filter((r) => r.score !== null && r.score <= 2)
    .sort((a, b) => (a.score ?? 5) - (b.score ?? 5));

  // 1) GÜÇLÜ YÖN: Highest-rubric YAPTI task, or initial effort if all low/incomplete
  const sortedDoneDesc = [...doneRows].sort((a, b) => (b.score ?? 3) - (a.score ?? 3));
  const bestDone = sortedDoneDesc[0] || null;

  let gucluYon = '';
  if (bestDone && (bestDone.score === null || bestDone.score >= 3)) {
    const ctx = inferBehaviorContext(category, bestDone.title, bestDone.desc);
    gucluYon = `'${bestDone.title}' görevinde ${ctx} beklenen davranışı özenle ve tutarlı biçimde sergiliyor.`;
  } else if (bestDone) {
    const ctx = inferBehaviorContext(category, bestDone.title, bestDone.desc);
    gucluYon = `'${bestDone.title}' görevinde ${ctx} sürece katılarak ilk adımı atma çabası gösteriyor.`;
  } else if (couldNotRows.length > 0) {
    const firstAttempt = couldNotRows[0];
    const ctx = inferBehaviorContext(category, firstAttempt.title, firstAttempt.desc);
    gucluYon = `'${firstAttempt.title}' görevinde ${ctx} deneme isteği göstererek başlangıç çabası ortaya koyuyor.`;
  } else {
    const firstTask = evaluatedRows[0] || rows[0];
    const ctx = inferBehaviorContext(category, firstTask?.title || category, firstTask?.desc || '');
    gucluYon = `'${firstTask?.title || category}' alanında ${ctx} yönlendirmeye açık bir başlangıç potansiyeli taşıyor.`;
  }

  // 2) GELİŞİM ALANI (KÖK NEDEN): Diagnose exact root cause
  let rootCause: RootCauseType = 'pekistirme';
  let targetTaskForAction: ParsedTaskRow | null = null;
  let gelisimAlani = '';

  if (couldNotRows.length > 0) {
    // Skill gap (YAPAMADI)
    rootCause = 'beceri_eksikligi';
    const sorted = [...couldNotRows].sort((a, b) => (a.score ?? 3) - (b.score ?? 3));
    targetTaskForAction = sorted[0];
    const taskList = sorted
      .slice(0, 2)
      .map((r) => `'${r.title}'`)
      .join(' ve ');
    gelisimAlani = `${taskList} görevinde zorlanma görülüyor; kök neden beceri eksikliği kaynaklı yöntem desteğine ihtiyaç duyulması.`;
  } else if (superficialDoneRows.length > 0) {
    // Superficial completion (YAPTI with rubric 1–2)
    rootCause = 'yuzeysel_gecistirme';
    targetTaskForAction = superficialDoneRows[0];
    const taskList = superficialDoneRows
      .slice(0, 2)
      .map((r) => `'${r.title}'`)
      .join(' ve ');
    gelisimAlani = `${taskList} görevinde uygulama özeni zayıf; kök neden görevi derinleştirmeden yüzeysel geçiştirme eğilimi.`;
  } else if (notDoneRows.length > 0) {
    // Skipped / Untracked (YAPMADI)
    rootCause = 'unutma_takipsizlik';
    targetTaskForAction = notDoneRows[0];
    const taskList = notDoneRows
      .slice(0, 2)
      .map((r) => `'${r.title}'`)
      .join(' ve ');
    gelisimAlani = `${taskList} görevi tamamlanmadı; kök neden düzenli hatırlatıcı olmadan yaşanan unutma/takipsizlik sorunu.`;
  } else {
    // All evaluated tasks completed with rubric >= 3 (or no rubric low)
    const lowestDone = [...doneRows].sort((a, b) => (a.score ?? 5) - (b.score ?? 5))[0] || bestDone;
    targetTaskForAction = lowestDone;
    const isModerate = lowestDone && lowestDone.score !== null && lowestDone.score === 3;
    if (isModerate && lowestDone) {
      rootCause = 'derinlestirme';
      gelisimAlani = `'${lowestDone.title}' görevinde davranış oluşuyor ancak farklı ortamlarda kendiliğinden sürdürülmesi için pekiştirme gerekiyor.`;
    } else if (lowestDone) {
      rootCause = 'pekistirme';
      gelisimAlani = `'${lowestDone.title}' kazanımının ev ve okul arasında aynı özenle kalıcı alışkanlığa dönüşmesi desteklenmeli.`;
    } else {
      rootCause = 'pekistirme';
      gelisimAlani = `Kazanılan olumlu davranışların günlük rutinlerde kalıcı alışkanlığa dönüşmesi için düzenli gözlem sürdürülmeli.`;
    }
  }

  // 3) ÖNERİLEN TEK ADIM: Concrete <=5-minute teacher/parent weekly action tied to targetTaskForAction
  const actionTaskTitle = targetTaskForAction?.title || bestDone?.title || category;
  let onerilenAdim = '';

  switch (rootCause) {
    case 'beceri_eksikligi':
      onerilenAdim = `Bu hafta öğretmen veya veli, '${actionTaskTitle}' adımını kısa bir örnekle birlikte modelleyip öğrenciye uygulatmalı.`;
      break;
    case 'yuzeysel_gecistirme':
      onerilenAdim = `Bu hafta '${actionTaskTitle}' bittiğinde öğretmen veya veli, iki kısa kontrol sorusuyla özenini birlikte gözden geçirmeli.`;
      break;
    case 'unutma_takipsizlik':
      onerilenAdim = `Bu hafta ev veya sınıfta '${actionTaskTitle}' için görünür bir hatırlatıcı konulup gün sonunda kısa onay alınmalı.`;
      break;
    case 'derinlestirme':
      onerilenAdim = `Bu hafta '${actionTaskTitle}' uygulamasından hemen sonra öğretmen veya veli, güçlü detayı kısaca övüp bir geliştirme ipucu paylaşmalı.`;
      break;
    case 'pekistirme':
    default:
      onerilenAdim = `Bu hafta '${actionTaskTitle}' konusunda öğrenciye sınıf içi kısa bir örnek olma veya akranına rehberlik etme rolü verilmeli.`;
      break;
  }

  const plainText = `Güçlü Yön: ${gucluYon}\nGelişim Alanı (Kök Neden): ${gelisimAlani}\nÖnerilen Tek Adım: ${onerilenAdim}`;

  return {
    hasEvaluation: true,
    metrics,
    rootCause,
    gucluYon,
    gelisimAlani,
    onerilenAdim,
    plainText,
  };
};
