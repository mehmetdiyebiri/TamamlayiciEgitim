export type EdebiyatGrade = 5 | 6 | 7 | 8;

export type EdebiyatGenre = 'siir' | 'kitap_alintisi' | 'retorik' | 'vecize';

export type EdebiyatTradition = 'turk_islam' | 'dunya';

export type EdebiyatDifficulty = 1 | 2 | 3; // 1: Başlangıç, 2: Gelişim, 3: Derinlik

export type EdebiyatCreativeGenre = 'siir' | 'deneme' | 'hitabe' | 'hikaye';

export type EdebiyatBadgeId =
  | 'kelam_ustasi'
  | 'siir_hafizi'
  | 'ozgun_kalem'
  | 'hitabet_yildizi'
  | 'edebiyat_seckini';

export interface EdebiyatGlossaryItem {
  term: string;
  meaning: string;
}

export interface EdebiyatWork {
  id: string;
  grade: EdebiyatGrade;
  orderInGrade: number; // 1..18 (kolaydan zora)
  difficulty: EdebiyatDifficulty;
  genre: EdebiyatGenre;
  tradition: EdebiyatTradition;
  title: string;
  author: string;
  era: string;
  sourceBook?: string;
  content: string; // Şiir: 2-4 kıta, Kitap Alıntısı: 3 paragraf, Retorik: 2 paragraf, Vecize: tam metin
  literaryNote: string; // Neden Önemli? / Edebi Not
  glossary: EdebiyatGlossaryItem[];
  scenarioPrompt: string; // Öğrencinin Senaryo Yazımı görevi
  isCustom?: boolean;
  createdBy?: string;
  createdAt?: string;
}

export interface EdebiyatRubricReview {
  anlamScore: number; // 1-5: Anlam & Bağlam
  uslupScore: number; // 1-5: Dil & Üslup
  ozgunlukScore: number; // 1-5: Özgünlük & İlham
  totalScore: number; // 0-100 hesaplanan toplam puan
  comment: string;
  badges: EdebiyatBadgeId[];
  publishedToShowcase: boolean;
  teacherName: string;
  reviewedAt: string;
}

export interface EdebiyatStudentWorkProgress {
  workId: string;
  viewed?: boolean;
  liked?: boolean;
  memorized?: boolean;
  usedInWriting?: boolean;
  usageExample?: string;
  scenarioText?: string;
  scenarioUpdatedAt?: string;
  review?: EdebiyatRubricReview;
  updatedAt: string;
}

export interface EdebiyatCreativeWork {
  id: string;
  grade: EdebiyatGrade;
  title: string;
  genre: EdebiyatCreativeGenre;
  inspiredByWorkIds: string[];
  content: string;
  createdAt: string;
  updatedAt: string;
  review?: EdebiyatRubricReview;
}

export interface EdebiyatStudentRecord {
  studentKey: string;
  studentId?: string;
  studentName: string;
  className: string;
  works: Record<string, EdebiyatStudentWorkProgress>;
  creativeWorks: EdebiyatCreativeWork[];
  updatedAt: string;
}

export interface EdebiyatSchoolStore {
  customWorks: EdebiyatWork[];
  students: Record<string, EdebiyatStudentRecord>;
  updatedAt: string;
}

export interface EdebiyatShowcaseItem {
  id: string;
  type: 'scenario' | 'creative';
  studentName: string;
  className: string;
  grade: EdebiyatGrade;
  title: string;
  subtitle: string;
  content: string;
  genreLabel: string;
  review: EdebiyatRubricReview;
  publishedAt: string;
}
