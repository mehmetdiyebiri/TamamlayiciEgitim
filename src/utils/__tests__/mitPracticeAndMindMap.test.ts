import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MIT_MIND_MAPS } from '../../data/mitMindMaps';
import {
    buildDecimalAlignmentGuide,
    checkMitPracticeAnswer,
    generateDecimalAddSubQuestion,
    generateFractionAddSubQuestion,
    generatePercentageQuestion,
    generateSquareRootQuestion,
    resolveMitPracticeTargetFromTitle
} from '../mitPracticeEngine';

describe('Grade 6 Sayılar ve Nicelikler (2) Concept Map (Madde 6)', () => {
    it('contains 6 detailed stages with examples, cautions, percentages, and 7-step length unit ladder', () => {
        const g6Sn2 = MIT_MIND_MAPS[6].find((m) => m.id === 'g6_sn2');
        assert.ok(g6Sn2, 'g6_sn2 concept map must exist');
        assert.equal(g6Sn2.steps.length, 6);

        const titles = g6Sn2.steps.map((s) => s.title.toLocaleLowerCase('tr-TR'));
        assert.ok(titles.some((t) => t.includes('kesir') && t.includes('toplama')));
        assert.ok(titles.some((t) => t.includes('kesir') && t.includes('çarpma')));
        assert.ok(titles.some((t) => t.includes('ondalık') && t.includes('toplama')));
        assert.ok(titles.some((t) => t.includes('ondalık') && t.includes('çarpma')));
        assert.ok(titles.some((t) => t.includes('yüzde')));
        assert.ok(titles.some((t) => t.includes('uzunluk')));

        for (const step of g6Sn2.steps) {
            assert.ok(step.example && step.example.length > 5, `Step ${step.stepNo} should have a worked example`);
            assert.ok(step.caution && step.caution.length > 5, `Step ${step.stepNo} should have a caution highlight`);
        }

        assert.ok(g6Sn2.unitLadder, 'unitLadder must exist for Uzunluk Ölçme');
        assert.deepEqual(g6Sn2.unitLadder.units, ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm']);
        assert.ok((g6Sn2.extraExamples?.length || 0) >= 3);
    });
});

describe('Decimal Alignment Helper & Generators (Madde 7, 8, 9)', () => {
    it('aligns commas and marks added zero-padding indices accurately', () => {
        const g1 = buildDecimalAlignmentGuide('5', '1,35', '−');
        assert.equal(g1.topAligned, '5,00');
        assert.equal(g1.bottomAligned, '1,35');
        assert.equal(g1.commaIndex, 1);
        assert.deepEqual(g1.paddedTopIndices, [1, 2, 3]);
        assert.deepEqual(g1.paddedBottomIndices, []);

        const g2 = buildDecimalAlignmentGuide('12,4', '3,75', '+');
        assert.equal(g2.topAligned, '12,40');
        assert.equal(g2.bottomAligned, ' 3,75');
        assert.equal(g2.commaIndex, 2);
        assert.deepEqual(g2.paddedTopIndices, [4]);
        assert.deepEqual(g2.paddedBottomIndices, []);
    });

    it('generates self-consistent fraction add/sub, decimal add/sub, percentages, and square root questions', () => {
        for (let i = 0; i < 15; i++) {
            const fq = generateFractionAddSubQuestion(6);
            assert.ok(fq.stepHints && fq.stepHints.length >= 2);
            assert.equal(checkMitPracticeAnswer(fq.ans, fq), true);

            const dq = generateDecimalAddSubQuestion(6);
            assert.ok(dq.decimalAlignment, 'decimal alignment guide must be attached');
            assert.ok(dq.stepHints && dq.stepHints.length >= 2);
            assert.equal(checkMitPracticeAnswer(dq.ans, dq), true);
        }

        for (const sub of ['pct_of_number', 'pct_discount_raise', 'pct_conversion'] as const) {
            const pq = generatePercentageQuestion(sub);
            assert.ok(pq.stepHints && pq.stepHints.length >= 2);
            assert.equal(checkMitPracticeAnswer(pq.ans, pq), true);
        }

        for (const sub of ['sqrt_perfect', 'sqrt_approx', 'sqrt_ab', 'sqrt_ops'] as const) {
            const sq = generateSquareRootQuestion(sub);
            assert.ok(sq.stepHints && sq.stepHints.length >= 2);
            assert.equal(checkMitPracticeAnswer(sq.ans, sq), true);
        }
    });

    it('grades equivalent fractions, mixed numbers, decimals, percentages, radicals, and ranges flexibly', () => {
        assert.equal(checkMitPracticeAnswer('3/6', { ans: '1/2', answerFormat: 'fraction' }), true);
        assert.equal(checkMitPracticeAnswer('1 3/4', { ans: '7/4', answerFormat: 'fraction' }), true);
        assert.equal(checkMitPracticeAnswer('1,75', { ans: '7/4', answerFormat: 'fraction' }), true);
        assert.equal(checkMitPracticeAnswer('2/3', { ans: '1/2', answerFormat: 'fraction' }), false);

        assert.equal(checkMitPracticeAnswer('4.65', { ans: '4,65', answerFormat: 'decimal' }), true);
        assert.equal(checkMitPracticeAnswer('4,650', { ans: '4,65', answerFormat: 'decimal' }), true);

        assert.equal(checkMitPracticeAnswer('75', { ans: '%75', answerFormat: 'percent' }), true);
        assert.equal(checkMitPracticeAnswer('75%', { ans: '%75', answerFormat: 'percent' }), true);

        assert.equal(checkMitPracticeAnswer('2kök3', { ans: '2√3', answerFormat: 'radical' }), true);
        assert.equal(checkMitPracticeAnswer('2v3', { ans: '2√3', answerFormat: 'radical' }), true);
        assert.equal(checkMitPracticeAnswer('1√3', { ans: '√3', answerFormat: 'radical' }), true);
        assert.equal(checkMitPracticeAnswer('3√2', { ans: '2√3', answerFormat: 'radical' }), false);

        assert.equal(checkMitPracticeAnswer('4 ve 5', { ans: '4-5', answerFormat: 'range' }), true);
        assert.equal(checkMitPracticeAnswer('4 ile 5', { ans: '4-5', answerFormat: 'range' }), true);
    });

    it('resolves teacher-assigned drill titles to exact MentalMathView modes & sub-categories', () => {
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Kesirlerde Toplama & Çıkarma', 6), {
            mode: 'grade_special',
            subCategory: 'g6_kesir_toplama_cikarma'
        });
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Ondalık Toplama & Çıkarma', 6), {
            mode: 'grade_special',
            subCategory: 'g6_ondalik_toplama_cikarma'
        });
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Yüzdeler — İndirim & Zam Problemleri', 6), {
            mode: 'percentages',
            subCategory: 'pct_discount_raise'
        });
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Yüzdeler — Kesir/Ondalık Dönüşümü', 6), {
            mode: 'percentages',
            subCategory: 'pct_conversion'
        });
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Karekökler — a√b Gösterimi', 8), {
            mode: 'square_roots',
            subCategory: 'sqrt_ab'
        });
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Karekökler — Yaklaşık Değer Tahmini', 8), {
            mode: 'square_roots',
            subCategory: 'sqrt_approx'
        });
        assert.deepEqual(resolveMitPracticeTargetFromTitle('Karekökler — Kareköklü Temel İşlemler', 8), {
            mode: 'square_roots',
            subCategory: 'sqrt_ops'
        });
    });
});
