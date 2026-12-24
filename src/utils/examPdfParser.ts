async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist');
  // Use Vite-bundled worker so PDF parsing works both in AI Studio and on static Vercel deployments
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }
  return pdfjsLib;
}

export async function extractStructuredTextFromPdf(file: File): Promise<string> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    let currentLine = '';
    let lastY: number | null = null;

    for (const rawItem of textContent.items as any[]) {
      const str = rawItem?.str ?? '';
      const y = rawItem?.transform ? Math.round(rawItem.transform[5]) : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) {
        if (currentLine.trim()) allLines.push(currentLine.trim());
        currentLine = str;
      } else {
        const needsSpace =
          currentLine.length > 0 &&
          !currentLine.endsWith(' ') &&
          str.length > 0 &&
          !str.startsWith(' ');
        currentLine += (needsSpace ? ' ' : '') + str;
      }

      if (rawItem?.hasEOL) {
        if (currentLine.trim()) allLines.push(currentLine.trim());
        currentLine = '';
        lastY = null;
      } else if (y !== null) {
        lastY = y;
      }
    }

    if (currentLine.trim()) {
      allLines.push(currentLine.trim());
    }
  }

  return allLines.join('\n');
}

export function cleanOpticalStudentName(rawName: string): string {
  let name = (rawName || '').replace(/\s+/g, ' ').trim();
  if (/^(?:[A-ZÇĞİÖŞÜ]\s+){3,}[A-ZÇĞİÖŞÜ]$/i.test(name)) {
    name = name.replace(/\s+/g, '');
    if (name === 'ÖMERÖNDER') return 'ÖMER ÖNDER';
  }
  const knownFixes: Record<string, string> = {
    'RUMEYSADOĞRU': 'RUMEYSA DOĞRU',
    'EMİNEAYŞE AY': 'EMİNE AYŞE AY',
    'BURAK BAYRAKDAROĞUU': 'BURAK BAYRAKDAROĞLU',
    'ELİF TUÇDO AN': 'ELİF TUÇDOĞAN',
    'ŞEYMA GÜN DÜZ': 'ŞEYMA GÜNDÜZ',
    'AYT* İSLEK': 'AYTUĞ İŞLEK',
    'EMİR EKRE MAKGÜN': 'EMİR EKREM AKGÜN',
    'FATMAZEHRA ÜNLÜUYSAL': 'FATMA ZEHRA ÜNLÜUYSAL',
    'MANSURİRGAV': 'MANSUR İRGAV',
    'MUSTAFAAYKUT CANSIZ': 'MUSTAFA AYKUT CANSIZ',
    'ERTUĞRULERSÖZ': 'ERTUĞRUL ERSÖZ',
    'SA E ŞEYMA ÜNLÜUYSAL': 'SARE ŞEYMA ÜNLÜUYSAL',
    'P*NAR KAR BCAK': 'PINAR KARABACAK',
    'YUSUFALİAYDOĞAN': 'YUSUF ALİ AYDOĞAN',
    'ZEHRADEMİRDÖYEN': 'ZEHRA DEMİRDÖYEN',
    'CAHİT KENÇ Ö': 'CAHİT KENÇ'
  };
  if (knownFixes[name]) return knownFixes[name];
  return name;
}

export function normalizeTurkishText(str: string): string {
  return (str || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase();
}

export function normalizeCompactKey(str: string): string {
  return normalizeTurkishText(str)
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function normalizeExamNameKey(str: string): string {
  return normalizeTurkishText(str)
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractGradeAndSection(rawClass: string): {
  grade: string;
  section: string;
  isSectionMissing: boolean;
  normalized: string;
} {
  const cleaned = (rawClass || '').replace(/\s+/g, '').toUpperCase();
  if (!cleaned) {
    return { grade: '', section: '', isSectionMissing: true, normalized: '' };
  }

  const m = cleaned.match(/^(\d{1,2})\s*[-/_]?\s*([A-ZÇĞİÖŞÜ0-9?*]*)$/i);
  if (!m) {
    return { grade: '', section: '', isSectionMissing: true, normalized: cleaned };
  }

  const grade = m[1];
  const rawSec = (m[2] || '').toUpperCase();
  const isMissing = !rawSec || /^X+$/.test(rawSec) || /^\?+$/.test(rawSec) || rawSec === '-';
  return {
    grade,
    section: isMissing ? '' : rawSec,
    isSectionMissing: isMissing,
    normalized: isMissing ? `${grade}-XX` : `${grade}-${rawSec}`
  };
}

function parseStudentHeaderLine(
  studentLine: string,
  fallbackGrade: string
): { rawStudentName: string; studentNo: string; className: string } | null {
  const trimmed = (studentLine || '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;

  // Case 1: "<NAME> <NUMBER> <CLASS>" — supports single-letter (5-A), missing-section (5-XX, 7-XX, 8-XX), or multi-char (10-A1, 5/B)
  const fullMatch = trimmed.match(
    /^(.*?)\s+(\d+)\s+([0-9]{1,2}\s*[-/_]?\s*[A-ZÇĞİÖŞÜa-zçğıöşü0-9?*]{1,4})\s*$/i
  );
  if (fullMatch && fullMatch[1].trim()) {
    const rawNo = fullMatch[2].trim();
    const className = fullMatch[3].replace(/\s+/g, '').toUpperCase();
    return {
      rawStudentName: fullMatch[1].trim(),
      studentNo: rawNo === '0' ? '' : rawNo,
      className
    };
  }

  // Case 2: "<NAME> <NUMBER> <GRADE_ONLY_OR_DASH>" e.g. "ALİ VELİ 42 5-" or "ALİ VELİ 42 -" or "ALİ VELİ 42"
  const noClassMatch = trimmed.match(/^(.*?)\s+(\d+)(?:\s+([0-9]{1,2}[-/_]?|[-–?]+))?\s*$/);
  if (noClassMatch && noClassMatch[1].trim()) {
    const rawNo = noClassMatch[2].trim();
    const trailing = (noClassMatch[3] || '').replace(/[^0-9]/g, '');
    const grade = trailing || fallbackGrade;
    return {
      rawStudentName: noClassMatch[1].trim(),
      studentNo: rawNo === '0' ? '' : rawNo,
      className: grade ? `${grade}-XX` : ''
    };
  }

  // Case 3: "<NAME> <CLASS>" (missing student number completely)
  const noNumMatch = trimmed.match(
    /^(.*?)\s+([0-9]{1,2}\s*[-/_]\s*[A-ZÇĞİÖŞÜa-zçğıöşü0-9?*]{1,4}|[0-9]{1,2}[A-ZÇĞİÖŞÜa-zçğıöşü]{1,2})\s*$/i
  );
  if (noNumMatch && noNumMatch[1].trim()) {
    return {
      rawStudentName: noNumMatch[1].trim(),
      studentNo: '',
      className: noNumMatch[2].replace(/\s+/g, '').toUpperCase()
    };
  }

  // Case 4: Name only (both number and class missing on header line)
  if (trimmed.length >= 2 && !/^(Puan|Ders|Toplam|Katılımlar)/i.test(trimmed)) {
    return {
      rawStudentName: trimmed,
      studentNo: '',
      className: fallbackGrade ? `${fallbackGrade}-XX` : ''
    };
  }

  return null;
}

export interface ParsedOutcomeQuestionDetail {
  no: number;
  dc?: string;
  oc?: string;
  result: '+' | '-' | 'b';
}

export interface ParsedExamOutcomeItem {
  subject: string;
  outcome: string;
  totalQuestions: number;
  correct: number;
  wrong: number;
  empty: number;
  successPercent: number;
  questionDetails?: ParsedOutcomeQuestionDetail[];
}

function detectAnalysisSubjectHeader(line: string): { subject: string; isQuestionHeader: boolean } | null {
  const l = (line || '').trim();
  if (!l) return null;
  // Ignore optical answer-key strings like "Sözel (TÜR) DCABDABcDabdCDdBAcaD"
  if (/\b[A-Ea-e*]{8,}\b/.test(l)) return null;

  const isQuestionHeader = /\bD\.?C\.?\s+[ÖO]\.?C\.?/i.test(l);
  const isAggHeader = /\bS\s+D\s+Y(?:\s+B%?)?\b/i.test(l);

  // Category lines: "Sözel (TÜR) ( B Kitapçığı )", "Sayısal (MAT) ( A Kitapçığı )", etc.
  if (/^S[öo]zel\s*\((?:T[ÜU]R|T[ÜU]RK[ÇC]E)\)/i.test(l)) {
    return { subject: 'Türkçe', isQuestionHeader };
  }
  if (/^S[öo]zel\s*\((?:SOS|TAR|[İI]NK)\)/i.test(l)) {
    return { subject: 'Sosyal Bilgiler', isQuestionHeader };
  }
  if (/^S[öo]zel\s*\((?:D[İI]N|DKAB)\)/i.test(l)) {
    return { subject: 'Din Kültürü', isQuestionHeader };
  }
  if (/^S[öo]zel\s*\((?:[İI]NG|YAB)\)/i.test(l)) {
    return { subject: 'İngilizce', isQuestionHeader };
  }
  if (/^Say[ıi]sal\s*\((?:MAT)\)/i.test(l)) {
    return { subject: 'Matematik', isQuestionHeader };
  }
  if (/^Say[ıi]sal\s*\((?:FEN)\)/i.test(l)) {
    return { subject: 'Fen', isQuestionHeader };
  }

  // Subject column headers: "Türkçe S D Y B%" or "Türkçe DC ÖC ?"
  if (isAggHeader || isQuestionHeader) {
    if (/^T[üu]rk[çc]e\b/i.test(l)) return { subject: 'Türkçe', isQuestionHeader };
    if (/^(?:SOSYAL\s+B[İI]LG[İI]LER|Tarih|T\.?C\.?\s*[İI]nk[ıi]lap|[İI]nk[ıi]lap\s+Tarihi)\b/i.test(l)) {
      return { subject: 'Sosyal Bilgiler', isQuestionHeader };
    }
    if (/^(?:Din\s+K\.?\s*ve\s*A\.?B\.?|Din\s+K[üu]lt[üu]r[üu])\b/i.test(l)) {
      return { subject: 'Din Kültürü', isQuestionHeader };
    }
    if (/^(?:[İI]ngilizce|Yabanc[ıi]\s+Dil)\b/i.test(l)) {
      return { subject: 'İngilizce', isQuestionHeader };
    }
    if (/^Matematik\b/i.test(l)) return { subject: 'Matematik', isQuestionHeader };
    if (/^Fen(?:\s+Bilimleri)?\b/i.test(l)) return { subject: 'Fen', isQuestionHeader };
  }

  return null;
}

function isAnalysisNoiseLine(line: string): boolean {
  const l = (line || '').trim();
  if (!l) return true;
  if (/^--\s*\d+\s*of\s*\d+\s*--$/i.test(l)) return true;
  if (/^Powered by/i.test(l)) return true;
  if (/^DERSLERE\s+G[ÖO]RE\s+ANAL[İI]Z$/i.test(l)) return true;
  if (/^(?:Soru\s+)?(?:Kazan[ıi]m\s+)?(?:D\.?C\.?\s+[ÖO]\.?C\.?(?:\s+\?)?|S\s+D\s+Y(?:\s+B%?)?)$/i.test(l)) return true;
  if (/^Sayfa\s+\d+/i.test(l)) return true;
  if (/^(?:Cevap\s+Anh\.|Soru\s+No\s+1234|Öğr\.\s+Sınıf\s+Kurum)/i.test(l)) return true;
  if (/^BOLU\s*\/|OKULU$/i.test(l)) return true;
  return false;
}

function parseQuestionOutcomeRow(
  line: string,
  inQuestionMode: boolean
): {
  no: number;
  outcomeText: string;
  dc: string;
  oc: string;
  result: '+' | '-' | 'b';
} | null {
  const trimmed = (line || '').replace(/\s+/g, ' ').trim();
  // Must start with a question number 1..120
  const qNumMatch = trimmed.match(/^(\d{1,3})\s+(.+)$/);
  if (!qNumMatch) return null;

  const no = parseInt(qNumMatch[1], 10);
  if (!Number.isFinite(no) || no < 1 || no > 120) return null;

  let rest = qNumMatch[2].trim();
  const hasBracketTag = /^\[\d+\]\s*/.test(rest);
  rest = rest.replace(/^\[\d+\]\s*/, '').trim();
  if (rest.length < 3) return null;

  const allowLooseSuffix = inQuestionMode || hasBracketTag;

  // Pattern 1: "<outcome> <DC> <ÖC> <status>" e.g. "... D D +", "... A C -", "... C - -", "... B * -"
  const m3 = rest.match(/^(.+?)\s+([A-EİIX])\s+([A-Ea-e*._\-])\s+([+\-✓✔✗✕×bB.])$/);
  if (m3 && m3[1].trim().length >= 3) {
    const outcomeText = m3[1].trim();
    const dc = m3[2].toUpperCase();
    const rawOc = m3[3];
    const status = m3[4];

    if (status === '+' || status === '✓' || status === '✔') {
      return {
        no,
        outcomeText,
        dc,
        oc: /[A-Ea-e]/.test(rawOc) ? rawOc.toUpperCase() : '',
        result: '+'
      };
    }
    if (
      status === 'b' ||
      status === 'B' ||
      status === '.' ||
      rawOc === '-' ||
      rawOc === '.' ||
      rawOc === '_'
    ) {
      return { no, outcomeText, dc, oc: '', result: 'b' };
    }
    return {
      no,
      outcomeText,
      dc,
      oc: rawOc.toUpperCase(),
      result: '-'
    };
  }

  // Pattern 2: "<outcome> <DC> Boş [status]"
  const mBos = rest.match(/^(.+?)\s+([A-EİIX])\s+(?:Boş|BOŞ|boş|BŞ)(?:\s+([+\-bB.]))?$/);
  if (mBos && mBos[1].trim().length >= 3) {
    return { no, outcomeText: mBos[1].trim(), dc: mBos[2].toUpperCase(), oc: '', result: 'b' };
  }

  // Pattern 3: "<outcome> <DC> <status>" where ÖC cell was left blank (e.g. "... D -" or "... İ +")
  const m2Status = rest.match(/^(.+?)\s+([A-EİIX])\s+([+\-✓✔✗✕×._])$/);
  if (m2Status && m2Status[1].trim().length >= 3) {
    const outcomeText = m2Status[1].trim();
    const dc = m2Status[2].toUpperCase();
    const status = m2Status[3];
    if (status === '+' || status === '✓' || status === '✔') {
      return {
        no,
        outcomeText,
        dc,
        oc: dc === 'İ' || dc === 'X' ? '' : dc,
        result: '+'
      };
    }
    return { no, outcomeText, dc, oc: '', result: 'b' };
  }

  // Pattern 4: "<outcome> <DC> <ÖC>" when '?' glyph was omitted / drawn as vector icon
  if (allowLooseSuffix) {
    const m2Ans = rest.match(/^(.+?)\s+([A-EİIX])\s+([A-Ea-e*._\-])$/);
    if (m2Ans && m2Ans[1].trim().length >= 4) {
      const outcomeText = m2Ans[1].trim();
      const dc = m2Ans[2].toUpperCase();
      const rawOc = m2Ans[3];
      if (rawOc === '-' || rawOc === '.' || rawOc === '_') {
        return { no, outcomeText, dc, oc: '', result: 'b' };
      }
      if (dc === 'İ' || dc === 'X') {
        return { no, outcomeText, dc, oc: rawOc.toUpperCase(), result: '+' };
      }
      const ocUp = rawOc.toUpperCase();
      return {
        no,
        outcomeText,
        dc,
        oc: ocUp,
        result: ocUp === dc ? '+' : '-'
      };
    }

    // Pattern 5: "<outcome> <DC>" only (student left question blank so both ÖC & ? cells are empty)
    const m1Dc = rest.match(/^(.+?)\s+([A-EİIX])$/);
    if (m1Dc && m1Dc[1].trim().length >= 4) {
      return { no, outcomeText: m1Dc[1].trim(), dc: m1Dc[2].toUpperCase(), oc: '', result: 'b' };
    }
  }

  return null;
}

function parseDerslereGoreAnalizLines(lines: string[]): ParsedExamOutcomeItem[] {
  const analizIdx = lines.findIndex(l => /DERSLERE\s+G[ÖO]RE\s+ANAL[İI]Z/i.test(l));
  if (analizIdx === -1) return [];

  const aggregatedOutcomes: ParsedExamOutcomeItem[] = [];
  const questionOutcomeMap = new Map<string, ParsedExamOutcomeItem>();

  let currentSubj = 'Türkçe';
  let inQuestionMode = false;
  let pendingLine = '';
  let pendingDepth = 0;

  const recordQuestionRow = (parsed: {
    no: number;
    outcomeText: string;
    dc: string;
    oc: string;
    result: '+' | '-' | 'b';
  }) => {
    inQuestionMode = true;
    const normOutcomeKey = normalizeTurkishText(parsed.outcomeText)
      .replace(/\s+/g, ' ')
      .trim();
    const mapKey = `${currentSubj}|||${normOutcomeKey}`;
    let entry = questionOutcomeMap.get(mapKey);
    if (!entry) {
      entry = {
        subject: currentSubj,
        outcome: parsed.outcomeText,
        totalQuestions: 0,
        correct: 0,
        wrong: 0,
        empty: 0,
        successPercent: 0,
        questionDetails: []
      };
      questionOutcomeMap.set(mapKey, entry);
    }
    entry.totalQuestions += 1;
    if (parsed.result === '+') entry.correct += 1;
    else if (parsed.result === '-') entry.wrong += 1;
    else entry.empty += 1;

    entry.successPercent =
      entry.totalQuestions > 0 ? Math.round((entry.correct / entry.totalQuestions) * 100) : 0;

    if (!entry.questionDetails) entry.questionDetails = [];
    entry.questionDetails.push({
      no: parsed.no,
      dc: parsed.dc,
      oc: parsed.oc,
      result: parsed.result
    });
  };

  for (let i = analizIdx + 1; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;

    // Subject header check (must run before noise check)
    const subjHeader = detectAnalysisSubjectHeader(l);
    if (subjHeader) {
      currentSubj = subjHeader.subject;
      if (subjHeader.isQuestionHeader) inQuestionMode = true;
      pendingLine = '';
      pendingDepth = 0;
      continue;
    }

    if (isAnalysisNoiseLine(l)) continue;

    // Skip left-panel score rows if a 2-column PDF interleaved left & right columns
    if (
      /^(?:Öğrenci\s+Numara\s+Sınıf|Katılımlar:|Toplam:|Puan|Ders\s+Soru\s+Doğru)/i.test(l) ||
      /^(?:LGS|TYT|AYT|KPSS|AGS)\s+[\d,.]+/i.test(l) ||
      /^(?:Türkçe|SOSYAL BİLGİLER|Tarih|T\.C\.\s*İnkılap|Din K\.ve A\.B\.|İngilizce|Matematik|Fen)\s+\d+\s+\d+\s+\d+\s+[-+]?[\d,.]+/i.test(l)
    ) {
      continue;
    }

    // If we have a buffered multi-line row, try completing it first
    if (pendingLine) {
      // Check if current line starts a brand new complete question row on its own
      const standaloneQ = parseQuestionOutcomeRow(l, inQuestionMode);
      if (standaloneQ) {
        pendingLine = '';
        pendingDepth = 0;
        recordQuestionRow(standaloneQ);
        continue;
      }

      const combined = `${pendingLine} ${l}`.replace(/\s+/g, ' ').trim();
      const combinedQ = parseQuestionOutcomeRow(combined, inQuestionMode || /^\d{1,3}\s+\[\d+\]/.test(combined));
      if (combinedQ) {
        pendingLine = '';
        pendingDepth = 0;
        recordQuestionRow(combinedQ);
        continue;
      }

      const combinedAgg = combined.match(/^(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/);
      if (combinedAgg && combinedAgg[1].trim().length >= 3 && !/^\d+\s+\[\d+\]/.test(combinedAgg[1])) {
        const s = parseInt(combinedAgg[2], 10);
        const d = parseInt(combinedAgg[3], 10);
        const y = parseInt(combinedAgg[4], 10);
        const bPct = parseInt(combinedAgg[5], 10);
        if (s > 0 && d + y <= s && bPct <= 100) {
          aggregatedOutcomes.push({
            subject: currentSubj,
            outcome: combinedAgg[1].trim(),
            totalQuestions: s,
            correct: d,
            wrong: y,
            empty: Math.max(0, s - d - y),
            successPercent: bPct
          });
          pendingLine = '';
          pendingDepth = 0;
          continue;
        }
      }

      // If this line starts a new question number while pending didn't finish, switch buffer to this line
      if (/^\d{1,3}\s+(?:\[\d+\]|\S)/.test(l)) {
        pendingLine = l;
        pendingDepth = 1;
      } else if (pendingDepth < 3) {
        pendingLine = combined;
        pendingDepth += 1;
      } else {
        pendingLine = '';
        pendingDepth = 0;
      }
      continue;
    }

    // 1. Try Format A: Aggregated "S | D | Y | B%" row
    const outMatch = l.match(/^(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/);
    if (outMatch && outMatch[1].trim().length >= 3 && !/^\d{1,3}\s+\[\d+\]/.test(outMatch[1])) {
      const outcomeText = outMatch[1].trim();
      const s = parseInt(outMatch[2], 10);
      const d = parseInt(outMatch[3], 10);
      const y = parseInt(outMatch[4], 10);
      const bPct = parseInt(outMatch[5], 10);
      if (s > 0 && d + y <= s && bPct <= 100) {
        aggregatedOutcomes.push({
          subject: currentSubj,
          outcome: outcomeText,
          totalQuestions: s,
          correct: d,
          wrong: y,
          empty: Math.max(0, s - d - y),
          successPercent: bPct
        });
        continue;
      }
    }

    // 2. Try Format B: Question-by-question "No [1] Outcome DC ÖC ?" row
    const qRow = parseQuestionOutcomeRow(l, inQuestionMode);
    if (qRow) {
      recordQuestionRow(qRow);
      continue;
    }

    // 3. Buffer potentially wrapped line (e.g. long outcome text or standalone question number)
    if (
      inQuestionMode ||
      /^\d{1,3}\s+\[\d+\]/.test(l) ||
      (/^\d{1,3}$/.test(l) && parseInt(l, 10) >= 1 && parseInt(l, 10) <= 120)
    ) {
      pendingLine = l;
      pendingDepth = 1;
    }
  }

  // Finalize question-by-question outcomes sorted by first question number
  const qOutcomes = Array.from(questionOutcomeMap.values()).map(item => ({
    ...item,
    questionDetails: item.questionDetails
      ? [...item.questionDetails].sort((a, b) => a.no - b.no)
      : undefined
  }));

  if (qOutcomes.length > 0 && aggregatedOutcomes.length === 0) {
    return qOutcomes;
  }
  if (aggregatedOutcomes.length > 0 && qOutcomes.length === 0) {
    return aggregatedOutcomes;
  }
  return [...aggregatedOutcomes, ...qOutcomes];
}

export function parseSonucBelgesiBlocksClient(rawText: string) {
  if (!/SONUÇ BELGESİ/i.test(rawText)) return null;
  const rawBlocks = rawText
    .split(/SONUÇ BELGESİ/i)
    .map(b => b.trim())
    .filter(Boolean);
  if (rawBlocks.length === 0) return null;

  // Merge multi-page continuation blocks (e.g., page 2 of a 90-question report that repeats SONUÇ BELGESİ without a new score table)
  const blocks: string[] = [];
  for (const rb of rawBlocks) {
    const hasStudentHeader = /Öğrenci\s+Numara\s+Sınıf/i.test(rb);
    const hasScoreTable = /^Toplam:/im.test(rb) || /^(?:LGS|TYT|AYT|KPSS|AGS)\s+[\d,.]+/im.test(rb);
    if (!hasStudentHeader && !hasScoreTable && blocks.length > 0) {
      blocks[blocks.length - 1] = `${blocks[blocks.length - 1]}\n${rb}`;
    } else {
      blocks.push(rb);
    }
  }

  const today = new Date().toISOString().split('T')[0];
  const examTitles = new Set<string>();
  const students: any[] = [];
  // Track observed question counts per grade and subject so omitted (blank) subjects get accurate empty counts
  const observedMaxQByGrade: Record<string, Record<string, number>> = {};

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);
    if (lines.length < 5) continue;

    if (lines[0] && lines[0].length > 2 && !/BOLU|OKULU|Öğrenci/i.test(lines[0])) {
      examTitles.add(lines[0]);
    }

    // Infer grade from block title (e.g., "5. SINIF MODEL SD-2") as fallback when class is missing
    const titleGradeMatch = (lines[0] || '').match(/\b([5-9]|1[0-2])\s*\.\s*SINIF/i);
    const fallbackGrade = titleGradeMatch ? titleGradeMatch[1] : '';

    const headerIdx = lines.findIndex(l => /Öğrenci\s+Numara\s+Sınıf/i.test(l));
    if (headerIdx === -1 || headerIdx + 1 >= lines.length) continue;

    // Handle rare case where student header wraps across two lines
    let studentLine = lines[headerIdx + 1];
    let parsedHeader = parseStudentHeaderLine(studentLine, fallbackGrade);
    if (!parsedHeader && headerIdx + 2 < lines.length && !/^Puan/i.test(lines[headerIdx + 2])) {
      studentLine = `${lines[headerIdx + 1]} ${lines[headerIdx + 2]}`;
      parsedHeader = parseStudentHeaderLine(studentLine, fallbackGrade);
    }
    if (!parsedHeader) continue;

    const rawStudentName = parsedHeader.rawStudentName;
    const studentName = cleanOpticalStudentName(rawStudentName);
    const studentNo = parsedHeader.studentNo;
    const className = parsedHeader.className || (fallbackGrade ? `${fallbackGrade}-XX` : '');
    const gradeInfo = extractGradeAndSection(className);
    const effectiveGrade = gradeInfo.grade || fallbackGrade;

    let score = 0;
    let rankInClass = '';
    let rankInSchool = '';
    let rankInDistrict = '';
    let rankInProvince = '';
    let rankGeneral = '';

    const scoreLine = lines.find(l => /^(LGS|TYT|AYT|KPSS|AGS)\s+[\d,.]+/i.test(l));
    const katilimLine = lines.find(l => /^Katılımlar:/i.test(l));

    if (scoreLine) {
      const parts = scoreLine.split(/\s+/);
      if (parts[1]) score = parseFloat(parts[1].replace(',', '.')) || 0;
      const katParts = katilimLine
        ? katilimLine.replace(/^Katılımlar:\s*/i, '').split(/\s+/)
        : [];
      if (parts[3]) rankInClass = katParts[0] ? `${parts[3]} / ${katParts[0]}` : parts[3];
      if (parts[4]) rankInSchool = katParts[1] ? `${parts[4]} / ${katParts[1]}` : parts[4];
      if (parts[5]) rankInDistrict = katParts[2] ? `${parts[5]} / ${katParts[2]}` : parts[5];
      if (parts[6]) rankInProvince = katParts[3] ? `${parts[6]} / ${katParts[3]}` : parts[6];
      if (parts[7]) rankGeneral = katParts[4] ? `${parts[7]} / ${katParts[4]}` : parts[7];
    }

    // Detect total questions from Toplam row (75 vs 90) before assigning defaults to omitted subjects
    let totalQuestionsInExam = 90;
    let totalNet = 0;
    let hasToplamRow = false;

    for (const line of lines) {
      if (/^Toplam:/i.test(line)) {
        const tParts = line.replace(/^Toplam:\s*/i, '').split(/\s+/);
        if (tParts.length >= 1) {
          const parsedTotalQ = parseInt(tParts[0], 10);
          if (parsedTotalQ > 0) totalQuestionsInExam = parsedTotalQ;
        }
        if (tParts.length >= 4) {
          totalNet = parseFloat(tParts[3].replace(',', '.')) || 0;
          hasToplamRow = true;
        }
        break;
      }
    }

    const is75QuestionFormat = totalQuestionsInExam === 75;
    const defaultMaxQ: Record<string, number> = {
      Türkçe: is75QuestionFormat ? 15 : 20,
      'Sosyal Bilgiler': 10,
      'Din Kültürü': 10,
      İngilizce: 10,
      Matematik: is75QuestionFormat ? 15 : 20,
      Fen: is75QuestionFormat ? 15 : 20
    };

    const scores: Record<string, number> = {
      Türkçe: 0,
      'Sosyal Bilgiler': 0,
      'Din Kültürü': 0,
      İngilizce: 0,
      Matematik: 0,
      Fen: 0
    };

    const detailedScores: Record<string, { d: number; y: number; b: number; net: number }> = {
      Türkçe: { d: 0, y: 0, b: defaultMaxQ['Türkçe'], net: 0 },
      'Sosyal Bilgiler': { d: 0, y: 0, b: defaultMaxQ['Sosyal Bilgiler'], net: 0 },
      'Din Kültürü': { d: 0, y: 0, b: defaultMaxQ['Din Kültürü'], net: 0 },
      İngilizce: { d: 0, y: 0, b: defaultMaxQ['İngilizce'], net: 0 },
      Matematik: { d: 0, y: 0, b: defaultMaxQ['Matematik'], net: 0 },
      Fen: { d: 0, y: 0, b: defaultMaxQ['Fen'], net: 0 }
    };

    const seenSubjects = new Set<string>();

    for (const line of lines) {
      if (/^Toplam:/i.test(line)) break;

      const subjMatch = line.match(
        /^(Türkçe|SOSYAL BİLGİLER|Tarih|T\.C\.\s*İnkılap.*?|İnkılap Tarihi|Din K\.ve A\.B\.|Din Kültürü.*?|İngilizce|Matematik|Fen(?:\s+Bilimleri)?)\s+(\d+)\s+(\d+)\s+(\d+)\s+([-+]?[\d,.]+)\s+([-+]?[\d,.]+)/i
      );
      if (subjMatch) {
        const rawSubj = subjMatch[1];
        const soru = parseInt(subjMatch[2], 10);
        const dogru = parseInt(subjMatch[3], 10);
        const yanlis = parseInt(subjMatch[4], 10);
        const net = parseFloat(subjMatch[5].replace(',', '.')) || 0;
        const bos = Math.max(0, soru - dogru - yanlis);

        let normSubj = rawSubj;
        if (/SOSYAL|Tarih|İnkılap/i.test(rawSubj)) normSubj = 'Sosyal Bilgiler';
        else if (/Din/i.test(rawSubj)) normSubj = 'Din Kültürü';
        else if (/Türkçe/i.test(rawSubj)) normSubj = 'Türkçe';
        else if (/İngilizce/i.test(rawSubj)) normSubj = 'İngilizce';
        else if (/Matematik/i.test(rawSubj)) normSubj = 'Matematik';
        else if (/Fen/i.test(rawSubj)) normSubj = 'Fen';

        scores[normSubj] = net;
        detailedScores[normSubj] = { d: dogru, y: yanlis, b: bos, net };
        seenSubjects.add(normSubj);

        if (effectiveGrade && soru > 0) {
          if (!observedMaxQByGrade[effectiveGrade]) observedMaxQByGrade[effectiveGrade] = {};
          observedMaxQByGrade[effectiveGrade][normSubj] = soru;
        }
      }
    }

    if (!hasToplamRow) {
      totalNet =
        Math.round(Object.values(scores).reduce((sum, val) => sum + val, 0) * 100) / 100;
    }

    const outcomes = parseDerslereGoreAnalizLines(lines);

    const weakTopics = outcomes
      .filter(o => o.successPercent < 50)
      .map(o => `${o.subject}: ${o.outcome}`);

    const topicMistakesBySubject: Record<string, string[]> = {};
    outcomes
      .filter(o => o.successPercent < 50)
      .forEach(o => {
        if (!topicMistakesBySubject[o.subject]) topicMistakesBySubject[o.subject] = [];
        topicMistakesBySubject[o.subject].push(o.outcome);
      });

    students.push({
      studentName,
      rawStudentName,
      studentNo,
      className,
      isMissingSection: gradeInfo.isSectionMissing,
      effectiveGrade,
      seenSubjects: Array.from(seenSubjects),
      totalNet,
      score,
      rankInClass,
      rankInSchool,
      rankInDistrict,
      rankInProvince,
      rankGeneral,
      scores,
      detailedScores,
      outcomes,
      weakTopics,
      topicMistakesBySubject
    });
  }

  if (students.length === 0) return null;

  // Backfill exact blank-subject question counts using observed maxQ from peers in the same grade
  for (const st of students) {
    const gradeMaxQ = observedMaxQByGrade[st.effectiveGrade || ''];
    if (gradeMaxQ) {
      const seen = new Set<string>(st.seenSubjects || []);
      for (const [subj, maxQ] of Object.entries(gradeMaxQ)) {
        if (!seen.has(subj) && st.detailedScores[subj]) {
          st.detailedScores[subj] = { d: 0, y: 0, b: maxQ, net: 0 };
        }
      }
    }
    delete st.seenSubjects;
    delete st.effectiveGrade;
  }

  const titlesArr = Array.from(examTitles);
  const examName =
    titlesArr.length === 1
      ? titlesArr[0]
      : titlesArr.length > 1
        ? 'Kurumsal Deneme Sınavı (Tüm Sınıflar)'
        : 'Kurumsal Deneme Sınavı';

  return {
    examName,
    examType: 'LGS' as const,
    examDate: today,
    students
  };
}

export function parseExamTextClientFallback(rawText: string) {
  const sonucResult = parseSonucBelgesiBlocksClient(rawText);
  if (sonucResult && sonucResult.students.length > 0) {
    return sonucResult;
  }

  const lines = rawText
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);
  let examName = 'Kurumsal Deneme Sınavı';
  let examType: 'LGS' | 'TYT' | 'AYT' | 'KPSS' | 'AGS' = 'LGS';
  const today = new Date().toISOString().split('T')[0];

  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const l = lines[i];
    if (l.toLowerCase().includes('lgs')) {
      examType = 'LGS';
      examName = l;
      break;
    } else if (l.toLowerCase().includes('tyt') || l.toLowerCase().includes('yks')) {
      examType = 'TYT';
      examName = l;
      break;
    } else if (l.toLowerCase().includes('ayt')) {
      examType = 'AYT';
      examName = l;
      break;
    } else if (
      l.toLowerCase().includes('deneme') ||
      l.toLowerCase().includes('karne') ||
      l.toLowerCase().includes('sınav')
    ) {
      examName = l;
    }
  }

  const students: any[] = [];

  for (const line of lines) {
    const studentMatch = line.match(
      /(?:^\d+\s+)?(?:(\d{1,5})\s+)?([A-ZÇĞİÖŞÜa-zçğıöşü*\s]{4,35})\s+((?:[5-9]|10|11|12)[/-]?[A-Z]{1,2}|5A|6A|7A|8A|5B|6B|7B|8B)\s+(.*)/i
    );
    if (studentMatch) {
      const studentNo = studentMatch[1] || '';
      const studentName = studentMatch[2].trim();
      const className = studentMatch[3].toUpperCase().replace('/', '').replace('-', '');
      const rest = studentMatch[4].trim();

      const numbers = (rest.match(/[-+]?[0-9]*[.,]?[0-9]+/g) || []).map(n =>
        parseFloat(n.replace(',', '.'))
      );
      if (numbers.length >= 2) {
        let totalNet = 0;
        let score = 0;
        const scores: Record<string, number> = {};

        if (examType === 'LGS') {
          const subNames = [
            'Türkçe',
            'Matematik',
            'Fen',
            'Sosyal Bilgiler',
            'İngilizce',
            'Din Kültürü'
          ];
          subNames.forEach((sName, idx) => {
            if (idx < numbers.length) {
              scores[sName] = numbers[idx];
            }
          });
          totalNet =
            numbers[numbers.length - 2] ?? Object.values(scores).reduce((a, b) => a + b, 0);
          score = numbers[numbers.length - 1] || 0;
        } else {
          const subNames = ['Türkçe', 'Sosyal Bilgiler', 'Temel Matematik', 'Fen Bilimleri'];
          subNames.forEach((sName, idx) => {
            if (idx < numbers.length) {
              scores[sName] = numbers[idx];
            }
          });
          totalNet =
            numbers[numbers.length - 1] ?? Object.values(scores).reduce((a, b) => a + b, 0);
        }

        students.push({
          studentName,
          className,
          studentNo,
          totalNet: Math.round(totalNet * 100) / 100,
          score: Math.round(score * 100) / 100,
          scores,
          detailedScores: {},
          weakTopics: []
        });
      }
    }
  }

  return {
    examName,
    examType,
    examDate: today,
    students
  };
}

// ============================================================================
// Multi-Signal Smart Student Matching Engine (Roster Alignment)
// Handles: SOYAD AD inversion, optical '*' wildcards, concatenated names,
// truncated surnames/given names, missing sections (5-XX, 7-XX, 8-XX),
// missing or bogus student numbers (0, 130000), and 1-to-1 conflict resolution.
// ============================================================================

export interface RosterStudentEntry {
  key: string;
  name: string;
  nameOnly: string;
  studentNo: string;
  className: string;
}

export interface StudentMatchResult {
  match: RosterStudentEntry | null;
  status: 'matched' | 'fuzzy' | 'unmatched';
  confidence: number; // 0..100
  reason: string;
  classWasCorrected: boolean;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

// Wildcard-aware edit distance where '*' in pattern matches 0..3 characters with minimal cost
function wildcardEditDistance(pattern: string, target: string): number {
  if (!pattern.includes('*')) return levenshteinDistance(pattern, target);
  const m = pattern.length;
  const n = target.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(9999));
  dp[0][0] = 0;
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    dp[i][0] = pattern[i - 1] === '*' ? dp[i - 1][0] + 0.15 : dp[i - 1][0] + 1;
  }

  for (let i = 1; i <= m; i++) {
    const ch = pattern[i - 1];
    for (let j = 1; j <= n; j++) {
      if (ch === '*') {
        // '*' can consume 0, 1, 2, or 3 target characters at tiny penalty
        let best = dp[i - 1][j] + 0.2;
        for (let k = 1; k <= 3 && j - k >= 0; k++) {
          const cand = dp[i - 1][j - k] + 0.15 * k;
          if (cand < best) best = cand;
        }
        dp[i][j] = best;
      } else {
        const cost = ch === target[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
  }
  return dp[m][n];
}

function diceBigrams(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) || 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const c = counts.get(bg) || 0;
    if (c > 0) {
      overlap++;
      counts.set(bg, c - 1);
    }
  }
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}

function stringSimilarity(pRaw: string, sClean: string): number {
  if (!pRaw || !sClean) return 0;
  const pClean = pRaw.replace(/\*/g, '');
  if (!pClean) return 0;
  if (pClean === sClean) return 1;

  // Optical forms often truncate at ~18-21 characters (e.g. "MEHMET EYMEN ÇOLAKOG")
  const maxLen = Math.max(pClean.length, sClean.length);
  const minLen = Math.min(pClean.length, sClean.length);

  if (pRaw.includes('*')) {
    const dist = wildcardEditDistance(pRaw, sClean);
    const baseSim = Math.max(0, 1 - dist / Math.max(sClean.length, pRaw.length));
    // Also check if pRaw matches a prefix of sClean (truncated + wildcard like "YEŞİLORM* ABDÜLKADİ")
    if (sClean.length > pClean.length + 1) {
      const prefDist = wildcardEditDistance(pRaw, sClean.slice(0, Math.min(sClean.length, pClean.length + 4)));
      const prefSim = Math.max(0, 1 - prefDist / Math.max(pClean.length + 2, 1)) * 0.96;
      return Math.max(baseSim, prefSim);
    }
    return baseSim;
  }

  // Exact prefix match for truncated long names (min 5 chars or >=75% of target)
  if (sClean.startsWith(pClean) && pClean.length >= 5 && pClean.length / sClean.length >= 0.72) {
    return 0.93 + 0.05 * (pClean.length / sClean.length);
  }
  if (pClean.startsWith(sClean) && sClean.length >= 5 && sClean.length / pClean.length >= 0.72) {
    return 0.9 + 0.05 * (sClean.length / pClean.length);
  }

  const dist = levenshteinDistance(pClean, sClean);
  const levSim = Math.max(0, 1 - dist / maxLen);
  const diceSim = diceBigrams(pClean, sClean);

  // Small extra credit when almost all chars match in prefix (e.g., "AYTEKİ" vs "AYTEKIN")
  if (minLen >= 4 && (sClean.startsWith(pClean) || pClean.startsWith(sClean))) {
    return Math.max(levSim, diceSim * 0.95, 0.85 * (minLen / maxLen) + 0.1);
  }

  return Math.max(levSim, diceSim * 0.92);
}

function tokenizePreservingWildcard(raw: string): string[] {
  return normalizeTurkishText(raw)
    .replace(/[^a-z*\s]/g, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length > 0 && t !== '*');
}

function computeNameSimilarity(pdfRawName: string, rosterNameOnly: string): {
  score: number;
  tag: string;
} {
  const pTokensRaw = tokenizePreservingWildcard(pdfRawName);
  const pTokensAlpha = pTokensRaw.map(t => t.replace(/\*/g, '')).filter(Boolean);
  const sTokens = tokenizePreservingWildcard(rosterNameOnly)
    .map(t => t.replace(/\*/g, ''))
    .filter(Boolean);

  if (pTokensAlpha.length === 0 || sTokens.length === 0) {
    return { score: 0, tag: '' };
  }

  const pCompactRaw = pTokensRaw.join('');
  const pCompactAlpha = pTokensAlpha.join('');
  const sCompactForward = sTokens.join('');

  // 1. Exact forward compact match (catches YUSUFALİAYDOĞAN === yusufaliaydogan & split words like MEDİNE NUR AÇG IN)
  if (!pCompactRaw.includes('*') && pCompactAlpha === sCompactForward) {
    return { score: 1.0, tag: 'Tam Eşleşme' };
  }

  // 2. Exact order-independent token set match (catches SOYAD AD like ALTINTAŞ ZEHRA === ZEHRA ALTINTAŞ)
  const pSorted = [...pTokensAlpha].sort().join('|');
  const sSorted = [...sTokens].sort().join('|');
  if (!pCompactRaw.includes('*') && pSorted === sSorted) {
    return { score: 0.99, tag: 'Ad-Soyad Sıra Düzeltme' };
  }

  // 3. Build order permutations for concatenated comparisons (AD+SOYAD, SOYAD+AD, AD_ILK+SOYAD, SOYAD+AD_ILK, etc.)
  const sSurname = sTokens[sTokens.length - 1];
  const sGiven = sTokens.slice(0, -1);
  const sVariants = new Set<string>([
    sCompactForward,
    [sSurname, ...sGiven].join(''), // SOYAD + AD1 + AD2
    [...sGiven].reverse().concat(sSurname).join(''),
    [sSurname, ...[...sGiven].reverse()].join('')
  ]);
  // Also include 2-word reduced forms when roster has 3+ tokens (e.g. "MUHAMMET EMİN GÜVENMAN" -> "guvenmanemin", "mustafacansiz")
  if (sTokens.length >= 3) {
    for (const g of sGiven) {
      sVariants.add(`${g}${sSurname}`);
      sVariants.add(`${sSurname}${g}`);
    }
    // Initial + middle + surname (e.g. "M EMİN GÜVENMAN")
    sVariants.add(`${sGiven[0][0]}${sGiven.slice(1).join('')}${sSurname}`);
    sVariants.add(`${sSurname}${sGiven[0][0]}${sGiven.slice(1).join('')}`);
  }

  // Exact rotated concatenation match (e.g. SORKUNALİYAHYA === sorkun + ali + yahya, İŞLEKAYTUĞ === islek + aytug)
  if (!pCompactRaw.includes('*') && sVariants.has(pCompactAlpha)) {
    const isReduced = pCompactAlpha.length < sCompactForward.length;
    return {
      score: isReduced ? 0.93 : 0.985,
      tag: isReduced ? 'Kısa Ad Eşleşmesi' : 'Bitişik / Ters İsim'
    };
  }

  // 4. Best concatenated similarity across variants (handles wildcards '*', 1-2 char optical errors, truncation)
  let bestConcatSim = 0;
  for (const variant of sVariants) {
    const isReduced = variant.length < sCompactForward.length;
    const rawSim = stringSimilarity(pCompactRaw, variant);
    // Slightly discount reduced variants so full-name match always wins over partial-name match
    const weighted = isReduced ? rawSim * 0.95 : rawSim;
    if (weighted > bestConcatSim) bestConcatSim = weighted;
  }

  // Also test reversed PDF token concatenation against sCompactForward & SOYAD+AD (e.g. "DÖNMEZ ERTUĞ * MEN")
  if (pTokensRaw.length >= 2) {
    const pReversed = [...pTokensRaw.slice(1), pTokensRaw[0]].join('');
    const pLastFirst = [pTokensRaw[pTokensRaw.length - 1], ...pTokensRaw.slice(0, -1)].join('');
    for (const pVar of [pReversed, pLastFirst]) {
      for (const sVar of [sCompactForward, [sSurname, ...sGiven].join('')]) {
        const sim = stringSimilarity(pVar, sVar);
        if (sim > bestConcatSim) bestConcatSim = sim;
      }
    }
  }

  // 5. Order-independent token-to-token alignment (great for "AYTEKİ YUSUF", "DUMAN AYŞ NUR", "GÜVENMAN EMİN", "ZEYNEP YANIK EY")
  let tokenScore = 0;
  if (pTokensRaw.length >= 2 && sTokens.length >= 2) {
    const usedS = new Set<number>();
    const pSignificant = pTokensRaw.filter(t => t.replace(/\*/g, '').length >= 2 || t.includes('*'));
    let matchedWeight = 0;
    let totalPWeight = 0;
    let strongTokenCount = 0;

    for (const pt of pSignificant) {
      const weight = Math.max(2, pt.replace(/\*/g, '').length);
      totalPWeight += weight;
      let bestIdx = -1;
      let bestT = 0;
      for (let j = 0; j < sTokens.length; j++) {
        if (usedS.has(j)) continue;
        const sim = stringSimilarity(pt, sTokens[j]);
        if (sim > bestT) {
          bestT = sim;
          bestIdx = j;
        }
      }
      if (bestIdx !== -1 && bestT >= 0.58) {
        usedS.add(bestIdx);
        matchedWeight += bestT * weight;
        if (bestT >= 0.75) strongTokenCount++;
      }
    }

    if (totalPWeight > 0) {
      const pCoverage = matchedWeight / totalPWeight;
      // Measure how much of roster name was covered (penalize matching only 1 common first name like "ZEYNEP")
      const coveredRosterChars = Array.from(usedS).reduce((acc, idx) => acc + sTokens[idx].length, 0);
      const rosterCoverage = coveredRosterChars / Math.max(1, sCompactForward.length);

      if (strongTokenCount >= 2) {
        tokenScore = pCoverage * 0.72 + Math.min(1, rosterCoverage * 1.15) * 0.28;
      } else if (strongTokenCount === 1 && pSignificant.length >= 2) {
        // Only 1 token matched strongly — cap so same first name doesn't wrongly match another student
        tokenScore = Math.min(0.55, pCoverage * 0.6 + rosterCoverage * 0.2);
      }
    }
  }

  const finalScore = Math.max(bestConcatSim, tokenScore);
  const tag = pCompactRaw.includes('*')
    ? 'Optik Karakter Düzeltme'
    : bestConcatSim >= tokenScore
      ? 'Akıllı İsim Eşleştirme'
      : 'Kelime Benzerliği';

  return { score: Math.min(0.99, finalScore), tag };
}

function isValidStudentNumber(no?: string): boolean {
  const clean = (no || '').trim().replace(/^0+/, '');
  if (!clean || !/^\d+$/.test(clean)) return false;
  // Optical readers occasionally misread blank numbers as 130000 or 999999
  return clean.length <= 4;
}

export function matchParsedStudentsToRoster(
  parsedStudents: Array<{
    studentName: string;
    rawStudentName?: string;
    className: string;
    studentNo?: string;
  }>,
  roster: RosterStudentEntry[]
): StudentMatchResult[] {
  if (!roster || roster.length === 0) {
    return parsedStudents.map(() => ({
      match: null,
      status: 'unmatched',
      confidence: 0,
      reason: 'Sınıf listesi boş',
      classWasCorrected: false
    }));
  }

  const rosterMeta = roster.map(r => ({
    entry: r,
    classInfo: extractGradeAndSection(r.className),
    normClass: normalizeCompactKey(r.className),
    cleanNo: (r.studentNo || '').trim().replace(/^0+/, '')
  }));

  interface CandidateScore {
    rosterIdx: number;
    totalScore: number;
    nameSim: number;
    reason: string;
    classMatchType: 'exact' | 'sameGradeMissingSec' | 'sameGradeDiffSec' | 'diffGrade' | 'unknown';
    noMatched: boolean;
  }

  // Step 1: Score every PDF student against every roster student
  const allCandidates: CandidateScore[][] = parsedStudents.map(pdfStu => {
    const pdfName = pdfStu.rawStudentName || pdfStu.studentName || '';
    const pdfCleanName = pdfStu.studentName || pdfName;
    const pdfClassInfo = extractGradeAndSection(pdfStu.className || '');
    const pdfNormClass = normalizeCompactKey(pdfStu.className || '');
    const pdfValidNo = isValidStudentNumber(pdfStu.studentNo);
    const pdfCleanNo = pdfValidNo ? (pdfStu.studentNo || '').trim().replace(/^0+/, '') : '';

    const candidates: CandidateScore[] = [];

    for (let rIdx = 0; rIdx < rosterMeta.length; rIdx++) {
      const rm = rosterMeta[rIdx];

      // Compare both raw optical name and cleaned name, keep the higher similarity
      const simRaw = computeNameSimilarity(pdfName, rm.entry.nameOnly);
      const simClean =
        pdfCleanName !== pdfName
          ? computeNameSimilarity(pdfCleanName, rm.entry.nameOnly)
          : simRaw;
      const bestName = simClean.score > simRaw.score ? simClean : simRaw;
      const nameSim = bestName.score;

      // Determine class relationship
      let classMatchType: CandidateScore['classMatchType'] = 'unknown';
      let classDelta = 0;
      if (pdfClassInfo.grade && rm.classInfo.grade) {
        if (!pdfClassInfo.isSectionMissing && pdfNormClass === rm.normClass) {
          classMatchType = 'exact';
          classDelta = 0.14;
        } else if (pdfClassInfo.isSectionMissing && pdfClassInfo.grade === rm.classInfo.grade) {
          classMatchType = 'sameGradeMissingSec';
          classDelta = 0.1;
        } else if (pdfClassInfo.grade === rm.classInfo.grade) {
          classMatchType = 'sameGradeDiffSec';
          classDelta = -0.06;
        } else {
          classMatchType = 'diffGrade';
          classDelta = -0.32;
        }
      } else if (!pdfClassInfo.isSectionMissing && pdfNormClass && pdfNormClass === rm.normClass) {
        classMatchType = 'exact';
        classDelta = 0.14;
      }

      // Determine student number signal (only trusted within same class or same grade when section missing)
      const noExact = Boolean(pdfValidNo && rm.cleanNo && pdfCleanNo === rm.cleanNo);
      let noDelta = 0;
      let noMatched = false;
      if (noExact) {
        if (classMatchType === 'exact') {
          noDelta = nameSim >= 0.35 ? 0.34 : 0.22;
          noMatched = true;
        } else if (classMatchType === 'sameGradeMissingSec') {
          noDelta = nameSim >= 0.35 ? 0.28 : 0.18;
          noMatched = true;
        } else if (classMatchType === 'sameGradeDiffSec' && nameSim >= 0.45) {
          noDelta = 0.2;
          noMatched = true;
        }
      }

      const totalScore = nameSim + classDelta + noDelta;

      // Skip obviously unrelated candidates to keep assignment fast
      if (nameSim < 0.32 && !noMatched) continue;
      if (totalScore < 0.38) continue;

      let reason = bestName.tag || 'Benzerlik';
      if (noMatched && classMatchType === 'sameGradeMissingSec') {
        reason = 'No + Sınıf Düzeyi (-XX Düzeltildi)';
      } else if (noMatched && classMatchType === 'exact') {
        reason = nameSim >= 0.9 ? 'Tam Eşleşme (Ad + No)' : 'Okul No + Sınıf';
      } else if (classMatchType === 'sameGradeMissingSec') {
        reason = `${bestName.tag} (-XX Düzeltildi)`;
      } else if (classMatchType === 'sameGradeDiffSec') {
        reason = `${bestName.tag} (Şube Düzeltildi)`;
      }

      candidates.push({
        rosterIdx: rIdx,
        totalScore,
        nameSim,
        reason,
        classMatchType,
        noMatched
      });
    }

    candidates.sort((a, b) => b.totalScore - a.totalScore);
    return candidates.slice(0, 8);
  });

  // Step 2: Global 1-to-1 greedy assignment prioritizing highest-confidence matches first
  const order = parsedStudents
    .map((_, idx) => ({
      idx,
      topScore: allCandidates[idx][0]?.totalScore || 0
    }))
    .sort((a, b) => b.topScore - a.topScore);

  const claimedRoster = new Set<number>();
  const results: StudentMatchResult[] = new Array(parsedStudents.length);

  for (const { idx } of order) {
    const cands = allCandidates[idx];
    const pdfClassInfo = extractGradeAndSection(parsedStudents[idx].className || '');

    let chosen: CandidateScore | null = null;
    let wasConflictReassigned = false;

    for (let c = 0; c < cands.length; c++) {
      if (!claimedRoster.has(cands[c].rosterIdx)) {
        chosen = cands[c];
        wasConflictReassigned = c > 0;
        break;
      }
    }

    if (!chosen || (chosen.nameSim < 0.42 && !chosen.noMatched)) {
      results[idx] = {
        match: null,
        status: 'unmatched',
        confidence: chosen ? Math.round(Math.min(100, chosen.nameSim * 100)) : 0,
        reason: 'Sınıf listesinde eşleşme bulunamadı',
        classWasCorrected: false
      };
      continue;
    }

    claimedRoster.add(chosen.rosterIdx);
    const matchedEntry = rosterMeta[chosen.rosterIdx].entry;
    const runnerUp = cands.find(
      c => c.rosterIdx !== chosen!.rosterIdx && !claimedRoster.has(c.rosterIdx)
    );
    const margin = runnerUp ? chosen.totalScore - runnerUp.totalScore : 1;

    const classWasCorrected =
      pdfClassInfo.isSectionMissing ||
      normalizeCompactKey(parsedStudents[idx].className || '') !==
        normalizeCompactKey(matchedEntry.className);

    const confidence = Math.round(
      Math.max(0, Math.min(100, (chosen.nameSim * 0.78 + Math.min(0.22, Math.max(0, chosen.totalScore - chosen.nameSim))) * 100))
    );

    const isStrongExact =
      !wasConflictReassigned &&
      margin >= 0.07 &&
      ((chosen.nameSim >= 0.88 && chosen.classMatchType !== 'diffGrade') ||
        (chosen.noMatched && chosen.nameSim >= 0.55) ||
        (chosen.nameSim >= 0.96 && chosen.classMatchType === 'sameGradeMissingSec'));

    const isAcceptableSuggestion = chosen.totalScore >= 0.48 || chosen.noMatched;

    if (isStrongExact) {
      results[idx] = {
        match: matchedEntry,
        status: 'matched',
        confidence: Math.max(confidence, 88),
        reason: chosen.reason,
        classWasCorrected
      };
    } else if (isAcceptableSuggestion) {
      results[idx] = {
        match: matchedEntry,
        status: 'fuzzy',
        confidence,
        reason: wasConflictReassigned
          ? `${chosen.reason} (Alternatif Öneri)`
          : margin < 0.07
            ? `${chosen.reason} (Benzer Aday Var)`
            : `${chosen.reason} (Kontrol Ediniz)`,
        classWasCorrected
      };
    } else {
      claimedRoster.delete(chosen.rosterIdx);
      results[idx] = {
        match: null,
        status: 'unmatched',
        confidence,
        reason: 'Düşük benzerlik — listeden seçiniz',
        classWasCorrected: false
      };
    }
  }

  return results;
}
