import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PUSULA_ALL_CURRICULUMS } from '../../data/pusulaCurriculum';
import { getTopicStudyPack } from '../../data/pusulaTopicContent';

const LEGACY_GRADE6_ENGLISH_UNITS = [
  'Life',
  'Yummy Breakfast',
  'Downtown',
  'Weather and Emotions',
  'At the Fair',
  'Occupations',
  'Holidays',
  'Bookworms',
  'Saving the Planet',
  'Democracy',
];

const EXPECTED_MAARIF_THEMES = [
  'School Life',
  'Classroom Life',
  'Personal Life',
  'Family Life',
  'Life in the Neighbourhood & City',
  'Life in the World & Culture',
  'Life in Nature & Global Problems',
  'Life in the Universe & Future',
];

describe('6. Sınıf İngilizce Türkiye Yüzyılı Maarif Modeli Müfredatı', () => {
  const grade6EnglishTopics = PUSULA_ALL_CURRICULUMS['6. Sınıf']?.['İngilizce']?.topics || [];

  it('replaces all legacy units with the 8 official Maarif Modeli themes', () => {
    const names = grade6EnglishTopics.map((t) => t.name);
    assert.deepEqual(names, EXPECTED_MAARIF_THEMES);

    for (const legacy of LEGACY_GRADE6_ENGLISH_UNITS) {
      assert.ok(!names.includes(legacy), `Legacy unit should be removed: ${legacy}`);
    }
  });

  it('provides a dedicated Konu Çalışma & Sorularla Çalışma pack for every single theme', () => {
    const seenSummaries = new Set<string>();
    const seenFirstMcqIds = new Set<string>();

    for (const topic of grade6EnglishTopics) {
      const pack = getTopicStudyPack('6. Sınıf', 'İngilizce', topic.name);

      assert.ok(
        pack.summary.includes('Türkiye Yüzyılı Maarif Modeli 6. Sınıf İngilizce'),
        `Summary should match Maarif Modeli for ${topic.name}`
      );
      assert.ok(pack.keyConcepts.length >= 4);
      assert.ok(pack.examples.length >= 2);
      assert.ok(pack.watchOuts.length >= 3);
      assert.ok(pack.mcqTest.length >= 5);
      assert.deepEqual(
        pack.bloomQuestions.map((b) => b.level),
        ['kavrama', 'analiz', 'sentez', 'degerlendirme']
      );

      for (const mcq of pack.mcqTest) {
        assert.equal(mcq.options.length, 4);
        assert.ok(mcq.correctIndex >= 0 && mcq.correctIndex < 4);
        assert.ok(mcq.explanation.trim().length > 10);
      }

      assert.equal(seenSummaries.has(pack.summary), false);
      seenSummaries.add(pack.summary);

      assert.equal(seenFirstMcqIds.has(pack.mcqTest[0].id), false);
      seenFirstMcqIds.add(pack.mcqTest[0].id);
    }
  });
});
