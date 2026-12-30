// Pure Arabic voice normalization, word matching, recitation comparison analysis,
// and Golgeli Mushaf sequential voice-tracking helpers.

export interface ArabicWordMatchResult {
  matchRate: number; // 0..100
  matchedWords: number;
  totalWords: number;
  missedWords: string[];
}

export interface RecitationAnalysisInput {
  ayahNo: number;
  lessonType: 'sure' | 'harf';
  expectedArabic: string;
  studentDurationSec: number;
  referenceDurationSec: number | null;
  playbackRate: number;
  volumeSamples: number[]; // 0..100 amplitude readings captured while recording
  recognizedTranscript?: string;
  speechRecognitionSupported: boolean;
}

export interface RecitationComparisonResult {
  tempoCompatibilityPct: number;
  volumeStabilityPct: number;
  pauseRatioPct: number;
  wordMatchPct: number | null;
  matchedWords: number;
  totalWords: number;
  expectedDurationSec: number;
  actualDurationSec: number;
  overallScore: number;
  level: 'excellent' | 'good' | 'improve';
  summaryText: string; // 2-3 concise, constructive Turkish sentences
  recognizedTranscript: string;
  speechRecognitionUsed: boolean;
}

export function normalizeArabicForVoice(text: string): string {
  return String(text || '')
    .trim()
    // Strip Arabic diacritics, superscript alef, Quranic annotation marks, tatweel
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    // Normalize Alef variants
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Teh Marbuta -> Heh & Alef Maksura -> Yeh
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    // Normalize Hamza carriers
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    // Remove punctuation and non-Arabic symbols except whitespace
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeArabicVoice(text: string): string[] {
  const norm = normalizeArabicForVoice(text);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function isArabicTokenFuzzyMatch(expectedToken: string, spokenToken: string): boolean {
  const e = normalizeArabicForVoice(expectedToken);
  const s = normalizeArabicForVoice(spokenToken);
  if (!e || !s) return false;
  if (e === s) return true;

  // Strip common prefix "ال" or "و" when comparing longer stems
  const stripAl = (w: string) => w.replace(/^وال/, '').replace(/^ال/, '').replace(/^و(?=.{3,})/, '');
  const eStem = stripAl(e);
  const sStem = stripAl(s);
  if (eStem && sStem && eStem === sStem) return true;

  const maxLen = Math.max(e.length, s.length);
  if (maxLen <= 2) {
    return e === s;
  }
  const dist = levenshteinDistance(e, s);
  if (maxLen <= 4 && dist <= 1) return true;
  if (maxLen >= 5 && dist <= 2) return true;

  const similarity = 1 - dist / maxLen;
  if (similarity >= 0.7) return true;

  if (eStem.length >= 3 && sStem.length >= 3) {
    const stemMax = Math.max(eStem.length, sStem.length);
    const stemDist = levenshteinDistance(eStem, sStem);
    if (1 - stemDist / stemMax >= 0.72) return true;
  }

  return false;
}

export function computeArabicWordMatchRate(
  expectedArabic: string,
  recognizedTranscript: string
): ArabicWordMatchResult {
  const rawExpected = String(expectedArabic || '').trim().split(/\s+/).filter(Boolean);
  const expectedNorm = rawExpected.map((w) => normalizeArabicForVoice(w)).filter(Boolean);
  const spokenTokens = tokenizeArabicVoice(recognizedTranscript);

  if (expectedNorm.length === 0) {
    return { matchRate: 0, matchedWords: 0, totalWords: 0, missedWords: [] };
  }
  if (spokenTokens.length === 0) {
    return {
      matchRate: 0,
      matchedWords: 0,
      totalWords: expectedNorm.length,
      missedWords: rawExpected.slice(0, 4),
    };
  }

  const usedSpoken = new Set<number>();
  let matchedWords = 0;
  const missedWords: string[] = [];

  expectedNorm.forEach((expTok, idx) => {
    let foundIdx = -1;
    for (let j = 0; j < spokenTokens.length; j++) {
      if (usedSpoken.has(j)) continue;
      if (isArabicTokenFuzzyMatch(expTok, spokenTokens[j])) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx !== -1) {
      usedSpoken.add(foundIdx);
      matchedWords += 1;
    } else if (rawExpected[idx]) {
      missedWords.push(rawExpected[idx]);
    }
  });

  const matchRate = Math.round((matchedWords / expectedNorm.length) * 100);
  return {
    matchRate,
    matchedWords,
    totalWords: expectedNorm.length,
    missedWords: missedWords.slice(0, 4),
  };
}

/**
 * Estimates expected ayah duration in seconds if exact Qari audio duration hasn't been measured yet.
 */
export function estimateReferenceDurationSec(expectedArabic: string, playbackRate: number): number {
  const tokens = tokenizeArabicVoice(expectedArabic);
  const wordCount = Math.max(1, tokens.length);
  // Count elongation markers (maddah / long vowels) to reflect natural tajweed pacing
  const maddCount = (String(expectedArabic || '').match(/[آٰـَـاـِيـُو]/g) || []).length;
  const baseSec = wordCount * 0.92 + Math.min(3.5, maddCount * 0.12) + 0.6;
  const safeRate = Math.max(0.5, Math.min(1.5, playbackRate || 0.9));
  return Math.max(1.8, Math.round((baseSec / safeRate) * 10) / 10);
}

/**
 * Analyzes student recording against reference recitation and returns
 * structured metrics + a concise 2–3 sentence Turkish coaching summary.
 */
export function analyzeRecitationComparison(
  input: RecitationAnalysisInput
): RecitationComparisonResult {
  const expectedDurationSec =
    input.referenceDurationSec && input.referenceDurationSec > 0.8
      ? Math.round((input.referenceDurationSec / Math.max(0.5, input.playbackRate || 1)) * 10) / 10
      : estimateReferenceDurationSec(input.expectedArabic, input.playbackRate);

  const actualDurationSec = Math.max(0.5, Math.round(input.studentDurationSec * 10) / 10);

  // 1. Tempo compatibility (ratio closeness between actual & expected duration)
  const ratio = actualDurationSec / Math.max(0.8, expectedDurationSec);
  const deviation = Math.abs(1 - ratio);
  const tempoCompatibilityPct = Math.max(
    18,
    Math.min(100, Math.round(100 - deviation * 88))
  );

  // 2. Volume stability & internal pause balance
  const samples = Array.isArray(input.volumeSamples) ? input.volumeSamples : [];
  let volumeStabilityPct = 76;
  let pauseRatioPct = 18;
  let avgActiveLevel = 42;

  if (samples.length >= 4) {
    const activeThreshold = 16;
    const firstActive = samples.findIndex((v) => v >= activeThreshold);
    let lastActive = samples.length - 1;
    while (lastActive > 0 && samples[lastActive] < activeThreshold) lastActive--;

    if (firstActive === -1 || lastActive <= firstActive) {
      volumeStabilityPct = 30;
      pauseRatioPct = 85;
      avgActiveLevel = 8;
    } else {
      const trimmed = samples.slice(firstActive, lastActive + 1);
      const silentFrames = trimmed.filter((v) => v < activeThreshold).length;
      pauseRatioPct = Math.round((silentFrames / trimmed.length) * 100);

      const activeFrames = trimmed.filter((v) => v >= activeThreshold);
      avgActiveLevel =
        activeFrames.reduce((a, b) => a + b, 0) / Math.max(1, activeFrames.length);
      const variance =
        activeFrames.reduce((acc, v) => acc + Math.pow(v - avgActiveLevel, 2), 0) /
        Math.max(1, activeFrames.length);
      const stdDev = Math.sqrt(variance);

      // Healthy Quran recitation has ~10%–32% breath/waqf pauses and clear audible volume
      const pausePenalty =
        pauseRatioPct > 42 ? (pauseRatioPct - 42) * 1.15 : pauseRatioPct < 5 ? 6 : 0;
      const loudnessPenalty = avgActiveLevel < 24 ? 18 : 0;
      const jitterPenalty = Math.min(22, Math.max(0, (stdDev - 14) * 0.6));

      volumeStabilityPct = Math.max(
        25,
        Math.min(100, Math.round(96 - pausePenalty - loudnessPenalty - jitterPenalty))
      );
    }
  }

  // 3. Optional Arabic SpeechRecognition word match rate
  const cleanedTranscript = String(input.recognizedTranscript || '').trim();
  const hasTranscript = input.speechRecognitionSupported && cleanedTranscript.length > 0;
  const wordMatch = hasTranscript
    ? computeArabicWordMatchRate(input.expectedArabic, cleanedTranscript)
    : null;
  const wordMatchPct = wordMatch && wordMatch.totalWords > 0 ? wordMatch.matchRate : null;

  // 4. Overall composite score
  const overallScore =
    wordMatchPct !== null
      ? Math.round(tempoCompatibilityPct * 0.35 + volumeStabilityPct * 0.25 + wordMatchPct * 0.4)
      : Math.round(tempoCompatibilityPct * 0.58 + volumeStabilityPct * 0.42);

  const level: 'excellent' | 'good' | 'improve' =
    overallScore >= 82 ? 'excellent' : overallScore >= 62 ? 'good' : 'improve';

  // 5. Constructive 2-3 sentence Turkish summary
  const unitLabel = input.lessonType === 'sure' ? `${input.ayahNo}. ayette` : `${input.ayahNo}. talimde`;
  const sentences: string[] = [];

  if (tempoCompatibilityPct >= 82) {
    sentences.push(
      `Tempo referans okuyuşla %${tempoCompatibilityPct} uyumlu; okuyuş hızın ve ritmin dengeli.`
    );
  } else if (ratio < 0.85) {
    sentences.push(
      `Tempo referans okuyuşla %${tempoCompatibilityPct} uyumlu ve biraz hızlı ilerliyor; ${unitLabel}ki uzatma (med) sürelerini biraz daha net tutabilirsin.`
    );
  } else {
    sentences.push(
      `Tempo referans okuyuşla %${tempoCompatibilityPct} uyumlu ve biraz ağır kalıyor; ${unitLabel} kelimeler arasındaki geçişleri daha akıcı bağlayabilirsin.`
    );
  }

  if (avgActiveLevel < 24) {
    sentences.push(
      `Ses seviyesi düşük ölçüldü; mikrofona biraz daha yakın ve belirgin mahreçle okuyarak tekrar denemen faydalı olur.`
    );
  } else if (pauseRatioPct > 42) {
    sentences.push(
      `Kayıt içinde duraksama oranı (%${pauseRatioPct}) biraz yüksek; nefes yerlerini planlayarak kesintisiz tekrar yapabilirsin.`
    );
  } else {
    sentences.push(
      `Ses seviyesi ve duraksama dengen (%${volumeStabilityPct}) oldukça net; harflerin çıkışını koruyarak aynı kararlılıkla devam et.`
    );
  }

  if (wordMatchPct !== null && wordMatch) {
    if (wordMatchPct >= 80) {
      sentences.push(
        `Arapça ses tanıma kelime eşleşmesi %${wordMatchPct} (${wordMatch.matchedWords}/${wordMatch.totalWords}) ile güçlü görünüyor.`
      );
    } else {
      sentences.push(
        `Arapça ses tanıma kelime eşleşmesi %${wordMatchPct} (${wordMatch.matchedWords}/${wordMatch.totalWords}); özellikle hareke ve uzun heceleri referans okuyuşla bir kez daha karşılaştırabilirsin.`
      );
    }
  }

  return {
    tempoCompatibilityPct,
    volumeStabilityPct,
    pauseRatioPct,
    wordMatchPct,
    matchedWords: wordMatch?.matchedWords || 0,
    totalWords: wordMatch?.totalWords || tokenizeArabicVoice(input.expectedArabic).length,
    expectedDurationSec,
    actualDurationSec,
    overallScore,
    level,
    summaryText: sentences.slice(0, 3).join(' '),
    recognizedTranscript: cleanedTranscript,
    speechRecognitionUsed: hasTranscript,
  };
}

/**
 * Matches newly recognized Arabic speech tokens against the upcoming hidden words
 * in Golgeli Mushaf and returns the highest matched word index to reveal sequentially.
 */
export function matchNextMushafWordIndex(
  orderedWords: Array<{ key: string; word: string }>,
  currentHiddenIndex: number,
  spokenText: string,
  lookaheadWindow: number = 3
): number {
  if (currentHiddenIndex < 0 || currentHiddenIndex >= orderedWords.length) {
    return currentHiddenIndex - 1;
  }
  const spokenTokens = tokenizeArabicVoice(spokenText);
  if (spokenTokens.length === 0) return currentHiddenIndex - 1;

  // Inspect the tail of the spoken transcript (latest words recited)
  const recentTokens = spokenTokens.slice(-8);
  let cursor = currentHiddenIndex;

  for (const spoken of recentTokens) {
    if (cursor >= orderedWords.length) break;
    const maxCheck = Math.min(orderedWords.length - 1, cursor + lookaheadWindow);
    for (let idx = cursor; idx <= maxCheck; idx++) {
      if (isArabicTokenFuzzyMatch(orderedWords[idx].word, spoken)) {
        cursor = idx + 1;
        break;
      }
    }
  }

  return cursor - 1;
}
