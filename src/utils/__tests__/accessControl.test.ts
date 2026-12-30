import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUserAccessContext,
  canStaffAccessTab,
  getFirstAllowedStaffTab,
  isClassInAdvisorScope,
  filterClassesMapToAdvisorScope,
  isAdminRole,
  isStudentRole,
} from '../accessControl';

const CLASSES = {
  '5_A': ['Ali', 'Veli'],
  '6_B': ['Ayşe', 'Fatma'],
  '8_A': ['Zeynep'],
};

describe('accessControl (branş ve şube rehber öğretmeni erişim matrisi)', () => {
  it('rol yardımcıları Türkçe ve İngilizce rolleri doğru tanır', () => {
    assert.equal(isAdminRole('admin'), true);
    assert.equal(isAdminRole('Yönetici'), true);
    assert.equal(isAdminRole('superadmin'), true);
    assert.equal(isAdminRole('teacher'), false);

    assert.equal(isStudentRole('student'), true);
    assert.equal(isStudentRole('Öğrenci'), true);
    assert.equal(isStudentRole('teacher'), false);
  });

  it('okul yöneticisi tüm proje ve sekmelere erişebilir (Kur’an kursu yöneticisi pusula admin hariç)', () => {
    const adminCtx = buildUserAccessContext({ role: 'admin', name: 'Müdür' }, {}, CLASSES);
    assert.equal(adminCtx.isAdmin, true);
    assert.equal(canStaffAccessTab('arif', 'portfolio', adminCtx), true);
    assert.equal(canStaffAccessTab('alim', 'teacherperf', adminCtx), true);
    assert.equal(canStaffAccessTab('alim', 'mit', adminCtx), true);
    assert.equal(canStaffAccessTab('pusula', 'admin', adminCtx), true);
    assert.equal(canStaffAccessTab('pusula', 'admin', adminCtx, { isKuranKursuAdmin: true }), false);
    assert.equal(canStaffAccessTab('rahle', 'dashboard', adminCtx), true);
  });

  it('Türkçe öğretmeni ALİM’de kelimelik, makale ve hızlı okumaya erişir; MİT ve BEP’e erişemez', () => {
    const trCtx = buildUserAccessContext({ role: 'teacher', name: 'Selim Bey', branch: 'Türkçe' }, {}, CLASSES);
    assert.equal(trCtx.isTurkishTeacher, true);
    assert.equal(trCtx.isClassAdvisor, false);
    assert.equal(canStaffAccessTab('alim', 'kelimelik', trCtx), true);
    assert.equal(canStaffAccessTab('alim', 'makale', trCtx), true);
    assert.equal(canStaffAccessTab('alim', 'hizliokuma', trCtx), true);
    assert.equal(canStaffAccessTab('alim', 'mit', trCtx), false);
    assert.equal(canStaffAccessTab('alim', 'bep', trCtx), false);
    assert.equal(canStaffAccessTab('alim', 'teacherperf', trCtx), false);
    assert.equal(canStaffAccessTab('arif', 'portfolio', trCtx), false);
    assert.equal(canStaffAccessTab('arif', 'guidance', trCtx), false);
  });

  it('Matematik öğretmeni ALİM’de yalnızca MİT ve ortak sekmelere erişebilir', () => {
    const mathCtx = buildUserAccessContext({ role: 'teacher', name: 'Kemal Hoca', branch: 'Matematik' }, {}, CLASSES);
    assert.equal(mathCtx.isMathTeacher, true);
    assert.equal(canStaffAccessTab('alim', 'mit', mathCtx), true);
    assert.equal(canStaffAccessTab('alim', 'kelimelik', mathCtx), false);
    assert.equal(canStaffAccessTab('alim', 'makale', mathCtx), false);
    assert.equal(canStaffAccessTab('alim', 'homework', mathCtx), true);
    assert.equal(getFirstAllowedStaffTab('alim', mathCtx), 'mit');
  });

  it('Şube Rehber Öğretmeni portfolio, guidance, hizliokuma, bep ve pusula plan/notes sekmelerine erişir', () => {
    const advCtx = buildUserAccessContext(
      { role: 'teacher', name: 'Hülya Hanım', branch: 'Fen Bilimleri' },
      { '5-A': 'Hülya Hanım' },
      CLASSES
    );
    assert.equal(advCtx.isClassAdvisor, true);
    assert.deepEqual(advCtx.advisorClasses, ['5_A']);
    assert.deepEqual(advCtx.advisorClassLabels, ['5_A']);

    assert.equal(canStaffAccessTab('arif', 'portfolio', advCtx), true);
    assert.equal(canStaffAccessTab('arif', 'guidance', advCtx), true);
    assert.equal(canStaffAccessTab('alim', 'hizliokuma', advCtx), true);
    assert.equal(canStaffAccessTab('alim', 'bep', advCtx), true);
    assert.equal(canStaffAccessTab('pusula', 'plan', advCtx), true);
    assert.equal(canStaffAccessTab('pusula', 'notes', advCtx), true);
    assert.equal(canStaffAccessTab('arif', 'admin', advCtx), false);
  });

  it('PDR öğretmeni guidance sekmesine, Özel Eğitim öğretmeni BEP sekmesine erişir', () => {
    const pdrCtx = buildUserAccessContext({ role: 'teacher', name: 'Deniz', branch: 'PDR' }, {}, CLASSES);
    assert.equal(pdrCtx.isGuidanceCounselor, true);
    assert.equal(canStaffAccessTab('arif', 'guidance', pdrCtx), true);
    assert.equal(canStaffAccessTab('arif', 'portfolio', pdrCtx), false);

    const specCtx = buildUserAccessContext(
      { role: 'teacher', name: 'Emre', branch: 'Özel Eğitim' },
      {},
      CLASSES,
      true
    );
    assert.equal(specCtx.isSupportEducationTeacher, true);
    assert.equal(canStaffAccessTab('alim', 'bep', specCtx), true);
    assert.equal(canStaffAccessTab('alim', 'homework', specCtx), false);
    assert.equal(getFirstAllowedStaffTab('alim', specCtx), 'bep');
  });

  it('sınıf kapsamı filtreleme yardımcısı yalnızca atanmış şubeleri döndürür', () => {
    assert.equal(isClassInAdvisorScope('5-A', ['5_A']), true);
    assert.equal(isClassInAdvisorScope('6-B', ['5_A']), false);
    assert.equal(isClassInAdvisorScope('5_A', []), false);

    const filtered = filterClassesMapToAdvisorScope(CLASSES, ['5-A', '8_A']);
    assert.deepEqual(Object.keys(filtered), ['5_A', '8_A']);
    assert.deepEqual(filtered['5_A'], ['Ali', 'Veli']);
  });

  it('özelleştirilmiş branş yetki matrisi varsayılanları geçersiz kılar ve şube rehber birleşimi çalışır', () => {
    const customConfig = {
      enabled: true,
      matrix: {
        fen: { 'alim:hizliokuma': true, 'arif:behavior': false },
        turkce: { 'alim:makale': false },
        sube_rehber: { 'arif:portfolio': true },
      },
      userExtras: {},
    };

    const fenCtx = buildUserAccessContext(
      { id: 't1', role: 'teacher', name: 'Ayşe', branch: 'Fen Bilimleri' },
      {},
      CLASSES,
      false,
      customConfig
    );
    assert.equal(canStaffAccessTab('alim', 'hizliokuma', fenCtx), true);
    assert.equal(canStaffAccessTab('arif', 'behavior', fenCtx), false);
    assert.equal(canStaffAccessTab('arif', 'eval', fenCtx), true); // sparse override falls back to default

    const trCtx = buildUserAccessContext(
      { id: 't2', role: 'teacher', name: 'Mehmet', branch: 'Türkçe' },
      {},
      CLASSES,
      false,
      customConfig
    );
    assert.equal(canStaffAccessTab('alim', 'makale', trCtx), false);
    assert.equal(canStaffAccessTab('alim', 'kelimelik', trCtx), true); // unchanged default

    const fenAdvisorCtx = buildUserAccessContext(
      { id: 't3', role: 'teacher', name: 'Fatma', branch: 'Fen Bilimleri' },
      { '5-A': 'Fatma' },
      CLASSES,
      false,
      customConfig
    );
    assert.equal(canStaffAccessTab('arif', 'portfolio', fenAdvisorCtx), true);
    assert.equal(canStaffAccessTab('alim', 'hizliokuma', fenAdvisorCtx), true);
  });

  it('kişiye özel ek yetki branştan bağımsız erişim açar ve admin sekmesini asla açmaz', () => {
    const customConfig = {
      enabled: true,
      matrix: {},
      userExtras: {
        't-extra-1': ['alim:hizliokuma', 'pusula:notes', 'arif:admin'],
      },
    };
    const musicCtx = buildUserAccessContext(
      { id: 't-extra-1', username: 'ali_muzik', role: 'teacher', name: 'Ali Müzik', branch: 'Müzik' },
      {},
      CLASSES,
      false,
      customConfig
    );
    assert.equal(canStaffAccessTab('alim', 'hizliokuma', musicCtx), true);
    assert.equal(canStaffAccessTab('pusula', 'notes', musicCtx), true);
    assert.equal(canStaffAccessTab('alim', 'mit', musicCtx), false);
    assert.equal(canStaffAccessTab('arif', 'admin', musicCtx), false);
  });

  it('enabled: false olduğunda özel matris yoksayılır ve varsayılan yetkiler kullanılır', () => {
    const disabledConfig = {
      enabled: false,
      matrix: {
        matematik: { 'alim:mit': false },
      },
      userExtras: {
        t99: ['alim:makale'],
      },
    };
    const mathCtx = buildUserAccessContext(
      { id: 't99', role: 'teacher', name: 'Kerem', branch: 'Matematik' },
      {},
      CLASSES,
      false,
      disabledConfig
    );
    assert.equal(canStaffAccessTab('alim', 'mit', mathCtx), true);
    assert.equal(canStaffAccessTab('alim', 'makale', mathCtx), false);
  });

  it('Destek Talepleri sekmesi tüm branşlardaki öğretmenler için ARİF içinde daima erişilebilirdir', () => {
    const branches = ['Türkçe', 'Matematik', 'Fen Bilimleri', 'PDR', 'Müzik', ''];
    branches.forEach((branch) => {
      const ctx = buildUserAccessContext(
        { id: `t_${branch}`, role: 'teacher', name: 'Öğretmen', branch },
        {},
        CLASSES,
        false,
        { enabled: true, matrix: { turkce: { 'arif:behavior': false } }, userExtras: {} }
      );
      assert.equal(canStaffAccessTab('arif', 'support', ctx), true);
    });
  });

  it('VELİ modülü ve Yaşam Becerileri tüm öğretmenler için varsayılan erişilebilir ve eski arif:yasam_becerileri matrisiyle uyumludur', () => {
    const fenCtx = buildUserAccessContext(
      { id: 't_fen', role: 'teacher', name: 'Ayşe', branch: 'Fen Bilimleri' },
      {},
      CLASSES
    );
    assert.equal(canStaffAccessTab('veli', 'yasam_becerileri', fenCtx), true);
    assert.equal(getFirstAllowedStaffTab('veli', fenCtx), 'yasam_becerileri');

    const legacyRestrictedCtx = buildUserAccessContext(
      { id: 't_fen2', role: 'teacher', name: 'Mehmet', branch: 'Fen Bilimleri' },
      {},
      CLASSES,
      false,
      { enabled: true, matrix: { fen: { 'arif:yasam_becerileri': false } }, userExtras: {} }
    );
    assert.equal(canStaffAccessTab('veli', 'yasam_becerileri', legacyRestrictedCtx), false);
  });
});
