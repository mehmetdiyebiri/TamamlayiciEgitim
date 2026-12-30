import { EdebiyatWork } from '../../types/edebiyat';

// 5. SINIF ANTOLOJİSİ — 18 Eser (Kolaydan Zora: 6 Şiir, 4 Kitap Alıntısı, 3 Retorik & Hitabe, 5 Vecize & Atasözü)
// 14 Türk & İslam Edebiyatı + 4 Dünya Edebiyatı
export const GRADE_5_WORKS: EdebiyatWork[] = [
  // 1 — Vecize (Kolay)
  {
    id: 'edb_5_01',
    grade: 5,
    orderInGrade: 1,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'İlim ve Kendini Bilmek',
    author: 'Yunus Emre',
    era: '13. Yüzyıl • Anadolu Türk Edebiyatı',
    sourceBook: 'Risâletü’n-Nushiyye & Divan Geleneği',
    content: 'İlim ilim bilmektir, ilim kendin bilmektir; sen kendini bilmezsin, ya nice okumaktır.',
    literaryNote: 'Yunus Emre, bilginin yalnızca ezberlenen sözlerden ibaret olmadığını; insanın kendi kalbini, haddini ve sorumluluğunu tanımasıyla gerçek değerine ulaştığını en sade Türkçe ile ifade eder.',
    glossary: [
      { term: 'İlim', meaning: 'Bilgi, gerçeği doğru yöntemle kavrama ve öğrenme.' },
      { term: 'Nice', meaning: 'Nasıl, ne biçim, ne anlamı var.' }
    ],
    scenarioPrompt: 'Çok kitap okuyan ama arkadaşlarını dinlemeyen bir öğrencinin bu sözü duyduktan sonra bakış açısının değiştiği kısa bir sınıf sahnesi yaz.'
  },
  // 2 — Vecize (Kolay)
  {
    id: 'edb_5_02',
    grade: 5,
    orderInGrade: 2,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Tatlı Dilin Gücü',
    author: 'Türk Atasözü',
    era: 'Sözlü Türk Kültür Mirası',
    content: 'Tatlı dil yılanı deliğinden çıkarır; acı söz insanı dininden çıkarır.',
    literaryNote: 'Atasözlerimiz kısa ve ritmik yapısıyla bin yıllık iletişim tecrübesini aktarır. Yumuşak ve zarif üslubun en zor kapıları bile açabileceği güçlü bir benzetmeyle anlatılır.',
    glossary: [
      { term: 'Tatlı dil', meaning: 'Gönül okşayan, nazik, kırıcı olmayan konuşma biçimi.' },
      { term: 'Acı söz', meaning: 'İnsanı inciten, kırıcı ve sert ifade.' }
    ],
    scenarioPrompt: 'Bahçede oyun sırasında çıkan küçük bir anlaşmazlığın tatlı dil sayesinde dostluğa dönüştüğü kısa bir diyalog senaryosu kurgula.'
  },
  // 3 — Şiir (Kolay)
  {
    id: 'edb_5_03',
    grade: 5,
    orderInGrade: 3,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Gelin Tanış Olalım',
    author: 'Yunus Emre',
    era: '13. Yüzyıl • Tasavvuf Şiiri',
    sourceBook: 'Yunus Emre Divanı',
    content: `Ben gelmedim da'vi için,
Benim işim sevi için,
Dostun evi gönüllerdir,
Gönüller yapmaya geldim.

Gelin tanış olalım,
İşi kolay kılalım,
Sevelim sevilelim,
Dünya kimseye kalmaz.`,
    literaryNote: 'Yunus Emre’nin hece ölçüsüyle söylediği bu iki dörtlük, sevgi, merhamet ve gönül yapma idealini yalın ama zamansız bir musikiyle ortaokul öğrencisine sevdirir.',
    glossary: [
      { term: 'Da’vi', meaning: 'Kavga, çekişme, kuru iddia.' },
      { term: 'Sevi', meaning: 'Saf sevgi, muhabbet.' },
      { term: 'Gönül yapmak', meaning: 'Birinin kalbini hoş etmek, sevindirmek.' }
    ],
    scenarioPrompt: 'Okula yeni nakil gelen ve çekingen duran bir arkadaşını sınıfa kaynaştırırken bu dizelerden ilham alan bir öğrenci senaryosu yaz.'
  },
  // 4 — Şiir (Kolay)
  {
    id: 'edb_5_04',
    grade: 5,
    orderInGrade: 4,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Kara Toprak',
    author: 'Âşık Veysel Şatıroğlu',
    era: '20. Yüzyıl • Âşık Edebiyatı',
    sourceBook: 'Dostlar Beni Hatırlasın',
    content: `Dost dost diye nicesine sarıldım,
Benim sâdık yârim kara topraktır.
Beyhude dolandım boşa yoruldum,
Benim sâdık yârim kara topraktır.

Karnın yardım kazmayınan belinen,
Yüzün yırttım tırnağınan elinen,
Yine beni karşıladı gülünen,
Benim sâdık yârim kara topraktır.

Koyun verdi kuzu verdi süt verdi,
Yemek verdi ekmek verdi et verdi,
Kazma ile dövmeyince kıt verdi,
Benim sâdık yârim kara topraktır.`,
    literaryNote: 'Âşık Veysel, toprağı emek, cömertlik ve vefanın simgesi hâline getirir. Tekrarlanan nakarat dizesi şiire güçlü bir ahenk ve hafızada kalıcılık kazandırır.',
    glossary: [
      { term: 'Sâdık', meaning: 'Bağlılığı güçlü, güvenilir, vefalı.' },
      { term: 'Beyhude', meaning: 'Boşuna, faydasız yere.' },
      { term: 'Kıt', meaning: 'Az, yetersiz.' }
    ],
    scenarioPrompt: 'Okul bahçesine fidan diken iki öğrencinin emeğin ve toprağın değerini konuştuğu kısa bir senaryo yaz.'
  },
  // 5 — Kitap Alıntısı (Kolay)
  {
    id: 'edb_5_05',
    grade: 5,
    orderInGrade: 5,
    difficulty: 1,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Kaşağı — Pişmanlığın Sesi',
    author: 'Ömer Seyfettin',
    era: '20. Yüzyıl • Millî Edebiyat Hikâyeciliği',
    sourceBook: 'Kaşağı',
    content: `Ahırın avlusunda oynarken, babamın İstanbul’dan getirdiği sarı kaşağıyı gizlice alıp atların tımarına heves etmiştim. Küçük ellerimle kaşağıyı sürterken dişleri kırılıverince içimi derin bir korku sardı. Kırık parçayı yalağın içine saklayıp hiçbir şey olmamış gibi kenara çekildim.

Ertesi sabah babam kaşağının kırıldığını görünce hepimize tek tek sordu. O an doğruyu söylemek yerine kardeşimin adını verdim. Hasan’ın sessizce başını öne eğip bakışlarını yere indirişi, o gün bile kalbime ağır bir taş gibi oturmuştu.

İnsan bazen bir anlık korkuyla hakikatten kaçar ama yalanın bıraktığı sızı, yıllar geçse de vicdandan silinmez. Gerçek cesaret, hata yaptığında başını dik tutup doğruyu söyleyebilmektir.`,
    literaryNote: 'Ömer Seyfettin’in çocukluk hatırasına dayanan bu hikâye, dürüstlük ve vicdan muhasebesini abartısız, akıcı ve kalbe dokunan bir anlatımla işler.',
    glossary: [
      { term: 'Kaşağı', meaning: 'Atların tüylerini temizlemek için kullanılan dişli araç.' },
      { term: 'Tımar', meaning: 'Hayvanların bakımını ve temizliğini yapma.' },
      { term: 'Vicdan', meaning: 'İnsanın doğru ile yanlışı ayırt eden iç sesi.' }
    ],
    scenarioPrompt: 'Sınıfta bir eşyayı yanlışlıkla kıran öğrencinin başkasını suçlamak yerine dürüstlüğü seçtiği bir sahneyi diyalog hâlinde yaz.'
  },
  // 6 — Vecize (Kolay)
  {
    id: 'edb_5_06',
    grade: 5,
    orderInGrade: 6,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Elinle, Belinle, Dilinle',
    author: 'Hacı Bektaş-ı Velî',
    era: '13. Yüzyıl • Anadolu İrfan Geleneği',
    sourceBook: 'Makâlât Geleneği',
    content: 'Eline, beline, diline sahip ol; incinsen de incitme.',
    literaryNote: 'Anadolu irfanının temel ahlak ilkesi olan bu vecize, hem öz denetimi hem de zor anlarda bile zarafeti ve merhameti korumayı altı kelimelik güçlü bir ritimle özetler.',
    glossary: [
      { term: 'İrfan', meaning: 'Bilgiyi ahlak ve hikmetle birleştiren derin kavrayış.' },
      { term: 'İncitmek', meaning: 'Söz veya davranışla birinin kalbini kırmak.' }
    ],
    scenarioPrompt: 'Bir arkadaşının sert sözüne aynı sertlikle karşılık vermek yerine “incinsen de incitme” ilkesini uygulayan bir öğrencinin hikâyesini yaz.'
  },
  // 7 — Kitap Alıntısı (Gelişim — Dünya Edebiyatı)
  {
    id: 'edb_5_07',
    grade: 5,
    orderInGrade: 7,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'dunya',
    title: 'Küçük Prens ve Tilkinin Sırrı',
    author: 'Antoine de Saint-Exupéry',
    era: '20. Yüzyıl • Fransız Edebiyatı',
    sourceBook: 'Küçük Prens',
    content: `Küçük Prens, uçsuz bucaksız buğday tarlalarının kenarında küçük bir tilkiyle karşılaştı. Onunla oynamak istediğinde tilki henüz evcilleşmediğini söyledi. Evcilleştirmek, birbirine görünmez bağlar kurmak ve binlerce benzerin içinde bir tekini eşsiz kılmak demekti.

Günler boyu aynı saatte gelip sabırla bekleyen çocuk, dostluğun aceleye gelmediğini öğrendi. Zaman verdikçe tilki onun ayak seslerini bütün seslerden ayırmaya, buğdayların altın rengini onun saçlarına benzetmeye başladı.

Ayrılık vakti geldiğinde tilki en büyük sırrını fısıldadı: İnsan ancak yüreğiyle baktığı zaman doğruyu görebilir; gerçeğin özü göze görünmez ve insan, emek verdiği şeyden her zaman sorumludur.`,
    literaryNote: 'Dünya edebiyatının en sevilen metinlerinden olan bu bölüm, sadakat, sorumluluk ve kalp gözüyle bakmayı masalsı ama derin bir üslupla öğretir.',
    glossary: [
      { term: 'Evcilleştirmek', meaning: 'Sevgi, sabır ve emekle kalıcı bir gönül bağı kurmak.' },
      { term: 'Eşsiz', meaning: 'Benzeri bulunmayan, tek ve özel.' },
      { term: 'Öz', meaning: 'Bir şeyin asıl anlamı ve en değerli çekirdeği.' }
    ],
    scenarioPrompt: 'Bir evcil hayvana, bitkiye ya da yakın bir dosta emek vererek bağ kuran bir çocuğun günlüğünden kısa bir senaryo yaz.'
  },
  // 8 — Şiir (Gelişim)
  {
    id: 'edb_5_08',
    grade: 5,
    orderInGrade: 8,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'İncecikten Bir Kar Yağar',
    author: 'Karacaoğlan',
    era: '17. Yüzyıl • Halk Şiiri',
    sourceBook: 'Karacaoğlan Şiirleri',
    content: `İncecikten bir kar yağar,
Tozar Elif Elif diye.
Deli gönül abdal olmuş,
Gezer Elif Elif diye.

Elif’in uğru nakışlı,
Yavru balaban bakışlı,
Yayla çiçeği kokuşlu,
Kokar Elif Elif diye.

Karac’oğlan eğmelerin,
Gönül sevmez değmelerin,
İliklenmiş düğmelerin,
Çözer Elif Elif diye.`,
    literaryNote: 'Karacaoğlan, tabiat görüntülerini (kar, yayla çiçeği) berrak bir Türkçe ve canlı benzetmelerle işler. Türk halk şiirinin akıcılığını ve ses güzelliğini kavramak için eşsiz bir örnektir.',
    glossary: [
      { term: 'Tozmak', meaning: 'İnce karın rüzgârla savrulması.' },
      { term: 'Abdal', meaning: 'Gezgin, gönlü dünyalık kaygılardan uzak kimse.' },
      { term: 'Uğru', meaning: 'Önü, yolu, kıyafetinin ön yakası.' }
    ],
    scenarioPrompt: 'Kış sabahı pencereden yağan karı izlerken doğadaki sesleri ve renkleri şiirsel cümlelerle tasvir eden kısa bir sahne kurgula.'
  },
  // 9 — Retorik & Hitabe (Gelişim)
  {
    id: 'edb_5_09',
    grade: 5,
    orderInGrade: 9,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Şeyh Edebali’nin Oğula Nasihati',
    author: 'Şeyh Edebali',
    era: '13. Yüzyıl • Kuruluş Dönemi Hitabeti',
    sourceBook: 'Osman Gazi’ye Nasihat',
    content: `Ey oğul! Artık bey sensin; bundan sonra öfke bize, uysallık sana; güceniklik bize, gönül almak sana; suçlamak bize, katlanmak sana; acizlik ve yanılgı bize, hoş görmek sana düşer. Geçimsizlikler, çatışmalar ve ayrılıklar bize; adaletle birleştirmek sana yakışır.

Ey oğul! Sabretmesini bil; vaktinden önce çiçek açmaz. İnsanı yaşat ki devlet yaşasın. Güçlüsün, akıllısın, söz sahibisin; ama bunları nerede ve nasıl kullanacağını bilmezsen sabah rüzgârında savrulup gidersin. Öfken ve nefsin bir olup aklını yener; daima sabırlı, sebatlı ve iradene sahip olasın.`,
    literaryNote: 'Karşıt kavramların (“öfke bize, uysallık sana”) dengeli tekrarıyla kurulan bu klasik hitabe, liderliğin ve olgunluğun öfkeyi yenip adalet ve sabırla hareket etmek olduğunu öğretir.',
    glossary: [
      { term: 'Uysallık', meaning: 'Yumuşak huyluluk, uzlaşmacı olma.' },
      { term: 'Sebat', meaning: 'Doğru bildiği yolda kararlılıkla dayanma.' },
      { term: 'İrade', meaning: 'Kendi davranışlarını akılla yönetebilme gücü.' }
    ],
    scenarioPrompt: 'Sınıf başkanı seçilen bir öğrencinin, çıkan bir tartışmada öfkelenmek yerine sabır ve adaletle çözüm ürettiği bir konuşma senaryosu yaz.'
  },
  // 10 — Vecize (Gelişim — Dünya Edebiyatı)
  {
    id: 'edb_5_10',
    grade: 5,
    orderInGrade: 10,
    difficulty: 2,
    genre: 'vecize',
    tradition: 'dunya',
    title: 'Büyük İşlerin Başlangıcı',
    author: 'Lao Tzu',
    era: 'MÖ 6. Yüzyıl • Uzak Doğu Hikmet Geleneği',
    content: 'Bin millik bir yolculuk bile tek bir adımla başlar.',
    literaryNote: 'Zor görünen büyük hedefler karşısında ertelemeyi yenmenin tek yolu ilk küçük adımı atmaktır. Bu kısa ve güçlü benzetme her konuşma ve kompozisyonda etkili bir giriş cümlesi olur.',
    glossary: [
      { term: 'Mil', meaning: 'Uzun mesafeleri ölçmekte kullanılan ölçü birimi.' }
    ],
    scenarioPrompt: 'Kitap okuma veya yabancı dil öğrenme hedefinden gözü korkan bir arkadaşına bu sözle cesaret verdiğin bir diyalog yaz.'
  },
  // 11 — Şiir (Gelişim)
  {
    id: 'edb_5_11',
    grade: 5,
    orderInGrade: 11,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'İstiklâl Marşı (İlk İki Kıta)',
    author: 'Mehmet Âkif Ersoy',
    era: '1921 • Millî Mücadele Edebiyatı',
    sourceBook: 'Safahat Dışı Millî Marş',
    content: `Korkma, sönmez bu şafaklarda yüzen al sancak;
Sönmeden yurdumun üstünde tüten en son ocak.
O benim milletimin yıldızıdır, parlayacak;
O benimdir, o benim milletimindir ancak.

Çatma, kurban olayım, çehreni ey nazlı hilâl!
Kahraman ırkıma bir gül! Ne bu şiddet, bu celâl?
Sana olmaz dökülen kanlarımız sonra helâl...
Hakkıdır, Hakk'a tapan, milletimin istiklâl!`,
    literaryNote: '“Korkma” nidasıyla başlayan İstiklâl Marşı, umut, bağımsızlık ve vatan sevgisini hitabet gücü yüksek mısralarla kalbe işler. Bayrağa kişileştirme yoluyla seslenilmesi şiire büyük canlılık katar.',
    glossary: [
      { term: 'Şafak', meaning: 'Güneş doğmadan önce ufukta beliren kızıl aydınlık.' },
      { term: 'Çehre', meaning: 'Yüz, sima.' },
      { term: 'Celâl', meaning: 'Büyüklük, öfke ve heybet.' },
      { term: 'İstiklâl', meaning: 'Bağımsızlık, hürriyet.' }
    ],
    scenarioPrompt: '12 Mart İstiklâl Marşı’nın Kabulü töreninde kısa bir sunuş konuşması yapan öğrencinin bu iki kıtadan söz açtığı bir senaryo yaz.'
  },
  // 12 — Kitap Alıntısı (Gelişim)
  {
    id: 'edb_5_12',
    grade: 5,
    orderInGrade: 12,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Dede Korkut — Boğaç Han’ın Ad Alışı',
    author: 'Dede Korkut Hikâyeleri',
    era: '15. Yüzyıl Yazıya Geçiriliş • Türk Destan Geleneği',
    sourceBook: 'Kitâb-ı Dede Korkut',
    content: `Bayındır Han’ın büyük meydanında güçlü bir boğayı salıverdiklerinde bütün yiğitler kenara çekildi. Dirse Han’ın henüz adı konulmamış küçük oğlu ise meydanın ortasında durdu, korkuya kapılmadan aklını ve cesaretini birleştirdi.

Boğa üzerine atılınca çocuk alnına sağlam bir yumruk vurup dengesini şaşırttı; sonra kenara çekilerek boğanın kendi hızıyla yere kapaklanmasını sağladı. Oğuz beyleri bu cesaret ve zekâ karşısında hayranlıkla toplandılar.

Bunun üzerine bilge ozan Dedem Korkut kopuzunu çalıp boy boyladı, soy soyladı: “Bu oğlan boğayla güreşip onu yendi; adı Boğaç olsun, adını ben verdim, yaşını Allah versin!” diyerek ona şerefli bir ad bağışladı.`,
    literaryNote: 'Dede Korkut anlatıları Türkçenin en köklü hikâye dilini taşır. Kaba kuvvetten ziyade cesaretin akılla birleşmesi ve emeğe göre değer kazanma düşüncesi öne çıkar.',
    glossary: [
      { term: 'Kopuz', meaning: 'Eski Türk ozanlarının çaldığı telli çalgı.' },
      { term: 'Boy boylamak', meaning: 'Destan ve hikâye anlatmak.' },
      { term: 'Ozan', meaning: 'Saz çalıp hikâye ve şiir söyleyen bilge sanatçı.' }
    ],
    scenarioPrompt: 'Bir zorluk karşısında paniklemek yerine zekice bir plan kuran bir öğrencinin arkadaşlarından takdir gördüğü kısa bir hikâye senaryosu yaz.'
  },
  // 13 — Retorik & Hitabe (Gelişim)
  {
    id: 'edb_5_13',
    grade: 5,
    orderInGrade: 13,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Yusuf Has Hâcib’den Dilin Muhafazası',
    author: 'Yusuf Has Hâcib',
    era: '11. Yüzyıl • Karahanlı Dönemi',
    sourceBook: 'Kutadgu Bilig',
    content: `Ey bilgi yolcusu! İnsanı yücelten de düşüren de iki küçük organdır: biri kalp, biri dildir. Söz ağızdan çıkmadan önce senin esirindir; fakat bir kez söylendi mi artık sen onun esiri olursun. Bu yüzden bilge kişi çok dinler, az konuşur ve her kelimesini tartarak söyler.

Söz, yerini bulursa gönüllere şifa olur, karanlık zihinlere ışık yakar; ölçüsüz söylenen söz ise kırılan bir testi gibi bir daha eski hâline dönmez. Düşünerek konuşan insan hem dost kazanır hem de toplum içinde itibarını daima korur.`,
    literaryNote: 'Türk-İslam edebiyatının ilk büyük siyasetname ve hikmet eseri olan Kutadgu Bilig, doğru konuşma adabını ikna edici ve berrak bir hitabet üslubuyla sunar.',
    glossary: [
      { term: 'Muhafaza', meaning: 'Koruma, saklama.' },
      { term: 'İtibar', meaning: 'Saygınlık, güven duyulma.' },
      { term: 'Hikmet', meaning: 'Derin bilgiye ve tecrübeye dayalı bilgelik.' }
    ],
    scenarioPrompt: 'Bir arkadaşının sırrını ya da kırıcı bir dedikoduyu paylaşmak üzereyken bu hitabeyi hatırlayıp susmayı seçen bir öğrencinin sahnesini yaz.'
  },
  // 14 — Vecize (Derinlik)
  {
    id: 'edb_5_14',
    grade: 5,
    orderInGrade: 14,
    difficulty: 3,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Okumak ve Aydınlanmak',
    author: 'Mevlânâ Celâleddîn-i Rûmî',
    era: '13. Yüzyıl • Mesnevî Geleneği',
    content: 'Dünle beraber gitti cancağızım, ne kadar söz varsa düne ait; şimdi yeni şeyler söylemek lazım.',
    literaryNote: 'Mevlânâ’nın bu meşhur sözü, geçmişin hatalarına takılıp kalmadan her gün yenilenmeyi, öğrenmeyi ve umutla üretmeyi çağrıştıran güçlü bir hitap taşır.',
    glossary: [
      { term: 'Ait', meaning: 'Bir şeye veya zamana bağlı olan.' }
    ],
    scenarioPrompt: 'Kötü geçen bir sınavın ardından moralini kaybetmek yerine yeni bir çalışma planı kuran öğrencinin kendine verdiği sözü senaryolaştır.'
  },
  // 15 — Şiir (Derinlik — Dünya Edebiyatı)
  {
    id: 'edb_5_15',
    grade: 5,
    orderInGrade: 15,
    difficulty: 3,
    genre: 'siir',
    tradition: 'dunya',
    title: 'Umut Tüylü Bir Şeydir',
    author: 'Emily Dickinson',
    era: '19. Yüzyıl • Amerikan Şiiri',
    sourceBook: 'Seçme Şiirler (Türkçe Uyarlama)',
    content: `Umut, tüylü bir kuştur
Ki tüner insanın ruhuna,
Sözsüz ezgiler söyler
Ve hiç susmaz sonsuza.

En tatlı sesi duyulur
Fırtınanın tam ortasında;
Çok sert olmalı o kasırga ki
Ürkütsün bunca kalbi ısıtan kuşu.`,
    literaryNote: 'Emily Dickinson, soyut bir duygu olan umudu fırtınada bile susmayan küçük bir kuşa benzetir. Somutlaştırma sanatının nasıl güçlü imgeler oluşturduğunu gösterir.',
    glossary: [
      { term: 'Tünemek', meaning: 'Kuşun bir dala konup yerleşmesi.' },
      { term: 'Ezgi', meaning: 'Kulağa hoş gelen müzikli ses dizisi.' },
      { term: 'İmge', meaning: 'Zihinde canlanan özgün şiirsel görüntü.' }
    ],
    scenarioPrompt: 'Zorlu bir proje veya yarışma öncesinde takım arkadaşlarına umut veren bir öğrencinin konuşmasını bu imgeyle süsleyerek yaz.'
  },
  // 16 — Kitap Alıntısı (Derinlik — Dünya Edebiyatı)
  {
    id: 'edb_5_16',
    grade: 5,
    orderInGrade: 16,
    difficulty: 3,
    genre: 'kitap_alintisi',
    tradition: 'dunya',
    title: 'Seksen Günde Devriâlem — Sabır ve Dakiklik',
    author: 'Jules Verne',
    era: '19. Yüzyıl • Fransız Macera Edebiyatı',
    sourceBook: 'Seksen Günde Devriâlem',
    content: `Phileas Fogg, kimsenin mümkün görmediği bir yolculuğu tam seksen günde tamamlayabileceğini söylediğinde salondaki herkes gülümsemişti. O ise ne sesini yükseltti ne de aceleci davrandı; yalnızca saatine baktı, haritasını katladı ve yola koyuldu.

Yol boyunca fırtınalar gemileri geciktirdi, demir yolları yarım kaldı ve beklenmedik engeller peş peşe çıktı. Fakat Fogg hiçbir engel karşısında şikâyet ederek vakit kaybetmedi; her zorluğu soğukkanlı bir planla aşmanın yolunu aradı.

Yolculuğun sonunda kazanılan şey sadece bir iddia değil, düzenli çalışmanın, soğukkanlılığın ve verilen söze sadakatin insanı dünyanın öbür ucuna bile ulaştırabileceğinin canlı kanıtıydı.`,
    literaryNote: 'Jules Verne’in klasik macera romanından derlenen bu bölüm, merak duygusunu disiplin, zaman yönetimi ve soğukkanlı problem çözme becerisiyle buluşturur.',
    glossary: [
      { term: 'Devriâlem', meaning: 'Dünyanın çevresini dolaşma yolculuğu.' },
      { term: 'Soğukkanlı', meaning: 'Zor anlarda paniğe kapılmadan sakin kalabilen.' },
      { term: 'Sadakat', meaning: 'Verilen söze veya dosta bağlı kalma.' }
    ],
    scenarioPrompt: 'Okul bilim şenliği için hazırlanan deneyin son gün aksaması üzerine paniklemeden çözüm üreten iki öğrencinin sahnesini yaz.'
  },
  // 17 — Retorik & Hitabe (Derinlik)
  {
    id: 'edb_5_17',
    grade: 5,
    orderInGrade: 17,
    difficulty: 3,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Bilge Kağan’dan Birlik Çağrısı',
    author: 'Bilge Kağan (Yollug Tigin)',
    era: '8. Yüzyıl • Orhun Yazıtları',
    sourceBook: 'Bilge Kağan Kitabesi',
    content: `Ey Türk Oğuz beyleri ve milleti, işitin! Üstte mavi gök çökmedikçe, altta yağız yer delinmedikçe senin ilini ve töreni kim bozabilir? Titre ve kendine dön! Milletin adı sanı yok olmasın diye gece uyumadım, gündüz oturmadım.

Az milleti çok kıldım, aç milleti tok kıldım, çıplak milleti giyimli kıldım. Birlik içinde olduğunuz ve birbirinize güvendiğiniz sürece aşamayacağınız hiçbir engel yoktur; sözümü taşa kazıdım ki gelecek nesiller okuyup ibret alsın.`,
    literaryNote: 'Türkçenin taş üzerine yazılmış ilk büyük hitabesi olan Orhun Yazıtları, kısa ve vurucu cümlelerle sorumluluk, birlik ve tarih bilincini aktarır.',
    glossary: [
      { term: 'Töre', meaning: 'Toplumun adalet ve düzenini sağlayan köklü kurallar bütünü.' },
      { term: 'Yağız', meaning: 'Koyu esmer, bereketli toprak rengi.' },
      { term: 'İbret', meaning: 'Geçmişten alınan yol gösterici ders.' }
    ],
    scenarioPrompt: 'Okul takımının veya sınıf ekibinin ayrılık yaşadığı bir günde birlik çağrısı yapan kısa bir hitabe sahnesi yaz.'
  },
  // 18 — Şiir (Derinlik)
  {
    id: 'edb_5_18',
    grade: 5,
    orderInGrade: 18,
    difficulty: 3,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Yürekdede ile Padişah’tan — İyiliğin Bereketi',
    author: 'Cahit Zarifoğlu',
    era: '20. Yüzyıl • Çağdaş Türk Edebiyatı',
    sourceBook: 'Çocuk Edebiyatı & Şiir Geleneği',
    content: `Bir elin verdiğini görmesin öteki el,
İyilik gül gibi açar sessiz bahçelerde.
Paylaştıkça çoğalır ekmek de muhabbet de,
Gönül zenginliği sığmaz hiçbir hazineye.

Kuşlar bile şükreder sabahın seherinde,
Bir damla su beklerken kuru yaprak üstünde.
Merhametle bakan göz görür saklı cevheri,
İnsan insanı tutar en zorlu günlerinde.`,
    literaryNote: 'Cahit Zarifoğlu’nun çocuklara ve gençlere seslenen dupduru üslubu, paylaşmanın, gizli iyiliğin ve merhametin kalbi nasıl zenginleştirdiğini zarif imgelerle anlatır.',
    glossary: [
      { term: 'Seher', meaning: 'Tan yerinin ağarmaya başladığı erken sabah vakti.' },
      { term: 'Cevher', meaning: 'Öz, kıymetli maden, saklı güzellik.' },
      { term: 'Muhabbet', meaning: 'İçten sevgi ve gönül dostluğu.' }
    ],
    scenarioPrompt: 'İhtiyacı olan bir sınıf arkadaşına kimseyi incitmeden destek olan öğrencilerin sessiz iyilik hikâyesini senaryolaştır.'
  }
];
