import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeRecitationComparison,
  computeArabicWordMatchRate,
  estimateReferenceDurationSec,
  matchNextMushafWordIndex,
  normalizeArabicForVoice,
} from '../rahleVoiceAnalysis';
import { QURAN_500_ALL_ENTRIES, QURAN_500_PRESET_SETS } from '../../data/rahleQuran500Words';
import { RAHLE_ARABIC_PRESET_SETS } from '../../data/rahleArabicPresets';
import {
  buildStudySetFromGrammarTopic,
  RAHLE_ARABIC_GRAMMAR_TOPICS,
} from '../../data/rahleArabicGrammarData';

describe('Rahle Sesli Öğrenme — Otomatik Karşılaştırma Analizi', () => {
  it('computes high tempo, volume stability, and Arabic word match with a 2–3 sentence Turkish summary', () => {
    const refText = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ';
    const transcript = 'بسم الله الرحمن الرحيم الحمد لله رب العالمين';
    const volumeSamples = [32, 36, 35, 39, 30, 38, 34, 31, 37, 35];

    const res = analyzeRecitationComparison({
      ayahNo: 1,
      lessonType: 'sure',
      expectedArabic: refText,
      studentDurationSec: 8.2,
      referenceDurationSec: 8.0,
      playbackRate: 1,
      volumeSamples,
      recognizedTranscript: transcript,
      speechRecognitionSupported: true,
    });

    assert.ok(res.tempoCompatibilityPct >= 90, `Expected high tempo match, got ${res.tempoCompatibilityPct}`);
    assert.ok(res.volumeStabilityPct >= 75, `Expected stable volume, got ${res.volumeStabilityPct}`);
    assert.equal(res.wordMatchPct, 100);
    assert.ok(res.overallScore >= 85, `Expected overall score >= 85, got ${res.overallScore}`);
    assert.equal(res.level, 'excellent');
    const sentences = res.summaryText.split(/(?<=[.!])\s+/).filter(Boolean);
    assert.ok(sentences.length >= 2 && sentences.length <= 3, `Expected 2-3 sentences, got ${sentences.length}`);
  });

  it('produces constructive feedback when recording is too fast or lacks speech transcript', () => {
    const refText = 'قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ لَمْ يَلِدْ وَلَمْ يُولَدْ';
    const estimated = estimateReferenceDurationSec(refText, 1);
    assert.ok(estimated >= 4);

    const res = analyzeRecitationComparison({
      ayahNo: 2,
      lessonType: 'sure',
      expectedArabic: refText,
      studentDurationSec: estimated * 0.52,
      referenceDurationSec: estimated,
      playbackRate: 1,
      volumeSamples: [2, 1, 3, 40, 1, 2, 1, 38, 2, 1],
      recognizedTranscript: '',
      speechRecognitionSupported: false,
    });

    assert.equal(res.wordMatchPct, null);
    assert.ok(res.tempoCompatibilityPct < 70);
    const sentences = res.summaryText.split(/(?<=[.!])\s+/).filter(Boolean);
    assert.ok(sentences.length >= 2 && sentences.length <= 3, `Expected 2-3 sentences, got ${sentences.length}`);
    assert.match(res.summaryText, /hızlı|med|duraksama/i);
  });

  it('normalizes Arabic diacritics and computes accurate word match rate', () => {
    assert.equal(normalizeArabicForVoice('الرَّحْمَٰنِ'), 'الرحمن');
    const result = computeArabicWordMatchRate(
      'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
      'اياك نعبد واياك نستعين'
    );
    assert.equal(result.matchRate, 100);
    assert.equal(result.matchedWords, 4);
    assert.equal(result.totalWords, 4);
  });
});

describe('Rahle Gölgeli Mushaf — Sesle Takip Eşleştirme', () => {
  const words = [
    { key: '0-0', word: 'بِسْمِ' },
    { key: '0-1', word: 'اللَّهِ' },
    { key: '0-2', word: 'الرَّحْمَٰنِ' },
    { key: '0-3', word: 'الرَّحِيمِ' },
    { key: '1-0', word: 'الْحَمْدُ' },
    { key: '1-1', word: 'لِلَّهِ' },
  ];

  it('reveals sequential words as transcript progresses without diacritics', () => {
    const idx1 = matchNextMushafWordIndex(words, 0, 'بسم الله');
    assert.equal(idx1, 1);

    const idx2 = matchNextMushafWordIndex(words, 2, 'الرحمن الرحيم الحمد');
    assert.equal(idx2, 4);
  });

  it('returns -1 when transcript does not match upcoming hidden words', () => {
    const idx = matchNextMushafWordIndex(words, 0, 'والعصر ان الانسان');
    assert.equal(idx, -1);
  });
});

describe("Rahle Arapça — Kur'an'ın En Sık 500 Kelimesi", () => {
  it('contains 10 thematic packs totaling exactly 500 unique vocalized words with root and frequency', () => {
    assert.equal(QURAN_500_PRESET_SETS.length, 10);
    assert.equal(QURAN_500_ALL_ENTRIES.length, 500);

    const seen = new Map<string, string>();
    const duplicates: string[] = [];

    for (const set of QURAN_500_PRESET_SETS) {
      assert.equal(set.items.length, 50, `Expected 50 words in ${set.id}, got ${set.items.length}`);
      assert.equal(set.packCategory, 'kuran500');
      assert.ok(set.level === 'temel' || set.level === 'orta' || set.level === 'ileri');
      for (const item of set.items) {
        assert.ok(item.arabic.trim().length > 0, `Empty arabic in ${item.id}`);
        assert.ok(item.turkish.trim().length > 0, `Empty turkish in ${item.id}`);
        assert.ok(item.root && item.root.trim().length > 0, `Missing root for ${item.arabic}`);
        assert.ok(typeof item.frequency === 'number' && item.frequency > 0, `Invalid frequency for ${item.arabic}`);

        // Distinct Arabic words can share consonants with different hareke (e.g. مَنْ vs مِنْ, مَلِك vs مَلَك vs مُلْك)
        const exactVocalized = item.arabic.trim();
        if (seen.has(exactVocalized)) {
          duplicates.push(`${exactVocalized} (${set.id}) duplicates ${seen.get(exactVocalized)}`);
        } else {
          seen.set(exactVocalized, `${exactVocalized} (${set.id})`);
        }
      }
    }

    assert.deepEqual(duplicates, [], `Found exact duplicate words across packs:\n${duplicates.join('\n')}`);
    assert.equal(seen.size, 500);
  });

  it('merges Quran 500 packs and Daily Sentences into RAHLE_ARABIC_PRESET_SETS', () => {
    assert.equal(RAHLE_ARABIC_PRESET_SETS.length, 11);
    const daily = RAHLE_ARABIC_PRESET_SETS.find((s) => s.id === 'preset-gunluk-cumleler');
    assert.ok(daily, 'Daily sentences preset should be preserved');
  });
});

describe('Rahle Arapça — Arapça Kurallar (Temel & İleri)', () => {
  it('covers 6 Temel + 4 İleri topics with Quranic examples, valid exercises, and study set builder', () => {
    assert.equal(RAHLE_ARABIC_GRAMMAR_TOPICS.length, 10);
    const temel = RAHLE_ARABIC_GRAMMAR_TOPICS.filter((t) => t.level === 'temel');
    const ileri = RAHLE_ARABIC_GRAMMAR_TOPICS.filter((t) => t.level === 'ileri');
    assert.equal(temel.length, 6);
    assert.equal(ileri.length, 4);

    for (const topic of RAHLE_ARABIC_GRAMMAR_TOPICS) {
      assert.ok(topic.tableRows.length >= 3, `Expected >= 3 table rows in ${topic.id}`);
      assert.ok(topic.quranExamples.length >= 2, `Expected >= 2 Quran examples in ${topic.id}`);
      assert.equal(topic.exercises.length, 4, `Expected 4 exercises in ${topic.id}`);
      for (const ex of topic.exercises) {
        assert.equal(ex.options.length, 4);
        assert.ok(ex.correctIndex >= 0 && ex.correctIndex < 4);
        assert.ok(ex.explanation.trim().length > 10);
      }

      const studySet = buildStudySetFromGrammarTopic(topic, {
        targetType: 'class',
        targetClasses: ['6_A'],
        createdBy: 'Ahmet Hoca',
      });
      assert.equal(studySet.packCategory, 'kurallar');
      assert.equal(studySet.targetType, 'class');
      assert.deepEqual(studySet.targetClasses, ['6_A']);
      assert.ok(studySet.items.length >= 5, `Expected >= 5 practice items in ${topic.id}`);
    }
  });
});
