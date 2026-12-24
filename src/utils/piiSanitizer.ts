/**
 * KVKK uyumu için yapay zekâ (Gemini) çağrıları öncesinde metinlerden
 * öğrenci ad-soyadı ve hassas kişisel verileri (TC kimlik, telefon, e-posta, IBAN)
 * temizleyip maskeleyen saf yardımcı fonksiyonlar.
 */

const escapeRegExp = (str: string): string =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const stripLeadingStudentNo = (raw: string): string => {
  const s = String(raw || '').trim();
  const match = s.match(/^\d+\s*[-–.]\s*(.+)$/);
  return match ? match[1].trim() : s;
};

/**
 * Verilen öğrenci isimlerini (tam ad ve en az 3 harfli ad/soyad parçalarını)
 * ve yaygın hassas verileri maskeleyerek döndürür.
 */
export function maskSensitivePii(
  rawText: string,
  knownStudentNames: Array<string | undefined | null> = []
): string {
  if (!rawText) return '';
  let text = String(rawText);

  // 1. E-posta adresleri
  text = text.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    '[EPOSTA_MASKELENDİ]'
  );

  // 2. IBAN (TR...)
  text = text.replace(/\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, '[IBAN_MASKELENDİ]');

  // 3. Türkiye telefon numaraları (+90, 05xx, 5xx)
  text = text.replace(
    /(?:\+?90[\s.-]?)?(?:\(?0?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|\(?0?[2-4]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2})/g,
    '[TELEFON_MASKELENDİ]'
  );

  // 4. 11 haneli T.C. Kimlik Numarası benzeri diziler
  text = text.replace(/\b[1-9]\d{10}\b/g, '[TC_NO_MASKELENDİ]');

  // 5. Etiketli kimlik satırları (örn. "Öğrenci Adı Soyadı: Ali Yılmaz", "Veli Adı: ...")
  text = text.replace(
    /((?:öğrenci(?:nin)?|adı\s*soyadı|ad\s*soyad|veli(?:si)?|anne|baba)\s*(?:adı\s*soyadı|adı|ad)?\s*[:=]\s*)([^\n\r,;]{2,60})/gi,
    (_m, label: string) => `${label}Öğrenci`
  );

  // 6. Bilinen öğrenci ad-soyad eşleşmelerini "Öğrenci" ile değiştir
  const nameTokens = new Set<string>();
  for (const raw of knownStudentNames) {
    const cleaned = stripLeadingStudentNo(String(raw || ''));
    if (cleaned.length >= 3) {
      nameTokens.add(cleaned);
    }
    cleaned
      .split(/\s+/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 3)
      .forEach((p) => nameTokens.add(p));
  }

  // En uzun isimden kısaya doğru değiştir (önce tam ad, sonra tekil parçalar)
  const sortedTokens = Array.from(nameTokens).sort((a, b) => b.length - a.length);
  for (const token of sortedTokens) {
    const pattern = new RegExp(`(?<![A-Za-zÇĞİÖŞÜçğıöşü])${escapeRegExp(token)}(?![A-Za-zÇĞİÖŞÜçğıöşü])`, 'gi');
    text = text.replace(pattern, 'Öğrenci');
  }

  // Ardışık "Öğrenci Öğrenci" tekrarlarını sadeleştir
  text = text.replace(/(?:Öğrenci\s+)+Öğrenci/g, 'Öğrenci');

  return text;
}

export function sanitizeAiMessages<T extends { text?: string; content?: string }>(
  messages: T[],
  knownStudentNames: Array<string | undefined | null> = []
): T[] {
  if (!Array.isArray(messages)) return [];
  return messages.map((msg) => ({
    ...msg,
    ...(typeof msg?.text === 'string'
      ? { text: maskSensitivePii(msg.text, knownStudentNames) }
      : {}),
    ...(typeof msg?.content === 'string'
      ? { content: maskSensitivePii(msg.content, knownStudentNames) }
      : {})
  }));
}

export function isSchoolAiEnabled(school: any): boolean {
  return school?.aiEnabled !== false;
}
