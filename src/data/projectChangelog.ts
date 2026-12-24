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
