# ARİF Portfolyo Veri Kalıcılığı ve Ders İçi Tutum Yıldız Kaydı Düzeltme Planı

Bu plan, ARİF projesindeki Portfolyo ekranında girilen tüm öğrenci verilerinin ve **Ders İçi Tutum** yıldız puanlarının site kapatılıp açıldığında veya öğrenci yeniden seçildiğinde kaybolmasına neden olan 5 somut kod hatasını kalıcı olarak giderir.

## Tespit Edilen Hatalar ve Çözüm Özeti

> [!IMPORTANT]
> Önceki denemelerde yalnızca yüzeysel eklemeler yapıldığı için aşağıdaki 5 temel hata kodda hâlâ aktif durumdaydı ve verilerin silinmiş gibi görünmesine yol açıyordu. Onayınızla birlikte tamamı tek seferde kökten düzeltilecektir.

1. **Seçim Anında Formu Sıfırlayan `hasData` Hatası**: Üst çubuktan veya listeden öğrenci seçildiğinde Firestore kaydı `hasData` alanı olmadan yükleme fonksiyonuna gönderiliyordu. Fonksiyon `if (student.hasData)` kontrolünde `false` aldığı için kayıtlı veriyi ve yıldızları anında sıfırlayıp boş form açıyordu.
   - *Çözüm*: Öğrenci verisi yüklenirken `hasData` bayrağına bağlı sıfırlama kaldırılacak; Firestore'da eşleşen kayıt varsa doğrudan tüm alanları ve yıldızları forma doldurulacak.
2. **Çift Belge Çakışması (Split-Brain)**: Gelişim Kartı/Davranış modülleri belgeyi öğrenci adıyla (`ZEHRA ALTINTAŞ`), Portfolyo paneli ise normalize edilmiş ID ile (`zehraaltintas`) kaydediyordu. Okuma sırasında `.find()` her zaman eski/boş belgeyi ilk sırada bulduğu için yeni kaydedilen portfolyo ve yıldız verileri ekrana hiç gelmiyordu.
   - *Çözüm*: Aynı öğrenciye ait tüm eşleşen belgeler (`id` veya `fullName`) `updatedAt` önceliğiyle birleştirilerek okunacak; kayıt sırasında kanonik belgeye (ve varsa eşleşen mevcut belgelerle senkronize biçimde) `{ merge: true }` ile yazılacak.
3. **Yıldız Puanlarının Canlı Kaydı Tetiklememesi**: Otomatik kayıt `useEffect` bağımlılık dizisinde `ratings` eksik olduğu için **Ders İçi Tutum** yıldızlarına tıklandığında canlı kayıt hiç çalışmıyordu.
   - *Çözüm*: `ratings` bağımlılığa geri eklenecek ve yıldız tıklaması / açılır liste değişimi anında (~150ms), metin girişi ise kısa gecikmeyle (~450ms) Firestore'a yazılacak; öğrenci değiştirilirken veya sayfa kapanırken bekleyen değişiklikler otomatik kaydedilecek.
4. **Sayfa Yenilendiğinde İlk Yüklemenin Kaçması**: Site kapatılıp açıldığında öğrenci seçimi Firestore verisi gelmeden önce çalıştığı ve veri geldikten sonra tekrar tetiklenmediği için mevcut kayıtlı veriler ekrana yüklenmiyordu.
   - *Çözüm*: Firestore ilk anlık görüntüsü (`loading === false`) tamamlandığında seçili öğrencinin kayıtlı verisi otomatik olarak forma yüklenecek; kullanıcının kendi canlı kayıtlarının yankısı formu asla sıfırlamayacak.
5. **Firestore Yazma Temizliği ve Gerçek Sabit Kaydet Çubuğu**: Kayıt paketindeki olası `undefined` değerler veya Gelişim Kartı/Davranış alanlarıyla çakışabilecek geçici UI alanları (`hasData`, `source`, `id`) yazma öncesi temizlenecek; Kaydet çubuğu üst animasyon kapsayıcısının dışına (`createPortal`) taşınarak ekranın sağ altında her zaman görünür kalması garanti edilecek.

---

## 1. Genel Bakış ve Hedef Deneyim

- **Ne Yapar**: ARİF Portfolyo ekranında girilen tüm alanlar (Kimlik & Akademik Bilgiler, Ders İçi Tutum yıldızları, Beceriler & Gruplar, Kitap Takibi, Konuşma Becerileri, Gözlemler & Rehberlik Notları) öğrenci üzerine Firestore'a kalıcı olarak yazılır ve site kapatılıp açıldığında eksiksiz geri yüklenir.
- **Kimler Kullanır**: Öğretmenler, rehber öğretmenler ve okul yöneticileri.
- **Temel Fayda**: Girdiğiniz hiçbir bilgi veya işaretlediğiniz yıldız puanı kaybolmaz; başka öğrenciye geçseniz ya da tarayıcıyı kapatsanız bile kaldığınız yerden devam edebilirsiniz.

---

## 2. Kullanıcı Deneyimi ve Akış

- **Öğrenci Seçimi ve Geri Yükleme**: Üst menüden veya Portfolyo listesinden bir öğrenci seçildiğinde (ya da sayfa yenilendiğinde) o öğrenciye ait kayıtlı tüm alanlar ve **Ders İçi Tutum** yıldızları anında dolu şekilde ekrana gelir.
- **Canlı Kayıt ve Anında Geri Bildirim**: Herhangi bir yıldıza tıklandığında veya metin girildiğinde ekranın altındaki sabit çubukta anında **"Kaydediliyor..."** ardından **"Canlı Kaydedildi (SS:DD)"** görünür.
- **Sürekli Görünür Kaydet Çubuğu**: Sayfanın neresinde olursanız olun ekranın alt kısmında seçili öğrenci bilgisi, canlı kayıt durumu, **Temizle** ve **Kaydet** butonları görünür kalır.

---

## 3. Teknik Mimari ve Veri Akışı *(Teknik Referans)*

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Kullanıcı Etkileşimi (Portfolyo)                   │
│  [Üst Seçici / Tablo]   [Form Alanları]   [Ders İçi Tutum Yıldızları]│
└────────────┬───────────────────┬──────────────────────────┬──────────┘
             │                   │                          │
             ▼                   └────────────┬─────────────┘
┌───────────────────────────┐                 ▼
│ Akıllı Öğrenci Yükleyici  │   ┌─────────────────────────────────────┐
│ • Tüm eşleşen belgeleri   │   │    Merkezi Canlı Kayıt Motoru       │
│   updatedAt ile birleştir │   │ • formDataRef + ratingsRef senkron  │
│ • İlk yükleme bittiğinde  │   │ • undefined & UI alanı temizliği    │
│   seçili öğrenciyi doldur │   │ • Yıldız/seçim: anlık (~150ms)      │
│ • Kendi kaydımızla formu  │   │ • Metin girişi: ~450ms debounce     │
│   asla sıfırlama          │   │ • Öğrenci değişiminde anında flush  │
└────────────┬──────────────┘   └─────────────────┬───────────────────┘
             │                                    │
             ▼                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Firestore (portfolios / school)                     │
│  • Kanonik belgeye { merge: true } yazma + mükerrer belge senkronu   │
│  • Gerçek zamanlı onSnapshot dinleyici + hata bildirimi              │
└──────────────────────────────────────────────────────────────────────┘
```

- **Kayıt Güvenliği**: Yazma işlemi `activities`, `developmentCard`, `behaviorLog`, `manualBadges` gibi Gelişim Kartı/Davranış alanlarına dokunmaz; yalnızca temizlenmiş portfolyo alanlarını (`ratings` ve `dersIciTutum` dahil) `{ merge: true }` ile yazar.
- **Portal Yüzer Çubuk**: Sabit Kaydet çubuğu `createPortal(..., document.body)` ile render edilerek `animate-in` animasyon katmanlarından etkilenmeden her ekran boyutunda görünür tutulur.
