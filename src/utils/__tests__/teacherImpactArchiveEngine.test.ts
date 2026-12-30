import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    computeStudyImpactMetrics,
    countStruggledItemsFromAnswerMaps,
    extractGradeLevelFromClasses,
    filterTeacherArchiveItems,
    getImpactBadgeMeta,
    isItemOwnedByTeacher,
    normalizeTeacherKey,
    TeacherArchiveItem,
} from '../teacherImpactArchiveEngine';

describe('teacherImpactArchiveEngine', () => {
    it('classifies high, medium, needs_improvement, and pending impact levels accurately', () => {
        const high = computeStudyImpactMetrics({
            expectedStudentCount: 20,
            completedStudentCount: 18,
            avgSuccessRate: 86,
            struggledItemCount: 1,
            totalItemCount: 10,
        });
        assert.equal(high.impactLevel, 'high');
        assert.equal(high.participationRate, 90);
        assert.equal(high.avgSuccessRate, 86);
        assert.ok((high.impactScore ?? 0) >= 75);
        assert.equal(getImpactBadgeMeta(high.impactLevel).label, 'Yüksek Etki');

        const medium = computeStudyImpactMetrics({
            expectedStudentCount: 20,
            completedStudentCount: 12,
            avgSuccessRate: 62,
            struggledItemCount: 2,
            totalItemCount: 10,
        });
        assert.equal(medium.impactLevel, 'medium');
        assert.equal(getImpactBadgeMeta(medium.impactLevel).label, 'Orta Etki');

        const low = computeStudyImpactMetrics({
            expectedStudentCount: 20,
            completedStudentCount: 5,
            avgSuccessRate: 38,
            struggledItemCount: 6,
            totalItemCount: 10,
        });
        assert.equal(low.impactLevel, 'needs_improvement');
        assert.equal(getImpactBadgeMeta(low.impactLevel).label, 'Geliştirilmeli');

        const pending = computeStudyImpactMetrics({
            expectedStudentCount: 20,
            completedStudentCount: 0,
            avgSuccessRate: null,
            struggledItemCount: 0,
            totalItemCount: 10,
        });
        assert.equal(pending.impactLevel, 'pending');
        assert.equal(pending.impactScore, null);
    });

    it('counts struggled questions using >= 40% error threshold', () => {
        const itemIds = ['q1', 'q2', 'q3'];
        const correct = { q1: 'A', q2: 'B', q3: 'C' };
        const studentMaps = [
            { q1: 'A', q2: 'D', q3: 'C' },
            { q1: 'A', q2: 'A', q3: 'A' },
            { q1: 'A', q2: 'B', q3: 'D' },
            { q1: 'A', q2: 'C', q3: 'C' },
        ];
        // q1: 0/4 errors (0%), q2: 3/4 errors (75%), q3: 2/4 errors (50%)
        const count = countStruggledItemsFromAnswerMaps(itemIds, correct, studentMaps, 0.4);
        assert.equal(count, 2);
    });

    it('normalizes Turkish teacher keys and checks ownership accurately', () => {
        assert.equal(normalizeTeacherKey('Çağla Şimşek'), 'cagla_simsek');
        const user = { username: 'cagla.simsek', name: 'Çağla Şimşek', role: 'teacher' };
        assert.equal(isItemOwnedByTeacher('Çağla Şimşek', user), true);
        assert.equal(isItemOwnedByTeacher('cagla.simsek', user), true);
        assert.equal(isItemOwnedByTeacher('ahmet.yilmaz', user), false);
    });

    it('extracts grade levels and filters archive items by subject, grade, impact, year, and search', () => {
        assert.equal(extractGradeLevelFromClasses(['6-A', '6-B']), '6');
        assert.equal(extractGradeLevelFromClasses(['7-A', '8-B']), '7-8');

        const baseItems: TeacherArchiveItem[] = [
            {
                id: 'homework:1',
                sourceId: '1',
                module: 'homework',
                subject: 'Matematik',
                gradeLevel: '6',
                year: '2026',
                title: 'Kesirlerde İşlemler Tekrarı',
                targetClasses: ['6-A'],
                itemCount: 10,
                itemCountLabel: '10 Soru',
                createdAt: '2026-04-10T10:00:00Z',
                createdBy: 'cagla.simsek',
                teacherKey: 'cagla_simsek',
                pinned: true,
                impact: computeStudyImpactMetrics({
                    expectedStudentCount: 20,
                    completedStudentCount: 19,
                    avgSuccessRate: 88,
                    struggledItemCount: 0,
                    totalItemCount: 10,
                }),
                personalNote: 'Seneye tekrar kullanılacak çok verimli set',
                clonePayload: {},
            },
            {
                id: 'homework:2',
                sourceId: '2',
                module: 'homework',
                subject: 'Türkçe',
                gradeLevel: '7',
                year: '2025',
                title: 'Paragraf Denemesi',
                targetClasses: ['7-B'],
                itemCount: 12,
                itemCountLabel: '12 Soru',
                createdAt: '2025-11-05T10:00:00Z',
                createdBy: 'cagla.simsek',
                teacherKey: 'cagla_simsek',
                pinned: false,
                impact: computeStudyImpactMetrics({
                    expectedStudentCount: 20,
                    completedStudentCount: 10,
                    avgSuccessRate: 58,
                    struggledItemCount: 3,
                    totalItemCount: 12,
                }),
                personalNote: '',
                clonePayload: {},
            },
        ];

        const filtered = filterTeacherArchiveItems(baseItems, {
            subject: 'Matematik',
            gradeLevel: '6',
            impactLevel: 'high',
            year: '2026',
            pinnedOnly: true,
            searchQuery: 'verimli',
        });
        assert.equal(filtered.length, 1);
        assert.equal(filtered[0].id, 'homework:1');
    });
});
