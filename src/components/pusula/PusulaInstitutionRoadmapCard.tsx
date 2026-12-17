import React, { useMemo, useState } from 'react';
import {
  Compass,
  Copy,
  Check,
  Printer,
  TrendingUp,
  TrendingDown,
  FileText,
  Target,
  AlertTriangle
} from 'lucide-react';
import { PusulaExam, PusulaStudentProfile } from '../../types/pusula';

interface PusulaInstitutionRoadmapCardProps {
  allProfiles?: Record<string, PusulaStudentProfile>;
  profile?: PusulaStudentProfile;
  schoolInfo?: any;
  /** Optional callback triggered while printing roadmap so parent can isolate print view if desired */
  onPrintRoadmap?: () => void;
}

const SUBJECT_DEFS = [
  { key: 'tur', title: 'Türkçe', matchKeys: ['türkçe', 'turkce', 'tür', 'tur'] },
  { key: 'mat', title: 'Matematik', matchKeys: ['matematik', 'mat'] },
  { key: 'fen', title: 'Fen Bilimleri', matchKeys: ['fen'] },
  { key: 'sos', title: 'Sosyal Bilgiler', matchKeys: ['sosyal', 'inkılap', 'inkilap', 'tarih', 'sos'] },
  { key: 'din', title: 'Din K. ve A.B.', matchKeys: ['din', 'dkab'] },
  { key: 'ing', title: 'İngilizce', matchKeys: ['ingilizce', 'yabancı', 'ing'] }
] as const;

const normalizeKey = (str: string): string =>
  (str || '')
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
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();

const parseDateMs = (dateStr?: string): number => {
  if (!dateStr) return 0;
  const trimmed = String(dateStr).trim();
  const dmy = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    const t = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd));
    return Number.isNaN(t) ? 0 : t;
  }
  const iso = trimmed.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  if (iso) {
    const [, yyyy, mm, dd] = iso;
    const t = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd));
    return Number.isNaN(t) ? 0 : t;
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const getSubNet = (exam: PusulaExam, matchKeys: readonly string[]): number => {
  const scores = exam.scores || {};
  for (const [subName, netVal] of Object.entries(scores)) {
    const low = subName.toLocaleLowerCase('tr-TR');
    if (matchKeys.some((mk) => low.includes(mk))) {
      return Number(netVal || 0);
    }
  }
  return 0;
};

const estimateExamScore = (exam: PusulaExam): number => {
  if (exam.score && Number(exam.score) > 0) return Number(exam.score);
  const tur = getSubNet(exam, SUBJECT_DEFS[0].matchKeys);
  const mat = getSubNet(exam, SUBJECT_DEFS[1].matchKeys);
  const fen = getSubNet(exam, SUBJECT_DEFS[2].matchKeys);
  const sos = getSubNet(exam, SUBJECT_DEFS[3].matchKeys);
  const din = getSubNet(exam, SUBJECT_DEFS[4].matchKeys);
  const ing = getSubNet(exam, SUBJECT_DEFS[5].matchKeys);
  const raw = 194.75 + tur * 4.34 + mat * 4.25 + fen * 4.12 + sos * 1.66 + din * 1.89 + ing * 1.5;
  return Math.max(100, Math.min(500, Number(raw.toFixed(3))));
};

const fmtTr = (val: number, digits = 2): string =>
  Number(val || 0).toLocaleString('tr-TR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });

const fmtSigned = (val: number, digits = 2): string =>
  `${val >= 0 ? '+' : ''}${fmtTr(val, digits)}`;

interface ExamAggregate {
  key: string;
  name: string;
  date: string;
  ts: number;
  studentCount: number;
  avgNet: number;
  avgScore: number;
  subjects: Record<string, number>;
  branches: Record<string, { label: string; avgNet: number; avgScore: number; count: number }>;
}

export const PusulaInstitutionRoadmapCard: React.FC<PusulaInstitutionRoadmapCardProps> = ({
  allProfiles,
  profile,
  schoolInfo,
  onPrintRoadmap
}) => {
  const [copied, setCopied] = useState(false);

  const analysis = useMemo(() => {
    // 1. Deduplicate student profiles identically to globalExamsList
    const byStudent = new Map<string, PusulaStudentProfile>();
    const addProfile = (p: PusulaStudentProfile | null | undefined) => {
      if (!p || !p.studentName) return;
      const cleanName = p.studentName.replace(/^\d+\s*[-–.]+\s*/, '').trim();
      const sKey = `${normalizeKey(p.className || '')}_${normalizeKey(cleanName)}`;
      const existing = byStudent.get(sKey);
      if (!existing) {
        byStudent.set(sKey, p);
      } else {
        const exMap = new Map<string, PusulaExam>();
        (existing.exams || []).forEach((e) => {
          if (e?.name) exMap.set(`${e.name.trim()}__${(e.date || '').trim()}`, e);
        });
        (p.exams || []).forEach((e) => {
          if (e?.name) exMap.set(`${e.name.trim()}__${(e.date || '').trim()}`, e);
        });
        byStudent.set(sKey, { ...existing, ...p, exams: Array.from(exMap.values()) });
      }
    };
    Object.values(allProfiles || {}).forEach(addProfile);
    addProfile(profile);

    const students = Array.from(byStudent.values());
    const hasNonBranchExam = students.some((p) =>
      (p.exams || []).some((e) => Boolean(e?.name) && e.type !== 'Branş')
    );

    type Bucket = {
      key: string;
      name: string;
      date: string;
      ts: number;
      count: number;
      netSum: number;
      scoreSum: number;
      subSums: Record<string, number>;
      branchSums: Record<string, { label: string; netSum: number; scoreSum: number; count: number }>;
    };

    const buckets = new Map<string, Bucket>();

    students.forEach((student) => {
      const branchLabel = (student.className || 'Genel').replace('_', '-');
      const branchKey = normalizeKey(branchLabel) || 'genel';
      const seenForStudent = new Set<string>();

      (student.exams || []).forEach((ex) => {
        if (!ex?.name) return;
        if (hasNonBranchExam && ex.type === 'Branş') return;

        const cleanName = ex.name.trim();
        const examKey = normalizeKey(cleanName);
        if (!examKey || seenForStudent.has(examKey)) return;
        seenForStudent.add(examKey);

        const ts = parseDateMs(ex.date);
        const totalNet = Number(ex.totalNet || 0);
        const score = estimateExamScore(ex);

        let cur = buckets.get(examKey);
        if (!cur) {
          cur = {
            key: examKey,
            name: cleanName,
            date: ex.date || '',
            ts,
            count: 0,
            netSum: 0,
            scoreSum: 0,
            subSums: { tur: 0, mat: 0, fen: 0, sos: 0, din: 0, ing: 0 },
            branchSums: {}
          };
          buckets.set(examKey, cur);
        } else if (ts > cur.ts || (!cur.date && ex.date)) {
          cur.date = ex.date || cur.date;
          cur.ts = Math.max(cur.ts, ts);
        }

        cur.count += 1;
        cur.netSum += totalNet;
        cur.scoreSum += score;
        SUBJECT_DEFS.forEach((sd) => {
          cur.subSums[sd.key] += getSubNet(ex, sd.matchKeys);
        });

        if (!cur.branchSums[branchKey]) {
          cur.branchSums[branchKey] = { label: branchLabel, netSum: 0, scoreSum: 0, count: 0 };
        }
        cur.branchSums[branchKey].netSum += totalNet;
        cur.branchSums[branchKey].scoreSum += score;
        cur.branchSums[branchKey].count += 1;
      });
    });

    const timeline: ExamAggregate[] = Array.from(buckets.values())
      .filter((b) => b.count > 0)
      .sort((a, b) => {
        if (a.ts !== b.ts) return a.ts - b.ts;
        return (a.date || '').localeCompare(b.date || '') || a.name.localeCompare(b.name, 'tr-TR', { numeric: true });
      })
      .map((b) => {
        const subjects: Record<string, number> = {};
        SUBJECT_DEFS.forEach((sd) => {
          subjects[sd.key] = Number((b.subSums[sd.key] / b.count).toFixed(2));
        });
        const branches: ExamAggregate['branches'] = {};
        Object.entries(b.branchSums).forEach(([bk, bv]) => {
          branches[bk] = {
            label: bv.label,
            avgNet: Number((bv.netSum / bv.count).toFixed(2)),
            avgScore: Number((bv.scoreSum / bv.count).toFixed(2)),
            count: bv.count
          };
        });
        return {
          key: b.key,
          name: b.name,
          date: b.date,
          ts: b.ts,
          studentCount: b.count,
          avgNet: Number((b.netSum / b.count).toFixed(2)),
          avgScore: Number((b.scoreSum / b.count).toFixed(2)),
          subjects,
          branches
        };
      });

    if (timeline.length === 0) {
      return null;
    }

    const firstExam = timeline[0];
    const latestExam = timeline[timeline.length - 1];
    const prevExam = timeline.length >= 2 ? timeline[timeline.length - 2] : null;
    const hasMulti = timeline.length >= 2;

    const netDelta = hasMulti ? Number((latestExam.avgNet - firstExam.avgNet).toFixed(2)) : 0;
    const scoreDelta = hasMulti ? Number((latestExam.avgScore - firstExam.avgScore).toFixed(2)) : 0;
    const recentNetDelta =
      prevExam && timeline.length >= 3
        ? Number((latestExam.avgNet - prevExam.avgNet).toFixed(2))
        : null;

    // Subject progression (first -> latest)
    const subjectStats = SUBJECT_DEFS.map((sd) => {
      const firstNet = firstExam.subjects[sd.key] ?? 0;
      const latestNet = latestExam.subjects[sd.key] ?? 0;
      const delta = hasMulti ? Number((latestNet - firstNet).toFixed(2)) : 0;
      return {
        key: sd.key,
        title: sd.title,
        firstNet,
        latestNet,
        delta
      };
    });

    const sortedSubjectsByDelta = [...subjectStats].sort((a, b) => b.delta - a.delta);
    const sortedSubjectsByLatest = [...subjectStats].sort((a, b) => a.latestNet - b.latestNet);
    const bestSubject = hasMulti ? sortedSubjectsByDelta[0] : [...subjectStats].sort((a, b) => b.latestNet - a.latestNet)[0];
    const decliningSubject = hasMulti ? sortedSubjectsByDelta[sortedSubjectsByDelta.length - 1] : sortedSubjectsByLatest[0];
    const weakestSubject = sortedSubjectsByLatest[0];
    const secondWeakestSubject = sortedSubjectsByLatest[1] || null;

    // Branch progression (first -> latest)
    const branchDeltaList: Array<{
      key: string;
      label: string;
      firstNet: number;
      latestNet: number;
      netDelta: number;
      firstScore: number;
      latestScore: number;
      scoreDelta: number;
      studentCount: number;
    }> = [];

    Object.entries(latestExam.branches).forEach(([bKey, latestB]) => {
      const firstB = firstExam.branches[bKey];
      if (hasMulti && firstB) {
        branchDeltaList.push({
          key: bKey,
          label: latestB.label,
          firstNet: firstB.avgNet,
          latestNet: latestB.avgNet,
          netDelta: Number((latestB.avgNet - firstB.avgNet).toFixed(2)),
          firstScore: firstB.avgScore,
          latestScore: latestB.avgScore,
          scoreDelta: Number((latestB.avgScore - firstB.avgScore).toFixed(2)),
          studentCount: latestB.count
        });
      } else {
        branchDeltaList.push({
          key: bKey,
          label: latestB.label,
          firstNet: latestB.avgNet,
          latestNet: latestB.avgNet,
          netDelta: 0,
          firstScore: latestB.avgScore,
          latestScore: latestB.avgScore,
          scoreDelta: 0,
          studentCount: latestB.count
        });
      }
    });

    const sortedBranchesByDelta = [...branchDeltaList].sort(
      (a, b) => b.netDelta - a.netDelta || b.scoreDelta - a.scoreDelta
    );
    const sortedBranchesByLatest = [...branchDeltaList].sort((a, b) => a.latestNet - b.latestNet);

    const topRisingBranch = hasMulti
      ? sortedBranchesByDelta[0] || null
      : [...branchDeltaList].sort((a, b) => b.latestNet - a.latestNet)[0] || null;

    const priorityBranch = hasMulti
      ? sortedBranchesByDelta.length > 1
        ? sortedBranchesByDelta[sortedBranchesByDelta.length - 1]
        : sortedBranchesByLatest[0] || null
      : sortedBranchesByLatest[0] || null;

    const belowAvgBranches = branchDeltaList
      .filter((b) => b.latestNet < latestExam.avgNet - 0.5)
      .sort((a, b) => a.latestNet - b.latestNet);

    // Build Genel Sonuç Özeti (3 crisp bullet points)
    const summaryBullets: string[] = [];
    if (hasMulti) {
      const trendWord =
        netDelta > 0.1
          ? `${fmtSigned(netDelta, 2)} net ve ${fmtSigned(scoreDelta, 2)} puan artış`
          : netDelta < -0.1
          ? `${fmtSigned(netDelta, 2)} net ve ${fmtSigned(scoreDelta, 2)} puan düşüş`
          : `yatay bir seyir (${fmtSigned(netDelta, 2)} net, ${fmtSigned(scoreDelta, 2)} puan)`;
      const recentNote =
        recentNetDelta !== null && prevExam
          ? ` Son iki deneme (${prevExam.name} → ${latestExam.name}) arasındaki ivme ${fmtSigned(recentNetDelta, 2)} net düzeyindedir.`
          : '';
      summaryBullets.push(
        `Kurum genelinde ${timeline.length} deneme incelendi; "${firstExam.name}" (${fmtTr(firstExam.avgNet, 2)} net / ${fmtTr(firstExam.avgScore, 2)} puan) ile "${latestExam.name}" (${fmtTr(latestExam.avgNet, 2)} net / ${fmtTr(latestExam.avgScore, 2)} puan) arasında ${trendWord} kaydedildi.${recentNote}`
      );
      summaryBullets.push(
        `Ders bazında en güçlü gelişim ${bestSubject.title} dersinde (${fmtSigned(bestSubject.delta, 2)} net → Ort. ${fmtTr(bestSubject.latestNet, 2)} net) yakalanırken, ${decliningSubject.title} dersi (${fmtSigned(decliningSubject.delta, 2)} net · Ort. ${fmtTr(decliningSubject.latestNet, 2)} net) en fazla dikkat gerektiren alan olarak öne çıktı.`
      );
      if (topRisingBranch && priorityBranch && topRisingBranch.label !== priorityBranch.label) {
        summaryBullets.push(
          `Şube kıyasında ${topRisingBranch.label} şubesi ${fmtSigned(topRisingBranch.netDelta, 2)} net (${fmtSigned(topRisingBranch.scoreDelta, 2)} puan) ile en yüksek yükselişi sağlarken, ${priorityBranch.label} şubesi ${fmtSigned(priorityBranch.netDelta, 2)} net (${fmtTr(priorityBranch.latestNet, 2)} net ort.) ile öncelikli destek grubunda yer aldı.`
        );
      } else if (topRisingBranch) {
        summaryBullets.push(
          `Aktif ${topRisingBranch.label} şubesinde (${topRisingBranch.studentCount} öğrenci) son deneme ortalaması ${fmtTr(topRisingBranch.latestNet, 2)} net ve ${fmtTr(topRisingBranch.latestScore, 2)} puan olarak gerçekleşti.`
        );
      }
    } else {
      summaryBullets.push(
        `Kurum genelinde ilk referans deneme olan "${firstExam.name}" (${firstExam.studentCount} öğrenci) tamamlandı; başlangıç ortalaması ${fmtTr(firstExam.avgNet, 2)} net ve ${fmtTr(firstExam.avgScore, 2)} puan olarak kaydedildi.`
      );
      summaryBullets.push(
        `Ders ortalamalarında en yüksek net ${bestSubject.title} (${fmtTr(bestSubject.latestNet, 2)} net), en düşük net ise ${weakestSubject.title} (${fmtTr(weakestSubject.latestNet, 2)} net) dersinde ölçüldü.`
      );
      if (priorityBranch) {
        summaryBullets.push(
          `Şube dağılımında ${priorityBranch.label} (${fmtTr(priorityBranch.latestNet, 2)} net) başlangıçta destek ihtiyacı en yüksek şube olarak belirlendi; 2. deneme eklendiğinde gelişim farkları otomatik kıyaslanacaktır.`
        );
      }
    }

    // Build Önerilen Yol Haritası (3-4 actionable roadmap steps)
    const roadmapSteps: Array<{ title: string; detail: string; priority: 'Yüksek' | 'Orta' | 'İzleme' }> = [];

    // 1. Priority Subject Remediation / Etüt
    const focusSubjectsText =
      decliningSubject.key !== weakestSubject.key && hasMulti && decliningSubject.delta < 0
        ? `${decliningSubject.title} (${fmtSigned(decliningSubject.delta, 2)} net) ve ${weakestSubject.title} (${fmtTr(weakestSubject.latestNet, 2)} net)`
        : secondWeakestSubject && secondWeakestSubject.latestNet < 10
        ? `${weakestSubject.title} (${fmtTr(weakestSubject.latestNet, 2)} net) ve ${secondWeakestSubject.title} (${fmtTr(secondWeakestSubject.latestNet, 2)} net)`
        : `${weakestSubject.title} (${fmtTr(weakestSubject.latestNet, 2)} net)`;

    roadmapSteps.push({
      title: 'Öncelikli Ders Telafi ve Etüt Programı',
      priority: 'Yüksek',
      detail: `${focusSubjectsText} derslerinde eksik kazanımlar belirlenerek haftalık en az 2 saat konu tekrarı + çözümlü soru etüdü planlanmalı; Pusula Haftalık Çalışma Planı üzerinden soru hedefleri takip edilmelidir.`
    });

    // 2. Priority Branch Action
    if (priorityBranch) {
      const extraBranches =
        belowAvgBranches.length > 1
          ? ` (${belowAvgBranches
              .slice(0, 3)
              .map((b) => b.label)
              .join(', ')})`
          : '';
      roadmapSteps.push({
        title: `${priorityBranch.label} Şubesi Odaklı Koçluk & Destek`,
        priority: hasMulti && priorityBranch.netDelta < 0 ? 'Yüksek' : 'Orta',
        detail: `${priorityBranch.label}${extraBranches} şubelerinde şube ortalamasının altında kalan öğrenciler için bireysel deneme hata analizi yapılmalı, rehberlik ve branş öğretmenleriyle haftalık takip çizelgesi oluşturulmalıdır.`
      });
    }

    // 3. Good Practice Scaling
    if (topRisingBranch && (!priorityBranch || topRisingBranch.label !== priorityBranch.label)) {
      roadmapSteps.push({
        title: `İyi Uygulama Paylaşımı (${topRisingBranch.label} · ${bestSubject.title})`,
        priority: 'Orta',
        detail: `${topRisingBranch.label} şubesi ile ${bestSubject.title} dersinde başarı getiren tekrar, kaynak ve ödev disiplini zümre toplantısında diğer şubelere örnek uygulama olarak aktarılmalıdır.`
      });
    }

    // 4. Next Exam Measurable Goal
    const targetNextNet = Number((latestExam.avgNet + 2.5).toFixed(2));
    const targetNextScore = Math.min(500, Number((latestExam.avgScore + 10).toFixed(1)));
    roadmapSteps.push({
      title: 'Sonraki Kurumsal Deneme İzleme Hedefi',
      priority: 'İzleme',
      detail: `Bir sonraki kurumsal denemede kurum genel ortalamasını ${fmtTr(targetNextNet, 2)} net (+2,50 net) ve ${fmtTr(targetNextScore, 1)} puan bandına taşımak üzere sınav öncesi kazanım tarama testi uygulanmalıdır.`
    });

    return {
      examCount: timeline.length,
      totalLatestStudents: latestExam.studentCount,
      firstExam,
      latestExam,
      hasMulti,
      netDelta,
      scoreDelta,
      bestSubject,
      decliningSubject,
      weakestSubject,
      topRisingBranch,
      priorityBranch,
      summaryBullets,
      roadmapSteps
    };
  }, [allProfiles, profile]);

  if (!analysis) {
    return null;
  }

  const schoolName = schoolInfo?.name || 'Kurum Geneli';

  const buildPlainTextReport = () => {
    const lines: string[] = [
      `${schoolName.toLocaleUpperCase('tr-TR')} — KURUM DENEMELERİ ANALİZ NOTU & YOL HARİTASI`,
      `Kapsam: ${analysis.examCount} Deneme (${analysis.firstExam.name} → ${analysis.latestExam.name}) | Son Deneme Katılımı: ${analysis.totalLatestStudents} Öğrenci`,
      `Genel Değişim: ${fmtSigned(analysis.netDelta, 2)} Net | ${fmtSigned(analysis.scoreDelta, 2)} Puan`,
      '',
      'GENEL SONUÇ ÖZETİ:',
      ...analysis.summaryBullets.map((b, i) => `${i + 1}. ${b}`),
      '',
      'ÖNERİLEN YOL HARİTASI:',
      ...analysis.roadmapSteps.map((s, i) => `${i + 1}. [${s.priority}] ${s.title}: ${s.detail}`)
    ];
    return lines.join('\n');
  };

  const handleCopyReport = async () => {
    const text = buildPlainTextReport();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    if (onPrintRoadmap) {
      onPrintRoadmap();
    } else {
      window.print();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden print:border-gray-300">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-purple-700">
            <span>Otomatik Kurumsal Değerlendirme</span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-gray-500 tabular-nums">
              {analysis.examCount} Deneme
            </span>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <span className="text-gray-500">
              {analysis.hasMulti
                ? `${analysis.firstExam.name} → ${analysis.latestExam.name}`
                : analysis.firstExam.name}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
            <Compass size={17} className="text-purple-600 shrink-0" />
            Kurum Denemeleri Analiz Notu &amp; Yol Haritası
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleCopyReport}
            className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              copied
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700'
            }`}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Kopyalandı' : 'Notu Kopyala'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer size={14} />
            <span>Yazdır</span>
          </button>
        </div>
      </div>

      {/* Key Metrics Strip (Single-level hairline divided grid, tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 border-b border-gray-100 bg-gray-50/40">
        <div className="px-5 py-3.5 space-y-0.5">
          <div className="text-[11px] font-bold text-gray-500">
            {analysis.hasMulti ? 'Genel Net Değişimi (İlk → Son)' : 'Başlangıç Ortalama Net'}
          </div>
          <div
            className={`text-base font-black tabular-nums flex items-center gap-1.5 ${
              analysis.hasMulti
                ? analysis.netDelta > 0.05
                  ? 'text-emerald-700'
                  : analysis.netDelta < -0.05
                  ? 'text-rose-700'
                  : 'text-gray-900'
                : 'text-purple-900'
            }`}
          >
            {analysis.hasMulti ? (
              <>
                {analysis.netDelta >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                <span>{fmtSigned(analysis.netDelta, 2)} Net</span>
              </>
            ) : (
              <span>{fmtTr(analysis.firstExam.avgNet, 2)} Net</span>
            )}
          </div>
          <div className="text-[11px] text-gray-500 font-medium tabular-nums">
            {analysis.hasMulti
              ? `${fmtTr(analysis.firstExam.avgNet, 2)} → ${fmtTr(analysis.latestExam.avgNet, 2)} Net`
              : `${analysis.totalLatestStudents} katılımcı öğrenci`}
          </div>
        </div>

        <div className="px-5 py-3.5 space-y-0.5">
          <div className="text-[11px] font-bold text-gray-500">
            {analysis.hasMulti ? 'Genel Puan Değişimi (İlk → Son)' : 'Başlangıç Ortalama Puan'}
          </div>
          <div
            className={`text-base font-black tabular-nums ${
              analysis.hasMulti
                ? analysis.scoreDelta > 0.25
                  ? 'text-emerald-700'
                  : analysis.scoreDelta < -0.25
                  ? 'text-rose-700'
                  : 'text-gray-900'
                : 'text-indigo-900'
            }`}
          >
            {analysis.hasMulti
              ? `${fmtSigned(analysis.scoreDelta, 2)} Puan`
              : `${fmtTr(analysis.firstExam.avgScore, 2)} Puan`}
          </div>
          <div className="text-[11px] text-gray-500 font-medium tabular-nums">
            {analysis.hasMulti
              ? `${fmtTr(analysis.firstExam.avgScore, 2)} → ${fmtTr(analysis.latestExam.avgScore, 2)} Puan`
              : 'LGS Puan Ortalaması'}
          </div>
        </div>

        <div className="px-5 py-3.5 space-y-0.5">
          <div className="text-[11px] font-bold text-gray-500">
            {analysis.hasMulti ? 'En Çok Gelişen Ders & Şube' : 'En Güçlü Ders & Şube'}
          </div>
          <div className="text-sm font-black text-emerald-800 truncate">
            {analysis.bestSubject.title}
            {analysis.topRisingBranch ? ` · ${analysis.topRisingBranch.label}` : ''}
          </div>
          <div className="text-[11px] text-gray-600 font-medium tabular-nums">
            {analysis.hasMulti
              ? `Ders: ${fmtSigned(analysis.bestSubject.delta, 2)} Net${
                  analysis.topRisingBranch
                    ? ` · Şube: ${fmtSigned(analysis.topRisingBranch.netDelta, 2)} Net`
                    : ''
                }`
              : `Ders: ${fmtTr(analysis.bestSubject.latestNet, 2)} Net`}
          </div>
        </div>

        <div className="px-5 py-3.5 space-y-0.5">
          <div className="text-[11px] font-bold text-gray-500">
            Öncelikli Destek Alanı
          </div>
          <div className="text-sm font-black text-rose-700 truncate flex items-center gap-1">
            <AlertTriangle size={13} className="shrink-0" />
            <span>
              {analysis.decliningSubject.title}
              {analysis.priorityBranch ? ` · ${analysis.priorityBranch.label}` : ''}
            </span>
          </div>
          <div className="text-[11px] text-gray-600 font-medium tabular-nums">
            {analysis.hasMulti
              ? `Ders: ${fmtSigned(analysis.decliningSubject.delta, 2)} Net${
                  analysis.priorityBranch
                    ? ` · Şube: ${fmtSigned(analysis.priorityBranch.netDelta, 2)} Net`
                    : ''
                }`
              : `En düşük ort: ${fmtTr(analysis.weakestSubject.latestNet, 2)} Net`}
          </div>
        </div>
      </div>

      {/* Main 2-Column Analysis & Roadmap Body */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Genel Sonuç Özeti */}
        <div className="rounded-xl border border-gray-200/80 bg-gray-50/40 p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h4 className="text-xs sm:text-sm font-black text-gray-900 flex items-center gap-2">
              <FileText size={15} className="text-purple-600 shrink-0" />
              Genel Sonuç Özeti
            </h4>
            <ul className="space-y-2.5">
              {analysis.summaryBullets.map((bullet, idx) => (
                <li
                  key={`sum_${idx}`}
                  className="flex items-start gap-2.5 text-xs sm:text-[13px] text-gray-700 font-medium leading-relaxed"
                >
                  <span className="w-5 h-5 rounded-md bg-purple-100 text-purple-800 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-gray-200/70 text-[11px] text-gray-500 font-medium flex items-center justify-between gap-2 tabular-nums">
            <span>Baz alınan son deneme: {analysis.latestExam.name}</span>
            <span>{analysis.latestExam.date || `${analysis.totalLatestStudents} öğrenci`}</span>
          </div>
        </div>

        {/* Right: Önerilen Yol Haritası */}
        <div className="rounded-xl border border-purple-200/70 bg-purple-50/25 p-4 sm:p-5 space-y-3">
          <h4 className="text-xs sm:text-sm font-black text-purple-950 flex items-center gap-2">
            <Target size={15} className="text-purple-600 shrink-0" />
            Önerilen Yol Haritası
          </h4>
          <ol className="space-y-3">
            {analysis.roadmapSteps.map((step, idx) => (
              <li
                key={`step_${idx}`}
                className="pb-3 last:pb-0 border-b last:border-b-0 border-purple-100/80 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-gray-900">
                    {idx + 1}. {step.title}
                  </span>
                  <span
                    className={`text-[10px] font-bold shrink-0 ${
                      step.priority === 'Yüksek'
                        ? 'text-rose-700'
                        : step.priority === 'Orta'
                        ? 'text-amber-700'
                        : 'text-purple-700'
                    }`}
                  >
                    Öncelik: {step.priority}
                  </span>
                </div>
                <p className="text-xs text-gray-600 font-medium leading-relaxed">
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
};
