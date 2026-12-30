export type ChangeLogCategory =
  | 'feature'
  | 'improvement'
  | 'security'
  | 'fix'
  | 'performance';

export interface ChangeLogEntry {
  id: string;
  date: string;
  title: string;
  summary: string;
  category: ChangeLogCategory;
  module: string;
  version?: string;
  author?: string;
  source?: 'system' | 'custom';
}

export const CHANGELOG_CATEGORY_META: Record<
  ChangeLogCategory,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  feature: {
    label: 'Yeni Özellik',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-600',
  },
  improvement: {
    label: 'İyileştirme',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-600',
  },
  security: {
    label: 'Güvenlik & KVKK',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  fix: {
    label: 'Hata Düzeltme',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  performance: {
    label: 'Performans',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-600',
  },
};

export const CHANGELOG_MODULE_OPTIONS = [
  'Sistem & Altyapı',
  'Süper Yönetici',
  'ARİF • Portfolyo',
  'ARİF • Rehberlik & Gözlem',
  'ALİM • Akademik',
  'PUSULA • Sınav & Analiz',
  'Rahle Modülü',
  'M.I.T Matematik',
  'Edebiyat & Makale Okulu',
  'Veli Paneli',
  'Hızlı Okuma',
  'İl / İlçe Yönetimi',
  'Yedekleme & Çöp Kutusu',
] as const;

/**
 * Projede son 6 ayda (24 Haziran 2026 - 24 Aralık 2026) tamamlanan gerçek geliştirmelerin
 * özet günlüğü. Süper yöneticilerin panelden eklediği yeni kayıtlar Firestore üzerinde
 * saklanır ve bu liste ile birleştirilerek en yeniden eskiye sıralanır.
 */
export const PROJECT_CHANGELOG_SEED: ChangeLogEntry[] = [
  {
    id: 'sys-2026-12-29-rahle-yuzunden-student-simplified-views',
    date: '2026-12-29T22:10:00+03:00',
    title: 'Rahle Yüzünden / Hazırlık Öğrencileri İçin Sadeleştirilmiş Ders Takip ve Genel Durum & Karne Ekranları',
    summary:
      'Henüz hafızlık dönüşüne başlamamış (Yüzünden / Hazırlık aşamasındaki) öğrenciler için Ders Takip sekmesindeki HETS hafızlık metrikleri (Ham, Has, Dönüş Hatim Süresi, 30 cüz matrisi) gizlenerek günlük/aylık yüzünden sayfa çizelgesi, tamamlanan sure ve dualar, uygulanan 6 temel tecvid kuralı ve hoca mahreç-tecvid gözlem geçmişini gösteren özel bir takip görünümü eklendi. Genel Durum & Karne ekranında ise boş HETS alanları yerine yalnızca Yüzünden Okuma & Hatim, Tamamlanan Sure & Dua, Hadis Köşesi (60 Hadis), Dini Genel Kültür Yarışması ve Arapça Kelime & Cümleler özet kartları ile doğrudan ilgili sekmeye götüren butonlar ve Yüzünden Gelişim Karnesi sunuluyor; hafızlık öğrencileri ve hoca ekranları aynen korundu.',
    category: 'improvement',
    module: 'Rahle Modülü',
    version: 'v0.3.23',
    author: 'Sistem Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-29-rahle-kuran-voice-mushaf-500words-grammar',
    date: '2026-12-29T21:15:00+03:00',
    title: "Rahle Kur'an & Arapça: Ses Karşılaştırma Analizi, Sesle Açılan Gölgeli Mushaf, Kur'an'ın En Sık 500 Kelimesi ve Arapça Kurallar",
    summary:
      "Rahle Sesli Öğrenme ekranında öğrencinin kendi ses kaydı referans okuyuşla süre/tempo uyumu, ses seviyesi/duraksama dengesi ve destekleyen tarayıcılarda Web Speech Arapça kelime eşleşmesi açısından otomatik analiz edilerek 2–3 cümlelik yapıcı özet üretiliyor. Gölgeli Mushaf'a sürekli Arapça ses tanıma ve ses-aktivitesi tempo yedeğiyle ezber okundukça gölgeyi sırayla açan 'Sesle Takip (Mikrofonla Aç)' modu eklendi (manuel tıklama ve İpucu Göster korundu). Arapça Kelime & Cümleler modülü, harekeli Arapça, Türkçe anlam, kök ve Kur'an geçiş sıklığıyla 10 tematik pakette Kur'an'ın En Sık 500 Kelimesini kapsayacak şekilde genişletildi ve hem öğrenci hem öğretmen için ayet örnekli, etkileşimli alıştırmalı 'Arapça Kurallar (Temel & İleri)' sekmesi devreye alındı.",
    category: 'feature',
    module: 'Rahle Modülü',
    version: 'v0.3.22',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-29-alim-teacher-archive-edit-impact',
    date: '2026-12-29T18:30:00+03:00',
    title: 'ALİM Öğretmen Modülleri: Ödev Düzenleme, Etki Derecesi & Bireysel Arşivim',
    summary:
      'ALİM altındaki 6 öğretmen modülüne (Ödevler, Kelimelik, Genel Kültür, Makale & Sözel Mantık, M.İ.T Matematik ve Hızlı Okuma) ortak Arşiv, Düzenleme ve Etki Derecesi sistemi eklendi. Öğretmenler gönderilen tüm ödev ve çalışma paketlerinin başlık, soru/içerik, son teslim tarihi ve hedef sınıf/öğrenci bilgilerini sonradan düzenleyebiliyor ve güncellemeler öğrenci ekranına anında yansıyor. Her çalışma için Katılım Oranı %, Ortalama Başarı %, Zorlanılan Soru/Kazanım Sayısı ve Yüksek/Orta/Geliştirilmeli Etki rozeti otomatik hesaplanıyor; öğretmenler kişisel verimlilik notu ekleyip çalışmaları sabitleyebiliyor. Öğretmen hesabına özel Bireysel Arşivim sekmesinde ders, sınıf düzeyi, etki derecesi ve yıl filtreleriyle tek tıkla "Kopyala & Yeni Sınıfa Gönder" akışı devreye alındı.',
    category: 'feature',
    module: 'ALİM • Akademik',
    version: 'v0.3.21',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-29-mit-math-curriculum-practice-upgrades',
    date: '2026-12-29T16:10:00+03:00',
    title: 'M.İ.T Matematik: 6. Sınıf Kavram Haritası, Kesir/Ondalık Toplama-Çıkarma, Yüzdeler & Karekökler',
    summary:
      '6. Sınıf Sayılar ve Nicelikler (2) zihin haritası kesirler ve ondalık gösterimlerin tüm işlem kuralları, görsel örnekler, dikkat noktaları, Yüzdeler ve Uzunluk Ölçme (birim dönüşümleri ve problemler) basamaklarıyla detaylandırıldı. Kesirler çalışma odasına payda eşitlemeli ve tam sayılı Kesirlerde Toplama & Çıkarma, Ondalık çalışma odasına virgül hizalamalı ve sıfır tamamlamalı Ondalık Toplama & Çıkarma alıştırmaları eklendi. Ayrıca hem öğrenci çalışma odasına hem öğretmen ödev/çalışma atama ekranlarına etkileşimli Yüzdeler (6–7. Sınıf) ve Kareköklü İfadeler (8. Sınıf LGS) modülleri ile kazanım bazlı ödev atama entegre edildi.',
    category: 'feature',
    module: 'M.I.T Matematik',
    version: 'v0.3.20',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-28-superadmin-wide-3col-spark-quota90',
    date: '2026-12-28T23:30:00+03:00',
    title: 'Süper Yönetici Geniş 3 Sütunlu Yerleşim & Firebase Spark 90 Günlük Kota Takibi',
    summary:
      'Süper Yönetici panelinin ana kapsayıcı genişliği max-w-[1600px] düzeyine genişletilerek üst sekme çubuğu ferahlatıldı ve Kayıtlı Kurumlar listesi masaüstünde taşma yapmayan 3 sütunlu kart ızgarasına geçirildi. Değişiklik Günlüğü (Changelog) sekmesinin üst kısmına Firebase Ücretsiz Plan (Spark) Kota Kullanımı (Okuma 50.000, Yazma 20.000, Silme 20.000, Depolama 1.024 MB) renk kodlu ilerleme çubukları, bellekte biriktirip seyrek kaydeden hafif izleyici, Manuel Kalibrasyon aracı ve Son 7 / 30 / 90 Gün grafiği ile gün gün kullanım tablosu eklendi.',
    category: 'improvement',
    module: 'Süper Yönetici',
    version: 'v0.3.19',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-28-egm-and-five-year-dossier',
    date: '2026-12-28T01:15:00+03:00',
    title: 'İlçe/İl Eğitim Gelişim Merkezi, Bakanlık Koordinatörü & 5 Yıllık Takip Dosyası',
    summary:
      'İlçe MEM için 8 göstergeli üst şerit ve 8 sekmeli (Okul Listesi, ARİF-OKDS Komisyon Değerlendirmesi, Okul Gelişim Profili, İhtiyaç Analizi, İlçe Stratejileri, Destek ve Müdahale, İl Müdürlüğüne Raporlar, İzleme ve Sonuçlar) Eğitim Gelişim Merkezi eklendi. İl MEM için ilçe değerlendirme durumu, ilçeler arası farklılıklar, okul türlerine göre (İlkokul/Ortaokul/İHO/Lise) analiz, ortak öğretmen/öğretim ihtiyaçları, İyi Uygulamalar Havuzu, İl Komisyonu doğrulama denetimi ve Bakanlığa 9 Başlıklı Stratejik Rapor (A4 PDF & Excel) oluşturuldu. Süper Yönetici paneline KVKK sınırına tam uyumlu Bakanlık & Bölge Koordinatörü görünümü ve okul müdürü değişse bile kurumsal hafızayı okul kimliğine bağlı koruyan 5 Yıllık ARİF Gelişim ve Destek Takip Dosyası eklendi.',
    category: 'feature',
    module: 'İl / İlçe Yönetimi',
    version: 'v0.3.18',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-28-arif-okds-workflow-report15',
    date: '2026-12-28T00:55:00+03:00',
    title: 'ARİF-OKDS 10 Adımlı Doğrulama Akışı, 3 Kademeli Strateji & 15 Bölümlü Rapor',
    summary:
      'ARİF-OKDS değerlendirme motoruna Okul Taslağı → Okul Onayladı → İlçe Komisyonu İncelemede → İlçe Onayladı / Düzeltme İstedi → İl Komisyonu Doğruladı → Bölge/Bakanlık Denetimi durum makinesi ve 10 adımlı resmi doğrulama akışı eklendi; her aşama geçişi tarih, yetkili rolü, kilitli kriter sürümü, incelenen kanıt dökümü, gerekçe ve itiraz/düzeltme kayıtlarıyla değiştirilemez tarihçede saklanıyor. Ayrıca tamamlanan değerlendirmelerden 6 standart alanlı 3 Kademeli Otomatik Strateji Çıktısı (1. Okul Gelişim Önerisi, 2. çoklu okul ortak ihtiyacını algılayan İlçe Destek Önerisi, 3. ilçe kapasitesini aşan İl Desteği Talebi) ve tek tıkla indirilen 15 bölümlü resmi A4 PDF ile çok sekmeli dinamik Excel raporu devreye alındı.',
    category: 'feature',
    module: 'İl / İlçe Yönetimi',
    version: 'v0.3.17',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-28-arif-okds',
    date: '2026-12-28T00:25:00+03:00',
    title: 'ARİF-OKDS (Okul Kurumsal Değerlendirme Sistemi) & Kriter Kalibrasyonu',
    summary:
      'İlçe ve İl Değerlendirme Komisyonları için Bölge Yönetim Merkezine ARİF-OKDS dijital değerlendirme ekranı eklendi. 400 puanlık 4 ana alan (A: 105, B: 175, C: 80, D: 40 — 22 kriter) ve 400 puana eklenmeyen ayrı 60 puanlık Okulun Güçlük Koşulları Destek Profili (E1–E4), ortak 0–4 düzey puanlama formülü ((Düzey/4)×Azami Puan), 7 zorunlu komisyon kontrolü, B7 kritik güvenlik eksikliğinde otomatik Acil Düzeltici Faaliyet Kaydı, D4 kişisel veri ihlalinde ayrı Güvenlik Olayı Kaydı, komisyon kararından ayrı AI danışma önerisi kutusu, itiraz/düzeltmede eski kararı silmeyen tarihçe koruması ve yetkili yönetici için Kriter Ağırlık Kalibrasyonu & Sürüm Yönetimi devreye alındı.',
    category: 'feature',
    module: 'İl / İlçe Yönetimi',
    version: 'v0.3.16',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-27-okul-gelisim-faz2',
    date: '2026-12-27T23:59:00+03:00',
    title: 'ARİF Okul Gelişim Yönetimi — Faz 2 (Çok Yıllı Analiz, Zümre İhtiyaç, Stratejik Planlama & Asistan)',
    summary:
      'ARİF Okul Gelişim Yönetimi modülüne 4 yeni analiz ve strateji sekmesi eklendi: 3–5 yıllık 7 ana gösterge grafiği, karşılaştırma tablosu ve tekrarlayan sorun/güçlü uygulama/gerçekleşmeyen hedef sentezi sunan Okul Gelişim Panosu; öğretmen ve zümre raporlarından ortak öğretim, kazanım eksikliği, materyal/hizmet içi eğitim ve disiplinler arası proje fırsatlarını çıkaran Zümre Gelişim Panosu & Okul İhtiyaç Analizi; 9 standart alanlı, izleme/değerlendirme günlüklü ve Excel çıktılı Stratejik Planlama & Eylem Planları; son olarak yalnızca toplulaştırılmış ve piiSanitizer ile anonimleştirilmiş kurumsal verilerle çalışan, 10 soruluk karar mantığına uygun somut eylem önerisi üreten ARİF Gelişim Asistanı.',
    category: 'feature',
    module: 'ARİF • Portfolyo',
    version: 'v0.3.15',
    author: 'Sistem',
    source: 'system',
  },
  {
    id: 'sys-2026-12-27-okul-gelisim-faz1',
    date: '2026-12-27T23:40:00+03:00',
    title: 'ARİF Okul Gelişim Yönetimi (Faz 1 — Kurumsal Hafıza & Rapor Merkezi)',
    summary:
      'ARİF içine okul yöneticileri ve öğretmenler için Okul Gelişim Yönetimi modülü eklendi. 10 standart başlık ve 8 maddelik doldurma kılavuzuna sahip Ağustos başına hazır Yıllık Okul Raporu (veri yoksa 0 yerine Ölçülmedi/Uygulanamaz/Veri Bekleniyor kuralı, okul türüne özgü alanlar, 3–5 yerel gelişim hedefi, sürüm korumalı geçmiş, Word/Excel şablon, önceki yıl veri aktarımı, eksik/tutarsız alan kontrolü ve onaylı PDF çıktısı), Eylül başına hazır Yıllık Çalışma Programı (öğretmen görev yükü dengesizlik uyarısı, rapor başlığı eşgüdüm karşılaştırması ve Öğretmen Performans ekranına otomatik tamamlanan görev aktarımı) ile standart Öğretmen/Zümre Yıllık Rapor Şablonu Firestore system_{schoolId} altında devreye alındı.',
    category: 'feature',
    module: 'ARİF • Portfolyo',
    version: 'v0.3.14',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-27-rahle-nav-and-hafiz-pairing',
    date: '2026-12-27T23:15:00+03:00',
    title: 'Rahle Menü Sadeleştirmesi, Ders Takip Birleştirmesi ve Mezun Hafız Eşleştir (Ezber Kardeşliği)',
    summary:
      'Rahle üst ve sol menüsündeki Deneme Cüzü & Potansiyel sekmesi hem öğretmen hem öğrenci ekranları için Yüzünden Okuma & Hazırlık ekranının içine alt sekme olarak taşındı. Aylık Ders Takip Görünümü başlığı Ders Takip olarak güncellendi ve Dönüş & Hatim Geçmişi sekmesi Ders Takip içindeki alt sekmelerin yanına eklendi. Hafız Takip modülüne iki mezun hafızı ezberlerini tazelemek üzere eşleştirmeye, 4 net durum etiketiyle (Ezber Kardeşliği Oluştu, Takip Ediliyor, İletişim Yok, Süreç Oluşturulamadı) takip etmeye ve teşvik araması not geçmişini Firestore\'da saklamaya olanak tanıyan Mezun Hafız Eşleştir (Ezber Kardeşliği) bölümü eklendi.',
    category: 'feature',
    module: 'Rahle Modülü',
    version: 'v0.3.13',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-27-arif-veli-nav-eval-fixes',
    date: '2026-12-27T22:50:00+03:00',
    title: 'ARİF Verimli Zaman Kullanımı Kayıt Düzeltmesi, VELİ Modülü ve Navigasyon Güncellemeleri',
    summary:
      'ARİF Değerlendirme modülündeki Verimli Zaman Kullanımı (ve diğer tüm değer kategorileri) görev durumu, 1–5 puan, sebep ve telafi görevi verilerinin Firestore\'a kaydolmama/yenilenince silinme sorunu giderildi; öğrenci ve veli karnelerine eksiksiz yansıtıldı. Portfolyo Beceriler & Gruplar bölümünden Kültür/Dil Grubu kaldırılıp Şiir ve Kompozisyon Yeteneği alanı eklendi. Destek Talepleri sekmesi ARİF içinde tüm öğretmenlere açıldı; üst proje seçiciye 5. modül olarak VELİ eklendi ve Yaşam Becerileri bu modüle taşındı. Veri Giriş Bölümü ARİF ana çubuğundan Diğer Modüller menüsüne alındı ve üst bardaki Sınıf Seç listesinden Nakil Gidenler arşiv sınıfları gizlendi.',
    category: 'fix',
    module: 'Sistem & Altyapı',
    version: 'v0.3.12',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-parent-pusula-chunks-fix',
    date: '2026-12-24T20:35:00+03:00',
    title: 'Veli Paneli ve Karnede Pusula Deneme Sonuçlarının Görünmesi Düzeltildi',
    summary:
      'Pusula modülünün Firestore üzerinde parçalı olarak sakladığı öğrenci deneme kayıtları (profilesChunks ve overflowDocCount) veli yükleyicisinde okunamadığı için deneme sonuçları boş görünüyordu. Veli yükleyicisi tüm kayıt biçimlerini (profilesChunks, profilesJson ve eski profiles yapısı) okuyacak, silinen sınavları eleyecek ve aynı öğrencinin farklı sınıf/numara anahtarlarını birleştirecek şekilde düzeltildi. Artık hem Pusula & Deneme Sınavları sekmesinde hem de Veli Bilgilendirme Karnesinde öğrencinin deneme sınavları eksiksiz gösteriliyor.',
    category: 'fix',
    module: 'Veli Paneli',
    version: 'v0.3.11',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-chunk-reload-fix',
    date: '2026-12-24T20:15:00+03:00',
    title: 'Yeni Sürüm Sonrası Dinamik Modül (Chunk) Yükleme Hatası Düzeltmesi',
    summary:
      'Süper Yönetici hata kayıtlarında görülen "Failed to fetch dynamically imported module" ve "Importing a module script failed" hatalarının kök nedeni (dağıtım sonrası eski index.html önbelleği ve ham React.lazy çağrıları) giderildi. Vercel önbellek başlıkları HTML için no-store ve hashli /assets dosyaları için immutable olarak yapılandırıldı; tüm dinamik ekran yüklemeleri otomatik yeniden deneme ve tek seferlik sürüm yenileme korumasına alındı. ErrorBoundary artık dağıtım kaynaklı geçici modül hatalarında kullanıcıya "Sayfayı Yenile" kurtarma ekranı sunuyor ve hata kayıtlarını gereksiz kayıtlarla doldurmuyor.',
    category: 'fix',
    module: 'Sistem & Altyapı',
    version: 'v0.3.10',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-parent-rahle-pusula-karne',
    date: '2026-12-24T20:10:00+03:00',
    title: 'Veli Paneli: Pusula Deneme Sonuçları, Detaylı Karne & Rahle Filtresi',
    summary:
      'Hafızlık/Rahle öğrencisi olmayan öğrencilerin veli panelinde ve bilgilendirme karnesinde Rahle bölümünün görünmemesi sağlandı (ve Rahle profil koleksiyonu sorgusu düzeltildi). Veli paneline öğrencinin tüm deneme sınavlarını (ders bazlı D/Y/B/Net, puan, derece ve değişimlerle), yazılı sonuçlarını ve koçluk notlarını gösteren Pusula & Deneme Sınavları sekmesi eklendi. Veli Bilgilendirme Karnesi; öğrenci profili/yetenekler, tüm değer kategorileri, ders içi tutum, son davranış kayıtları, Yaşam Becerileri, Talebe Profili 360°, konuşma/okuma verileri, geniş Pusula sınav tablosu, gözlem notları ve otomatik çok sayfalı A4 PDF desteğiyle zenginleştirildi.',
    category: 'improvement',
    module: 'Veli Paneli',
    version: 'v0.3.9',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-parent-homework-fix',
    date: '2026-12-24T19:48:00+03:00',
    title: 'Veli Panelinde Kişiye Özel Kronolojik Ödev & Doğru/Yanlış Takibi',
    summary:
      'Veli Panelindeki Ödev & Görev Takibi bölümünde tüm velilerde aynı okul ödevlerinin görünmesine ve hepsinin "Bekliyor" yazmasına yol açan filtre ve veri kaynağı hatası düzeltildi. Artık her veli yalnızca kendi çocuğunun sınıfına veya kendisine atanan ödevleri (Kelimelik, etkileşimli PDF ve Genel Kültür dahil) kronolojik sırada görüyor. Her ödev için Yapıldı/Devam Ediyor/Yapılmadı/Bekliyor durumu ile doğru, yanlış ve boş yüzdeleri ile üst özet kartları gösteriliyor.',
    category: 'fix',
    module: 'Veli Paneli',
    version: 'v0.3.8',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-branch-permissions',
    date: '2026-12-24T12:21:00+03:00',
    title: 'Branş & Modül Yetkileri (Özelleştirilebilir Yetki Matrisi)',
    summary:
      'Okul Yönetim Paneline branşlara göre ARİF, ALİM, PUSULA ve RAHLE modül erişimlerini tek tıkla açıp kapatabilen görsel Branş & Modül Yetkileri sekmesi eklendi. Yöneticiler varsayılan yetkilere tek tuşla dönebilir veya belirli bir öğretmene branşından bağımsız kişiye özel ek modül yetkisi tanımlayabilir. Değişiklikler gerçek zamanlı uygulanır ve özel ayar yapılmadığında mevcut varsayılan yetki matrisi geçerliliğini korur.',
    category: 'feature',
    module: 'Sistem & Altyapı',
    version: 'v0.3.7',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-rahle-content-settings',
    date: '2026-12-24T11:17:00+03:00',
    title: 'Rahle İçerik Havuzu ve Takip Eşikleri Ayar Sekmesi',
    summary:
      'Rahle Yönetim Paneline sure/dua listesi, 60 Hadis Köşesi, dini genel kültür soru bankası ve Arapça kelime/cümle paketlerini düzenlemeye imkân veren İçerik Havuzu & Takip Eşikleri sekmesi eklendi. Haftalık risk ve haslama uyarı kuralları, dönüş hatim süreleri, Hilal/Yıldız/Bedir aylık lig puan eşikleri ve hafız takip hatırlatma süreleri tek ekrandan özelleştirilebiliyor. Yapılan değişiklikler ilgili tüm Rahle modüllerine otomatik olarak yansıyor.',
    category: 'feature',
    module: 'Rahle Modülü',
    version: 'v0.3.6',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-pusula-module-settings',
    date: '2026-12-24T11:04:00+03:00',
    title: 'Pusula Modül Ayarları (Müfredat, Sınav ve Koçluk)',
    summary:
      'Yönetim Paneline 5–12. sınıf müfredat konularına özel başlık ekleme ve önerilen kaynak kitap havuzunu yönetme imkânı sunan Pusula Modül Ayarları sekmesi eklendi. Deneme ve yazılı sınav analizlerinde düşük puan uyarı eşiği, girdi-çıktı deneme sayısı, akademik süreç net aralıkları ve A4 PDF imza blokları kurum bazında ayarlanabiliyor. Haftalık soru hedefleri ve koçluk görüşme şablonları da tüm Pusula ekranlarına otomatik uygulanıyor.',
    category: 'feature',
    module: 'PUSULA • Sınav & Analiz',
    version: 'v0.3.5',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-alim-module-settings',
    date: '2026-12-24T10:43:00+03:00',
    title: 'ALİM Modül Ayarları (Kelimelik, Makale, Hızlı Okuma, Ödev & BEP)',
    summary:
      'Yönetim Paneline ALİM alt modüllerinin içerik ve hedef ayarlarını yöneten ALİM Modül Ayarları sekmesi eklendi. Kelimelik havuzu ve rozet eşikleri, Makale Okulu ve Edebiyat Köşesi hedefleri, 21 günlük Hızlı Okuma metin/WPM eşikleri ile PDF ödev limitleri sınıf düzeyine göre düzenlenebiliyor. Ayrıca BEP ders/amaç şablonları ve varsayılan kurul imza bilgileri ilgili çıktılara otomatik aktarılıyor.',
    category: 'feature',
    module: 'ALİM • Akademik',
    version: 'v0.3.4',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-24-arif-module-settings',
    date: '2026-12-24T10:01:00+03:00',
    title: 'ARİF Modül Ayarları (Talebe Profili, Yaşam Becerileri ve Puanlama)',
    summary:
      'Yönetim Paneline Talebe Profili görev metinleri, 6 boyut ve 360° paydaş ağırlıkları ile düzey eşiklerini düzenleme imkânı veren ARİF Modül Ayarları sekmesi eklendi. Yaşam Becerileri yeterlilikleri aktif/pasif yapılabiliyor, Veri Giriş Merkezi rubrik kriterleri özelleştirilebiliyor ve 100 puanlık bütüncül performans dağılımı toplam kontrolüyle güncellenebiliyor. Rehberlik ve kulüp eşleşmeleri dahil tüm ayarlar ilgili ARİF ekranlarına otomatik yansıyor.',
    category: 'feature',
    module: 'ARİF • Portfolyo',
    version: 'v0.3.3',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-23-changelog',
    date: '2026-12-23T08:15:00+03:00',
    title: 'Süper Yönetici Change Log (Değişiklik Günlüğü) Sekmesi',
    summary:
      'Süper Yönetici panelinde Yedekleme sekmesinin hemen yanına Change Log bölümü eklendi. Yapılan tüm değişiklikler, iyileştirmeler ve güvenlik güncellemeleri tarih-saat bilgisiyle 2-3 cümlelik anlaşılır özetler halinde listeleniyor; son 6 aylık geçmiş kayıtlar ve yeni kayıt ekleme formu kullanıma açıldı.',
    category: 'feature',
    module: 'Süper Yönetici',
    version: 'v0.3.2',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-22-portfolio-authors',
    date: '2026-12-22T22:40:00+03:00',
    title: 'Portfolyo Bölümlerinde Dolduran Öğretmen Bilgisi',
    summary:
      'ARİF Portfolyo ekranındaki Kimlik & Akademik Bilgiler, Ders İçi Tutum, Beceriler & Gruplar, Kitap Takibi ve Konuşma Becerileri Analizi bölümlerinin sağ alt köşesine veriyi giren öğretmenin adı eklendi. Konuşma Becerileri alanı Türkçe, İngilizce ve Arapça için ayrı ayrı öğretmen kaydı tutarak birbirinin üzerine yazılmasını önler. Eski kayıtlar için de mevcut güncelleme bilgisinden otomatik öğretmen adı çözümleniyor.',
    category: 'feature',
    module: 'ARİF • Portfolyo',
    version: 'v0.3.1',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-21-student-visibility',
    date: '2026-12-21T16:30:00+03:00',
    title: 'Okul Bazlı Öğrenci Görünürlük Ayarları ve Yapıcı Dil Standardı',
    summary:
      'Okul yöneticilerinin öğrencilerin kendi ekranlarında sınıf/okul sıralaması, 100 puanlık genel performans göstergesi ve Rahle aylık liglerini ayrı ayrı açıp kapatabileceği yeni bir ayar kartı eklendi. Öğrenci tarafındaki sert idari risk etiketleri kaldırılarak yerine motive edici ve yapıcı ifadeler getirildi. İdari risk sınıflandırması yalnızca öğretmen ve yönetici ekranlarında görüntülenir.',
    category: 'improvement',
    module: 'Sistem & Altyapı',
    version: 'v0.3.0',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-20-unit-tests',
    date: '2026-12-20T14:15:00+03:00',
    title: 'Kritik Hesaplama Modülleri İçin Birim Test Paketi',
    summary:
      'Bütüncül performans puanlama, Talebe Profili, Rahle analizleri, PUSULA branş akademik puanı ve erişim kontrolü hesaplamalarını doğrulayan 5 ayrı otomatik birim test dosyası eklendi. Bu testler güncelleme sırasında puanlama algoritmalarında oluşabilecek olası sapmaları erken tespit etmeyi sağlar. Tüm test senaryoları hatasız şekilde geçecek biçimde doğrulandı.',
    category: 'improvement',
    module: 'Sistem & Altyapı',
    version: 'v0.2.9',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-19-teacher-strip',
    date: '2026-12-19T11:40:00+03:00',
    title: 'Öğretmen "Bugün Özetim" Şeridi ve Gruplu Üst Menü',
    summary:
      'Öğretmen ve şube rehber öğretmenleri için bekleyen ödev raporları, eksik veri giriş tabloları, yanıtsız rehberlik formları ve Rahle takip uyarılarını tek bakışta gösteren kapanabilir bir üst özet şeridi eklendi. Çok sayıda sekmesi bulunan ARİF ve Rahle ekranlarında ikincil modüller "Diğer Modüller" açılır menüsünde toplandı. Kullanıcılar sık kullandıkları sekmeleri yıldızlayarak öne sabitleyebilir.',
    category: 'improvement',
    module: 'Sistem & Altyapı',
    version: 'v0.2.8',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-18-a11y-labels',
    date: '2026-12-18T15:20:00+03:00',
    title: 'Erişilebilirlik İyileştirmeleri (Renk + Metin Etiketi)',
    summary:
      'Uygulama genelindeki risk, durum ve başarı göstergeleri yalnızca renge bağlı kalmayacak şekilde açıklayıcı metin etiketleri ve simgelerle desteklendi. Bu sayede renk algılama farklılıkları olan kullanıcılar da tüm tablo ve raporları rahatlıkla okuyabiliyor. Etiket kontrastları ve okunabilirlik tüm modüllerde standartlaştırıldı.',
    category: 'improvement',
    module: 'Sistem & Altyapı',
    version: 'v0.2.7',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-16-perf-lazy',
    date: '2026-12-16T17:10:00+03:00',
    title: 'Modüler Yönlendirme, Tembel Yükleme ve Önbellek Optimizasyonu',
    summary:
      'Ana uygulama dosyası ARİF, ALİM, PUSULA ve Rahle yönlendirici bileşenlerine ayrılarak kod bakımı kolaylaştırıldı ve ilk açılış yükü düşürüldü. Rahle ve PUSULA içindeki ağır alt ekranlar ihtiyaç anında yüklenecek şekilde tembel yükleme (lazy loading) yapısına geçirildi. Okul ayarları gibi seyrek değişen verilerde tek seferlik okuma ve önbellekleme kullanılarak veritabanı maliyeti azaltıldı.',
    category: 'performance',
    module: 'Sistem & Altyapı',
    version: 'v0.2.6',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-14-student-identity',
    date: '2026-12-14T13:45:00+03:00',
    title: 'Benzersiz Öğrenci Kimliği (studentId) Eşleştirme Altyapısı',
    summary:
      'Aynı isimli öğrencilerde veri karışmasını önlemek için öncelikle benzersiz öğrenci kimliğini ve okul numarasını kullanan ortak bir eşleştirme katmanı devreye alındı. Eski kayıtlar için ad ve sınıf tabanlı geriye dönük eşleştirme desteği korundu. Portfolyo, Talebe Profili, Yaşam Becerileri, Veri Giriş ve PUSULA kayıtları artık iki bilgiyi birlikte saklıyor.',
    category: 'fix',
    module: 'Sistem & Altyapı',
    version: 'v0.2.5',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-13-demo-lock',
    date: '2026-12-13T10:30:00+03:00',
    title: 'Demo Veri Üretiminde Güvenlik Kilidi',
    summary:
      'Canlı okulların verilerine yanlışlıkla örnek kayıt eklenmesini önlemek amacıyla demo veri üretme butonlarına güvenlik kilidi getirildi. Örnek veri oluşturma seçenekleri yalnızca adında "Deneme" veya "Demo" geçen kurumlarda ya da Süper Yönetici açık izin verdiğinde görünür. Süper Yönetici panelinden bu izin kurum bazında yönetilebilir.',
    category: 'security',
    module: 'Süper Yönetici',
    version: 'v0.2.4',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-11-ai-toggle',
    date: '2026-12-11T16:05:00+03:00',
    title: 'Kurum Bazlı Yapay Zekâ Aç/Kapat Anahtarı (KVKK)',
    summary:
      'Okul ayarlarına ve Süper Yönetici ekranına BEP, PDF Sınav Aktarımı, Değerlendirme Özeti ve Rahle AI özelliklerini tek tıkla açıp kapatabilen bir anahtar eklendi. Bu özellik kapatıldığında ilgili kurumda yapay zekâ butonları gizlenir ve kullanıcıya açıklayıcı bilgi mesajı gösterilir. Varsayılan olarak açık bırakılarak mevcut iş akışı korundu.',
    category: 'security',
    module: 'Süper Yönetici',
    version: 'v0.2.3',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-10-pii-sanitizer',
    date: '2026-12-10T14:50:00+03:00',
    title: 'Yapay Zekâ İsteklerinde Kişisel Veri Anonimleştirme',
    summary:
      'BEP, Değerlendirme Özeti, Rehberlik ve Rahle AI modüllerinden yapay zekâ servislerine gönderilen tüm metinler için otomatik anonimleştirme filtresi eklendi. Öğrenci ad-soyad bilgileri yerine "Öğrenci" yer tutucusu gönderiliyor ve T.C. kimlik numarası ile telefon numarası gibi hassas ifadeler maskeleniyor. Bu iyileştirme KVKK uyumunu güçlendirir.',
    category: 'security',
    module: 'Sistem & Altyapı',
    version: 'v0.2.2',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-09-error-logs',
    date: '2026-12-09T11:15:00+03:00',
    title: 'Sessiz Hata Kaydı ve Süper Yönetici Hata Kayıtları Paneli',
    summary:
      'Uygulama genelinde oluşan çalışma zamanı hataları kullanıcıya temiz bir kurtarma ekranı gösterirken kişisel veri içermeden arka planda kayıt altına alınıyor. Süper Yönetici panelindeki Hata Kayıtları sekmesinden bileşen adı, kurum, kullanıcı rolü ve tarih bilgisiyle son 100 hata filtrelenebiliyor. Kısa sürede tekrarlayan aynı hatalar filtrelenerek gereksiz kayıt oluşumu önleniyor.',
    category: 'feature',
    module: 'Süper Yönetici',
    version: 'v0.2.1',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-07-parent-portal',
    date: '2026-12-07T15:35:00+03:00',
    title: 'Veli Rolü ve Salt-Okunur Veli Paneli',
    summary:
      'Okul yönetim paneline her öğrenci için tek tıkla veya toplu şekilde veli giriş kodu oluşturma özelliği eklendi. Veli kullanıcıları giriş yaptıktan sonra doğrudan sade ve salt-okunur Veli Paneline yönlendiriliyor ve yalnızca kendi çocuklarının verilerine erişebiliyor. Panelde genel karne ve PDF yazdırma, yaşam becerileri gözlemi ve gelişim özetleri yer alıyor.',
    category: 'feature',
    module: 'Veli Paneli',
    version: 'v0.2.0',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-05-trash-bin',
    date: '2026-12-05T14:00:00+03:00',
    title: 'Çöp Kutusu (Soft Delete) ve Silinenleri Geri Yükleme',
    summary:
      'Yazılı sınav analizleri, kurum denemeleri, ödevler, kulüpler ve Rahle takip kayıtlarında yapılan silme işlemleri artık doğrudan kalıcı silmek yerine Çöp Kutusuna taşınıyor. Silme sonrasında ekranda anlık "Geri Al" bildirimi çıkıyor; ayrıca Çöp Kutusu ekranından silen kişi ve tarih bilgisiyle kayıtlar eksiksiz geri yüklenebiliyor.',
    category: 'feature',
    module: 'Yedekleme & Çöp Kutusu',
    version: 'v0.1.9',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-03-rahle-3col',
    date: '2026-12-03T16:25:00+03:00',
    title: 'Rahle 3 Sütunlu Kurumsal Arayüz ve Yönetici Bölümü',
    summary:
      'Rahle modülü masaüstünde sol menü, orta veri-grafik alanı ve sağ bilgi panelinden oluşan ferah 3 sütunlu bir düzene taşındı; mobilde çekmece menüyle uyumlu çalışıyor. Sol üstte kurs logosu ve kurs adını kaydetme alanı ile tüm ekranlara ve raporlara yansıyan kurumsal kimlik kartı eklendi. Ayrıca kurs ayarları ve toplu yönetim için ayrı bir Rahle Yönetici Bölümü oluşturuldu.',
    category: 'improvement',
    module: 'Rahle Modülü',
    version: 'v0.1.8',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-12-01-rahle-modules',
    date: '2026-12-01T10:40:00+03:00',
    title: 'Rahle Hafız Takip, Arapça Kelime ve Hadis Köşesi Modülleri',
    summary:
      'Rahle bünyesinde mezun hafızların 5 yıllık gelişim ve iletişim takibi için Hafız Takip modülü, sınıf/öğrenci atamalı Arapça Kelime çalışma setleri ve 60 Hadis okuma-ezberleme takip alanı devreye alındı. Öğrenciler çalışma oturumlarını tamamlayıp kişisel ilerleme notlarını kaydedebiliyor. Öğreticiler de eksik kalan öğrencileri tek ekrandan izleyebiliyor.',
    category: 'feature',
    module: 'Rahle Modülü',
    version: 'v0.1.7',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-29-rahle-kuran-leagues',
    date: '2026-11-29T13:15:00+03:00',
    title: 'Rahle Kur’an Platformu, Dini Genel Kültür ve Aylık Ligler',
    summary:
      'Yüzünden okuma hazırlık ekranı, etkileşimli Dini Genel Kültür yarışması ve öğrencilerin motivasyonunu destekleyen aylık lig görünümü Rahle modülüne entegre edildi. Öğrenci ilerlemeleri grafiklerle takip edilebilir hale getirildi ve deneme cüzü sonuçları için karşılaştırmalı çizelgeler eklendi.',
    category: 'feature',
    module: 'Rahle Modülü',
    version: 'v0.1.6',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-27-pusula-pdf',
    date: '2026-11-27T15:50:00+03:00',
    title: 'PUSULA Yazılı Sınav Analizi, PDF Aktarımı ve Konu Alanı',
    summary:
      'PUSULA modülünde yazılı sınav kazanım analizi, PDF dosyasından otomatik sınav aktarma penceresi ve öğretmenlerin konu notu ile soru seti paylaşabildiği konu çalışma alanı güncellendi. Sınıf ve branş bazlı akademik değişim grafikleri eklenerek kurum yöneticilerinin gelişim eğilimlerini daha net görmesi sağlandı.',
    category: 'improvement',
    module: 'PUSULA • Sınav & Analiz',
    version: 'v0.1.5',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-25-speed-reading',
    date: '2026-11-25T11:30:00+03:00',
    title: 'Hızlı Okuma Ölçümlerinin Portfolyoya Otomatik Aktarımı',
    summary:
      'Hızlı Okuma modülünde tamamlanan başlangıç ve 21 günlük program sonu ölçümleri, ARİF Portfolyo ekranındaki Kitap Takibi bölümüne otomatik olarak yansıyacak şekilde bağlandı. Dakikada okunan kelime sayısı ve okuduğunu anlama oranları dönemler arası artış/azalış yüzdesiyle birlikte gösteriliyor. Öğretmenler dilediğinde tek tıkla veriyi yenileyebilir veya elle güncelleyebilir.',
    category: 'improvement',
    module: 'Hızlı Okuma',
    version: 'v0.1.4',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-23-backup-audit',
    date: '2026-11-23T14:20:00+03:00',
    title: 'Zamanlanmış Global Yedekleme ve Denetim Kayıtları',
    summary:
      'Süper Yönetici paneline tüm kurum verilerini belirli aralıklarla yedekleyen zamanlanmış yedekleme kontrolü ve gelişmiş Sistem Logları ekranı eklendi. Kurum bazında yapılan kritik değişiklikler tarih, işlem türü ve kullanıcı bilgisiyle denetlenebilir hale getirildi. Yedekleme ekranı üzerinden geri dönüş ve indirme akışları sadeleştirildi.',
    category: 'improvement',
    module: 'Yedekleme & Çöp Kutusu',
    version: 'v0.1.3',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-16-talebe-yasam',
    date: '2026-11-16T15:40:00+03:00',
    title: 'Talebe Profili ve Yaşam Becerileri Takip Panelleri',
    summary:
      'ARİF modülü altında hem öğretmen hem öğrenci görünümüne sahip Talebe Profili ve Yaşam Becerileri panelleri devreye alındı. Öğrencilerin sosyal, kişisel ve değer temelli gözlem kayıtları sınıf rehber öğretmenleri tarafından düzenli olarak işlenebilir hale getirildi. Girilen kayıtlar dönemlik değerlendirme özetlerine doğrudan kaynak oluşturuyor.',
    category: 'feature',
    module: 'ARİF • Rehberlik & Gözlem',
    version: 'v0.1.2',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-09-regional-dashboard',
    date: '2026-11-09T11:25:00+03:00',
    title: 'İl ve İlçe Yönetici Paneli, Kıyaslama ve Aylık Trend Raporları',
    summary:
      'İl ve ilçe yöneticileri için kurumları tek ekrandan karşılaştıran Bölgesel Yönetim Paneli, okul detay çekmecesi ve aylık trend grafikleri eklendi. Yöneticiler kurum bazlı yönetici özet pencerelerini açıp yazdırılabilir rapor çıktıları alabiliyor. Kurumlar arası performans farkları sade ve okunabilir göstergelerle sunuluyor.',
    category: 'feature',
    module: 'İl / İlçe Yönetimi',
    version: 'v0.1.1',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-11-02-pdf-homework',
    date: '2026-11-02T14:05:00+03:00',
    title: 'Etkileşimli PDF Ödev Oluşturucu ve Öğrenci Çözüm Ekranı',
    summary:
      'Öğretmenlerin PDF belgeleri üzerinden etkileşimli ödev hazırlayıp sınıf veya öğrenci bazında atayabileceği PDF Ödev Aracı yayına alındı. Öğrenciler sayfa görünümü üzerinde sorularını doğrudan yanıtlayıp teslim edebiliyor. Bu özellik kağıt tüketimini azaltırken ödev takibini tek platformda topluyor.',
    category: 'feature',
    module: 'ALİM • Akademik',
    version: 'v0.1.0',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-10-25-veri-giris',
    date: '2026-10-25T16:15:00+03:00',
    title: 'ARİF Veri Giriş Ekranı ve Ek Değerlendirme Tabloları',
    summary:
      'Öğretmenlerin sınıf bazlı gözlem ve puanlama bilgilerini hızlıca doldurabileceği Veri Giriş modülü ile ek veri tabloları eklendi. Eksik kalan alanlar görsel uyarılarla işaretlenerek dönem sonu veri bütünlüğünün korunması sağlandı. Girilen kayıtlar ilgili öğrenci portfolyolarıyla uyumlu biçimde saklanıyor.',
    category: 'improvement',
    module: 'ARİF • Rehberlik & Gözlem',
    version: 'v0.0.13',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-10-16-mit-custom-exam',
    date: '2026-10-16T10:50:00+03:00',
    title: 'M.I.T Matematik Özel Sınav Uygulayıcısı ve Çalışma Odası',
    summary:
      'M.I.T Matematik modülüne öğretmenlerin özel konu ve seviye ataması yapabildiği 4 aşamalı Çalışma Odası ile Özel Sınav Çözüm Ekranı eklendi. Öğrenciler formül kartları, zihin haritaları ve görsel öğrenme haritası üzerinden konu tekrarı yapabiliyor. Zihinden matematik pratikleri öğrencinin seviyesine göre kaydediliyor.',
    category: 'feature',
    module: 'M.I.T Matematik',
    version: 'v0.0.12',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-10-07-mit-diagnostic',
    date: '2026-10-07T13:30:00+03:00',
    title: 'M.I.T Matematik Tanılayıcı Değerlendirme ve Seviye Profili',
    summary:
      'Öğrencilerin matematik hazırbulunuşluğunu ölçen tanılayıcı test ekranı ve otomatik seviye profili oluşturma akışı devreye alındı. Okul yöneticileri ve öğretmenler gerek gördüğünde öğrenci düzeyini manuel olarak güncelleyip hedef kazanım atayabiliyor. Test sonuçları ilerleme grafikleriyle takip ediliyor.',
    category: 'feature',
    module: 'M.I.T Matematik',
    version: 'v0.0.11',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-09-28-edebiyat-lgs',
    date: '2026-09-28T15:10:00+03:00',
    title: 'Edebiyat Modülü, Sözel Mantık ve LGS Telafi Testleri',
    summary:
      'Edebiyat ve Türkçe gelişimini desteklemek amacıyla Paragraf Okuma, Sözel Mantık, Kelime Eşleştirme oyunu ve LGS Telafi Test panelleri eklendi. Grafik, koordinat ve mantık senaryosu çizicileri ile görsel soru deneyimi iyileştirildi. Öğretmenler yönetim ekranından sınıf bazlı görevleri kolayca yönlendirebiliyor.',
    category: 'feature',
    module: 'Edebiyat & Makale Okulu',
    version: 'v0.0.10',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-09-18-makale-okulu',
    date: '2026-09-18T11:45:00+03:00',
    title: 'Makale Okulu Okuma-Analiz ve Öğretmen İnceleme Sistemi',
    summary:
      'Öğrencilerin makale okuyup yapılandırılmış analiz yanıtları gönderebildiği Makale Okulu çalışma ekranı yayına alındı. Öğretmenler gelen analizleri yönetici panelinden okuyup değerlendirme ve geri bildirim ekleyebiliyor. Gönderimler kurum bazında düzenli olarak arşivleniyor.',
    category: 'feature',
    module: 'Edebiyat & Makale Okulu',
    version: 'v0.0.9',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-09-08-speed-reading-advanced',
    date: '2026-09-08T14:35:00+03:00',
    title: 'Gelişmiş Hızlı Okuma Egzersizleri ve Biyonik Okuyucu',
    summary:
      'Hızlı Okuma modülü Schulte Tablosu, Takistoskop, Blok Okuma, Gölge Okuma, Çalışma Belleği Izgarası ve geri dönüş önleyici okuyucu egzersizleriyle zenginleştirildi. PDF ve Biyonik Okuyucu ekranları eklenerek öğrencilerin odaklanma ve akıcılık pratiği çeşitlendirildi. 21 günlük akıllı kurs planı ile günlük çalışma disiplini desteklendi.',
    category: 'improvement',
    module: 'Hızlı Okuma',
    version: 'v0.0.8',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-08-29-hizli-okuma-core',
    date: '2026-08-29T10:20:00+03:00',
    title: 'Hızlı Okuma Başlangıç Ölçümü, Göz Egzersizleri ve Veli Raporu',
    summary:
      'Öğrencilerin okuma hızı ve okuduğunu anlama oranını belirleyen başlangıç değerlendirme testi, göz-dikkat egzersizleri ve yorgunluk algılayıcı eklendi. Program sonunda otomatik oluşturulan Veli Raporu ile gelişim artışı net biçimde paylaşılabiliyor. Yönetici panelinden sınıf bazlı takip yapılabiliyor.',
    category: 'feature',
    module: 'Hızlı Okuma',
    version: 'v0.0.7',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-08-19-student-today-strip',
    date: '2026-08-19T16:00:00+03:00',
    title: 'Öğrenci "Bugün" Özet Şeridi ve Dijital Defter İyileştirmeleri',
    summary:
      'Öğrencilerin bekleyen ödev, sınav ve günlük hedeflerini giriş yapar yapmaz görebilmesi için sade bir "Bugün" özet şeridi eklendi. Öğrenci Dijital Defteri ve Sınav Donut grafiği güncellenerek kişisel çalışma takibi daha anlaşılır hale getirildi. Mobil ekran uyumluluğu ve kart okunabilirliği artırıldı.',
    category: 'improvement',
    module: 'ALİM • Akademik',
    version: 'v0.0.6',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-08-08-pusula-exams-plan',
    date: '2026-08-08T12:10:00+03:00',
    title: 'PUSULA Deneme Takibi, Çalışma Planı ve Kaynak Merkezi',
    summary:
      'Kurum denemelerinin girilip sonuçların analiz edildiği PUSULA sınav takip modülü, öğrenci çalışma planı ve kaynak paylaşım alanı devreye alındı. Kurum Yol Haritası kartı ile sınıf ve okul hedefleri dönem boyunca izlenebilir hale getirildi. Eksik kazanımlar için öğretmenlere yönelik özet görünümler eklendi.',
    category: 'feature',
    module: 'PUSULA • Sınav & Analiz',
    version: 'v0.0.5',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-07-28-bep-guidance',
    date: '2026-07-28T15:25:00+03:00',
    title: 'BEP Modülü, Rehberlik Envanterleri ve Burdon Dikkat Testi',
    summary:
      'Özel eğitim ihtiyacı bulunan öğrenciler için BEP hazırlama ekranı, çoklu rehberlik envanterleri (Holland, Öğrenme Stilleri vb.) ve dijital Burdon Dikkat Testi sisteme eklendi. Anket ve rehberlik formlarından elde edilen sonuçlar doğrudan öğrenci tanı kartına yansıyor. Okul yöneticileri tüm formları tek merkezden yönetebiliyor.',
    category: 'feature',
    module: 'ARİF • Rehberlik & Gözlem',
    version: 'v0.0.4',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-07-17-clubs-genel-kultur',
    date: '2026-07-17T11:15:00+03:00',
    title: 'Sosyal Kulüpler, Fikir Kutusu, Kelimelik ve Genel Kültür',
    summary:
      'Öğrencilerin ders dışı etkinliklerini desteklemek amacıyla Sosyal Kulüpler/Gruplar, Öğrenci Fikir Kutusu, Kelimelik ve Genel Kültür yarışma panelleri eklendi. Okul yöneticileri test içeriklerini düzenleyip kulüp katılımlarını kolayca güncelleyebiliyor. Etkinlik kayıtları öğrenci gelişim dosyasına bağlandı.',
    category: 'feature',
    module: 'ALİM • Akademik',
    version: 'v0.0.3',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-07-06-portfolio-devcard',
    date: '2026-07-06T14:40:00+03:00',
    title: 'ARİF Portfolyo, Gelişim Kartı ve Davranış Değerlendirme',
    summary:
      'Öğrencilerin akademik ve sosyal gelişimini tek dosyada toplayan ARİF Portfolyo, Gelişim Kartı ve Davranış Değerlendirme panelleri oluşturuldu. Veli görüşmelerinde kullanılabilecek yazdırılabilir Veli Karnesi penceresi eklendi. Öğretmenler ders içi tutum ve kitap okuma verilerini anlık kaydedebiliyor.',
    category: 'feature',
    module: 'ARİF • Portfolyo',
    version: 'v0.0.2',
    author: 'Platform Geliştirme',
    source: 'system',
  },
  {
    id: 'sys-2026-06-24-core-platform',
    date: '2026-06-24T10:00:00+03:00',
    title: 'Çoklu Kurum Mimarisi, Destek Talepleri ve Duyuru/Bakım Ekranı',
    summary:
      'Platformun çoklu okul destekli yönetim altyapısı, Eğitim Yılı yöneticisi, toplu kullanıcı içe aktarma ve destek talebi sistemi devreye alındı. Süper Yönetici paneline giriş ekranı duyuru yönetimi, bakım modu anahtarı ve kurum logosu ayarları eklendi. Kurum verileri birbirinden izole koleksiyonlarda güvenli biçimde saklanıyor.',
    category: 'feature',
    module: 'Süper Yönetici',
    version: 'v0.0.1',
    author: 'Platform Geliştirme',
    source: 'system',
  },
];
