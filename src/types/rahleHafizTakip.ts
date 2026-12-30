export type HafizlikRelevanceStatus = 'ilgili' | 'ilgili_degil';

export type FiveYearSlotKey = '1' | '2' | '3' | '4' | '5';

export type FiveYearSlotStatus =
  | 'bekliyor'
  | 'hafizligi_koruyor'
  | 'tekrar_gerekiyor'
  | 'kursa_davet_edildi'
  | 'iletisim_kurulamadi';

export interface FiveYearSlotRecord {
  status: FiveYearSlotStatus;
  updatedAt?: string;
  note?: string;
}

export type FiveYearTrackingMap = Record<FiveYearSlotKey, FiveYearSlotRecord>;

export interface HafizGraduateRecord {
  id: string;
  studentName: string;
  departureDate: string; // YYYY-MM-DD
  educationStatus: string; // e.g. İHL, İlahiyat Fakültesi, Üniversite, Kur'an Kursu / İhtisas, vb.
  institutionName?: string; // Specific school / university / institution detail
  hafizlikRelevance: HafizlikRelevanceStatus;
  phoneNumber: string;
  yearlyTracking: FiveYearTrackingMap;
  interviewDone: boolean;
  interviewDate?: string; // YYYY-MM-DD
  interviewNote?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseInviteAlertInfo {
  shouldInvite: boolean;
  daysSinceDeparture: number;
  yearsElapsed: number;
  monthsElapsed: number;
  currentTrackingYear: 1 | 2 | 3 | 4 | 5 | 6; // 6 means 5-year window completed
  elapsedLabel: string;
}

export type EzberKardesligiStatus =
  | 'olustu'
  | 'takip_ediliyor'
  | 'iletisim_yok'
  | 'olusturulamadi';

export interface EzberKardesligiCallNote {
  id: string;
  date: string; // YYYY-MM-DD
  note: string;
  author: string;
  statusAfter?: EzberKardesligiStatus;
  createdAt: string;
}

export interface HafizPairingRecord {
  id: string;
  hafiz1Id?: string;
  hafiz1Name: string;
  hafiz1Phone?: string;
  hafiz2Id?: string;
  hafiz2Name: string;
  hafiz2Phone?: string;
  pairedDate: string; // YYYY-MM-DD (Eşleştirme tarihi)
  responsibleTeacher: string; // Sorumlu hoca
  status: EzberKardesligiStatus;
  initialNote: string; // İlk teşvik araması notu
  callNotes: EzberKardesligiCallNote[]; // Kısa arama notu geçmişi
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

