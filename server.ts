import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import multer from "multer";
import * as pdfParseModule from "pdf-parse";
import * as mammothModule from "mammoth";
import * as XLSX from "xlsx";
import { ANNUAL_REPORT_10_SECTIONS, ANNUAL_REPORT_8_FIELDS } from "./src/types/okulGelisim";
import {
  mergeExternalReportSections,
  parseAnnualReportTextRuleBased,
  sanitizeExternalLocalGoals,
  sanitizeExternalReportSections,
  stripHtmlToPlainText,
} from "./src/utils/annualReportImportHelper";
const PDFParse = (pdfParseModule as any).PDFParse;
const mammoth = (mammothModule as any).default || mammothModule;

const app = express();
const PORT = 3000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, fieldSize: 50 * 1024 * 1024 }
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

async function generateContentWithRetry(aiClient, params, retries = 3, delayMs = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await aiClient.models.generateContent(params);
    } catch (error) {
      if (i === retries - 1) throw error;
      if (error?.status === 503 || String(error?.message).includes('503') || String(error?.message).includes('UNAVAILABLE') || String(error?.message).includes('high demand')) {
        console.warn(`Model 503 on attempt ${i + 1}. Retrying in ${delayMs * (i + 1)}ms...`);
        await new Promise(res => setTimeout(res, delayMs * (i + 1)));
      } else {
        throw error;
      }
    }
  }
}


// KVKK uyumu: Gemini'ye giden metinlerden öğrenci ad-soyadı ve hassas verileri maskeler.
function sanitizeTextForGemini(rawText: string, knownStudentNames: string[] = []): string {
  if (!rawText) return "";
  let text = String(rawText);

  text = text.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    "[EPOSTA_MASKELENDİ]"
  );
  text = text.replace(/\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, "[IBAN_MASKELENDİ]");
  text = text.replace(
    /(?:\+?90[\s.-]?)?(?:\(?0?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|\(?0?[2-4]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2})/g,
    "[TELEFON_MASKELENDİ]"
  );
  text = text.replace(/\b[1-9]\d{10}\b/g, "[TC_NO_MASKELENDİ]");
  text = text.replace(
    /((?:öğrenci(?:nin)?|adı\s*soyadı|ad\s*soyad|veli(?:si)?|anne|baba)\s*(?:adı\s*soyadı|adı|ad)?\s*[:=]\s*)([^\n\r,;]{2,60})/gi,
    (_m, label: string) => `${label}Öğrenci`
  );

  const tokens = new Set<string>();
  for (const raw of knownStudentNames) {
    const cleaned = String(raw || "").replace(/^\d+\s*[-–.]\s*/, "").trim();
    if (cleaned.length >= 3) tokens.add(cleaned);
    cleaned
      .split(/\s+/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 3)
      .forEach((p) => tokens.add(p));
  }
  const sorted = Array.from(tokens).sort((a, b) => b.length - a.length);
  for (const token of sorted) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(
      new RegExp(`(?<![A-Za-zÇĞİÖŞÜçğıöşü])${escaped}(?![A-Za-zÇĞİÖŞÜçğıöşü])`, "gi"),
      "Öğrenci"
    );
  }
  text = text.replace(/(?:Öğrenci\s+)+Öğrenci/g, "Öğrenci");
  return text;
}

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.post("/api/parse-bep", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const { mimetype, buffer } = req.file;
    if (mimetype !== "application/pdf" && mimetype !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
        return res.status(400).json({ error: "Only PDF or DOCX files are supported." });
    }

    let documentText = "";
    if (mimetype === "application/pdf") {
      const parser = new PDFParse({ data: buffer });
      const pdfData = await parser.getText();
      documentText = pdfData.text;
    } else {
      const result = await mammoth.extractRawText({ buffer: buffer });
      documentText = result.value;
    }

    const prompt = `Lütfen aşağıda metni verilen bu BEP (Bireyselleştirilmiş Eğitim Programı) dosyasını incele ve aşağıdaki alanları çıkararak JSON formatında dön.
    Bulamadığın veya dosya içinde olmayan alanlar için boş string ("") kullan.

    Tarihleri her zaman "YYYY-MM-DD" formatında dön. Kısa dönemli amaçların "dates" alanı için belgedeki başlangıç ve bitiş tarihlerini ayrıştırarak her zaman "YYYY-MM-DD|YYYY-MM-DD" (Örn: "2026-09-01|2026-11-13") formatında dön. Eğer tarihte "Eylül" gibi sadece ay verilmişse o ayın başını (01) veya sonunu varsay.
    İstenilen JSON yapısı:
    {
      "studentInfo": {
        "birthDate": "Doğum Tarihi",
        "boardDecision": "Kurul Kararı",
        "diagnosis": "Tanısı",
        "supportEd": "Alacağı Destek Eğitim",
        "supportEdOutside": "Okul Dışında Aldığı Destek Eğitim",
        "materials": "Eğitim Materyalleri",
        "healthInfo": "Sağlık Bilgisi",
        "environment": "Eğitim Ortamı",
        "bepStart": "BEP Başlangıç Tarihi",
        "bepEnd": "BEP Bitiş Tarihi"
      },
      "familyInfo": {
        "mother": { "name": "", "phone": "", "address": "", "work": "" },
        "father": { "name": "", "phone": "", "address": "", "work": "" },
        "guardian": { "name": "", "phone": "", "address": "", "work": "" }
      },
      "perfInfo": {
        "history": "Öğrencinin geçmiş eğitim bilgileri ve performansı",
        "behaviorProblem": "Davranış Problemi Var mı?",
        "performances": [
          { "subject": "Ders/Alan Adı", "level": "Öğrencinin performans düzeyi" }
        ]
      },
      "goals": [
        {
          "subject": "Ders veya Gelişim Alanı",
          "envArrangements": "Eğitim ortamı düzenlemeleri",
          "longTermGoals": [
            {
              "title": "Uzun Dönemli Amaç",
              "shortTermGoals": [
                {
                  "title": "Kısa Dönemli Amaç",
                  "criteria": "Ölçüt (örn: 3/4, %80)",
                  "method": "Öğretim Yöntem ve Teknikleri",
                  "materials": "Kullanılacak Materyaller",
                  "dates": "Öngörülen Başlangıç ve Bitiş Tarihleri (mutlaka YYYY-MM-DD|YYYY-MM-DD formatında, ayraç olarak dik çizgi kullan)",
                  "evalMethod": "Değerlendirme Yöntemi",
                  "evalDates": "Değerlendirme Tarihleri"
                }
              ]
            }
          ]
        }
      ],
      "unitInfo": {
         "familyInfoFreq": "Aile Bilgilendirme Sıklığı",
         "familyInfoMethod": "Aile Bilgilendirme Yöntemi",
         "otherDecisions": "Diğer Kararlar",
         "generalEval": "Genel Değerlendirme"
      }
    }
    `;

    const anonymizedDocText = sanitizeTextForGemini(
      documentText,
      req.body?.studentName ? [String(req.body.studentName)] : []
    );
    const fullPrompt = prompt + "\n\n--- DOKÜMAN METNİ ---\n\n" + anonymizedDocText;
    
    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.6-flash",
      contents: fullPrompt,
      config: {
        responseMimeType: "application/json",
      }
    });

        let text = response.text || "{}";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      text = jsonMatch[0];
    }
    res.json({ data: JSON.parse(text) });

  } catch (error: any) {
    console.error("Parse BEP Error:", error);
    res.status(500).json({ error: error.message || "Failed to parse document" });
  }
});


app.post("/api/research-chat", async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Invalid messages array" });
    }
    const rawStudentName = req.body?.studentName ? [String(req.body.studentName)] : [];
    const contents = messages.map(m => ({
      role: m.role,
      parts: [{ text: sanitizeTextForGemini(String(m?.text || ""), rawStudentName) }]
    }));
    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.6-flash",
      contents,
      config: {
        systemInstruction: "Sen, öğrencilerin araştırma yapmasına ve öğrenmesine yardımcı olan zeki ve destekleyici bir eğitim asistanısın. Açıklayıcı ve merak uyandırıcı cevaplar ver.",
      }
    });
    res.json({ text: response.text });
  } catch (error) {
    console.error("Research Chat Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate response" });
  }
});


app.post("/api/generate-title", async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Invalid messages array" });
    }
    
    const rawStudentName = req.body?.studentName ? [String(req.body.studentName)] : [];
    const userMessages = messages
      .filter(m => m.role === 'user')
      .map(m => sanitizeTextForGemini(String(m?.text || ""), rawStudentName))
      .join(' - ');
    
    const prompt = `Aşağıdaki mesaj geçmişine bakarak bu araştırma konusu için en fazla 4-5 kelimelik, kısa, öz ve ilgi çekici bir başlık öner. Sadece başlığı metin olarak dön, tırnak işareti kullanma:\n\n${userMessages}`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.6-flash",
      contents: prompt,
    });

    let title = response.text || "İsimsiz Araştırma";
    title = title.replace(/["']/g, '').trim();

    res.json({ title });
  } catch (error: any) {
    console.error("Generate Title Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate title" });
  }
});

app.post("/api/summarize-research", async (req, res) => {
  try {
    const { history, savedResearchTitles } = req.body;
    if (!history || !Array.isArray(history)) {
      return res.status(400).json({ error: "Invalid history array" });
    }
    
    let prompt = `Öğrencinin yapay zeka asistanı ile yaptığı araştırma geçmişi ve kaydettiği araştırma başlıkları aşağıdadır. 
Bu bilgileri derleyerek, öğrencinin ilgi alanları, öğrenme stili ve güçlü/zayıf yönleri hakkında fikir edin ve öğretmene rehberlik yapması için somut, pratik öneriler sun.
Lütfen profesyonel bir eğitimci diliyle yanıt ver.`;

    const rawStudentName = req.body?.studentName ? [String(req.body.studentName)] : [];
    if (savedResearchTitles && savedResearchTitles.length > 0) {
       const safeTitles = savedResearchTitles.map((t: any) => sanitizeTextForGemini(String(t || ""), rawStudentName));
       prompt += `\n\nÖğrencinin Kaydettiği Araştırma Başlıkları:\n- ${safeTitles.join('\n- ')}`;
    }

    prompt += `\n\nSon Araştırma Sohbet Geçmişi:\n${history.map((m) => `${m.role === 'user' ? 'Öğrenci' : 'Asistan'}: ${sanitizeTextForGemini(String(m?.text || ""), rawStudentName)}`).join('\n')}`;
    
    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.6-flash",
      contents: prompt,
    });
    res.json({ text: response.text });
  } catch (error) {
    console.error("Summarize Research Error:", error);
    res.status(500).json({ error: error.message || "Failed to summarize research" });
  }
});


app.post("/api/generate-math-questions", async (req, res) => {
  try {
    const { grade, topic, count, difficulty } = req.body;
    
    const prompt = `Sen uzman bir matematik öğretmenisin. Lütfen ${grade}. sınıf seviyesinde, "${topic}" konusuyla ilgili ${count} adet ${difficulty} zorluk seviyesinde özgün çoktan seçmeli matematik sorusu üret. 
    Kesinlikle birbirini tekrar eden, sadece sayıları değiştirilmiş şablon sorular ÜRETMEYİN. 
    LGS tarzı Yeni Nesil sorular, gerçek hayat problemleri, görsel betimlemeli analiz soruları ve mantıksal çıkarım gerektiren çeşitli formatlarda sorular kurgulayın. Sorular birbirinden yapısal ve hikaye olarak tamamen farklı olmalıdır.
    Format olarak sadece geçerli bir JSON array dön. Başka hiçbir açıklama yazma.
    JSON Formatı:
    [
      {
        "q": "Soru metni",
        "options": ["A seçeneği", "B seçeneği", "C seçeneği", "D seçeneği"],
        "ans": "Doğru seçeneğin tam metni (options içindekiyle birebir aynı)",
        "hint": "Öğrenciye ipucu",
        "explanation": "Çözüm açıklaması"
      }
    ]
    `;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    let text = response.text || "[]";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      text = jsonMatch[0];
    }
    res.json({ questions: JSON.parse(text) });
  } catch (error) {
    console.error("Generate Math Questions Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate questions" });
  }
});

// Clean optical-form name quirks (e.g., "Ö M E R Ö N D E R", "RUMEYSADOĞRU", "EMİR EKRE MAKGÜN")
function cleanOpticalStudentName(rawName: string): string {
  let name = (rawName || "").trim();
  // Spaced single letters: "Ö M E R Ö N D E R"
  if (/^(?:[A-ZÇĞİÖŞÜ]\s+){3,}[A-ZÇĞİÖŞÜ]$/i.test(name)) {
    name = name.replace(/\s+/g, "");
    if (name === "ÖMERÖNDER") return "ÖMER ÖNDER";
  }
  const knownFixes: Record<string, string> = {
    "RUMEYSADOĞRU": "RUMEYSA DOĞRU",
    "EMİNEAYŞE AY": "EMİNE AYŞE AY",
    "BURAK BAYRAKDAROĞUU": "BURAK BAYRAKDAROĞLU",
    "ELİF TUÇDO AN": "ELİF TUÇDOĞAN",
    "ŞEYMA GÜN DÜZ": "ŞEYMA GÜNDÜZ",
    "AYT* İSLEK": "AYTUĞ İŞLEK",
    "EMİR EKRE MAKGÜN": "EMİR EKREM AKGÜN",
    "FATMAZEHRA ÜNLÜUYSAL": "FATMA ZEHRA ÜNLÜUYSAL",
    "MANSURİRGAV": "MANSUR İRGAV",
    "MUSTAFAAYKUT CANSIZ": "MUSTAFA AYKUT CANSIZ",
    "ERTUĞRULERSÖZ": "ERTUĞRUL ERSÖZ",
    "SA E ŞEYMA ÜNLÜUYSAL": "SARE ŞEYMA ÜNLÜUYSAL",
    "P*NAR KAR BCAK": "PINAR KARABACAK",
    "YUSUFALİAYDOĞAN": "YUSUF ALİ AYDOĞAN",
    "ZEHRADEMİRDÖYEN": "ZEHRA DEMİRDÖYEN",
    "CAHİT KENÇ Ö": "CAHİT KENÇ"
  };
  if (knownFixes[name]) return knownFixes[name];
  return name;
}

// Helper: parse flexible student header lines including 5-XX / 7-XX / 8-XX, missing numbers, or missing classes
function parseServerStudentHeaderLine(
  studentLine: string,
  fallbackGrade: string
): { rawStudentName: string; studentNo: string; className: string } | null {
  const trimmed = (studentLine || "").replace(/\s+/g, " ").trim();
  if (!trimmed) return null;

  const fullMatch = trimmed.match(
    /^(.*?)\s+(\d+)\s+([0-9]{1,2}\s*[-/_]?\s*[A-ZÇĞİÖŞÜa-zçğıöşü0-9?*]{1,4})\s*$/i
  );
  if (fullMatch && fullMatch[1].trim()) {
    const rawNo = fullMatch[2].trim();
    const className = fullMatch[3].replace(/\s+/g, "").toUpperCase();
    return {
      rawStudentName: fullMatch[1].trim(),
      studentNo: rawNo === "0" ? "" : rawNo,
      className
    };
  }

  const noClassMatch = trimmed.match(/^(.*?)\s+(\d+)(?:\s+([0-9]{1,2}[-/_]?|[-–?]+))?\s*$/);
  if (noClassMatch && noClassMatch[1].trim()) {
    const rawNo = noClassMatch[2].trim();
    const trailing = (noClassMatch[3] || "").replace(/[^0-9]/g, "");
    const grade = trailing || fallbackGrade;
    return {
      rawStudentName: noClassMatch[1].trim(),
      studentNo: rawNo === "0" ? "" : rawNo,
      className: grade ? `${grade}-XX` : ""
    };
  }

  const noNumMatch = trimmed.match(
    /^(.*?)\s+([0-9]{1,2}\s*[-/_]\s*[A-ZÇĞİÖŞÜa-zçğıöşü0-9?*]{1,4}|[0-9]{1,2}[A-ZÇĞİÖŞÜa-zçğıöşü]{1,2})\s*$/i
  );
  if (noNumMatch && noNumMatch[1].trim()) {
    return {
      rawStudentName: noNumMatch[1].trim(),
      studentNo: "",
      className: noNumMatch[2].replace(/\s+/g, "").toUpperCase()
    };
  }

  if (trimmed.length >= 2 && !/^(Puan|Ders|Toplam|Katılımlar)/i.test(trimmed)) {
    return {
      rawStudentName: trimmed,
      studentNo: "",
      className: fallbackGrade ? `${fallbackGrade}-XX` : ""
    };
  }

  return null;
}

function normalizeServerOutcomeKey(str: string): string {
  return (str || '')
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
    .replace(/\s+/g, ' ')
    .trim();
}

function detectServerAnalysisSubjectHeader(line: string): { subject: string; isQuestionHeader: boolean } | null {
  const l = (line || '').trim();
  if (!l || /\b[A-Ea-e*]{8,}\b/.test(l)) return null;

  const isQuestionHeader = /\bD\.?C\.?\s+[ÖO]\.?C\.?/i.test(l);
  const isAggHeader = /\bS\s+D\s+Y(?:\s+B%?)?\b/i.test(l);

  if (/^S[öo]zel\s*\((?:T[ÜU]R|T[ÜU]RK[ÇC]E)\)/i.test(l)) return { subject: "Türkçe", isQuestionHeader };
  if (/^S[öo]zel\s*\((?:SOS|TAR|[İI]NK)\)/i.test(l)) return { subject: "Sosyal Bilgiler", isQuestionHeader };
  if (/^S[öo]zel\s*\((?:D[İI]N|DKAB)\)/i.test(l)) return { subject: "Din Kültürü", isQuestionHeader };
  if (/^S[öo]zel\s*\((?:[İI]NG|YAB)\)/i.test(l)) return { subject: "İngilizce", isQuestionHeader };
  if (/^Say[ıi]sal\s*\((?:MAT)\)/i.test(l)) return { subject: "Matematik", isQuestionHeader };
  if (/^Say[ıi]sal\s*\((?:FEN)\)/i.test(l)) return { subject: "Fen", isQuestionHeader };

  if (isAggHeader || isQuestionHeader) {
    if (/^T[üu]rk[çc]e\b/i.test(l)) return { subject: "Türkçe", isQuestionHeader };
    if (/^(?:SOSYAL\s+B[İI]LG[İI]LER|Tarih|T\.?C\.?\s*[İI]nk[ıi]lap|[İI]nk[ıi]lap\s+Tarihi)\b/i.test(l)) {
      return { subject: "Sosyal Bilgiler", isQuestionHeader };
    }
    if (/^(?:Din\s+K\.?\s*ve\s*A\.?B\.?|Din\s+K[üu]lt[üu]r[üu])\b/i.test(l)) {
      return { subject: "Din Kültürü", isQuestionHeader };
    }
    if (/^(?:[İI]ngilizce|Yabanc[ıi]\s+Dil)\b/i.test(l)) return { subject: "İngilizce", isQuestionHeader };
    if (/^Matematik\b/i.test(l)) return { subject: "Matematik", isQuestionHeader };
    if (/^Fen(?:\s+Bilimleri)?\b/i.test(l)) return { subject: "Fen", isQuestionHeader };
  }
  return null;
}

function parseServerQuestionOutcomeRow(
  line: string,
  inQuestionMode: boolean
): { no: number; outcomeText: string; dc: string; oc: string; result: '+' | '-' | 'b' } | null {
  const trimmed = (line || '').replace(/\s+/g, ' ').trim();
  const qNumMatch = trimmed.match(/^(\d{1,3})\s+(.+)$/);
  if (!qNumMatch) return null;

  const no = parseInt(qNumMatch[1], 10);
  if (!Number.isFinite(no) || no < 1 || no > 120) return null;

  let rest = qNumMatch[2].trim();
  const hasBracketTag = /^\[\d+\]\s*/.test(rest);
  rest = rest.replace(/^\[\d+\]\s*/, '').trim();
  if (rest.length < 3) return null;

  const allowLooseSuffix = inQuestionMode || hasBracketTag;

  const m3 = rest.match(/^(.+?)\s+([A-EİIX])\s+([A-Ea-e*._\-])\s+([+\-✓✔✗✕×bB.])$/);
  if (m3 && m3[1].trim().length >= 3) {
    const outcomeText = m3[1].trim();
    const dc = m3[2].toUpperCase();
    const rawOc = m3[3];
    const status = m3[4];
    if (status === '+' || status === '✓' || status === '✔') {
      return { no, outcomeText, dc, oc: /[A-Ea-e]/.test(rawOc) ? rawOc.toUpperCase() : '', result: '+' };
    }
    if (status === 'b' || status === 'B' || status === '.' || rawOc === '-' || rawOc === '.' || rawOc === '_') {
      return { no, outcomeText, dc, oc: '', result: 'b' };
    }
    return { no, outcomeText, dc, oc: rawOc.toUpperCase(), result: '-' };
  }

  const mBos = rest.match(/^(.+?)\s+([A-EİIX])\s+(?:Boş|BOŞ|boş|BŞ)(?:\s+([+\-bB.]))?$/);
  if (mBos && mBos[1].trim().length >= 3) {
    return { no, outcomeText: mBos[1].trim(), dc: mBos[2].toUpperCase(), oc: '', result: 'b' };
  }

  const m2Status = rest.match(/^(.+?)\s+([A-EİIX])\s+([+\-✓✔✗✕×._])$/);
  if (m2Status && m2Status[1].trim().length >= 3) {
    const outcomeText = m2Status[1].trim();
    const dc = m2Status[2].toUpperCase();
    const status = m2Status[3];
    if (status === '+' || status === '✓' || status === '✔') {
      return { no, outcomeText, dc, oc: dc === 'İ' || dc === 'X' ? '' : dc, result: '+' };
    }
    return { no, outcomeText, dc, oc: '', result: 'b' };
  }

  if (allowLooseSuffix) {
    const m2Ans = rest.match(/^(.+?)\s+([A-EİIX])\s+([A-Ea-e*._\-])$/);
    if (m2Ans && m2Ans[1].trim().length >= 4) {
      const outcomeText = m2Ans[1].trim();
      const dc = m2Ans[2].toUpperCase();
      const rawOc = m2Ans[3];
      if (rawOc === '-' || rawOc === '.' || rawOc === '_') {
        return { no, outcomeText, dc, oc: '', result: 'b' };
      }
      if (dc === 'İ' || dc === 'X') {
        return { no, outcomeText, dc, oc: rawOc.toUpperCase(), result: '+' };
      }
      const ocUp = rawOc.toUpperCase();
      return { no, outcomeText, dc, oc: ocUp, result: ocUp === dc ? '+' : '-' };
    }

    const m1Dc = rest.match(/^(.+?)\s+([A-EİIX])$/);
    if (m1Dc && m1Dc[1].trim().length >= 4) {
      return { no, outcomeText: m1Dc[1].trim(), dc: m1Dc[2].toUpperCase(), oc: '', result: 'b' };
    }
  }
  return null;
}

function parseServerDerslereGoreAnalizLines(lines: string[]) {
  const analizIdx = lines.findIndex(l => /DERSLERE\s+G[ÖO]RE\s+ANAL[İI]Z/i.test(l));
  if (analizIdx === -1) return [];

  const aggregatedOutcomes: Array<{
    subject: string;
    outcome: string;
    totalQuestions: number;
    correct: number;
    wrong: number;
    empty: number;
    successPercent: number;
    questionDetails?: Array<{ no: number; dc?: string; oc?: string; result: '+' | '-' | 'b' }>;
  }> = [];
  const questionOutcomeMap = new Map<string, (typeof aggregatedOutcomes)[number]>();

  let currentSubj = "Türkçe";
  let inQuestionMode = false;
  let pendingLine = "";
  let pendingDepth = 0;

  const recordQuestionRow = (parsed: { no: number; outcomeText: string; dc: string; oc: string; result: '+' | '-' | 'b' }) => {
    inQuestionMode = true;
    const mapKey = `${currentSubj}|||${normalizeServerOutcomeKey(parsed.outcomeText)}`;
    let entry = questionOutcomeMap.get(mapKey);
    if (!entry) {
      entry = {
        subject: currentSubj,
        outcome: parsed.outcomeText,
        totalQuestions: 0,
        correct: 0,
        wrong: 0,
        empty: 0,
        successPercent: 0,
        questionDetails: []
      };
      questionOutcomeMap.set(mapKey, entry);
    }
    entry.totalQuestions += 1;
    if (parsed.result === '+') entry.correct += 1;
    else if (parsed.result === '-') entry.wrong += 1;
    else entry.empty += 1;
    entry.successPercent = entry.totalQuestions > 0 ? Math.round((entry.correct / entry.totalQuestions) * 100) : 0;
    entry.questionDetails!.push({ no: parsed.no, dc: parsed.dc, oc: parsed.oc, result: parsed.result });
  };

  for (let i = analizIdx + 1; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;

    const subjHeader = detectServerAnalysisSubjectHeader(l);
    if (subjHeader) {
      currentSubj = subjHeader.subject;
      if (subjHeader.isQuestionHeader) inQuestionMode = true;
      pendingLine = "";
      pendingDepth = 0;
      continue;
    }

    if (
      /^--\s*\d+\s*of\s*\d+\s*--$/i.test(l) ||
      /^Powered by/i.test(l) ||
      /^DERSLERE\s+G[ÖO]RE\s+ANAL[İI]Z$/i.test(l) ||
      /^(?:Soru\s+)?(?:Kazan[ıi]m\s+)?(?:D\.?C\.?\s+[ÖO]\.?C\.?(?:\s+\?)?|S\s+D\s+Y(?:\s+B%?)?)$/i.test(l) ||
      /^Sayfa\s+\d+/i.test(l) ||
      /^(?:Cevap\s+Anh\.|Soru\s+No\s+1234|Öğr\.\s+Sınıf\s+Kurum)/i.test(l) ||
      /^BOLU\s*\/|OKULU$/i.test(l) ||
      /^(?:Öğrenci\s+Numara\s+Sınıf|Katılımlar:|Toplam:|Puan|Ders\s+Soru\s+Doğru)/i.test(l) ||
      /^(?:LGS|TYT|AYT|KPSS|AGS)\s+[\d,.]+/i.test(l) ||
      /^(?:Türkçe|SOSYAL BİLGİLER|Tarih|T\.C\.\s*İnkılap|Din K\.ve A\.B\.|İngilizce|Matematik|Fen)\s+\d+\s+\d+\s+\d+\s+[-+]?[\d,.]+/i.test(l)
    ) {
      continue;
    }

    if (pendingLine) {
      const standaloneQ = parseServerQuestionOutcomeRow(l, inQuestionMode);
      if (standaloneQ) {
        pendingLine = "";
        pendingDepth = 0;
        recordQuestionRow(standaloneQ);
        continue;
      }

      const combined = `${pendingLine} ${l}`.replace(/\s+/g, ' ').trim();
      const combinedQ = parseServerQuestionOutcomeRow(combined, inQuestionMode || /^\d{1,3}\s+\[\d+\]/.test(combined));
      if (combinedQ) {
        pendingLine = "";
        pendingDepth = 0;
        recordQuestionRow(combinedQ);
        continue;
      }

      const combinedAgg = combined.match(/^(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/);
      if (combinedAgg && combinedAgg[1].trim().length >= 3 && !/^\d+\s+\[\d+\]/.test(combinedAgg[1])) {
        const s = parseInt(combinedAgg[2], 10);
        const d = parseInt(combinedAgg[3], 10);
        const y = parseInt(combinedAgg[4], 10);
        const bPct = parseInt(combinedAgg[5], 10);
        if (s > 0 && d + y <= s && bPct <= 100) {
          aggregatedOutcomes.push({
            subject: currentSubj,
            outcome: combinedAgg[1].trim(),
            totalQuestions: s,
            correct: d,
            wrong: y,
            empty: Math.max(0, s - d - y),
            successPercent: bPct
          });
          pendingLine = "";
          pendingDepth = 0;
          continue;
        }
      }

      if (/^\d{1,3}\s+(?:\[\d+\]|\S)/.test(l)) {
        pendingLine = l;
        pendingDepth = 1;
      } else if (pendingDepth < 3) {
        pendingLine = combined;
        pendingDepth += 1;
      } else {
        pendingLine = "";
        pendingDepth = 0;
      }
      continue;
    }

    const outMatch = l.match(/^(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/);
    if (outMatch && outMatch[1].trim().length >= 3 && !/^\d{1,3}\s+\[\d+\]/.test(outMatch[1])) {
      const s = parseInt(outMatch[2], 10);
      const d = parseInt(outMatch[3], 10);
      const y = parseInt(outMatch[4], 10);
      const bPct = parseInt(outMatch[5], 10);
      if (s > 0 && d + y <= s && bPct <= 100) {
        aggregatedOutcomes.push({
          subject: currentSubj,
          outcome: outMatch[1].trim(),
          totalQuestions: s,
          correct: d,
          wrong: y,
          empty: Math.max(0, s - d - y),
          successPercent: bPct
        });
        continue;
      }
    }

    const qRow = parseServerQuestionOutcomeRow(l, inQuestionMode);
    if (qRow) {
      recordQuestionRow(qRow);
      continue;
    }

    if (
      inQuestionMode ||
      /^\d{1,3}\s+\[\d+\]/.test(l) ||
      (/^\d{1,3}$/.test(l) && parseInt(l, 10) >= 1 && parseInt(l, 10) <= 120)
    ) {
      pendingLine = l;
      pendingDepth = 1;
    }
  }

  const qOutcomes = Array.from(questionOutcomeMap.values()).map(item => ({
    ...item,
    questionDetails: item.questionDetails
      ? [...item.questionDetails].sort((a, b) => a.no - b.no)
      : undefined
  }));

  if (qOutcomes.length > 0 && aggregatedOutcomes.length === 0) return qOutcomes;
  if (aggregatedOutcomes.length > 0 && qOutcomes.length === 0) return aggregatedOutcomes;
  return [...aggregatedOutcomes, ...qOutcomes];
}

// Deterministic parser for multi-page or single-page "SONUÇ BELGESİ" + "DERSLERE GÖRE ANALİZ" PDFs
function parseSonucBelgesiBlocks(rawText: string) {
  if (!/SONUÇ BELGESİ/i.test(rawText)) return null;
  const rawBlocks = rawText.split(/SONUÇ BELGESİ/i).map(b => b.trim()).filter(Boolean);
  if (rawBlocks.length === 0) return null;

  const blocks: string[] = [];
  for (const rb of rawBlocks) {
    const hasStudentHeader = /Öğrenci\s+Numara\s+Sınıf/i.test(rb);
    const hasScoreTable = /^Toplam:/im.test(rb) || /^(?:LGS|TYT|AYT|KPSS|AGS)\s+[\d,.]+/im.test(rb);
    if (!hasStudentHeader && !hasScoreTable && blocks.length > 0) {
      blocks[blocks.length - 1] = `${blocks[blocks.length - 1]}\n${rb}`;
    } else {
      blocks.push(rb);
    }
  }

  const today = new Date().toISOString().split('T')[0];
  const examTitles = new Set<string>();
  const students: any[] = [];
  const observedMaxQByGrade: Record<string, Record<string, number>> = {};

  for (const block of blocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 5) continue;

    if (lines[0] && lines[0].length > 2 && !/BOLU|OKULU|Öğrenci/i.test(lines[0])) {
      examTitles.add(lines[0]);
    }

    const titleGradeMatch = (lines[0] || "").match(/\b([5-9]|1[0-2])\s*\.\s*SINIF/i);
    const fallbackGrade = titleGradeMatch ? titleGradeMatch[1] : "";

    const headerIdx = lines.findIndex(l => /Öğrenci\s+Numara\s+Sınıf/i.test(l));
    if (headerIdx === -1 || headerIdx + 1 >= lines.length) continue;

    let studentLine = lines[headerIdx + 1];
    let parsedHeader = parseServerStudentHeaderLine(studentLine, fallbackGrade);
    if (!parsedHeader && headerIdx + 2 < lines.length && !/^Puan/i.test(lines[headerIdx + 2])) {
      studentLine = `${lines[headerIdx + 1]} ${lines[headerIdx + 2]}`;
      parsedHeader = parseServerStudentHeaderLine(studentLine, fallbackGrade);
    }
    if (!parsedHeader) continue;

    const rawStudentName = parsedHeader.rawStudentName;
    const studentName = cleanOpticalStudentName(rawStudentName);
    const studentNo = parsedHeader.studentNo;
    const className = parsedHeader.className || (fallbackGrade ? `${fallbackGrade}-XX` : "");
    const effectiveGradeMatch = className.match(/^(\d{1,2})/);
    const effectiveGrade = effectiveGradeMatch ? effectiveGradeMatch[1] : fallbackGrade;

    let score = 0;
    let rankInClass = "";
    let rankInSchool = "";
    let rankInDistrict = "";
    let rankInProvince = "";
    let rankGeneral = "";

    const scoreLine = lines.find(l => /^(LGS|TYT|AYT|KPSS|AGS)\s+[\d,.]+/i.test(l));
    const katilimLine = lines.find(l => /^Katılımlar:/i.test(l));

    if (scoreLine) {
      const parts = scoreLine.split(/\s+/);
      if (parts[1]) score = parseFloat(parts[1].replace(",", ".")) || 0;
      const katParts = katilimLine ? katilimLine.replace(/^Katılımlar:\s*/i, "").split(/\s+/) : [];
      if (parts[3]) rankInClass = katParts[0] ? `${parts[3]} / ${katParts[0]}` : parts[3];
      if (parts[4]) rankInSchool = katParts[1] ? `${parts[4]} / ${katParts[1]}` : parts[4];
      if (parts[5]) rankInDistrict = katParts[2] ? `${parts[5]} / ${katParts[2]}` : parts[5];
      if (parts[6]) rankInProvince = katParts[3] ? `${parts[6]} / ${katParts[3]}` : parts[6];
      if (parts[7]) rankGeneral = katParts[4] ? `${parts[7]} / ${katParts[4]}` : parts[7];
    }

    let totalQuestionsInExam = 90;
    let totalNet = 0;
    let hasToplamRow = false;

    for (const line of lines) {
      if (/^Toplam:/i.test(line)) {
        const tParts = line.replace(/^Toplam:\s*/i, "").split(/\s+/);
        if (tParts.length >= 1) {
          const parsedTotalQ = parseInt(tParts[0], 10);
          if (parsedTotalQ > 0) totalQuestionsInExam = parsedTotalQ;
        }
        if (tParts.length >= 4) {
          totalNet = parseFloat(tParts[3].replace(",", ".")) || 0;
          hasToplamRow = true;
        }
        break;
      }
    }

    const is75QuestionFormat = totalQuestionsInExam === 75;
    const defaultMaxQ: Record<string, number> = {
      "Türkçe": is75QuestionFormat ? 15 : 20,
      "Sosyal Bilgiler": 10,
      "Din Kültürü": 10,
      "İngilizce": 10,
      "Matematik": is75QuestionFormat ? 15 : 20,
      "Fen": is75QuestionFormat ? 15 : 20
    };

    const scores: Record<string, number> = {
      "Türkçe": 0,
      "Sosyal Bilgiler": 0,
      "Din Kültürü": 0,
      "İngilizce": 0,
      "Matematik": 0,
      "Fen": 0
    };

    const detailedScores: Record<string, { d: number; y: number; b: number; net: number }> = {
      "Türkçe": { d: 0, y: 0, b: defaultMaxQ["Türkçe"], net: 0 },
      "Sosyal Bilgiler": { d: 0, y: 0, b: defaultMaxQ["Sosyal Bilgiler"], net: 0 },
      "Din Kültürü": { d: 0, y: 0, b: defaultMaxQ["Din Kültürü"], net: 0 },
      "İngilizce": { d: 0, y: 0, b: defaultMaxQ["İngilizce"], net: 0 },
      "Matematik": { d: 0, y: 0, b: defaultMaxQ["Matematik"], net: 0 },
      "Fen": { d: 0, y: 0, b: defaultMaxQ["Fen"], net: 0 }
    };

    const seenSubjects = new Set<string>();

    for (const line of lines) {
      if (/^Toplam:/i.test(line)) break;

      const subjMatch = line.match(/^(Türkçe|SOSYAL BİLGİLER|Tarih|T\.C\.\s*İnkılap.*?|İnkılap Tarihi|Din K\.ve A\.B\.|Din Kültürü.*?|İngilizce|Matematik|Fen(?:\s+Bilimleri)?)\s+(\d+)\s+(\d+)\s+(\d+)\s+([-+]?[\d,.]+)\s+([-+]?[\d,.]+)/i);
      if (subjMatch) {
        const rawSubj = subjMatch[1];
        const soru = parseInt(subjMatch[2], 10);
        const dogru = parseInt(subjMatch[3], 10);
        const yanlis = parseInt(subjMatch[4], 10);
        const net = parseFloat(subjMatch[5].replace(",", ".")) || 0;
        const bos = Math.max(0, soru - dogru - yanlis);

        let normSubj = rawSubj;
        if (/SOSYAL|Tarih|İnkılap/i.test(rawSubj)) normSubj = "Sosyal Bilgiler";
        else if (/Din/i.test(rawSubj)) normSubj = "Din Kültürü";
        else if (/Türkçe/i.test(rawSubj)) normSubj = "Türkçe";
        else if (/İngilizce/i.test(rawSubj)) normSubj = "İngilizce";
        else if (/Matematik/i.test(rawSubj)) normSubj = "Matematik";
        else if (/Fen/i.test(rawSubj)) normSubj = "Fen";

        scores[normSubj] = net;
        detailedScores[normSubj] = { d: dogru, y: yanlis, b: bos, net };
        seenSubjects.add(normSubj);

        if (effectiveGrade && soru > 0) {
          if (!observedMaxQByGrade[effectiveGrade]) observedMaxQByGrade[effectiveGrade] = {};
          observedMaxQByGrade[effectiveGrade][normSubj] = soru;
        }
      }
    }

    if (!hasToplamRow) {
      totalNet = Math.round(Object.values(scores).reduce((sum, v) => sum + v, 0) * 100) / 100;
    }

    const outcomes = parseServerDerslereGoreAnalizLines(lines);

    const weakTopics = outcomes
      .filter(o => o.successPercent < 50)
      .map(o => `${o.subject}: ${o.outcome}`);

    const topicMistakesBySubject: Record<string, string[]> = {};
    outcomes.filter(o => o.successPercent < 50).forEach(o => {
      if (!topicMistakesBySubject[o.subject]) topicMistakesBySubject[o.subject] = [];
      topicMistakesBySubject[o.subject].push(o.outcome);
    });

    students.push({
      studentName,
      rawStudentName,
      studentNo,
      className,
      effectiveGrade,
      seenSubjects: Array.from(seenSubjects),
      totalNet,
      score,
      rankInClass,
      rankInSchool,
      rankInDistrict,
      rankInProvince,
      rankGeneral,
      scores,
      detailedScores,
      outcomes,
      weakTopics,
      topicMistakesBySubject
    });
  }

  if (students.length === 0) return null;

  for (const st of students) {
    const gradeMaxQ = observedMaxQByGrade[st.effectiveGrade || ""];
    if (gradeMaxQ) {
      const seen = new Set<string>(st.seenSubjects || []);
      for (const [subj, maxQ] of Object.entries(gradeMaxQ)) {
        if (!seen.has(subj) && st.detailedScores[subj]) {
          st.detailedScores[subj] = { d: 0, y: 0, b: maxQ, net: 0 };
        }
      }
    }
    delete st.seenSubjects;
    delete st.effectiveGrade;
  }

  const titlesArr = Array.from(examTitles);
  const examName = titlesArr.length === 1
    ? titlesArr[0]
    : titlesArr.length > 1
      ? "Kurumsal Deneme Sınavı (Tüm Sınıflar)"
      : "Kurumsal Deneme Sınavı";

  return {
    examName,
    examType: "LGS" as const,
    examDate: today,
    students
  };
}

// Fallback rule-based parser for common Turkish mock exam reports / tables
function parseExamTextFallback(rawText: string) {
  const sonucResult = parseSonucBelgesiBlocks(rawText);
  if (sonucResult && sonucResult.students.length > 0) {
    return sonucResult;
  }

  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  let examName = "Kurumsal Deneme Sınavı";
  let examType: 'LGS' | 'TYT' | 'AYT' | 'KPSS' | 'AGS' = 'LGS';
  const today = new Date().toISOString().split('T')[0];

  // Try to find exam name in first 10 lines
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const l = lines[i];
    if (l.toLowerCase().includes('lgs')) {
      examType = 'LGS';
      examName = l;
      break;
    } else if (l.toLowerCase().includes('tyt') || l.toLowerCase().includes('yks')) {
      examType = 'TYT';
      examName = l;
      break;
    } else if (l.toLowerCase().includes('ayt')) {
      examType = 'AYT';
      examName = l;
      break;
    } else if (l.toLowerCase().includes('deneme') || l.toLowerCase().includes('karne') || l.toLowerCase().includes('sınav')) {
      examName = l;
    }
  }

  const students: any[] = [];
  
  // Look for lines that look like a student record: e.g. "1 45 HAMZA ÖZMEN 5A 18 2 17.33 ..."
  for (const line of lines) {
    const studentMatch = line.match(/(?:^\d+\s+)?(?:(\d{1,5})\s+)?([A-ZÇĞİÖŞÜa-zçğıöşü\s]{4,35})\s+((?:[5-9]|10|11|12)[\/-]?[A-Z]|5A|6A|7A|8A|5B|6B|7B|8B)\s+(.*)/i);
    if (studentMatch) {
      const studentNo = studentMatch[1] || "";
      const studentName = studentMatch[2].trim();
      const className = studentMatch[3].toUpperCase().replace('/', '').replace('-', '');
      const rest = studentMatch[4].trim();

      const numbers = (rest.match(/[-+]?[0-9]*\.?[0-9]+/g) || []).map(n => parseFloat(n));
      if (numbers.length >= 2) {
        let totalNet = 0;
        let score = 0;
        const scores: Record<string, number> = {};

        if (examType === 'LGS') {
          const subNames = ['Türkçe', 'Matematik', 'Fen Bilimleri', 'İnkılap Tarihi', 'İngilizce', 'Din Kültürü'];
          subNames.forEach((sName, idx) => {
            if (idx < numbers.length) {
              scores[sName] = Math.max(0, numbers[idx]);
            }
          });
          totalNet = numbers[numbers.length - 2] || Object.values(scores).reduce((a, b) => a + b, 0);
          score = numbers[numbers.length - 1] || 0;
        } else {
          const subNames = ['Türkçe', 'Sosyal Bilgiler', 'Temel Matematik', 'Fen Bilimleri'];
          subNames.forEach((sName, idx) => {
            if (idx < numbers.length) {
              scores[sName] = Math.max(0, numbers[idx]);
            }
          });
          totalNet = numbers[numbers.length - 1] || Object.values(scores).reduce((a, b) => a + b, 0);
        }

        students.push({
          studentName,
          className,
          studentNo,
          totalNet: Math.round(totalNet * 100) / 100,
          score: Math.round(score * 100) / 100,
          scores,
          detailedScores: {},
          weakTopics: []
        });
      }
    }
  }

  return {
    examName,
    examType,
    examDate: today,
    students
  };
}

app.post("/api/parse-exam-pdf", upload.single("file"), async (req, res) => {
  try {
    let documentText = "";
    
    if (req.file) {
      const { mimetype, buffer } = req.file;
      if (mimetype === "application/pdf" || req.file.originalname?.toLowerCase().endsWith(".pdf")) {
        const parser = new PDFParse({ data: buffer });
        const pdfData = await parser.getText();
        documentText = pdfData.text || "";
      } else {
        documentText = buffer.toString("utf-8");
      }
    } else if (req.body && req.body.text) {
      documentText = req.body.text;
    } else {
      return res.status(400).json({ error: "Lütfen bir PDF dosyası yükleyin veya metin girin." });
    }

    if (!documentText.trim()) {
      return res.status(400).json({ error: "PDF dosyasından metin okunamadı." });
    }

    const requestedMode = req.body?.mode || 'okul';

    // 1. First check if the document is a structured multi-page or single-page SONUÇ BELGESİ
    // This handles 1 to 500+ students with full DERSLERE GÖRE ANALİZ outcomes in milliseconds without token limits
    const structuredResult = parseSonucBelgesiBlocks(documentText);
    if (structuredResult && structuredResult.students.length > 0) {
      return res.json({
        success: true,
        mode: requestedMode,
        ...structuredResult,
        rawPreview: documentText.slice(0, 300)
      });
    }

    // 2. Otherwise use Gemini AI for unstructured/other publisher formats
    try {
      const prompt = `Aşağıda Türkiye'deki bir okulda veya kurumda uygulanan deneme sınavına ait sonuç belgesi metni (Karne, Sınıf Karnesi, Okul Sıralı Deneme Listesi veya Öğrenci Bireysel Sonuç Belgesi) yer almaktadır.
Lütfen bu metindeki sınav bilgilerini ve her bir öğrencinin ders ders sınav netlerini eksiksiz çıkararak geçerli bir JSON nesnesi olarak döndür.

Kurallar:
1. "examName": Sınavın tam adı (Örn: "8. Sınıf Kurumsal LGS Deneme Sınavı 1", "Özdebir Türkiye Geneli LGS-1", "Kazanım Değerlendirme Sınavı 2"). Bulunamazsa "Genel Deneme Sınavı" yaz.
2. "examType": Sadece şunlardan biri olabilir: "LGS", "TYT", "AYT", "KPSS", "AGS". (5, 6, 7, 8. sınıflar için LGS seç).
3. "examDate": Belgede belirtilen sınav tarihi "YYYY-MM-DD" formatında. Bulunamazsa "${new Date().toISOString().split('T')[0]}".
4. "students": Belgedeki tüm öğrencilerin listesi (dizi). Her öğrenci için:
   - "studentName": Öğrencinin adı ve soyadı (BÜYÜK HARFLE ve Türkçe karakterlerle, örn: "ALİ KAAN TERLİ", "HAMZA ÖZMEN", "EMİR EKREM AKGÜN").
   - "className": Sınıfı (Örn: "6A", "6-A", "8A", "5B").
   - "studentNo": Varsa okul numarası (örn: "39"), yoksa "".
   - "totalNet": Toplam net sayısı (ondalıklı sayı, örn: 28.67).
   - "score": Sınav puanı (varsa ondalıklı sayı örn: 281.508, yoksa 0).
   - "rankInClass": Sınıf sırası (varsa örn: "7 / 13", yoksa "").
   - "rankInSchool": Kurum/Okul sırası (varsa örn: "10 / 22", yoksa "").
   - "rankInDistrict": İlçe sırası (varsa örn: "10 / 22", yoksa "").
   - "rankInProvince": İl sırası (varsa örn: "51 / 105", yoksa "").
   - "rankGeneral": Genel derece (varsa örn: "2698 / 5383", yoksa "").
   - "scores": Her dersin netini içeren nesne. Ders isimleri standart olmalı:
     LGS için standart isimler: "Türkçe", "Matematik", "Fen", "Sosyal Bilgiler", "İngilizce", "Din Kültürü" (veya "Din K.ve A.B.").
     TYT için standart isimler: "Türkçe", "Temel Matematik", "Fen Bilimleri", "Sosyal Bilgiler".
     AYT için: "Matematik", "Fizik", "Kimya", "Biyoloji", "Edebiyat", "Tarih-1", "Coğrafya-1".
     Değerler sadece net sayısıdır (ondalıklı sayı örn: 10.67, 6.00, 7.33, 0.33, 0.00, 4.33).
   - "detailedScores": Ders bazında Soru, Doğru, Yanlış ve Net detayları (varsa):
     { "Türkçe": { "d": 13, "y": 7, "net": 10.67 }, "Matematik": { "d": 2, "y": 6, "net": 0.00 }, ... }
   - "outcomes": Belgede "DERSLERE GÖRE ANALİZ" veya kazanım analiz tablosu varsa, her bir kazanımın S (Soru Sayısı), D (Doğru), Y (Yanlış) ve B% (Başarı Yüzdesi) bilgilerini içeren dizi:
     [
       {
         "subject": "Türkçe",
         "outcome": "Metnin yüzey anlamını belirleyebilme",
         "totalQuestions": 7,
         "correct": 3,
         "wrong": 4,
         "successPercent": 43
       }
     ]
   - "weakTopics": Yanlış yapılan kazanım veya konu başlıkları dizisi (özellikle başarı yüzdesi <%50 olan kazanım başlıkları).

Yalnızca geçerli JSON formatında yanıt ver. Markdown tırnakları (\`\`\`json) kullanabilirsin.

DOKÜMAN METNİ:
${sanitizeTextForGemini(documentText.slice(0, 45000))}
`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      let text = response.text || "{}";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        text = jsonMatch[0];
      }

      const parsedData = JSON.parse(text);
      if (parsedData && Array.isArray(parsedData.students) && parsedData.students.length > 0) {
        return res.json({
          success: true,
          mode: requestedMode,
          examName: parsedData.examName || "Kurumsal Deneme Sınavı",
          examType: parsedData.examType || "LGS",
          examDate: parsedData.examDate || new Date().toISOString().split('T')[0],
          students: parsedData.students,
          rawPreview: documentText.slice(0, 300)
        });
      }
    } catch (aiErr) {
      console.warn("AI parse failed, switching to regex fallback:", aiErr);
    }

    // Fallback rule-based parsing
    const fallbackResult = parseExamTextFallback(documentText);
    return res.json({
      success: true,
      mode: requestedMode,
      ...fallbackResult,
      isFallback: true,
      rawPreview: documentText.slice(0, 300)
    });

  } catch (error: any) {
    console.error("Parse Exam PDF Error:", error);
    res.status(500).json({ error: error.message || "PDF belgesi ayrıştırılırken bir hata oluştu." });
  }
});

async function createInteractionWithRetry(params: any, retries = 3, delayMs = 900) {
  for (let i = 0; i < retries; i++) {
    try {
      return await ai.interactions.create(params);
    } catch (error: any) {
      if (i === retries - 1) throw error;
      const msg = String(error?.message || "");
      if (error?.status === 503 || error?.status === 429 || msg.includes("503") || msg.includes("UNAVAILABLE")) {
        await new Promise((res) => setTimeout(res, delayMs * (i + 1)));
      } else {
        throw error;
      }
    }
  }
}

// Rahle AI: Arapça Kelime Kökü, Kur'an Ayet Örnekleri, Benzer Kelimeler & Eş Anlamlılar
app.post("/api/rahle-ai/analyze-word", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "Gemini API anahtarı yapılandırılmamış. Lütfen Ayarlar > Secrets bölümünü kontrol edin.",
      });
    }

    const arabic = String(req.body?.arabic || "").trim().slice(0, 180);
    const turkish = sanitizeTextForGemini(String(req.body?.turkish || "").trim().slice(0, 180));
    const contextSentence = sanitizeTextForGemini(String(req.body?.contextSentence || "").trim().slice(0, 300));

    if (!arabic) {
      return res.status(400).json({ error: "Analiz edilecek Arapça kelime veya ifade boş olamaz." });
    }

    const prompt = [
      `Aşağıdaki Arapça kelime/ifade için hafızlık ve İmam Hatip öğrencilerine uygun, doğru ve anlaşılır bir dilbilgisi ve Kur'an bağlantısı analizi hazırla:`,
      `Arapça: ${arabic}`,
      turkish ? `Bilinen Türkçe anlamı: ${turkish}` : "",
      contextSentence ? `Örnek bağlam: ${contextSentence}` : "",
      ``,
      `Kurallar:`,
      `- Kök harflerini Arapça olarak aralarında tire ile yaz (ör. "ع - ل - م").`,
      `- Kur'an-ı Kerim'den gerçekten bu kelimeyi veya aynı kökü içeren 2 veya 3 sahih ayet bölümü ver; sure adı ve ayet numarasını doğru belirt (ör. "Bakara, 255").`,
      `- Arapça metinleri harekeli yaz.`,
      `- Aynı kökten veya anlam bakımından yakın 3-4 benzer kelime ve 2-4 eş anlamlı kelime ver.`,
      `- Hafızlık öğrencisinin kelimeyi kolay hatırlaması için 1-2 cümlelik akılda kalıcı Türkçe ipucu yaz.`,
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await createInteractionWithRetry({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "Sen Rahle Hafızlık ve Arapça Eğitim Asistanısın. Tüm açıklamaları sade, doğru ve pedagojik Türkçe ile ver. Kur'an ayeti örneklerinde kesinlikle uydurma ayet yazma; yalnızca sahih ve bilinen ayet bölümlerini harekeli Arapça metin ve doğru sure/ayet numarasıyla paylaş.",
      input: prompt,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            arabic: { type: "string" },
            turkish: { type: "string" },
            root: { type: "string" },
            rootMeaning: { type: "string" },
            quranExamples: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  surahAyah: { type: "string" },
                  arabicSnippet: { type: "string" },
                  turkishTranslation: { type: "string" },
                },
                required: ["surahAyah", "arabicSnippet", "turkishTranslation"],
              },
            },
            similarWords: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  arabic: { type: "string" },
                  turkish: { type: "string" },
                  relation: { type: "string" },
                },
                required: ["arabic", "turkish"],
              },
            },
            synonyms: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  arabic: { type: "string" },
                  turkish: { type: "string" },
                },
                required: ["arabic", "turkish"],
              },
            },
            memoryTip: { type: "string" },
          },
          required: [
            "arabic",
            "turkish",
            "root",
            "rootMeaning",
            "quranExamples",
            "similarWords",
            "synonyms",
            "memoryTip",
          ],
        },
      },
    });

    const rawText = interaction?.output_text?.trim() || "";
    if (!rawText) {
      return res.status(502).json({ error: "Yapay zekâdan boş yanıt döndü. Lütfen tekrar deneyin." });
    }
    const parsed = JSON.parse(rawText);
    return res.json({ success: true, analysis: parsed });
  } catch (error: any) {
    console.error("Rahle AI analyze-word error:", error);
    const status = typeof error?.status === "number" ? error.status : 500;
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      error: error?.message || "Kelime analizi sırasında bir hata oluştu.",
    });
  }
});

// Rahle AI: Zorlanılan / Karıştırılan Kelimelerden Kişisel Çalışma Paketi Oluştur
app.post("/api/rahle-ai/personal-pack", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "Gemini API anahtarı yapılandırılmamış. Lütfen Ayarlar > Secrets bölümünü kontrol edin.",
      });
    }

    const rawWords = Array.isArray(req.body?.struggledWords) ? req.body.struggledWords : [];
    const struggledWords = rawWords
      .slice(0, 12)
      .map((w: any) => ({
        arabic: String(w?.arabic || "").trim().slice(0, 140),
        turkish: String(w?.turkish || "").trim().slice(0, 140),
        wrongCount: Number(w?.wrongCount) || 1,
      }))
      .filter((w: any) => w.arabic && w.turkish);

    if (struggledWords.length === 0) {
      return res.status(400).json({ error: "Kişisel paket için en az bir kelime gereklidir." });
    }

    // KVKK: Öğrenci ad-soyadı asla modele gönderilmez; "Öğrenci" yer tutucusu kullanılır.
    const wordListText = struggledWords
      .map((w: any, i: number) => `${i + 1}. ${w.arabic} (${sanitizeTextForGemini(w.turkish)}) — ${w.wrongCount} hata`)
      .join("\n");

    const prompt = [
      `Öğrenci aşağıdaki Arapça kelimelerde zorlandı veya bunları karıştırdı:`,
      wordListText,
      ``,
      `Bu kelimelerden öğrenciye özel bir "Kişisel Çalışma Paketi" oluştur:`,
      `- Toplam 6 ila 10 öğe olsun: önce öğrencinin zorlandığı tüm kelimeleri harekeli Arapça, net Türkçe anlam, okunuş (transliteration), Arapça kök ve kısa bir örnek Arapça cümle/ayet bölümü + Türkçe anlamıyla zenginleştir.`,
      `- Eğer zorlanılan kelime sayısı 6'dan azsa, aynı kök ailesinden veya anlam bağlantılı destekleyici Kur'an kelimeleri ekleyerek paketi en az 6 öğeye tamamla.`,
      `- Kısa, motive edici bir Türkçe çalışma tavsiyesi (studyAdvice) yaz.`,
    ].join("\n");

    const interaction = await createInteractionWithRetry({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "Sen Rahle Arapça ve Hafızlık Koçusun. Öğrencinin karıştırdığı Arapça kelimeleri kök ve bağlam cümleleriyle pekiştiren sade, harekeli ve hatasız kişisel çalışma paketi üret.",
      input: prompt,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            packTitle: { type: "string" },
            studyAdvice: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  arabic: { type: "string" },
                  turkish: { type: "string" },
                  transliteration: { type: "string" },
                  root: { type: "string" },
                  exampleArabic: { type: "string" },
                  exampleTurkish: { type: "string" },
                  entryType: { type: "string" },
                },
                required: ["arabic", "turkish", "exampleArabic", "exampleTurkish"],
              },
            },
          },
          required: ["packTitle", "studyAdvice", "items"],
        },
      },
    });

    const rawText = interaction?.output_text?.trim() || "";
    if (!rawText) {
      return res.status(502).json({ error: "Yapay zekâdan boş yanıt döndü. Lütfen tekrar deneyin." });
    }
    const parsed = JSON.parse(rawText);
    return res.json({ success: true, pack: parsed });
  } catch (error: any) {
    console.error("Rahle AI personal-pack error:", error);
    const status = typeof error?.status === "number" ? error.status : 500;
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      error: error?.message || "Kişisel çalışma paketi oluşturulurken bir hata oluştu.",
    });
  }
});

// ARİF Okul Gelişim Yönetimi (Faz 2): Kurumsal Veriye Dayalı Gelişim Asistanı (KVKK/PII Anonim)
app.post("/api/okul-gelisim/assistant", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "Gemini API anahtarı yapılandırılmamış. Lütfen Ayarlar > Secrets bölümünü kontrol edin.",
      });
    }

    const mode = req.body?.mode === "ten_question_decision" ? "ten_question_decision" : "qa";
    const question = sanitizeTextForGemini(String(req.body?.question || "").trim().slice(0, 1200));
    const institutionalContext = sanitizeTextForGemini(
      String(req.body?.institutionalContext || "").trim().slice(0, 14000)
    );
    const schoolName = sanitizeTextForGemini(String(req.body?.schoolName || "Okul").trim().slice(0, 160));
    const academicYear = sanitizeTextForGemini(String(req.body?.academicYear || "").trim().slice(0, 32));

    if (!question) {
      return res.status(400).json({ error: "Lütfen bir soru veya analiz konusu giriniz." });
    }

    const systemInstruction = [
      "Sen ARİF Okul Gelişim Yönetimi — Kurumsal Hafıza ve Stratejik Planlama Asistanısın.",
      "Kurallar:",
      "1. Yalnızca aşağıda verilen okulun kendi toplulaştırılmış kurumsal verilerine dayanarak yanıt ver; veride bulunmayan sayıları asla uydurma.",
      "2. Ölçülmedi / Veri Bekleniyor / Uygulanamaz olarak belirtilen alanları sıfır (0) gibi yorumlama; veri eksikliği varsa bunu açıkça belirt.",
      "3. KVKK gereği hiçbir öğrenci kişisel verisi isteme veya üretme; tüm değerlendirmeleri okul, şube düzeyi, zümre ve kurumsal süreç ölçeğinde yap.",
      "4. Yanıtların sade, uygulanabilir, okul müdürü ve öğretmenlerin doğrudan eyleme geçirebileceği Türkçe bir yönetici dilinde olsun.",
    ].join("\n");

    const contextBlock = [
      `OKUL: ${schoolName} (${academicYear})`,
      "TOPLULAŞTIRILMIŞ KURUMSAL VERİ ÖZETİ:",
      institutionalContext || "(Henüz girilmiş kurumsal veri özeti bulunmuyor.)",
    ].join("\n");

    if (mode === "ten_question_decision") {
      const prompt = [
        contextBlock,
        "",
        `ODAK KONU / SORUN: ${question}`,
        "",
        "Yukarıdaki kurumsal verilere dayanarak 10 Soruluk Karar Mantığı çerçevesinde somut ve uygulanabilir bir eylem önerisi hazırla:",
        "1. Sorun nedir? (q1_sorunNedir)",
        "2. Ne zamandır devam ediyor? (q2_neZamandirDevamEdiyor)",
        "3. Hangi grupları etkiliyor? (q3_hangiGruplariEtkiliyor)",
        "4. Okulun verileri ne gösteriyor? (q4_verilerNeGosteriyor)",
        "5. Olası kök nedenler nelerdir? (q5_olasiNedenler)",
        "6. Daha önce ne yapıldı / neden yeterli olmadı? (q6_dahaOnceNeYapildi)",
        "7. En uygulanabilir somut çözüm nedir? (q7_uygulanabilirCozum)",
        "8. Ölçülebilir başarı göstergesi ne olmalı? (q8_basariGostergesi)",
        "9. Sorumlu birim/rol kim olmalı? (q9_sorumlu)",
        "10. Uygulama ve izleme takvimi nasıl olmalı? (q10_takvimVeIzleme)",
      ].join("\n");

      const interaction = await createInteractionWithRetry({
        model: "gemini-helium",
        store: false,
        system_instruction: systemInstruction,
        input: prompt,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              q1_sorunNedir: { type: "string" },
              q2_neZamandirDevamEdiyor: { type: "string" },
              q3_hangiGruplariEtkiliyor: { type: "string" },
              q4_verilerNeGosteriyor: { type: "string" },
              q5_olasiNedenler: { type: "string" },
              q6_dahaOnceNeYapildi: { type: "string" },
              q7_uygulanabilirCozum: { type: "string" },
              q8_basariGostergesi: { type: "string" },
              q9_sorumlu: { type: "string" },
              q10_takvimVeIzleme: { type: "string" },
              recommendedIndicatorKey: {
                type: "string",
                enum: [
                  "akademikGelisim",
                  "ogrenciGelisimi",
                  "okumaKulturu",
                  "sosyalGelisim",
                  "veliIsBirligi",
                  "kurumsalGelisim",
                  "kaynakYonetimi",
                ],
              },
              recommendedSectionId: {
                type: "string",
                enum: [
                  "sec_1_genel_durum",
                  "sec_2_akademik",
                  "sec_3_ogretmen_zumre",
                  "sec_4_sosyal_kulturel",
                  "sec_5_rehberlik",
                  "sec_6_veli_katilim",
                  "sec_7_fiziksel_mali",
                  "sec_8_gzft_swot",
                  "sec_9_kurul_kararlari",
                  "sec_10_sorun_cozum",
                ],
              },
            },
            required: [
              "title",
              "q1_sorunNedir",
              "q2_neZamandirDevamEdiyor",
              "q3_hangiGruplariEtkiliyor",
              "q4_verilerNeGosteriyor",
              "q5_olasiNedenler",
              "q6_dahaOnceNeYapildi",
              "q7_uygulanabilirCozum",
              "q8_basariGostergesi",
              "q9_sorumlu",
              "q10_takvimVeIzleme",
            ],
          },
        },
      });

      const rawText = interaction?.output_text?.trim() || "";
      if (!rawText) {
        return res.status(502).json({ error: "Asistandan boş yanıt döndü. Lütfen tekrar deneyin." });
      }
      const decisionPlan = JSON.parse(rawText);
      return res.json({
        success: true,
        mode: "ten_question_decision",
        answer: `${decisionPlan.title}: ${decisionPlan.q7_uygulanabilirCozum}`,
        decisionPlan,
      });
    }

    const qaPrompt = [
      contextBlock,
      "",
      `YÖNETİCİ / ÖĞRETMEN SORUSU: ${question}`,
      "",
      "Yanıtını maddeli, veriye dayalı, net ve kısa başlıklarla (mevcut tespit, olası neden ve 2–4 somut eylem adımı) sun.",
    ].join("\n");

    const interaction = await createInteractionWithRetry({
      model: "gemini-helium",
      store: false,
      system_instruction: systemInstruction,
      input: qaPrompt,
      generation_config: { thinking_level: "low" },
    });

    const answerText = interaction?.output_text?.trim() || "";
    if (!answerText) {
      return res.status(502).json({ error: "Asistandan boş yanıt döndü. Lütfen tekrar deneyin." });
    }
    return res.json({
      success: true,
      mode: "qa",
      answer: answerText,
    });
  } catch (error: any) {
    console.error("Okul Gelisim Assistant error:", error);
    const status = typeof error?.status === "number" ? error.status : 500;
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      error: error?.message || "ARİF Gelişim Asistanı yanıt üretirken bir hata oluştu.",
    });
  }
});

// ARİF-OKDS: Kriter Bazlı Ayrı Yapay Zekâ Danışma Önerisi (Komisyon Kararından Bağımsız, KVKK Anonim)
app.post("/api/okds/criterion-suggestion", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "Gemini API anahtarı yapılandırılmamış. Lütfen Ayarlar > Secrets bölümünü kontrol edin.",
      });
    }

    const criterionCode = sanitizeTextForGemini(String(req.body?.criterionCode || "").trim().slice(0, 12));
    const criterionTitle = sanitizeTextForGemini(String(req.body?.criterionTitle || "").trim().slice(0, 200));
    const evaluationFocus = sanitizeTextForGemini(String(req.body?.evaluationFocus || "").trim().slice(0, 400));
    const schoolStatement = sanitizeTextForGemini(String(req.body?.schoolStatement || "").trim().slice(0, 2000));
    const autoArifData = sanitizeTextForGemini(String(req.body?.autoArifData || "").trim().slice(0, 1500));
    const evidenceTitles: string[] = Array.isArray(req.body?.evidenceTitles)
      ? req.body.evidenceTitles.slice(0, 12).map((t: any) => sanitizeTextForGemini(String(t || "").trim().slice(0, 140))).filter(Boolean)
      : [];
    const previousYearLevel =
      typeof req.body?.previousYearLevel === "number" ? req.body.previousYearLevel : null;
    const specialRuleNote = sanitizeTextForGemini(String(req.body?.specialRuleNote || "").trim().slice(0, 300));

    if (!criterionCode || !criterionTitle) {
      return res.status(400).json({ error: "Kriter kodu ve başlığı gereklidir." });
    }

    const prompt = [
      `ARİF-OKDS KRİTERİ: ${criterionCode} — ${criterionTitle}`,
      `DEĞERLENDİRME ODAĞI: ${evaluationFocus}`,
      specialRuleNote ? `ÖZEL KURAL: ${specialRuleNote}` : "",
      `ÖNCEKİ YIL DÜZEYİ: ${previousYearLevel !== null ? `${previousYearLevel}/4` : "Kayıt yok"}`,
      `OKUL BEYANI: ${schoolStatement || "Henüz girilmemiş"}`,
      `OTOMATİK ÇEKİLEN ARİF VERİSİ: ${autoArifData || "Veri yok"}`,
      `SUNULAN KANIT BAŞLIKLARI: ${evidenceTitles.length > 0 ? evidenceTitles.join("; ") : "Kanıt eklenmemiş"}`,
      "",
      "0–4 arası düzey rubriğine göre (0: Karşılanmıyor, 1: Başlangıç, 2: Temel, 3: Düzenli/Kurumsallaşmış, 4: Sistematik/Ölçülüyor ve İyileştiriliyor) yalnızca kanıta ve verilere dayalı danışma niteliğinde bir değerlendirme önerisi üret.",
      "Kurallar: Kesin karar komisyona aittir. Kanıt eksikse yüksek düzey (3–4) önerme. Kişisel veri üretme.",
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await createInteractionWithRetry({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "Sen ARİF-OKDS (Okul Kurumsal Değerlendirme Sistemi) için İlçe Değerlendirme Komisyonuna yalnızca danışma niteliğinde nesnel ön analiz sunan yapay zekâ yardımcısısın. Kanıt-beyan tutarlılığını gözet, veri yoksa uydurma, kısa ve somut Türkçe yaz.",
      input: prompt,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            suggestedLevel: {
              type: "integer",
              description: "0 ile 4 arasında önerilen düzey tamsayısı",
            },
            rationale: {
              type: "string",
              description: "Kanıt ve otomatik ARİF verisine dayalı kısa nesnel gerekçe (2-3 cümle)",
            },
            suggestedAction: {
              type: "string",
              description: "Okul veya ilçe komisyonu için somut gelişim/destek eylemi (1-2 cümle)",
            },
          },
          required: ["suggestedLevel", "rationale", "suggestedAction"],
        },
      },
    });

    const raw = interaction?.output_text?.trim() || "";
    if (!raw) {
      return res.status(502).json({ error: "Yapay zekâdan boş yanıt döndü." });
    }
    const parsed = JSON.parse(raw);
    const lvlNum = Number(parsed?.suggestedLevel);
    const clampedLevel = Number.isFinite(lvlNum) ? Math.max(0, Math.min(4, Math.round(lvlNum))) : null;

    return res.json({
      success: true,
      suggestion: {
        suggestedLevel: clampedLevel,
        rationale: String(parsed?.rationale || "").trim(),
        suggestedAction: String(parsed?.suggestedAction || "").trim(),
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error("OKDS criterion suggestion error:", error);
    const status = typeof error?.status === "number" ? error.status : 500;
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      error: error?.message || "AI önerisi üretilirken hata oluştu.",
    });
  }
});


// Okul Gelişim — Dışarıdan Yıllık Okul Raporu Yükleme & Otomatik Eşleştirme (Word / PDF / Excel)
const EXTERNAL_REPORT_MAX_BYTES = 15 * 1024 * 1024;
const EXTERNAL_REPORT_ALLOWED_EXTS = new Set([".docx", ".doc", ".pdf", ".xlsx", ".xls", ".csv"]);

function buildExternalReportAiSchema() {
  const fieldProps: Record<string, { type: string; description: string }> = {};
  for (const field of ANNUAL_REPORT_8_FIELDS) {
    fieldProps[field.key] = {
      type: "string",
      description: `${field.label} — belgede bu alt alanla ilgili bilgi varsa kısa ve öz Türkçe metin, yoksa boş string ""`,
    };
  }
  const sectionProps: Record<string, any> = {};
  for (const sec of ANNUAL_REPORT_10_SECTIONS) {
    sectionProps[sec.id] = {
      type: "object",
      description: `${sec.number}. ${sec.title} (${sec.shortTitle})`,
      properties: fieldProps,
    };
  }

  return {
    type: "object",
    properties: {
      sections: {
        type: "object",
        properties: sectionProps,
      },
      localGoals: {
        type: "array",
        description: "Belgede açıkça belirtilen en fazla 5 yerel okul gelişim hedefi (yoksa boş dizi)",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            indicator: { type: "string" },
            baseline: { type: "string" },
            target: { type: "string" },
            relatedSectionId: { type: "string" },
            responsible: { type: "string" },
          },
          required: ["title"],
        },
      },
      summaryNote: {
        type: "string",
        description: "Yüklenen belgeden hangi bölümlerin ayrıştırıldığına dair 1-2 cümlelik kısa özet",
      },
    },
    required: ["sections"],
  };
}

app.post("/api/okul-gelisim/parse-external-report", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Lütfen yüklemek için bir rapor dosyası seçin." });
    }

    const { originalname, mimetype, buffer, size } = req.file;
    if (size > EXTERNAL_REPORT_MAX_BYTES) {
      return res.status(400).json({ error: "Dosya boyutu en fazla 15 MB olabilir." });
    }

    const safeFileName = path.basename(String(originalname || "rapor")).slice(0, 180);
    const ext = path.extname(safeFileName).toLowerCase();
    if (!EXTERNAL_REPORT_ALLOWED_EXTS.has(ext)) {
      return res.status(400).json({
        error: "Yalnızca Word (.docx, .doc), PDF (.pdf) veya Excel (.xlsx, .xls, .csv) dosyaları desteklenir.",
      });
    }

    let extractedText = "";
    let fileType: "word" | "pdf" | "excel" = "word";

    if (ext === ".pdf" || mimetype === "application/pdf") {
      fileType = "pdf";
      const parser = new PDFParse({ data: buffer });
      const pdfData = await parser.getText();
      extractedText = String(pdfData?.text || "");
    } else if (ext === ".xlsx" || ext === ".xls" || ext === ".csv") {
      fileType = "excel";
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const sheetBlocks: string[] = [];
      for (const sheetName of workbook.SheetNames.slice(0, 12)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, blankrows: false });
        const rowLines = rows
          .slice(0, 600)
          .map((row) =>
            (Array.isArray(row) ? row : [])
              .map((cell) => String(cell ?? "").replace(/\s+/g, " ").trim())
              .filter(Boolean)
              .join(" | ")
          )
          .filter(Boolean);
        if (rowLines.length > 0) {
          sheetBlocks.push(`[Sayfa: ${sheetName}]\n${rowLines.join("\n")}`);
        }
      }
      extractedText = sheetBlocks.join("\n\n");
    } else {
      fileType = "word";
      const isZipDocx =
        buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b; // 'PK' signature for .docx
      if (ext === ".docx" || isZipDocx) {
        const mammothResult = await mammoth.extractRawText({ buffer });
        extractedText = String(mammothResult?.value || "");
      } else {
        // ARİF Word şablonları (.doc HTML) veya düz metin tabanlı .doc dosyaları
        const utf8Text = buffer.toString("utf8");
        if (/<html|<body|<table|<p[\s>]|<div[\s>]/i.test(utf8Text)) {
          extractedText = stripHtmlToPlainText(utf8Text);
        } else {
          // Eski ikili .doc ise okunabilir UTF-8 / Latin satırlarını süz
          extractedText = utf8Text.replace(/[^\x20-\x7E\n\r\t\u00C0-\u024F\u011E\u011F\u0130\u0131\u015E\u015F]/g, " ")
            .replace(/[ \t]{2,}/g, " ")
            .trim();
        }
      }
    }

    const cleanedText = extractedText.replace(/\u0000/g, "").trim();
    if (cleanedText.length < 20) {
      return res.status(422).json({
        error:
          "Dosyadan yeterli okunabilir metin çıkarılamadı. PDF taranmış görsel içeriyorsa veya eski ikili .doc formatındaysa dosyayı .docx, metin tabanlı .pdf ya da .xlsx olarak kaydedip tekrar yükleyin.",
      });
    }

    // 1. Kural tabanlı ayrıştırma (ARİF şablonları ve yapılandırılmış okul raporları için anlık eşleştirme)
    const ruleResult = parseAnnualReportTextRuleBased(cleanedText);
    let finalSections = sanitizeExternalReportSections(ruleResult.sections);
    let localGoals = sanitizeExternalLocalGoals(ruleResult.localGoals);
    let method: "ai_and_rules" | "ai" | "rule_based" = "rule_based";
    let aiWarning: string | undefined;
    let summaryNote =
      ruleResult.matchedCount > 0
        ? `Kural tabanlı eşleştirme ile ${ruleResult.matchedCount} standart alan doğrudan ayrıştırıldı.`
        : "";

    // 2. Yapay zekâ destekli semantik eşleştirme (KVKK maskeli metin, sunucu tarafı Gemini API)
    if (process.env.GEMINI_API_KEY) {
      try {
        const sanitizedForAi = sanitizeTextForGemini(cleanedText.slice(0, 32000));
        const sectionGuide = ANNUAL_REPORT_10_SECTIONS.map(
          (s) => `- ${s.id}: ${s.number}. ${s.title} (${s.guidanceTips.join(" ")})`
        ).join("\n");
        const fieldGuide = ANNUAL_REPORT_8_FIELDS.map(
          (f) => `- ${f.key}: ${f.label} (${f.guideQuestion})`
        ).join("\n");

        const prompt = [
          "Aşağıdaki dışarıdan yüklenen okul yıllık faaliyet/gelişim raporu metnini incele ve içeriği ARİF Yıllık Okul Raporu'nun 10 standart başlığı ve 8 alt alanına doğru şekilde eşleştir.",
          "",
          "10 STANDART BAŞLIK:",
          sectionGuide,
          "",
          "HER BAŞLIK ALTINDAKİ 8 STANDART ALT ALAN:",
          fieldGuide,
          "",
          "KESİN KURALLAR:",
          "1. Sadece belgede gerçekten yer alan bilgi ve sayıları aktar; belgede olmayan hiçbir bilgiyi veya sayıyı uydurma.",
          "2. Belgede karşılığı olmayan alanları boş string (\"\") bırak.",
          "3. Metni ilgili başlık ve alt alana anlaşılır, derli toplu ve öz Türkçe ifadelerle yerleştir.",
          "4. Kişisel veri (TCKN, telefon, öğrenci adı vb.) ekleme.",
          "",
          "RAPOR METNİ:",
          sanitizedForAi,
        ].join("\n");

        const interaction = await createInteractionWithRetry({
          model: "gemini-helium",
          store: false,
          system_instruction:
            "Sen MEB okulları için Yıllık Okul Raporu verilerini 10 standart başlık ve 8 alt alana hatasız eşleştiren eğitim veri analistisin. Belgede olmayan bilgiyi asla uydurma, sadece geçerli JSON dön.",
          input: prompt,
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: buildExternalReportAiSchema(),
          },
        });

        const rawAiText = interaction?.output_text?.trim() || "";
        if (rawAiText) {
          const parsedAi = JSON.parse(rawAiText);
          const aiSections = sanitizeExternalReportSections(parsedAi?.sections);
          const aiGoals = sanitizeExternalLocalGoals(parsedAi?.localGoals);
          finalSections = mergeExternalReportSections(aiSections, finalSections);
          if (aiGoals.length > 0) {
            localGoals = aiGoals;
          }
          if (typeof parsedAi?.summaryNote === "string" && parsedAi.summaryNote.trim()) {
            summaryNote = parsedAi.summaryNote.trim().slice(0, 400);
          }
          method = ruleResult.matchedCount > 0 ? "ai_and_rules" : "ai";
        } else {
          aiWarning = "Yapay zekâ boş yanıt döndürdü; kural tabanlı ayrıştırma sonuçları gösteriliyor.";
        }
      } catch (aiErr: any) {
        console.error("External annual report AI mapping error:", aiErr);
        aiWarning =
          "Yapay zekâ eşleştirmesi geçici olarak kullanılamadı; kural tabanlı eşleştirme uygulandı.";
      }
    } else {
      aiWarning = "Sunucuda AI anahtarı yapılandırılmadığı için kural tabanlı eşleştirme kullanıldı.";
    }

    return res.json({
      success: true,
      result: {
        fileName: safeFileName,
        fileType,
        method,
        aiWarning,
        extractedCharCount: cleanedText.length,
        sections: finalSections,
        localGoals,
        summaryNote,
      },
    });
  } catch (error: any) {
    console.error("Parse external annual report error:", error);
    return res.status(500).json({
      error: error?.message || "Rapor dosyası ayrıştırılırken beklenmedik bir hata oluştu.",
    });
  }
});


async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
