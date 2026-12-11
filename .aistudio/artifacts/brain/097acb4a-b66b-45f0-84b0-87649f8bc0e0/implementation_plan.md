# Süper Yönetici Paneli: Otomatik (23:50) & Seçmeli Okul Destekli Tam Sistem Yedekleme Modülü

**Süper Yönetici Paneli** içerisine hem tüm okulların verilerini hem de genel platform ayarlarını (kurum listesi, süper yöneticiler, destek talepleri, duyuru, bakım modu, logo) kapsayan **Yedekleme (Backup)** sekmesi eklenecektir. Sistem **her gün saat 23:50'de** (veya o saatte sistem kapalıysa sonraki ilk erişimde) tüm platformun otomatik bulut yedeğini alacak, **son 30 günün** yedeklerini bulutta otomatik olarak koruyacak ve geri yükleme sırasında **ister tüm sistemi ve tüm okulları, ister yalnızca listeden seçilen okulları** geri yüklemeye olanak tanıyacaktır.

## User Review & Critical Decisions

> [!IMPORTANT]
> Yanıtlarınız doğrultusunda kesinleşen mimari ve kullanıcı deneyimi kararları:

- **Her Gün 23:50 Otomatik Bulut Yedeklemesi + Akıllı Eksik Gün Tamamlama**: Sistem açıkken her gün saat `23:50`'de otomatik zamanlayıcı tetiklenir; ayrıca saat 23:50 sonrasında veya ertesi gün sisteme ilk giriş yapıldığında o günün otomatik yedeği henüz alınmamışsa arka planda otomatik olarak tamamlanır.
- **Son 30 Günlük Otomatik Saklama (30 Gün Rotasyonu)**: Bulut üzerindeki otomatik yedeklerde son 30 günün yedekleri korunur; 30 günden eski otomatik yedek noktaları ve veri parçaları otomatik olarak temizlenir.
- **Esnek Geri Yükleme (Tüm Sistem veya Seçilen Okullar)**: Herhangi bir bulut yedeğinden veya yüklenen `.json` yedek dosyasından geri yükleme yapılırken yönetici; **"Tüm Sistemi ve Tüm Okulları Geri Yükle"** veya **"Sadece Seçtiğim Okulları Geri Yükle"** (çoklu okul seçim listesiyle) seçeneklerinden birini tercih edebilir.
- **Manuel Bulut Yedeği + Bilgisayara JSON İndirme/Yükleme**: Otomatik yedeklerin yanı sıra Süper Yönetici istediği an tek tıkla buluta manuel yedek noktası oluşturabilir, tüm platform yedeğini bilgisayara `.json` dosyası olarak indirebilir veya bilgisayardaki bir yedek dosyasını yükleyip içinden tüm okulları ya da seçtiği okulları geri yükleyebilir.

---

## 1. Overview & Core Concept

- **What It Does**:
  1. **Otomatik 23:50 Günlük Yedekleme Motoru**: Her gün `23:50` itibarıyla tüm okulların (`schools`) tüm alt koleksiyonlarını ve genel platform koleksiyonlarını (`schools`, `superadmins`, `support_tickets`, `system/branding`, `system/platformAnnouncement`, `system/maintenanceMode`, `materials_sharing`, `documents_sharing`) tek bir platform yedek paketi olarak buluta kaydeder ve 30 günü aşan eski yedekleri temizler.
  2. **Süper Yönetici Yedekleme (Backup) Sekmesi**:
     - Otomatik yedekleme durum kartı (Günlük Hedef Saat: `23:50`, Saklama Süresi: `Son 30 Gün`, Son Otomatik Yedek Tarihi ve Sonraki Yedek Zamanı).
     - Manuel **"Şimdi Buluta Tam Sistem Yedeği Al"**, **"Bilgisayara Tam Sistem Yedeği İndir (.JSON)"** ve **"Bilgisayardan Yedek Dosyası (.JSON) Yükle"** aksiyonları.
     - **Son 30 Günlük Bulut Yedekleri Tablosu**: Her yedek kaydının tarihi, türü (`Otomatik 23:50` / `Manuel`), kapsadığı okul ve toplam belge sayısı, JSON indirme ve **Geri Yükle** butonları.
  3. **Seçmeli Okul Geri Yükleme Penceresi**:
     - Yönetici bir yedeğin **"Geri Yükle"** butonuna tıkladığında (veya `.json` dosyası yüklediğinde), yedek paketi içindeki tüm okullar kayıt sayılarıyla birlikte listelenir.
     - Yönetici **"Tüm Okulları ve Genel Platform Ayarlarını Geri Yükle"** seçeneğini veya **"Yalnızca Seçtiğim Okulları Geri Yükle"** seçeneğini işaretleyip istediği okulları (checkbox ile) seçerek geri yüklemeyi başlatabilir.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Otomatik 23:50 Yedekleme & 30 Gün Rotasyon Akışı**:
     - Uygulama çalışırken dakika bazlı kontrolcü saat `23:50` olduğunda (veya o günün yedeği eksikse) `system_global_backups` koleksiyonunda bugünün tarih anahtarı (`YYYY-MM-DD`) ile yedek olup olmadığını kontrol eder.
     - Yoksa tüm okulların ve platformun tam yedeğini oluşturup buluta yazar, ardından 30 günden eski otomatik yedekleri siler.
  2. **Tüm Okulları veya Seçili Okulları Geri Yükleme Akışı**:
     - Süper Yönetici `Süper Yönetici Paneli -> Yedekleme (Backup)` sekmesine girer.
     - Listeden bir yedek noktasında **"Geri Yükle"** butonuna basar (veya bilgisayarından `.json` yedek dosyası seçer).
     - Açılan geri yükleme panelinde iki mod sunulur:
       - **Tam Sistem Geri Yükleme**: Yedekteki tüm okullar + genel platform ayarları geri yüklenir.
       - **Seçili Okulları Geri Yükle**: Yedek içindeki okullar (`Mudurnu ÇPAL`, `Kıbrıscık YİBO`, `Deneme İlkokulu` vb.) arama ve "Tümünü Seç / Temizle" kontrolleriyle listelenir; yalnızca işaretlenen okulların verileri geri yüklenir, diğer okullara dokunulmaz.
- **Visual Identity & Theme**:
  - Mevcut Süper Yönetici Paneli (`SuperAdminPanel.tsx`) ile birebir uyumlu kurumsal mavi/arduvaz tasarım dili (`bg-white rounded-2xl border border-gray-100 shadow-sm`), hizalı sayısal göstergeler (`tabular-nums`) ve net ilerleme bildirimleri.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Okul Bazlı Modüler Paketleme (`schoolsData[schoolId]`)**
  - *Chosen Approach*: Tam sistem yedek paketinin içinde verileri `global` (genel platform ayarları) ve `schoolsData: { [schoolId]: { info, collections } }` şeklinde okul bazında ayrıştırılmış hiyerarşiyle saklamak.
  - *Why*: Bu yapı sayesinde hem tüm sistem tek pakette yedeklenir hem de geri yükleme anında yönetici 15 okul içinden sadece 2 okulu seçtiğinde yalnızca o 2 okulun veri parçaları hızlı ve güvenli biçimde geri yüklenir.
- **Decision 2: Firestore 1MB Belge Sınırına Karşı Parçalı (Chunked) Bulut Saklama ve 30 Gün Temizliği**
  - *Chosen Approach*: Tüm okulların30 günlük yedekleri büyük veri boyutlarına ulaşabileceği için yedek içeriğini `system_global_backup_chunks` koleksiyonunda 650KB'lık güvenli parçalara bölerek saklamak ve 30 günden eski (`createdAt < 30 gün önce` veya 30 adetten fazla otomatik yedek) kayıtları alt parçalarıyla birlikte otomatik silmek.
  - *Why*: Veri boyutu ne kadar büyürse büyüsün Firestore belge boyutu sınırına takılmadan kesintisiz 30 günlük yedek döngüsü sağlar.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌────────────────────────────────────────────────────────────────────────────┐
│                   Süper Yönetici Paneli (SuperAdminPanel)                  │
│  [Kurumlar] [Yöneticiler] [Destek] [Duyuru] [Bakım] [Logo] [Yedekleme]     │
├────────────────────────────────────────────────────────────────────────────┤
│             Süper Yönetici Yedekleme Modülü (SuperAdminBackupPanel)        │
│  ┌──────────────────────────────────┬───────────────────────────────────┐  │
│  │ Otomatik Yedekleme Zamanlayıcı   │ Manuel Yedek & Dosya İşlemleri    │  │
│  │ • Her gün 23:50 otomatik tetik   │ • Şimdi Buluta Tam Yedek Al       │  │
│  │ • Eksik gün otomatik tamamlama   │ • Bilgisayara Tam Yedek İndir JSON│  │
│  │ • Son 30 gün otomatik rotasyon   │ • Bilgisayardan JSON Yedek Yükle  │  │
│  └──────────────────────────────────┴───────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Seçmeli Geri Yükleme Motoru (Tüm Sistem veya Seçilen Okullar)        │  │
│  │ • [x] Tüm Okulları ve Platform Ayarlarını Geri Yükle                 │  │
│  │ • [x] Sadece Seçtiğim Okulları Geri Yükle (Çoklu Okul Seçim Listesi) │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Koleksiyonlar**:
    - `system_global_backups`: Her tam sistem yedeğinin üst verisi (`id`, `dateKey: 'YYYY-MM-DD'`, `type: 'auto_2350' | 'manual'`, `createdAt`, `createdBy`, `label`, `schoolSummaries: Array<{ schoolId, schoolName, docCount }>`, `totalDocuments`, `chunkIds`).
    - `system_global_backup_chunks`: Yedek paketinin parçalara ayrılmış JSON blokları (`backupId`, `partIndex`, `data`).
    - `system/autoBackupConfig`: Otomatik yedekleme yapılandırması ve son başarılı otomatik yedek tarihi (`lastAutoBackupDateKey`, `scheduleTime: '23:50'`, `retentionDays: 30`).
