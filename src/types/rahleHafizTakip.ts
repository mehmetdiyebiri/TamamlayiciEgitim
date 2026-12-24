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
