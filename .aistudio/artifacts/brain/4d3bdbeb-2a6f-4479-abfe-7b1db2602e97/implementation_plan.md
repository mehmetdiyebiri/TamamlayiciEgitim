# PUSULA — Deneme Analizi & Netler Ekranı Sadeleştirme ve Yeniden Tasarım Planı

PUSULA modülündeki **Deneme Analizi & Netler** ekranını; mevcut görsel tasarım diline, **Inter** yazı tipine ve **mor / indigo** renk paletine bütünüyle sadık kalarak karmaşadan arındırıyoruz. Üst üste yığılan 4 farklı çalışma alanını temiz üst sekmelere ayırarak ve tekrarlayan tabloları kaldırarak hem rehberlik/öğretmenler hem de öğrenciler için çok daha anlaşılır, hızlı ve odaklı bir analiz deneyimi sunuyoruz.

---

## Kullanıcı Onayları ve Kritik Kararlar

> [!IMPORTANT]
> Aşağıdaki 3 temel yapısal karar ilk aşamada sizin seçimlerinizle kesinleşmiştir. Uygulama bu kararlara birebir uygun biçimde gerçekleştirilecektir.

- **Onaylanan Karar 1 — Üst Düzey Çalışma Alanı Düzeni**: Tüm içerik alt alta yığılmak yerine üstten sekmeli 4 ayrı çalışma alanına bölünür: **Öğrenci Analizi | Deneme Geçmişi | Şube Karnesi | Kurum Denemeleri**.
- **Onaylanan Karar 2 — Seçili Deneme İç Analiz Sekmeleri**: Örtüşen 5 adımlı yapı kaldırılarak yerine 4 net, birbirini tekrar etmeyen iç sekme getirilir: **Netler | Kazanımlar & Zayıf Alan | Çalışma Planı | Geri Bildirim**.
- **Onaylanan Karar 3 — Öğrenci Hesabı Görünürlüğü (Salt-Okunur Mod)**: Öğrenci hesabıyla giriş yapan kullanıcılar yalnızca kendi verilerini ilgilendiren **Öğrenci Analizi** ve **Deneme Geçmişi** sekmelerini görür; **Şube Karnesi** ve **Kurum Denemeleri** sekmeleri ile düzenleme/silme/ekleme araçları gizlenir.
- **Varsayılan Tasarım Güvencesi**: Mevcut tüm işlevler (PDF karne yükleme kısayolları, manuel deneme ekleme, hedef net düzenleme, tek tıkla kazanımdan haftalık plana görev ekleme, telafi planı düzenleme ve aktarma, geri bildirim kopyalama / koçluk notuna kaydetme, bireysel karne ve şube karnesi yazdırma, tekil/toplu deneme silme) eksiksiz korunur.

---

## 1. Genel Bakış ve Temel Kavram

- **Ne Sağlar**: Öğretmenlerin ve koçların bir öğrencinin deneme performansını saniyeler içinde okuması, zayıf kazanımları tespit edip doğrudan haftalık çalışma planına aktarması, şube bazlı karne ve gelişim karşılaştırmalarını incelemesi ve kurumdaki tüm denemeleri tek yerden yönetmesi için karmaşadan arınmış, görev odaklı bir analiz ekranı sunar.
- **Hedef Kitle**: Rehber öğretmenler, koçlar, yöneticiler (tam erişim — 4 üst sekme) ve öğrenciler (yalnızca kendi deneme özeti, kazanımları ve geçmişi — 2 üst sekme).
- **Temel Değer (Çözülen Sorunlar)**:
  - Aynı anda ekrana yığılan 4 farklı ekran (bireysel analiz + deneme geçmişi + şube karnesi + kurum yönetimi) ayrı sekmelere alınarak sayfa uzunluğu ve bilişsel yük yaklaşık %75 azaltılır.
  - Üst üste gelen **çift KPI satırı** (8 ayrı istatistik kutusu) tek ve anlamlı **4'lü özet şeridine** indirilir.
  - Bir denemeye ait ders netlerinin hem kalın siyah çerçeveli tabloda hem hemen altında 6 tekrarlı kartta gösterilmesi ve kazanım tablosunun 3 farklı yerde tekrar açılması tamamen giderilir.
  - Sayfanın en altına kaydırmak zorunda kalmadan, doğrudan üst çubuktan **Deneme Seçici** ile denemeler arasında anında geçiş sağlanır.

---

## 2. Kullanıcı Deneyimi ve Görsel Tasarım

### Temel Kullanıcı Akışları

1. **Üst Çalışma Alanı Seçimi**: Kullanıcı ekrana girdiğinde sade bir başlık çubuğu, sağda en fazla iki net birincil eylem (**PDF Yükle** ve **Manuel Deneme Ekle** — yalnızca personel/yönetici için) ve hemen altında 4 temiz üst sekme görür (`Öğrenci Analizi`, `Deneme Geçmişi`, `Şube Karnesi`, `Kurum Denemeleri`). Öğrenci hesabında yalnızca `Öğrenci Analizi` ve `Deneme Geçmişi` görünür.
2. **Öğrenci Analizi Akışı**:
   - **Deneme Kontrol Şeridi**: Seçili denemeyi anında değiştiren açılır **Deneme Seçici** (önceki/sonraki geçiş okları ve tarih bilgisiyle), tek tıkla **Analizi Yazdır** butonu ve seçili denemeyi silme (personel için) tek satırda toplanır.
   - **Tekil 4'lü KPI Şeridi**: Seçili denemenin **Toplam Net & Başarı %**, **Sınav Puanı & Sıralama**, **Önceki Denemeye Göre Değişim** ve **Hedef Net / Hedefe Kalan** (satır içi hedef düzenleme korunarak) verileri tek bakışta okunur.
   - **4 İç Analiz Sekmesi**:
     - **Netler**: Tek ve güvenilir **Ders Bazlı Performans Tablosu** (her satırda S / D / Y / B / Net / satır içi ilerleme çubuğu ve Başarı % + Toplam alt satırı) ve yanında kompakt bir **Hızlı Durum & Öncelikli Dersler** özet kartı ("Kazanımlara Git" kısayoluyla).
     - **Kazanımlar & Zayıf Alan**: Kritik (<%50), Geliştirilmeli (%50–%69) ve Güçlü (≥%70) alanların üstte sade özet şeridi; hemen altında durum filtresi (`Tümü`, `Sadece Eksikler (<%50)`, `Geliştirilmeli`, `Başarılı`), ders filtresi ve arama kutusuyla güçlendirilmiş **Kazanım Analizi Tablosu** (tek tıkla *Plana Ekle* aksiyonuyla) ile varsa manuel eklenmiş eksik konu listesi tek yerde sunulur.
     - **Çalışma Planı**: Otomatik önerilen veya elle düzenlenebilen telafi görevleri (gün, ders, konu, soru hedefi düzenleme, yeni görev ekleme, sıfırlama) ve **Haftalık Plana Aktar** akışı.
     - **Geri Bildirim**: Ton seçici (`Motive Edici`, `Hedef Odaklı`, `Telafi Planı`), düzenlenebilir geri bildirim metni, tek tıkla **Kopyala** ve **Koçluk Notuna Kaydet** butonları.
3. **Deneme Geçmişi Akışı**: Öğrencinin genel özet metrikleri (`Kayıtlı Deneme · En Yüksek Net · Ortalama Net · Son Deneme`) kompakt bir şeritte yer alır. Altındaki sade tabloda tüm denemeler kronolojik olarak listelenir; bir satıra tıklandığında ilgili deneme seçilip doğrudan `Öğrenci Analizi` sekmesine geçilir. Kazanım detayı varsayılan olarak 40 satır halinde açık gelmez; yalnızca kullanıcı isterse ilgili satırdan isteğe bağlı açılır.
4. **Şube Karnesi Akışı** *(Yalnızca Personel/Yönetici)*: Şube seçimi, deneme seçimi, önceki deneme karşılaştırması, sınıf ortalama net/puan özeti, öğrenci sıralama tablosu ve **Şube Karnesi Yazdır** işlevi kendi ferah sekmesinde kesintisiz çalışır.
5. **Kurum Denemeleri Akışı** *(Yalnızca Personel/Yönetici)*: Okula/kuruma yüklenmiş tüm denemelerin katılımcı sayısı, tarih ve ortalama netleriyle listelendiği, arama yapılabilen ve onay adımlı toplu silme sunan sade yönetim tablosu.

### Görsel Kimlik ve Tema (Mevcut Tasarıma Sadık)

- **Estetik Yönelim**: Mevcut PUSULA tasarım dilini koruyan, ferah, tek katmanlı, yüksek okunabilirlikli modern eğitim analiz arayüzü.
- **Renk Paleti & Ruh Hali**:
  - **Zemin ve Yüzeyler**: Mevcut beyaz (`#FFFFFF`) kart yüzeyleri ve nötr açık gri (`gray-50` / `slate-50`) alt zemin; sert `border-2 border-gray-800` siyah çerçeveler yerine yumuşak `border border-gray-200` sınır çizgileri (yazdırma modunda `print:` sınıflarıyla net baskı çerçeveleri korunur).
  - **Marka Vurgusu**: Mevcut PUSULA mor/indigo tonları (`purple-600`, `purple-700`, `indigo-600` ve yumuşak `purple-50` seçili alan vurguları).
  - **Anlamsal Durum Renkleri** (yalnızca veri durumu için): Başarılı / Artış için zümrüt yeşili (`emerald-600`), Geliştirilmeli için kehribar (`amber-600`), Kritik / Düşüş için gül kırmızısı (`rose-600`).
- **Tipografi ve Hiyerarşi**:
  - Mevcut **Inter** yazı tipi ailesi eksiksiz korunur.
  - Tüm net, doğru, yanlış, boş, puan, yüzde ve sıra sayılarında sütun kaymasını önlemek için `tabular-nums` (hizalı tablo rakamları) zorunlu tutulur.
  - Başlık, alt başlık ve tablo satırları arasında net boyut ve ağırlık kontrastı sağlanır; buton ve sekmelerdeki görsel gürültü oluşturan emojiler yerine tutarlı çizgisel ikonlar kullanılır.
- **Bileşen Stili ve Yerleşim**:
  - İç içe kart sandviçleri kaldırılır; tek derinlikli (`single-elevation`), `rounded-2xl` ve ince kenarlıklı kartlar kullanılır.
  - Tablolarda 36px–44px satır ritmi, solda metin / sağda veya ortada hizalı sayısal sütunlar ve mobilde taşmayı önleyen `overflow-x-auto` sarmalayıcıları uygulanır.
  - Sekmeler ve küçük ikon butonları dokunmatik ekranlara uygun (`min-w-[36px] min-h-[36px]`, dar ekranlarda yatay kaydırılabilir `whitespace-nowrap`) olur.

### Etkileşimli Geri Bildirim ve Durumlar

- **Boş Durumlar**: Öğrencinin henüz denemesi yoksa sade bir yönlendirme kartı (personel için doğrudan `PDF Yükle` veya `Manuel Deneme Ekle` butonlarıyla; öğrenci için bilgilendirici mesajla) gösterilir. Kazanım verisi olmayan denemelerde temiz bir boş durum açıklaması sunulur.
- **Anlık Filtreleme & Arama**: Kazanım tablosunda hem metin araması hem ders filtresi hem de tek tıkla **Sadece Eksikler (<%50)** durum filtresi anlık çalışır.
- **Onay & Bildirimler**: Yıkıcı silme işlemlerinde (bireysel veya kurum geneli deneme silme) mevcut satır içi onay / modal akışı ve kopyalama, plana aktarma, koçluk notuna ekleme işlemlerinde anlık geri bildirim mesajları korunur.

---

## 3. Temel Ürün Kararları ve Ödünleşimler

- **Karar 1 — Dört Ayrı Üst Sekme vs. Tek Uzun Sayfa**
  - *Seçilen Yaklaşım*: `Öğrenci Analizi`, `Deneme Geçmişi`, `Şube Karnesi` ve `Kurum Denemeleri` ayrı üst sekmelerde konumlanır.
  - *Neden*: Öğretmen bir öğrencinin netlerini incelerken altında 100 kişilik kurum deneme listesi veya şube karnesi görmek zorunda kalmaz; her iş akışı kendi temiz alanına kavuşur.
  - *Değerlendirilen Alternatif*: Açılır-kapanır akordeon blokları — ekran yine dikey olarak uzadığı ve aktif bağlamı bulmak zorlaştığı için elendi.

- **Karar 2 — Ders Netlerinde Tek Güvenilir Tablo vs. Tablo + 6 Ders Kartı**
  - *Seçilen Yaklaşım*: `Netler` sekmesinde her dersin S / D / Y / B / Net / Başarı % ve görsel ilerleme çubuğunu tek satırda gösteren tek bir birleşik tablo + yanında kısa öncelik özeti.
  - *Neden*: Aynı sayıları iki farklı biçimde üst üste göstermek ekranı iki katına çıkarıyor ve dikkati dağıtıyordu. Satır içi ilerleme çubuğu hem sayısal kesinliği hem görsel kıyaslamayı tek bakışta verir.
  - *Değerlendirilen Alternatif*: Yalnızca kart ızgarası — dersler arası D/Y/Net toplamlarını sütun bazında karşılaştırmayı zorlaştırdığı için elendi.

- **Karar 3 — Kazanımlarda Tek Merkez ve Durum Filtresi**
  - *Seçilen Yaklaşım*: Kazanım tablosu yalnızca `Kazanımlar & Zayıf Alan` sekmesinde (ve isteğe bağlı olarak `Deneme Geçmişi` satırından açıldığında) render edilir; içine `Tümü / Kritik (<%50) / Geliştirilmeli / Başarılı` hızlı filtresi eklenir.
  - *Neden*: Önceden aynı 40+ satırlık kazanım tablosu 3 ayrı yerde birden ekrana basılıyordu. Tek merkezde durum filtresiyle sunulması öğretmenin saniyeler içinde eksik kazanımları ayıklayıp haftalık plana eklemesini sağlar.

---

## 4. Teknik Mimari ve Veri Stratejisi *(Teknik Referans)*

### Ekran Mimarisi ve Sekme Akışı

```text
┌───────────────────────────────────────────────────────────────────────────┐
│  PUSULA — Deneme Analizi & Netler                                         │
│  Başlık + Öğrenci/Sınıf Bağlamı    [PDF Yükle]*  [+ Manuel Deneme]*       │
├───────────────────────────────────────────────────────────────────────────┤
│  Üst Sekmeler:                                                            │
│  [ Öğrenci Analizi ] [ Deneme Geçmişi ] [ Şube Karnesi ]* [ Kurum ]*      │
│  (* Yalnızca personel/yönetici; öğrenci hesabında gizlenir)               │
└──────────────────────────────────┬────────────────────────────────────────┘
                                   │
   ┌───────────────────────────────┼───────────────────────────────┐
   ▼                               ▼                               ▼
┌────────────────────────────┐  ┌──────────────────────────┐  ┌────────────────────────┐
│ SEÇİLİ: Öğrenci Analizi    │  │ SEÇİLİ: Deneme Geçmişi   │  │ SEÇİLİ: Şube / Kurum*  │
│                            │  │                          │  │                        │
│ 1) Deneme Seçici Çubuğu    │  │ • Özet Metrik Şeridi     │  │ • Şube Karnesi:        │
│    (◄ Seçili Deneme ►      │  │   (Toplam, En Yüksek,    │  │   Şube + Deneme +      │
│     Yazdır | Sil*)         │  │    Ortalama, Son Net)    │  │   Karşılaştırma +      │
│                            │  │ • Kronolojik Tablo       │  │   Sıralama & Yazdır    │
│ 2) Tekil 4'lü KPI Şeridi   │  │   (Tıkla → Analize Geç,  │  │                        │
│    Net | Puan | Fark|Hedef │  │    İsteğe Bağlı Detay)   │  │ • Kurum Denemeleri:    │
│                            │  └──────────────────────────┘  │   Arama, Katılım Özeti │
│ 3) 4 İç Analiz Sekmesi:    │                                │   ve Onaylı Toplu Sil  │
│  ┌──────────────────────┐  │                                └────────────────────────┘
│  │ 1. Netler            │  │  → Birleşik Ders Tablosu + Hızlı Öncelik Kartı
│  │ 2. Kazanımlar & Zayıf│  │  → Öncelik Özeti + Durum/Ders Filtreli Kazanım Tablosu
│  │ 3. Çalışma Planı     │  │  → Düzenlenebilir Telafi Görevleri → Haftalık Plana Aktar
│  │ 4. Geri Bildirim     │  │  → Ton Seçici + Metin Editörü → Kopyala / Koçluk Notu
│  └──────────────────────┘  │
└────────────────────────────┘
```

### Veri Modeli ve Durum Yönetimi

- **Mevcut Veri Kaynakları Korunur**: Tüm deneme kayıtları, öğrenci listeleri, kurum geneli deneme özeti, haftalık çalışma planı aktarımı ve koçluk notu kaydı mevcut üst bileşen prop'ları ve sunucu API'leri üzerinden çalışmaya devam eder; veritabanı şemasında değişiklik gerekmez.
- **Yerel Görünüm Durumları**:
  - `workspaceTab`: `'student' | 'history' | 'branch' | 'institution'` (öğrenci rolünde yalnızca `'student' | 'history'` erişilebilir; rol değişiminde güvenli sıfırlama yapılır).
  - `analysisSubTab`: `'nets' | 'outcomes' | 'plan' | 'feedback'` (seçili denemenin 4 iç sekmesi).
  - `selectedExamId`: Üstteki Deneme Seçici ve Deneme Geçmişi satır tıklamalarıyla senkronize edilir; yeni deneme eklendiğinde veya silindiğinde otomatik olarak en güncel geçerli denemeye geçer.
  - `statusFilter`: Kazanımlar tablosunda `'all' | 'critical' | 'moderate' | 'strong'` durum filtresi.

### Etkileşimli Bileşen ve Durum Eşleşmesi

- **Üst Aksiyon Çubuğu**: `PDF Yükle` mevcut PDF karne yükleyici modalını açar; `Manuel Deneme Ekle` mevcut manuel deneme giriş modalını (mobil uyumlu `max-h-[90dvh] overflow-y-auto` ile) açar.
- **Deneme Seçici**: Açılır liste ve önceki/sonraki butonları `selectedExamId` durumunu anında günceller; `Yazdır` mevcut bireysel analiz yazdırma işleyicisini tetikler.
- **Hedef Net Satır İçi Düzenleme**: 4'lü KPI şeridindeki `Hedefe Kalan` kartından tek tıkla hedef düzenleme modu açılır ve mevcut hedef güncelleme akışıyla kaydedilir.
- **Kazanımdan Plana Ekleme**: Kazanım tablosundaki her satırın `Plana Ekle` eylemi ilgili kazanımı doğrudan öğrencinin haftalık planına ekler ve anlık görsel onay (`Eklendi`) gösterir.
- **Deneme Geçmişi Satır Etkileşimi**: Satıra tıklama `selectedExamId` değerini ayarlar ve `workspaceTab`'ı `'student'` konumuna alarak kesintisiz geçiş sağlar; varsa kazanım özeti satır içindeki açık/kapalı düğmesiyle isteğe bağlı genişletilir.
- **Doğrulama Planı**: Uygulama sonrası hem personel/yönetici hem öğrenci salt-okunur rolleri için tüm sekme geçişleri, boş durumlar, filtrelemeler, yazdırma/aktarma işleyicileri, mobil ekran uyumluluğu ve derleme/lint kontrolleri sıfır hata ile doğrulanır.
