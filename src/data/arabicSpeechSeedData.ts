import { doc, collection, getDocs, writeBatch } from 'firebase/firestore';
import { isSameStudent, normStudentIdentityStr } from '../lib/utils';

export interface ArabicSpeechSeedRecord {
  classLevel: string;
  fullName: string;
  aliases?: string[];
  term1Duration: string; // in seconds
  term1TotalWords: string;
  term1UniqueWords: string;
}

/**
 * Göynük İmam Hatip Ortaokulu - 1. Dönem Arapça Konuşma Becerileri Analizi Verileri
 * (ARAPÇA KONUŞMA KAYITLARI ANALİZ TABLOSU PDF verilerinden saniyeye dönüştürülmüştür)
 */
export const GOYNUK_ARABIC_TERM1_SPEECH_DATA: ArabicSpeechSeedRecord[] = [
  // 5-A (12 Öğrenci)
  { classLevel: '5-A', fullName: 'Ertuğrul Ersöz', term1Duration: '94', term1TotalWords: '40', term1UniqueWords: '22' },
  { classLevel: '5-A', fullName: 'Eylül Işık', term1Duration: '76', term1TotalWords: '29', term1UniqueWords: '21' },
  { classLevel: '5-A', fullName: 'Hamza Bayram Akbal', term1Duration: '91', term1TotalWords: '43', term1UniqueWords: '17' },
  { classLevel: '5-A', fullName: 'Hamza Özmen', term1Duration: '116', term1TotalWords: '29', term1UniqueWords: '21' },
  { classLevel: '5-A', fullName: 'Hayrettin Yusuf Aytekin', term1Duration: '38', term1TotalWords: '28', term1UniqueWords: '21' },
  { classLevel: '5-A', fullName: 'Hazal Soykan', term1Duration: '43', term1TotalWords: '26', term1UniqueWords: '19' },
  { classLevel: '5-A', fullName: 'Muhammed Emir İrgav', aliases: ['Muhammet Emir İrgav'], term1Duration: '104', term1TotalWords: '55', term1UniqueWords: '25' },
  { classLevel: '5-A', fullName: 'Ömer Önder', term1Duration: '97', term1TotalWords: '34', term1UniqueWords: '21' },
  { classLevel: '5-A', fullName: 'Sare Şeyma Ünlüuysal', term1Duration: '104', term1TotalWords: '40', term1UniqueWords: '20' },
  { classLevel: '5-A', fullName: 'Zehra Altıntaş', term1Duration: '39', term1TotalWords: '26', term1UniqueWords: '20' },
  { classLevel: '5-A', fullName: 'Zeynep Ertürk', term1Duration: '45', term1TotalWords: '27', term1UniqueWords: '21' },
  { classLevel: '5-A', fullName: 'Zeynep Sahra Karadaş', term1Duration: '107', term1TotalWords: '29', term1UniqueWords: '21' },

  // 5-B (18 Öğrenci)
  { classLevel: '5-B', fullName: 'Ahmet Emin Çelik', term1Duration: '28', term1TotalWords: '29', term1UniqueWords: '25' },
  { classLevel: '5-B', fullName: 'Burak Alp Durukan', term1Duration: '37', term1TotalWords: '28', term1UniqueWords: '23' },
  { classLevel: '5-B', fullName: 'Elif Demirdöyen', term1Duration: '33', term1TotalWords: '27', term1UniqueWords: '23' },
  { classLevel: '5-B', fullName: 'Eymen Ege Ay', term1Duration: '97', term1TotalWords: '31', term1UniqueWords: '21' },
  { classLevel: '5-B', fullName: 'Furkan Demirdöyen', term1Duration: '36', term1TotalWords: '24', term1UniqueWords: '22' },
  { classLevel: '5-B', fullName: 'Kerim Karayaka', term1Duration: '157', term1TotalWords: '39', term1UniqueWords: '21' },
  { classLevel: '5-B', fullName: 'Muhammet Ali Cansız', aliases: ['Muhammed Ali Cansız'], term1Duration: '47', term1TotalWords: '26', term1UniqueWords: '16' },
  { classLevel: '5-B', fullName: 'Münevver Nur Biçer', term1Duration: '36', term1TotalWords: '28', term1UniqueWords: '22' },
  { classLevel: '5-B', fullName: 'Pınar Karabacak', term1Duration: '94', term1TotalWords: '25', term1UniqueWords: '21' },
  { classLevel: '5-B', fullName: 'Ravzanur Vural', aliases: ['Ravza Nur Vural'], term1Duration: '104', term1TotalWords: '45', term1UniqueWords: '17' },
  { classLevel: '5-B', fullName: 'Ravza Nur Taplı', aliases: ['Ravzanur Taplı'], term1Duration: '35', term1TotalWords: '27', term1UniqueWords: '21' },
  { classLevel: '5-B', fullName: 'Rumeysa Seher Ateş', aliases: ['Rümeysa Seher Ateş'], term1Duration: '87', term1TotalWords: '30', term1UniqueWords: '22' },
  { classLevel: '5-B', fullName: 'Yakup Aras Çam', term1Duration: '119', term1TotalWords: '26', term1UniqueWords: '20' },
  { classLevel: '5-B', fullName: 'Yusuf', term1Duration: '43', term1TotalWords: '31', term1UniqueWords: '21' },
  { classLevel: '5-B', fullName: 'Yusuf Ali Aydoğan', term1Duration: '36', term1TotalWords: '32', term1UniqueWords: '25' },
  { classLevel: '5-B', fullName: 'Zehra Demirdöyen', term1Duration: '34', term1TotalWords: '28', term1UniqueWords: '22' },
  { classLevel: '5-B', fullName: 'Zehra Eylül Bayrak', term1Duration: '36', term1TotalWords: '27', term1UniqueWords: '21' },
  { classLevel: '5-B', fullName: 'Zeynep Yanık', term1Duration: '90', term1TotalWords: '25', term1UniqueWords: '20' },

  // 6-A (11 Öğrenci)
  { classLevel: '6-A', fullName: 'Ali Kaan Terli', term1Duration: '68', term1TotalWords: '54', term1UniqueWords: '26' },
  { classLevel: '6-A', fullName: 'Ali Yahya Sorkun', term1Duration: '76', term1TotalWords: '43', term1UniqueWords: '26' },
  { classLevel: '6-A', fullName: 'Alper Karakaş', term1Duration: '77', term1TotalWords: '62', term1UniqueWords: '25' },
  { classLevel: '6-A', fullName: 'Berat Kubilay', term1Duration: '116', term1TotalWords: '79', term1UniqueWords: '34' },
  { classLevel: '6-A', fullName: 'Esma Akı', term1Duration: '43', term1TotalWords: '44', term1UniqueWords: '25' },
  { classLevel: '6-A', fullName: 'Hilal Gökmen', term1Duration: '68', term1TotalWords: '62', term1UniqueWords: '29' },
  { classLevel: '6-A', fullName: 'İsmail Mercan', term1Duration: '68', term1TotalWords: '57', term1UniqueWords: '26' },
  { classLevel: '6-A', fullName: 'Medine Nur Tan', term1Duration: '117', term1TotalWords: '62', term1UniqueWords: '25' },
  { classLevel: '6-A', fullName: 'Muhammed Emin Güvenman', aliases: ['Muhammet Emin Güvenman'], term1Duration: '94', term1TotalWords: '55', term1UniqueWords: '23' },
  { classLevel: '6-A', fullName: 'Muhammet Er', aliases: ['Muhammed Er'], term1Duration: '43', term1TotalWords: '55', term1UniqueWords: '25' },
  { classLevel: '6-A', fullName: 'Sümeyye İşler', term1Duration: '68', term1TotalWords: '62', term1UniqueWords: '26' },

  // 6-B (10 Öğrenci)
  { classLevel: '6-B', fullName: 'Ahmet Alp Güngör', term1Duration: '136', term1TotalWords: '73', term1UniqueWords: '34' },
  { classLevel: '6-B', fullName: 'Arzu Efe', term1Duration: '117', term1TotalWords: '77', term1UniqueWords: '34' },
  { classLevel: '6-B', fullName: 'Ayşenur Duman', aliases: ['Ayşe Nur Duman'], term1Duration: '136', term1TotalWords: '77', term1UniqueWords: '34' },
  { classLevel: '6-B', fullName: 'Elif Eda Yılmaz', term1Duration: '107', term1TotalWords: '63', term1UniqueWords: '30' },
  { classLevel: '6-B', fullName: 'Ertuğ Eymen Dönmez', term1Duration: '75', term1TotalWords: '39', term1UniqueWords: '21' },
  { classLevel: '6-B', fullName: 'Eslem Saydam', term1Duration: '107', term1TotalWords: '62', term1UniqueWords: '31' },
  { classLevel: '6-B', fullName: 'Muhammed Demirkol', aliases: ['Muhammet Demirkol'], term1Duration: '109', term1TotalWords: '62', term1UniqueWords: '21' },
  { classLevel: '6-B', fullName: 'Muhammed Melih İrgav', aliases: ['Muhammet Melih İrgav'], term1Duration: '93', term1TotalWords: '42', term1UniqueWords: '22' },
  { classLevel: '6-B', fullName: 'Şahin Ergezeroğlu', term1Duration: '116', term1TotalWords: '43', term1UniqueWords: '22' },
  { classLevel: '6-B', fullName: 'Yavuz Selim Çetin', term1Duration: '117', term1TotalWords: '54', term1UniqueWords: '30' },

  // 7-A (14 Öğrenci)
  { classLevel: '7-A', fullName: 'Aytuğ İşlek', term1Duration: '136', term1TotalWords: '82', term1UniqueWords: '40' },
  { classLevel: '7-A', fullName: 'Efe Ersöz', term1Duration: '116', term1TotalWords: '68', term1UniqueWords: '34' },
  { classLevel: '7-A', fullName: 'Efe Tuçdoğan', aliases: ['Efe Tunçdoğan'], term1Duration: '117', term1TotalWords: '56', term1UniqueWords: '30' },
  { classLevel: '7-A', fullName: 'Emir Ekrem Akgün', aliases: ['Emir Ekrem Akgüğn'], term1Duration: '166', term1TotalWords: '48', term1UniqueWords: '24' },
  { classLevel: '7-A', fullName: 'Fatma Zehra Ünlüuysal', term1Duration: '117', term1TotalWords: '42', term1UniqueWords: '22' },
  { classLevel: '7-A', fullName: 'Hayrunnisa Adalan', aliases: ['Hayrünnisa Adalan'], term1Duration: '75', term1TotalWords: '64', term1UniqueWords: '35' },
  { classLevel: '7-A', fullName: 'Mansur İrgav', term1Duration: '117', term1TotalWords: '63', term1UniqueWords: '33' },
  { classLevel: '7-A', fullName: 'Mete Sarıoğlu', term1Duration: '116', term1TotalWords: '55', term1UniqueWords: '29' },
  { classLevel: '7-A', fullName: 'Muhammed Enes Kon', aliases: ['Muhammet Enes Kon'], term1Duration: '107', term1TotalWords: '48', term1UniqueWords: '29' },
  { classLevel: '7-A', fullName: 'Mustafa Aykut Cansız', term1Duration: '107', term1TotalWords: '43', term1UniqueWords: '25' },
  { classLevel: '7-A', fullName: 'Onur Kazan', term1Duration: '112', term1TotalWords: '68', term1UniqueWords: '39' },
  { classLevel: '7-A', fullName: 'Ömer Faruk Nural', term1Duration: '134', term1TotalWords: '75', term1UniqueWords: '34' },
  { classLevel: '7-A', fullName: 'Rana Sezer', term1Duration: '94', term1TotalWords: '39', term1UniqueWords: '22' },
  { classLevel: '7-A', fullName: 'Zeynep Nur Aktı', aliases: ['Zeynepnur Aktı'], term1Duration: '109', term1TotalWords: '75', term1UniqueWords: '39' },

  // 8-A (14 Öğrenci)
  { classLevel: '8-A', fullName: 'Abdülkadir Yeşilorman', aliases: ['Abdulkadir Yeşilorman'], term1Duration: '117', term1TotalWords: '34', term1UniqueWords: '18' },
  { classLevel: '8-A', fullName: 'Aykut Açgın', term1Duration: '109', term1TotalWords: '40', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Berat Ata', term1Duration: '109', term1TotalWords: '23', term1UniqueWords: '16' },
  { classLevel: '8-A', fullName: 'Cahit Kenc', aliases: ['Cahit Kenç'], term1Duration: '112', term1TotalWords: '34', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Emine Köse', term1Duration: '136', term1TotalWords: '42', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Erkan Arık', term1Duration: '43', term1TotalWords: '30', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Harun Acarer', term1Duration: '117', term1TotalWords: '26', term1UniqueWords: '17' },
  { classLevel: '8-A', fullName: 'Hüseyin Yiğit Özmen', term1Duration: '65', term1TotalWords: '30', term1UniqueWords: '17' },
  { classLevel: '8-A', fullName: 'Kaan Aktı', term1Duration: '107', term1TotalWords: '39', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Mehmet Ali Genç', term1Duration: '116', term1TotalWords: '25', term1UniqueWords: '19' },
  { classLevel: '8-A', fullName: 'Nisanur Tetik', aliases: ['Nisa Nur Tetik'], term1Duration: '116', term1TotalWords: '43', term1UniqueWords: '18' },
  { classLevel: '8-A', fullName: 'Rumeysa Arık', aliases: ['Rümeysa Arık'], term1Duration: '116', term1TotalWords: '39', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Umut Karayel', term1Duration: '117', term1TotalWords: '43', term1UniqueWords: '21' },
  { classLevel: '8-A', fullName: 'Ümmügülsüm Demir', aliases: ['Ümmü Gülsüm Demir'], term1Duration: '117', term1TotalWords: '31', term1UniqueWords: '19' },

  // 8-B (12 Öğrenci)
  { classLevel: '8-B', fullName: 'Behram Ay', term1Duration: '36', term1TotalWords: '28', term1UniqueWords: '15' },
  { classLevel: '8-B', fullName: 'Burak Baydaroğlu', aliases: ['Burak Bayrakdaroğlu'], term1Duration: '31', term1TotalWords: '26', term1UniqueWords: '15' },
  { classLevel: '8-B', fullName: 'Elif Saliha Güz', term1Duration: '29', term1TotalWords: '22', term1UniqueWords: '16' },
  { classLevel: '8-B', fullName: 'Elif Tuçdoğan', aliases: ['Elif Tunçdoğan'], term1Duration: '43', term1TotalWords: '39', term1UniqueWords: '21' },
  { classLevel: '8-B', fullName: 'Hüdanur Vural', aliases: ['Hüda Nur Vural'], term1Duration: '36', term1TotalWords: '21', term1UniqueWords: '13' },
  { classLevel: '8-B', fullName: 'Medine Nur Açgın', aliases: ['Medinenur Açgın'], term1Duration: '39', term1TotalWords: '28', term1UniqueWords: '16' },
  { classLevel: '8-B', fullName: 'Mehmet Eymen Çolakoğlu', term1Duration: '23', term1TotalWords: '25', term1UniqueWords: '13' },
  { classLevel: '8-B', fullName: 'Muhammed Selim Karakoç', aliases: ['Muhammet Selim Karakoç'], term1Duration: '46', term1TotalWords: '36', term1UniqueWords: '18' },
  { classLevel: '8-B', fullName: 'Sude Nur Şahin', aliases: ['Sudenur Şahin'], term1Duration: '33', term1TotalWords: '26', term1UniqueWords: '17' },
  { classLevel: '8-B', fullName: 'Şeyma Gündüz', term1Duration: '34', term1TotalWords: '29', term1UniqueWords: '15' },
  { classLevel: '8-B', fullName: 'Zeynep Altıntaş', term1Duration: '33', term1TotalWords: '26', term1UniqueWords: '16' },
  { classLevel: '8-B', fullName: 'Zeynep Kalkan', term1Duration: '33', term1TotalWords: '22', term1UniqueWords: '14' }
];

const normalizeClassCode = (cls: string): string => {
  return String(cls || '').replace(/[\s_-]/g, '').toUpperCase();
};

const stripStudentNumberPrefix = (name: string): string => {
  return String(name || '').replace(/^\s*\d+\s*[-.)]\s*/, '').trim();
};

/**
 * Matches a student name (with or without leading student number) to the Göynük İHO Arabic 1st Term Speech dataset.
 */
export const findArabicSpeechSeedForStudent = (
  studentName: string,
  classLevel?: string
): ArabicSpeechSeedRecord | null => {
  if (!studentName) return null;
  const pureName = stripStudentNumberPrefix(studentName);
  const normTarget = normStudentIdentityStr(pureName);
  if (!normTarget) return null;

  // 1. Direct or alias match via normStudentIdentityStr / isSameStudent
  for (const rec of GOYNUK_ARABIC_TERM1_SPEECH_DATA) {
    if (rec.fullName === 'Yusuf') continue; // Handled below so it doesn't accidentally match Yusuf Ali Aydoğan
    if (normStudentIdentityStr(rec.fullName) === normTarget || isSameStudent(rec.fullName, pureName)) {
      return rec;
    }
    if (rec.aliases?.some(alias => normStudentIdentityStr(alias) === normTarget || isSameStudent(alias, pureName))) {
      return rec;
    }
  }

  // 2. Special handling for "Yusuf" in 5-B (who is listed as just "Yusuf" in the PDF table alongside "Yusuf Ali Aydoğan")
  const yusufRecord = GOYNUK_ARABIC_TERM1_SPEECH_DATA.find(r => r.fullName === 'Yusuf');
  if (yusufRecord) {
    const is5B = !classLevel || normalizeClassCode(classLevel) === '5B';
    const isYusufAli = normTarget.includes('yusufaliaydogan');
    if (!isYusufAli && (normTarget === 'yusuf' || (is5B && normTarget.startsWith('yusuf')))) {
      return yusufRecord;
    }
  }

  return null;
};

const seededSchoolsInSession = new Set<string>();

/**
 * Automatically seeds 1st Term Arabic speech analysis records into Firestore for Göynük İmam Hatip Ortaokulu
 * (or any school containing the matching students). Preserves existing non-empty values if already modified.
 */
export const ensureArabicSpeechDataSeeded = async (
  db: any,
  activeSchoolId: string,
  classes: Record<string, string[]>,
  existingPortfolios: any[] = []
): Promise<boolean> => {
  if (!db || !activeSchoolId || activeSchoolId === 'superadmin') return false;

  const masterStudents: { fullName: string; classLevel: string }[] = [];
  Object.entries(classes || {}).forEach(([clsKey, list]) => {
    const cleanCls = clsKey.replace('_', '');
    if (Array.isArray(list)) {
      list.forEach((name: string) => {
        if (name) masterStudents.push({ fullName: name, classLevel: cleanCls });
      });
    }
  });

  if (masterStudents.length === 0) return false;

  // Check if this school is Göynük İHO or has matching students from the table
  const matchedStudents = masterStudents
    .map(stu => ({
      student: stu,
      seed: findArabicSpeechSeedForStudent(stu.fullName, stu.classLevel)
    }))
    .filter(item => item.seed !== null) as { student: { fullName: string; classLevel: string }; seed: ArabicSpeechSeedRecord }[];

  if (matchedStudents.length === 0) return false;

  const sessionKey = `${activeSchoolId}_${matchedStudents.length}`;
  if (seededSchoolsInSession.has(sessionKey)) return false;

  const portCol = activeSchoolId === 'default' ? 'portfolios' : `portfolios_${activeSchoolId}`;

  try {
    let portfolioDocs = existingPortfolios;
    if (!portfolioDocs || portfolioDocs.length === 0) {
      const snap = await getDocs(collection(db, portCol));
      portfolioDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }

    const batch = writeBatch(db);
    let writeCount = 0;

    for (const { student, seed } of matchedStudents) {
      const canonicalId = normStudentIdentityStr(student.fullName) || student.fullName;
      const matchingDocs = portfolioDocs.filter(
        (p: any) =>
          p.id === canonicalId ||
          (p.fullName && isSameStudent(p.fullName, student.fullName)) ||
          (p.id && isSameStudent(p.id, student.fullName))
      );

      const existingArCandidates = matchingDocs
        .map((d: any) => d?.speechSkillsAr || d?.speechSkills?.ar || {})
        .filter(Boolean);

      const existingArTerm1Duration = existingArCandidates.find((a: any) => String(a?.term1Duration || '').trim() !== '')?.term1Duration || '';
      const existingArTerm1Total = existingArCandidates.find((a: any) => String(a?.term1TotalWords || '').trim() !== '')?.term1TotalWords || '';
      const existingArTerm1Unique = existingArCandidates.find((a: any) => String(a?.term1UniqueWords || '').trim() !== '')?.term1UniqueWords || '';

      // Only seed Arabic Term 1 if none of the Term 1 Arabic fields are already populated (never overwrite teacher edits or touch tr/en!)
      const alreadyHasArTerm1 =
        String(existingArTerm1Duration).trim() !== '' ||
        String(existingArTerm1Total).trim() !== '' ||
        String(existingArTerm1Unique).trim() !== '';

      if (alreadyHasArTerm1) continue;

      const primaryDoc = matchingDocs.find((p: any) => p.id === canonicalId) || matchingDocs[0];
      const existingArTerm2Duration = existingArCandidates.find((a: any) => String(a?.term2Duration || '').trim() !== '')?.term2Duration || '';
      const existingArTerm2Total = existingArCandidates.find((a: any) => String(a?.term2TotalWords || '').trim() !== '')?.term2TotalWords || '';
      const existingArTerm2Unique = existingArCandidates.find((a: any) => String(a?.term2UniqueWords || '').trim() !== '')?.term2UniqueWords || '';

      const arPatch = {
        term1Duration: seed.term1Duration,
        term1TotalWords: seed.term1TotalWords,
        term1UniqueWords: seed.term1UniqueWords,
        ...(existingArTerm2Duration ? { term2Duration: existingArTerm2Duration } : {}),
        ...(existingArTerm2Total ? { term2TotalWords: existingArTerm2Total } : {}),
        ...(existingArTerm2Unique ? { term2UniqueWords: existingArTerm2Unique } : {}),
      };

      const targetDocIds = new Set<string>([canonicalId]);
      matchingDocs.forEach((d: any) => {
        if (d?.id) targetDocIds.add(d.id);
      });

      targetDocIds.forEach(docId => {
        const ref = doc(db, portCol, docId);
        // Only merge Arabic fields (speechSkills.ar and speechSkillsAr) so tr/en are NEVER touched or overwritten
        batch.set(
          ref,
          {
            fullName: student.fullName,
            classLevel: primaryDoc?.classLevel || student.classLevel,
            speechSkillsAr: arPatch,
            speechSkills: {
              ar: arPatch,
            },
            updatedAt: primaryDoc?.updatedAt || new Date().toISOString()
          },
          { merge: true }
        );
        writeCount++;
      });
    }

    seededSchoolsInSession.add(sessionKey);

    if (writeCount > 0) {
      await batch.commit();
      return true;
    }
    return false;
  } catch (err) {
    console.error('Arapça 1. dönem konuşma verileri işlenirken hata:', err);
    return false;
  }
};
