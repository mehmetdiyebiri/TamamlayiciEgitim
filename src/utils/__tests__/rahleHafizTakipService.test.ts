import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpdatedPairingWithCallNote,
  EZBER_KARDESLIGI_STATUS_META,
  EZBER_KARDESLIGI_STATUS_ORDER,
  getRahleHafizPairingsCollectionName,
  normalizeEzberKardesligiStatus,
  normalizePairingCallNotes,
} from '../rahleHafizTakipService';
import { HafizPairingRecord } from '../../types/rahleHafizTakip';

describe('rahleHafizTakipService — Mezun Hafız Eşleştir (Ezber Kardeşliği)', () => {
  it('4 net durum işaretleyicisini eksiksiz tanımlar ve geçersiz değerleri takip_ediliyor olarak normalize eder', () => {
    assert.deepEqual(EZBER_KARDESLIGI_STATUS_ORDER, [
      'olustu',
      'takip_ediliyor',
      'iletisim_yok',
      'olusturulamadi',
    ]);
    assert.equal(EZBER_KARDESLIGI_STATUS_META.olustu.label, 'Ezber Kardeşliği Oluştu');
    assert.equal(EZBER_KARDESLIGI_STATUS_META.takip_ediliyor.label, 'Takip Ediliyor');
    assert.equal(EZBER_KARDESLIGI_STATUS_META.iletisim_yok.label, 'İletişim Yok');
    assert.equal(EZBER_KARDESLIGI_STATUS_META.olusturulamadi.label, 'Süreç Oluşturulamadı');

    assert.equal(normalizeEzberKardesligiStatus('olustu'), 'olustu');
    assert.equal(normalizeEzberKardesligiStatus('iletisim_yok'), 'iletisim_yok');
    assert.equal(normalizeEzberKardesligiStatus('bilinmeyen'), 'takip_ediliyor');
    assert.equal(getRahleHafizPairingsCollectionName('default'), 'rahle_hafiz_eslestirme');
    assert.equal(getRahleHafizPairingsCollectionName('school_42'), 'rahle_hafiz_eslestirme_school_42');
  });

  it('kısa arama notu geçmişini kronolojik olarak günceller ve durum geçişini kaydeder', () => {
    const base: HafizPairingRecord = {
      id: 'pair-1',
      hafiz1Name: 'Ahmet Yılmaz',
      hafiz1Phone: '0555 111 22 33',
      hafiz2Name: 'Mehmet Kaya',
      hafiz2Phone: '0555 444 55 66',
      pairedDate: '2026-12-20',
      responsibleTeacher: 'Mustafa Hoca',
      status: 'takip_ediliyor',
      initialNote: 'İlk telefon görüşmesi yapıldı, ikisi de olumlu baktı.',
      callNotes: [
        {
          id: 'n1',
          date: '2026-12-20',
          note: 'İlk teşvik araması yapıldı.',
          author: 'Mustafa Hoca',
          statusAfter: 'takip_ediliyor',
          createdAt: '2026-12-20T10:00:00.000Z',
        },
      ],
      createdBy: 'Mustafa Hoca',
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
    };

    const updated = buildUpdatedPairingWithCallNote(base, {
      date: '2026-12-27',
      note: 'Haftada 3 gün akşam 21:00’de 1’er cüz dinleşmeye başladılar.',
      author: 'Mustafa Hoca',
      nextStatus: 'olustu',
      nowIso: '2026-12-27T18:00:00.000Z',
    });

    assert.equal(updated.status, 'olustu');
    assert.equal(updated.callNotes.length, 2);
    assert.equal(updated.callNotes[0].date, '2026-12-27');
    assert.equal(updated.callNotes[0].statusAfter, 'olustu');
    assert.equal(updated.callNotes[1].date, '2026-12-20');

    // Boş notları temizler
    const cleaned = normalizePairingCallNotes([
      { id: 'empty', date: '2026-12-21', note: '   ', author: 'Test' },
      ...updated.callNotes,
    ]);
    assert.equal(cleaned.length, 2);
  });
});
