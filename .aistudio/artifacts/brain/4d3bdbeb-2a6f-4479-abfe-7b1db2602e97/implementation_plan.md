# İl ve İlçe Milli Eğitim Gerçek Veri ve Bölgesel Raporlama Merkezi

İl ve İlçe Milli Eğitim Müdürlüğü yönetim ekranlarındaki tüm yapay (`hashSeed`) ve sabit yedek metrikler tamamen kaldırılarak okulların canlı Firestore kayıtlarından beslenen gerçek verilerle yenilenecek; yöneticilerin karar alma süreçlerini destekleyen dört yeni tematik rapor, canlı okul karnesi ve PDF/Excel dışa aktarım yetenekleri eklenecektir.

## User Review & Critical Decisions

> [!IMPORTANT]
> Aşağıdaki ürün kararları ilk aşamadaki yanıtlarınıza göre kesinleştirilmiştir. Uygulamaya geçmeden önce kapsam ve rapor yapısını gözden geçirebilirsiniz.

- **Kesinleşen Karar 1 — Yeni Bölgesel Raporlar**: Mevcut 4 ana modül (ARİF, ALİM, PUSULA, RAHLE) ve kurum kıyaslama ekranlarına ek olarak şu 4 kapsamlı gerçek veri raporu eklenecektir:
  1. **LGS ve Deneme Sınavı İl/İlçe Başarı Raporu** (PUSULA altında ve özel görünümde branş bazlı netler, LGS puan dağılımı, TYT/AYT desteği ve sınav karşılaştırması)
  2. **Yazılı Sınav Kazanım ve Eksik Analizi Raporu** (okul, ders ve sınıf bazlı yazılı sınav ortalamaları ile bölgede en çok zorlanılan kazanımlar)
  3. **Okuryazarlık ve Zihinsel Gelişim Raporu** (ALİM altında Makale Okulu, Edebiyat Köşesi, Hızlı Okuma, Kelimelik ve MİT gerçek performansları)
  4. **Devam-Devamsızlık, Davranış Kartı ve Rehberlik Raporu** (sürekli devamsız/nakil/kayıt donduran sayıları, Yeşil/Sarı/Kırmızı davranış kartları ve gerçek rehberlik anket yanıtları)
- **Kesinleşen Karar 2 — Boş / Veri Girilmemiş Okulların Görünümü**: Yapay veriler tamamen kaldırılacak; verisi bulunan okullar tüm listelerde ve sıralamalarda otomatik olarak üstte gösterilecek, henüz veri girilmemiş okullar ise `"Veri Girilmedi"` etiketi ve gerçek `0` değerleriyle listenin altında yer alacaktır. İl/İlçe ortalamaları yalnızca ilgili alanda gerçek verisi bulunan okullar üzerinden hesaplanarak ortalamaların yapay olarak aşağı çekilmesi engellenecektir.
- **Kesinleşen Karar 3 — Canlı Okul Karnesi ve Dışa Aktarım**: Herhangi bir okul satırına veya kartına tıklandığında o okulun tüm modüllerdeki gerçek canlı verilerini, yazılı/deneme özetlerini, devamsızlık ve davranış durumunu gösteren genişletilmiş **Canlı Okul Karnesi** açılacak; hem aktif bölge raporları hem de tekil okul karneleri için tek tıkla **Excel (`.xlsx`)** ve **Yazdırılabilir / PDF Rapor** dışa aktarımı sunulacaktır.

---

## 1. Overview & Core Concept

- **Ne Yapar**: İl ve İlçe Milli Eğitim yöneticilerine bağlı tüm okulların gerçek öğrenci, öğretmen, şube, akademik sınav, okuryazarlık, hafızlık, devam-devamsızlık, davranış kartı ve rehberlik verilerini tek bir üst yönetim panelinde toplu ve karşılaştırmalı olarak sunar.
- **Hedef Kitle**: İl Milli Eğitim Müdürleri, İlçe Milli Eğitim Müdürleri, Şube Müdürleri ve Maarif Koordinatörleri.
- **Temel Değer**: Kurumlar arası kıyaslama, riskli ve destek bekleyen okulların tespiti, il/ilçe genelinde kazanım eksikliklerinin belirlenmesi ve resmi üst makam brifinglerinin doğrudan canlı sistem verilerinden üretilmesi.

---

## 2. User Experience & Visual Design

### Temel Kullanıcı Akışları

1. **Veri Yükleme ve Yenileme Akışı**:
   - Yönetici panele girdiğinde kapsamındaki tüm okulların gerçek verileri aşamalı ilerleme göstergesi ve iskelet (skeleton) yer tutucular eşliğinde yüklenir.
   - Üst bağlam çubuğunda son güncelleme saati, manuel **"Verileri Yenile"** butonu ve aktif görünümü **Excel (`.xlsx`)** veya **PDF / Yazdır** olarak dışa aktarma butonları yer alır.
2. **Bölgesel Özet ve İlçe/Okul Kırılımı**:
   - İl yöneticisi üst kapsam seçicisinden tüm ili, merkez okulları veya tek bir ilçeyi seçebilir; tüm KPI'lar, grafikler ve tablolar anında o kapsama göre yeniden hesaplanır.
   - Tüm okul tablolarında gerçek verisi olan okullar üstte, henüz veri girişi yapılmamış okullar ise altta soluk tipografi ve yalın `"Veri Girilmedi"` metin etiketiyle ayrıştırılır.
3. **Yeni Rapor Sekmeleri Akışı**:
   - Sol menüde temiz kategorilendirilmiş rapor sekmeleri sunulur:
     - *Genel Bakış*: **Makro Yönetici Özeti**, **Kurum Kıyaslama & Sıralama**
     - *Akademik & Okuryazarlık Raporları*: **LGS & Deneme Başarı (PUSULA)**, **Yazılı Kazanım Analizi**, **Okuryazarlık & BEP (ALİM)**
     - *Değerler, Hafızlık & Rehberlik*: **Değerler & Ödev (ARİF)**, **Hafızlık Merkezi (RAHLE)**, **Devam, Davranış & Rehberlik**
     - *Yönetim*: **Kullanıcılar**, **Profilim**
4. **Canlı Okul Karnesi (Slide-Over Drawer)**:
   - Herhangi bir okul tıklandığında sağdan açılan detay panelinde okulun gerçek öğrenci/öğretmen/şube dağılımı, devam durumları, aktif modüllerin ayrıntılı metrikleri (LGS branş netleri, yazılı sınav ortalamaları, Makale/Edebiyat/Hızlı Okuma/MİT/Kelimelik verileri, davranış kartı dağılımı, Rahle cüz aşamaları) ve okul özelinde **PDF/Yazdır** ile **Excel** dışa aktarım butonları yer alır.

### Görsel Kimlik ve Tasarım Kuralları

- **Estetik Yönelim**: Kurumsal kamu yönetim ve yüksek yoğunluklu analitik paneli (tek katmanlı yüzey derinliği, ince `1px` çerçeveler, iç içe kart yığınlarından kaçınan ferah yerleşim).
- **Renk Paleti ve Proje Tutarlılığı (60-30-10)**:
  - `%60` nötr açık zemin (`bg-slate-50`), `%30` beyaz yapısal yüzeyler (`bg-white`, `border-slate-200`), `%10` proje odaklı vurgu renkleri:
  - **ARİF**: Mavi (`blue-600`) · **ALİM**: Yeşil (`emerald-600` — proje kurumsal rengiyle uyumlu) · **PUSULA**: Mor (`purple-600`) · **RAHLE**: Kehribar (`amber-600`) · **Yazılı Analizi**: Çivit (`indigo-600`) · **Devam & Rehberlik**: Gül/Kırmızı (`rose-600`).
- **Tipografi ve Tablosal Hizalama**:
  - Mevcut uygulama font ailesi korunarak başlıklarda güçlü hiyerarşi, tüm sayısal değerlerde ve tablo sütunlarında kesin `font-mono tabular-nums` hizalaması uygulanır.
  - Statik etiketler hap (pill) kutulara hapsedilmek yerine sade tipografik ayırıcılarla (`·`, `/`) gösterilir; yalnızca etkileşimli filtre sekmeleri düğme biçiminde stilize edilir.
  - Anlamsal durumlar (ör. veri girilmedi, kritik devamsızlık, düşük kazanım başarısı) yalnızca renkle değil açık metin etiketleriyle birlikte ifade edilir.
- **Durum Bütünlüğü**: Her rapor ekranı **dolu veri durumu**, **yükleniyor iskelet durumu**, **boş veri açıklaması** ve **canlı arama / ilçe / ders filtreleme** durumlarını eksiksiz barındırır.

---

## 3. Key Product Decisions & Trade-Offs

- **Karar 1 — Firestore Okuma Stratejisi ve Kota Verimliliği**:
  - *Seçilen Yaklaşım*: Bölgedeki tüm okullar için canlı `onSnapshot` dinleyicileri açmak yerine, kontrollü eşzamanlılık (batch concurrency) ile tek seferlik (`getDoc` / `getDocs`) toplu veri çekimi, oturum içi önbellekleme (cache) ve isteğe bağlı **"Verileri Yenile"** butonu kullanılacaktır.
  - *Neden*: İl genelinde onlarca okul ve her okul için 10+ koleksiyon bulunduğundan sürekli dinleyici açmak Firestore okuma kotasını hızla tüketir ve arayüzde gereksiz yeniden çizimlere yol açar. Tek seferlik paralel toplu okuma hem hızlı hem kota dostudur.
  - *Elenen Alternatifler*: Tüm okullara gerçek zamanlı `onSnapshot` bağlamak (yüksek okuma maliyeti ve bellek yükü).
- **Karar 2 — Sıfır Yapay Veri İlkesi ve Ortalama Hesabı**:
  - *Seçilen Yaklaşım*: `hashSeed` tabanlı tüm sahte formüller ve `mockStatsData` yedekleri kaldırılacaktır. Bir okulda ilgili modülün kaydı yoksa değer `0` / `—` olarak gösterilecek, bölge ortalamaları ise yalnızca gerçek kaydı bulunan okulların ağırlıklı veya kurum bazlı ortalamasıyla hesaplanacaktır.
  - *Neden*: Tek bir okulda 50 LGS denemesi varken henüz veri girmemiş 9 okulun `0` değerini ortalamaya katmak ilçe LGS ortalamasını 10 kat düşük gösterir; yalnızca verisi olan okulları ortalamaya dahil etmek yöneticilere gerçekçi tablo sunar.
- **Karar 3 — Parçalı (Chunked) PUSULA ve Çoklu RAHLE Depolama Desteği**:
  - *Seçilen Yaklaşım*: PUSULA verileri okunurken hem eski tek doküman (`profiles` / `profilesJson`) hem yeni parçalı depolama (`profilesChunks` + `_part_1..N`) okunacak; RAHLE verileri okunurken hem öğrenci bazlı koleksiyon (`rahle_students_<schoolId>`) hem eski tek doküman (`rahle_hafizlik/<schoolId>`) birleştirilecektir.
  - *Neden*: Mevcut sistemde büyük okulların PUSULA ve RAHLE verileri parçalı koleksiyonlarda tutulduğundan yalnızca eski alanı okumak gerçek okul verilerinin boş görünmesine neden oluyordu.
- **Karar 4 — Excel ve PDF Dışa Aktarım Mimarisi**:
  - *Seçilen Yaklaşım*: Projede halihazırda kurulu olan `xlsx` kütüphanesi ile çok sayfalı (multi-sheet) kurumsal Excel çalışma kitapları üretilecek; PDF/Yazdır için ise mevcut tarayıcı yazdırma motoru (`window.print()`) + özel `@media print` üst makam brifing şablonu kullanılacaktır (yeni bağımlılık eklenmeden).
  - *Neden*: Türkçe karakterlerin bozulmaması, tablo bölünmelerinin temiz yönetilmesi ve sıfır ek paket maliyeti.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Sistem Mimarisi ve Veri Akışı

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                     Firestore Okul & Platform Koleksiyonları              │
│                                                                           │
│  ┌─────────────────────┐  ┌──────────────────────┐  ┌──────────────────┐  │
│  │ Kurum & Kullanıcı   │  │ Akademik & Sınav     │  │ Okuryazarlık     │  │
│  │ • system_*/schoolData│ │ • pusula_coaching/*  │  │ • makale_subm.   │  │
│  │ • users_*           │  │   (+ _part_1..N)     │  │ • edebiyat_school│  │
│  │ • teacher_perf_*    │  │ • sinav_analizleri_* │  │ • hizli_okuma_*  │  │
│  └──────────┬──────────┘  │ • sinav_donuts_*     │  │ • mit_*          │  │
│             │             └──────────┬───────────┘  │ • system_*/bep_* │  │
│             │                        │              └────────┬─────────┘  │
│  ┌──────────┴──────────┐  ┌──────────┴───────────┐           │            │
│  │ Değerler & Rehberlik│  │ Hafızlık (RAHLE)     │           │            │
│  │ • portfolios_*      │  │ • rahle_students_*   │           │            │
│  │ • assignments_*     │  │ • rahle_hafizlik/*   │           │            │
│  │ • homework_progress*│  │ • rahle_sure_dua/*   │           │            │
│  │ • guidance_resp_*   │  └──────────┬───────────┘           │            │
│  │ • form_assignments_*│             │                       │            │
│  │ • social_clubs_*    │             │                       │            │
│  │ • ideas_*           │             │                       │            │
│  └──────────┬──────────┘             │                       │            │
└─────────────┼────────────────────────┼───────────────────────┼────────────┘
              │                        │                       │
              ▼                        ▼                       ▼
┌───────────────────────────────────────────────────────────────────────────┐
│               Bölgesel Veri Toplayıcı ve Normalizasyon Katmanı            │
│  • Okul listesine göre paralel toplu okuma + paylaşımlı koleksiyonları    │
│    tek seferde çekip schoolId'ye göre gruplama (makale, mit, hızlı okuma) │
│  • Gerçek veri bayrağı (hasData) + veri giren okulları üste sıralama      │
│  • Okul başı yapılandırılmış SchoolRealMetrics + İl/İlçe toplulaştırma    │
└────────────────────────────────────┬──────────────────────────────────────┘
                                     │
                                     ▼
┌───────────────────────────────────────────────────────────────────────────┐
│              İl / İlçe Milli Eğitim Yönetim Ekranı (RegionalDashboard)    │
│                                                                           │
│  ┌────────────────┐  ┌─────────────────────────────────────────────────┐  │
│  │ Sol Gezinme    │  │ Üst Bağlam Çubuğu                               │  │
│  │ • Özet         │  │ Kapsam Seçici · Arama · Yenile · Excel · PDF    │  │
│  │ • Kıyaslama    │  ├─────────────────────────────────────────────────┤  │
│  │ • LGS & Deneme │  │ Aktif Rapor Görünümü                            │  │
│  │ • Yazılı Analiz│  │ • Bölge KPI Şeridi (yalnızca gerçek verilerden) │  │
│  │ • Okuryazarlık │  │ • İlçe/Ders/Sınav Filtre Çubuğu                 │  │
│  │ • ARİF         │  │ • Veri Girenler Üstte / Boşlar Altta Tablosu    │  │
│  │ • RAHLE        │  └───────────────────────┬─────────────────────────┘  │
│  │ • Devam/Rehber.│                          │ (Okula tıkla)              │
│  │ • Kullanıcılar │                          ▼                            │
│  │ • Profilim     │  ┌─────────────────────────────────────────────────┐  │
│  └────────────────┘  │ Canlı Okul Karnesi Çekmecesi (Slide-Over)       │  │
│                      │ • Tüm modüllerin canlı özeti + branş netleri    │  │
│                      │ • Tekil Okul Excel & PDF/Yazdır dışa aktarımı   │  │
│                      └─────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
```

### Veri Modeli ve Okul Başına Hesaplanan Gerçek Metrikler

Her okul için aşağıdaki alanlar tamamen Firestore'dan hesaplanacaktır (`hasAnyData` bayrağı ve modül bazlı `hasData` bayraklarıyla):

- **Temel Kurum Bilgisi**: Gerçek şube sayısı, benzersiz öğrenci sayısı (`schoolData` sınıfları ve `users` birleşimi), öğretmen sayısı, yönetici/danışman bilgisi, okul müdürü.
- **LGS & Deneme Sınavı (PUSULA)**:
  - Katılan öğrenci sayısı, toplam deneme girişi sayısı, benzersiz sınav adı listesi.
  - LGS genel puan ortalaması, LGS toplam net ortalaması ve **6 ana branş net ortalaması** (Türkçe, Sosyal Bilgiler, Din K. ve A.B., İngilizce, Matematik, Fen Bilimleri).
  - Lise okulları için varsa TYT / AYT ortalama netleri, haftalık soru hedefi ve koçluk notu sayısı.
  - Sınav seçici (tüm sınavlar veya ortak kurumsal sınav bazında il/ilçe karşılaştırması).
- **Yazılı Sınav Kazanım Analizi**:
  - Girilen yazılı sınav sayısı, toplam değerlendirilen öğrenci kâğıdı, genel yazılı puan ortalaması ve başarı oranı (`>= 50` / yüksek başarı).
  - Ders bazlı yazılı ortalamaları ve bölgede başarı oranı en düşük (**destek gerektiren**) kazanımlar listesi.
  - Gönderilen öğrenci sınav dönütü sayısı.
- **Okuryazarlık & Zihinsel Gelişim (ALİM)**:
  - **Kelimelik**: Öğrencilerin gerçek toplam doğru kelime sayısı ve kelime görevleri tamamlama oranı.
  - **Makale Okulu**: Çözülen makale sayısı, ortalama doğruluk yüzdesi, aktif öğrenci sayısı.
  - **Edebiyat Köşesi**: Eser beğeni/ezber/kullanım işaretlemeleri, senaryo ve özgün eser üretim sayısı, onaylı sergi eserleri.
  - **Hızlı Okuma**: Gerçek ortalama okuma hızı (`K/Dk` / WPM), anlama oranı ve katılımcı öğrenci sayısı.
  - **MİT (Zihinsel İşlem & Tanı)**: Tanı raporu sayısı, zihinsel işlem alıştırma ortalamaları ve çalışma oturumu sayısı.
  - **BEP (Özel Eğitim)**: Gerçek BEP kaydı bulunan öğrenci sayısı ve tanımlı kısa dönem hedef tamamlama yüzdesi.
- **Değerler, Ödev & Performans (ARİF)**:
  - Gelişim kartı (Erdem) etkinlik sayısı ve ortalama puanı.
  - Gerçek ödev (`assignments` / `homework_progress`) ve Genel Kültür görevi tamamlama oranı.
  - Öğretmen performans kayıt sayısı ve ortalama/toplam puanı, sosyal kulüp sayısı ve fikir havuzu katkısı.
- **Hafızlık Merkezi (RAHLE)**:
  - Gerçek hafız adayı sayısı, ortalama tamamlanan cüz, aşama dağılımı (Çiğ / Pişkin / Dönüş / Mezun-İcazet), günlük verilen ders istatistikleri, deneme cüzü ve yüzünden hazırlık ortalamaları.
- **Devam-Devamsızlık, Davranış Kartı ve Rehberlik**:
  - **Devam Durumu**: `Devam Eden`, `Sürekli Devamsız`, `Kayıt Dondurdu`, `Başka Okula Nakil` sayıları ve gerçek devamsızlık/ayrılış oranı.
  - **Davranış Kartları**: Portfolyo `behaviorLog` kayıtlarından Yeşil (olumlu), Sarı (uyarı) ve Kırmızı (kritik) kart sayıları ile net davranış skoru.
  - **Rehberlik (ŞSA / RİBA / Anketler)**: Atanan rehberlik formu sayısı, gerçek doldurulan yanıt sayısı ve form türüne göre dağılım.
  - **Gerçek Risk Göstergesi**: Yalnızca gerçek sürekli devamsız, kırmızı/sarı davranış kartı veya düşük sınav verisi olan okullar için hesaplanan şeffaf öncelik düzeyi (verisi olmayan okullar asla yapay olarak "Kritik Riskli" işaretlenmez).

### Etkileşim ve Durum Eşleştirmesi

- **Sıralama Kuralı**: Her tabloda önce `hasModuleData` (`true` olanlar üste, `false` olanlar alta), ardından seçili metrik değerine göre büyükten küçüğe sıralama uygulanır.
- **Filtreleme**: İlçe seçimi (İl yöneticisi için), okul arama kutusu, branş/ders seçici (LGS ve Yazılı Analiz raporlarında) ve "Sadece Verisi Olanları Göster" hızlı geçiş anahtarı anlık istemci taraflı filtreleme yapar.
- **Dışa Aktarım (Excel & PDF/Yazdır)**:
  - **Bölge Excel Raporu**: Aktif kapsamdaki (İl veya İlçe) tüm okullar için ayrı çalışma sayfaları içeren (Özet, LGS & Deneme, Yazılı Kazanım, Okuryazarlık, ARİF, RAHLE, Devam & Rehberlik) tek `.xlsx` dosyası indirilir.
  - **Tekil Okul Karnesi Excel & PDF**: Canlı Okul Karnesi çekmecesinden seçili okulun tüm verileri tek Excel dosyasına aktarılabilir veya kurumsal üst başlıklı yazdırma/PDF görünümü açılabilir.
- **Güvenlik ve Hata Yönetimi**: Okul bazlı koleksiyon okumalarından herhangi biri eksik veya erişilemez olsa bile hata yakalanarak diğer okulların yüklenmesi kesintiye uğramaz; kısmi okuma uyarısı sessizce yönetilir ve kullanıcıya net durum gösterilir.
