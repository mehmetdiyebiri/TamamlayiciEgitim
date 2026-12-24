import { EdebiyatWork } from '../../types/edebiyat';

// 6. SINIF ANTOLOJİSİ — 18 Eser (Kolaydan Zora: 6 Şiir, 4 Kitap Alıntısı, 3 Retorik & Hitabe, 5 Vecize & Atasözü)
// 14 Türk & İslam Edebiyatı + 4 Dünya Edebiyatı
export const GRADE_6_WORKS: EdebiyatWork[] = [
  // 1 — Vecize
  {
    id: 'edb_6_01',
    grade: 6,
    orderInGrade: 1,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Sanat ve İltifat',
    author: 'İbn Sînâ',
    era: '11. Yüzyıl • İslam Bilim ve Düşünce Geleneği',
    content: 'Bilim ve sanat takdir edilmediği yerden göç eder.',
    literaryNote: 'İbn Sînâ, üretkenliğin ve başarının yalnızca yetenekle değil; emeğe duyulan saygı ve takdir iklimiyle büyüdüğünü tek bir berrak cümlede özetler.',
    glossary: [
      { term: 'Takdir', meaning: 'Bir emeğin değerini bilme, beğenip destekleme.' },
      { term: 'Göç etmek', meaning: 'Bir yerden ayrılıp başka bir yere taşınmak.' }
    ],
    scenarioPrompt: 'Resim veya yazarlık yeteneğini paylaşmaya çekinen bir öğrencinin, arkadaşlarının içten takdiriyle nasıl cesaret bulduğunu anlatan bir senaryo yaz.'
  },
  // 2 — Vecize
  {
    id: 'edb_6_02',
    grade: 6,
    orderInGrade: 2,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Edep Tacı',
    author: 'Mevlânâ Celâleddîn-i Rûmî',
    era: '13. Yüzyıl • Mesnevî',
    content: 'Aklım kalbime sordu: İman nedir? Kalbim aklımın kulağına eğilerek fısıldadı: İman edeptir.',
    literaryNote: 'Soru-cevap tekniğiyle kurulan bu hikmetli söz, inancın ve olgunluğun dışa yansıyan en güzel ölçüsünün nezaket, saygı ve edep olduğunu vurgular.',
    glossary: [
      { term: 'Edep', meaning: 'İnce davranış, saygı, ölçü ve ahlak güzelliği.' }
    ],
    scenarioPrompt: 'Toplu taşıma veya okul koridorunda küçük bir nezaket davranışının ortamı nasıl güzelleştirdiğini bu vecizeyle bağlayarak senaryolaştır.'
  },
  // 3 — Şiir
  {
    id: 'edb_6_03',
    grade: 6,
    orderInGrade: 3,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Anadolu’yu Dinlerken — Memleket İsterim',
    author: 'Cahit Sıtkı Tarancı',
    era: '20. Yüzyıl • Cumhuriyet Dönemi Şiiri',
    sourceBook: 'Otuz Beş Yaş',
    content: `Memleket isterim
Gök mavi, dal yeşil, tarla sarı olsun;
Kuşların çiçeklerin diyarı olsun.

Memleket isterim
Ne başta dert, ne gönülde hasret olsun;
Kardeş kavgasına bir nihayet olsun.

Memleket isterim
Yaşamak, sevmek gibi gönülden olsun;
Olursa bir şikâyet ölümden olsun.`,
    literaryNote: '“Memleket isterim” tekrarıyla kurulan bu şiir, huzur, kardeşlik ve tabiat sevgisi dolu bir ülke hayalini berrak renkler ve sıcak bir ritimle resmeder.',
    glossary: [
      { term: 'Diyar', meaning: 'Ülke, memleket, yurt.' },
      { term: 'Nihayet', meaning: 'Son, bitim.' },
      { term: 'Hasret', meaning: 'Özlem.' }
    ],
    scenarioPrompt: '“Benim hayalimdeki okul ve mahalle” konulu bir sınıf sohbetinde öğrencilerin bu şiirden esinlenerek ortak hayallerini anlattığı bir sahne yaz.'
  },
  // 4 — Şiir
  {
    id: 'edb_6_04',
    grade: 6,
    orderInGrade: 4,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Söz Ola Kese Savaşı',
    author: 'Yunus Emre',
    era: '13. Yüzyıl • Anadolu Türk Şiiri',
    sourceBook: 'Yunus Emre Divanı',
    content: `Keleci bilen kişinin
Yüzünü ağ ede bir söz;
Sözü pişirip diyenin
İşini sağ ede bir söz.

Söz ola kese savaşı,
Söz ola kestire başı,
Söz ola ağulu aşı
Bal ile yağ ede bir söz.`,
    literaryNote: 'Yunus Emre, “sözü pişirmek” deyimiyle konuşmadan önce düşünmenin önemini eşsiz bir canlılıkla anlatır. Bir tek doğru sözün kavgayı bitirecek kadar kudretli olduğunu gösterir.',
    glossary: [
      { term: 'Keleci', meaning: 'Güzel, ölçülü ve hikmetli söz.' },
      { term: 'Ağulu aş', meaning: 'Zehirli, acı yemek.' },
      { term: 'Yüzünü ağ etmek', meaning: 'Onurlandırmak, mahcup etmemek.' }
    ],
    scenarioPrompt: 'İki arkadaş arasındaki küslüğü bilgece bir cümleyle çözen öğrencinin hikâyesini kısa bir senaryo olarak yaz.'
  },
  // 5 — Kitap Alıntısı
  {
    id: 'edb_6_05',
    grade: 6,
    orderInGrade: 5,
    difficulty: 1,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Gülistan’dan — Kıymetli Kelime ve Suskunluk',
    author: 'Sâdî-i Şîrâzî',
    era: '13. Yüzyıl • İslam Klasiği',
    sourceBook: 'Gülistan',
    content: `Bir mecliste iki bilge oturuyordu; biri durmadan bildiklerini sıralıyor, diğeri ise sükûnetle dinleyip yalnızca sorulduğunda kısa ve öz cevaplar veriyordu. Dinleyenler bir süre sonra çok konuşanın sözlerinden yoruldular, fakat az konuşanın her cümlesini dikkatle bekler oldular.

Sâdî der ki: Bir sözü söylemeden önce üç kapıdan geçirmelisin; doğru mudur, faydalı mıdır ve zamanı gelmiş midir? Eğer bu üçünden biri eksikse susmak, altından daha kıymetli bir hazinedir.

Çünkü insanın değeri çıkardığı sesin çokluğuyla değil, bıraktığı izin güzelliğiyle ölçülür. Boş başak başını dik tutar, ama içi dolu başak olgunlukla boynunu eğer.`,
    literaryNote: 'Sâdî-i Şîrâzî’nin asırlardır okutulan Gülistan’ı, kısa hikâyeler ve tabiat benzetmeleriyle (dolu başak) hem konuşma adabını hem tevazuyu öğretir.',
    glossary: [
      { term: 'Meclis', meaning: 'İnsanların sohbet veya danışma için toplandığı ortam.' },
      { term: 'Sükûnet', meaning: 'Dinginlik, sessiz ve ölçülü duruş.' },
      { term: 'Tevazu', meaning: 'Alçakgönüllülük.' }
    ],
    scenarioPrompt: 'Sınıf tartışmasında herkes aynı anda konuşurken üç kapı kuralını (“doğru, faydalı, zamanında”) hatırlatan bir öğrencinin sahnesini yaz.'
  },
  // 6 — Vecize
  {
    id: 'edb_6_06',
    grade: 6,
    orderInGrade: 6,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Ağaç Yaşken Eğilir ve Emek',
    author: 'Kaşgarlı Mahmud',
    era: '11. Yüzyıl • Dîvânu Lugâti’t-Türk',
    sourceBook: 'Dîvânu Lugâti’t-Türk (Savlar)',
    content: 'Emek ekilmeden aş pişmez; demir ıslanmadan bükülmez.',
    literaryNote: 'Türkçenin ilk sözlüğü Dîvânu Lugâti’t-Türk’te yer alan savlar, çalışkanlığın ve sabrın somut hayat tecrübesiyle nasıl anlatıldığını gösterir.',
    glossary: [
      { term: 'Sav', meaning: 'Eski Türkçede atasözü.' },
      { term: 'Aş', meaning: 'Yemek, nimet.' }
    ],
    scenarioPrompt: 'Bir beceriyi (enstrüman, spor veya güzel yazı) ilk denemede yapamayıp vazgeçmek isteyen birine bu sav ile destek olan bir konuşma yaz.'
  },
  // 7 — Kitap Alıntısı (Dünya Edebiyatı)
  {
    id: 'edb_6_07',
    grade: 6,
    orderInGrade: 7,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'dunya',
    title: 'Beyaz Gemi — Çocuğun Dürbünü ve Hayalleri',
    author: 'Cengiz Aytmatov',
    era: '20. Yüzyıl • Türk Dünyası & Dünya Edebiyatı',
    sourceBook: 'Beyaz Gemi',
    content: `Dağların eteğindeki küçük ormanda yaşayan çocuğun en kıymetli iki dostu vardı: okul çantası ve dedesinin aldığı dürbün. Her gün yüksek tepeye çıkıp Issık Göl’ün uzak sularına bakar, ufukta belirecek beyaz gemiyi beklerdi.

Dedesi Mümin ona Maral Ana’nın masalını anlatırken doğadaki her ağacın, her geyiğin ve her pınarın bir hatırası olduğunu söylerdi. İnsan tabiatı koruduğu sürece vicdanı da temiz kalırdı.

Çocuk, dürbününden sadece uzakları değil; iyiliğin kötülüğe galip geldiği tertemiz bir dünyayı görmek isterdi. Onun hayalleri, en ıssız vadide bile umudun sönmeyen bir kandil gibi yanabileceğini hatırlatırdı.`,
    literaryNote: 'Cengiz Aytmatov’un lirik dili, çocuk kalbinin saflığını, doğaya saygıyı ve dede-torun bağının kültür aktarımındaki rolünü derinden hissettirir.',
    glossary: [
      { term: 'Ufuk', meaning: 'Gök ile yerin birleşmiş gibi göründüğü uzak çizgi.' },
      { term: 'Kandil', meaning: 'Işık veren geleneksel lamba; mecazen umut ışığı.' },
      { term: 'Lirik', meaning: 'İçten duyguları coşkulu ve etkileyici biçimde anlatan.' }
    ],
    scenarioPrompt: 'Büyükannesinden veya dedesinden dinlediği eski bir hatırayı okul gazetesine yazan bir öğrencinin sahnesini kurgula.'
  },
  // 8 — Şiir
  {
    id: 'edb_6_08',
    grade: 6,
    orderInGrade: 8,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Bayrak',
    author: 'Arif Nihat Asya',
    era: '20. Yüzyıl • Millî Duyuş Şiiri',
    sourceBook: 'Bir Bayrak Rüzgâr Bekliyor',
    content: `Ey mavi göklerin beyaz ve kızıl süsü,
Kız kardeşimin gelinliği, şehidimin son örtüsü,
Işık ışık, dalga dalga bayrağım!
Senin destanını okudum, senin destanını yazacağım.

Sana benim gözümle bakmayanın
Mezarını kazacağım.
Seni selâmlamadan uçan kuşun
Yuvasını bozacağım.

Tarihim, şerefim, şiirim, her şeyim:
Yeryüzünde yer beğen!
Nereye dikilmek istersen,
Söyle, seni oraya dikeyim!`,
    literaryNote: 'Arif Nihat Asya, güçlü seslenişler (nida) ve canlı benzetmelerle vatan sevgisini hitabet düzeyinde bir coşkuya taşır; sesli okuma ve hitabet çalışmaları için idealdir.',
    glossary: [
      { term: 'Destan', meaning: 'Milletlerin kahramanlıklarını anlatan büyük eser.' },
      { term: 'Nida', meaning: 'Şiirde veya konuşmada seslenme sanatı.' }
    ],
    scenarioPrompt: 'Cumhuriyet Bayramı veya 23 Nisan kutlaması için hazırlanan bir öğrencinin bu şiiri coşkuyla çalışıp sahnede sunmasını senaryolaştır.'
  },
  // 9 — Retorik & Hitabe
  {
    id: 'edb_6_09',
    grade: 6,
    orderInGrade: 9,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Hoca Ahmed Yesevî’den Gönül Hikmeti',
    author: 'Hoca Ahmed Yesevî',
    era: '12. Yüzyıl • Türk-İslam Tasavvuf Geleneği',
    sourceBook: 'Dîvân-ı Hikmet',
    content: `Ey dostlar! Nerede gönlü kırık bir garip görürseniz ona merhem olun; zira kırık bir kalbi onarmak, yüce bir makama ulaşmanın en kestirme yoludur. Kendini beğenmişlik insanı taşlaştırır; alçakgönüllülük ise toprağa yağan bahar yağmuru gibi insanı yeşertir.

İlim öğrenin, öğrendiğinizle amel edin ve kimsenin kusurunu araştırmayın. Kendi ayıbını gören kişi başkasına kibirle bakmaya vakit bulamaz; asıl erdem, elinden geldiğince insanlara fayda dokundurup temiz bir isim bırakmaktır.`,
    literaryNote: 'Ahmed Yesevî’nin hikmetleri, Anadolu ve Türkistan’ın ortak ahlak dilini kurmuştur. Kısa öğüt cümleleri ve doğal benzetmeleriyle ikna edici bir konuşma örneğidir.',
    glossary: [
      { term: 'Merhem', meaning: 'Yarayı iyileştiren ilaç; mecazen teselli ve şifa.' },
      { term: 'Amel etmek', meaning: 'Bildiğini davranışa ve hayata geçirmek.' },
      { term: 'Kibir', meaning: 'Kendini başkalarından üstün görme.' }
    ],
    scenarioPrompt: 'Okulda kırıcı bir şakaya maruz kalan arkadaşının gönlünü alan bir öğrencinin bu hikmeti hatırladığı bir sahne yaz.'
  },
  // 10 — Vecize (Dünya Edebiyatı)
  {
    id: 'edb_6_10',
    grade: 6,
    orderInGrade: 10,
    difficulty: 2,
    genre: 'vecize',
    tradition: 'dunya',
    title: 'İyi Bir Kitap, İyi Bir Dost',
    author: 'René Descartes',
    era: '17. Yüzyıl • Avrupa Düşünce Tarihi',
    content: 'İyi kitaplar okumak, geçmiş yüzyılların en seçkin insanlarıyla sohbet etmek gibidir.',
    literaryNote: 'Okuma eylemini cansız satırlara bakmak değil, tarihin en parlak zihinleriyle canlı bir sohbete katılmak olarak tanımlayan bu söz, okuma kültürü için unutulmaz bir benzetmedir.',
    glossary: [
      { term: 'Seçkin', meaning: 'Nitelikleriyle benzerleri arasında üstün ve değerli olan.' }
    ],
    scenarioPrompt: 'Okul kütüphanesinde ilk kez bir klasik roman seçen öğrencinin yazarla hayalî bir sohbete daldığı kısa bir senaryo yaz.'
  },
  // 11 — Şiir
  {
    id: 'edb_6_11',
    grade: 6,
    orderInGrade: 11,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Çocuk ve Allah’tan — Şükür ve Hayret',
    author: 'Fazıl Hüsnü Dağlarca',
    era: '20. Yüzyıl • Modern Türk Şiiri',
    sourceBook: 'Çocuk ve Allah',
    content: `Kuşlar uçar göğün sonsuz genişliğinde,
Her kanat çırpışı bir sessiz dua gibi.
Küçük bir tohumda saklanır koca çınar,
Hayretle bakar insan yaradılış sırrına.

Gece yıldızları serer lacivert perdeye,
Sabah güneş doğar umutla her pencereye.
İnsana düşen şey görmek ve düşünmektir,
Kâinat okunacak en büyük kitaptır diye.`,
    literaryNote: 'Dağlarca’nın çocuk duyarlılığıyla evrene bakan bu mısraları, gözlem, hayret ve tefekkür duygusunu sade ama etkileyici imgelerle birleştirir.',
    glossary: [
      { term: 'Kâinat', meaning: 'Evren, yaratılmış bütün varlıklar âlemi.' },
      { term: 'Tefekkür', meaning: 'Derinlemesine düşünme, varlığın anlamını kavrama.' },
      { term: 'Hayret', meaning: 'Büyük bir güzellik veya düzen karşısında duyulan şaşkınlık.' }
    ],
    scenarioPrompt: 'Fen bilimleri gezisinde gökyüzünü veya bir yaprağın damarlarını inceleyen öğrencilerin bu dizelerden ilhamla konuştukları bir sahne yaz.'
  },
  // 12 — Kitap Alıntısı
  {
    id: 'edb_6_12',
    grade: 6,
    orderInGrade: 12,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Kelîle ve Dimne — Akıl ve İstişare',
    author: 'Beydebâ (İbnü’l-Mukaffa Geleneği)',
    era: '8. Yüzyıl • İslam & Doğu Klasiği',
    sourceBook: 'Kelîle ve Dimne',
    content: `Bir gölde üç balık yaşarmış: biri çok tedbirli, biri akıllı, üçüncüsü ise işleri hep yarına bırakan ihmalkâr biriymiş. Bir gün iki balıkçının ertesi sabah ağ atacağını duyan tedbirli balık, tehlike kapıya dayanmadan başka bir ırmağa geçip kendini kurtarmış.

Ertesi gün balıkçılar gölün çıkışını kapatınca akıllı balık telaşa kapılmamış; suyun yüzünde hareketsiz durarak kendini yakalanmış gibi göstermiş ve balıkçının bir anlık dikkatsizliğinden faydalanıp suya süzülerek kurtulmuş.

İhmalkâr balık ise son ana kadar bir çare düşünmediği için ağa takılıp kalmış. Hikâye bize şunu öğretir: Asıl bilgelik tehlike gelmeden tedbir almak, zorluk anında ise soğukkanlılıkla danışıp çözüm aramaktır.`,
    literaryNote: 'İslam medeniyetinde yüzyıllarca eğitim kitabı olarak okutulan Kelîle ve Dimne, fabl geleneğiyle öngörü, tedbir ve akıllı karar almayı öğretir.',
    glossary: [
      { term: 'Tedbir', meaning: 'Olası bir soruna karşı önceden alınan önlem.' },
      { term: 'İhmalkâr', meaning: 'Gereken özeni göstermeyen, işini erteleyen.' },
      { term: 'İstişare', meaning: 'Doğru karar için bilen kimselere danışma.' }
    ],
    scenarioPrompt: 'Sınav haftasına planlı hazırlanan, son gün zekice toparlayan ve işi tamamen erteleyen üç öğrencinin hikâyesini kısa bir diyalogla kurgula.'
  },
  // 13 — Retorik & Hitabe (Dünya Edebiyatı)
  {
    id: 'edb_6_13',
    grade: 6,
    orderInGrade: 13,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'dunya',
    title: 'Aristoteles’ten Dostluk ve Erdem Üzerine',
    author: 'Aristoteles',
    era: 'MÖ 4. Yüzyıl • Antik Klasik Retorik',
    sourceBook: 'Nikomakhos’a Etik (Seçki)',
    content: `Kimse, bütün diğer nimetlere sahip olsa bile dostsuz yaşamayı seçmez. Gerçek dostluk yalnızca çıkar veya geçici eğlence üzerine kurulan birliktelik değildir; en kalıcı dostluk, iyilikte ve erdemde birbirine ayna olan insanların kurduğu bağdır.

İyi bir dost, senin iyiliğini kendi çıkarı için değil, sırf senin iyiliğin için ister. Erdem de tek bir güzel davranışla kazanılmaz; doğruyu ve güzeli sürekli tekrarlayarak alışkanlık hâline getirdiğimizde karakterimiz olur.`,
    literaryNote: 'Klasik retoriğin kurucusu Aristoteles, gerçek dostluğu menfaat dostluğundan net bir akıl yürütmeyle ayırır ve karakterin alışkanlıklarla inşa edildiğini vurgular.',
    glossary: [
      { term: 'Erdem', meaning: 'Ahlaki iyilik, doğruluk, cesaret ve adalet gibi üstün nitelikler.' },
      { term: 'Menfaat', meaning: 'Kişisel çıkar, fayda.' }
    ],
    scenarioPrompt: 'Sadece başarılı olduğunda değil, zor bir gününde de yanında duran gerçek bir dostla kurulan kısa bir okul diyaloğu yaz.'
  },
  // 14 — Vecize
  {
    id: 'edb_6_14',
    grade: 6,
    orderInGrade: 14,
    difficulty: 3,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Kalem ve Kılıç',
    author: 'Yavuz Sultan Selim Geleneği & İbn Kemâl Hatırası',
    era: '16. Yüzyıl • Klasik Osmanlı İlim Geleneği',
    content: 'Âlimlerin atının ayağından sıçrayan çamur bizim için şeref ve süstür.',
    literaryNote: 'Osmanlı medeniyetinde ilme ve öğretmene duyulan derin hürmeti gösteren bu tarihî söz, güçlü bir liderliğin bilgiye boyun eğen tevazu ile yüceldiğini anlatır.',
    glossary: [
      { term: 'Âlim', meaning: 'Derin bilgi sahibi, bilgin.' },
      { term: 'Hürmet', meaning: 'İçten gelen derin saygı.' }
    ],
    scenarioPrompt: 'Öğretmenler Günü konuşmasında ilme ve öğretmene saygının tarihteki yerini anlatan kısa bir öğrenci konuşması yaz.'
  },
  // 15 — Şiir (Dünya Edebiyatı)
  {
    id: 'edb_6_15',
    grade: 6,
    orderInGrade: 15,
    difficulty: 3,
    genre: 'siir',
    tradition: 'dunya',
    title: 'Gidilmeyen Yol',
    author: 'Robert Frost',
    era: '20. Yüzyıl • Amerikan Şiiri',
    sourceBook: 'Seçme Şiirler (Türkçe Uyarlama)',
    content: `Sarı bir ormanda ikiye ayrıldı yol,
Üzgündüm ikisinden birden gidemediğime;
Tek bir yolcu olarak durdum uzun süre,
Baktım birinin kıvrıldığı yere dek çalılıkta.

Sonra ötekini seçtim, en az ilki kadar güzel,
Belki daha haklı bir nedeni vardı üstelik;
Çünkü çimenlikti ve yürünmek istiyordu,
Oysa geçenler ikisini de neredeyse eşitlemişti.

Çağlar sonra bunu bir iç çekişle anlatacağım:
Bir ormanda ikiye ayrıldı yol, ve ben—
Daha az yürünmüş olanı seçtim,
Bütün farkı yaratan da bu oldu.`,
    literaryNote: 'Robert Frost, hayatın dönüm noktalarındaki tercihleri ormandaki yol ayrımı metaforuyla anlatır. Özgün kararlar almanın ve kendi yolunu çizmenin değerini düşündürür.',
    glossary: [
      { term: 'Metafor', meaning: 'Bir kavramı başka bir varlığa benzeterek güçlü biçimde anlatma.' },
      { term: 'Tercih', meaning: 'Seçenekler arasından bilinçli olarak birini seçme.' }
    ],
    scenarioPrompt: 'Herkesin kolaya kaçtığı bir ödevde kendi özgün fikrini denemeye karar veren bir öğrencinin iç konuşmasını senaryolaştır.'
  },
  // 16 — Kitap Alıntısı
  {
    id: 'edb_6_16',
    grade: 6,
    orderInGrade: 16,
    difficulty: 3,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Çalıkuşu — Anadolu’da Öğretmenlik Azmi',
    author: 'Reşat Nuri Güntekin',
    era: '1922 • Cumhuriyet Öncesi Roman',
    sourceBook: 'Çalıkuşu',
    content: `Zeyniler köyüne vardığımda kerpiç duvarlı küçük okul binası soğuk ve ıssız görünüyordu. İlk akşam lambanın titrek ışığında defterimi açarken gözlerim doldu; fakat ertesi sabah kara önlükleriyle kapıda beliren çocukların meraklı bakışları bütün yorgunluğumu sildi.

Sınıfın camlarını temizledik, sıraları düzenledik ve kırık tahtanın başına geçip ilk harfleri birlikte yazdık. Bir çocuğun gözünde ilk kez bir kelimeyi kendi başına okuduğu an parlayan o ışık, dünyanın en büyük şehirlerindeki süslü salonlardan daha parlaktı.

Anladım ki insan bulunduğu yeri güzelleştirmeye niyet ederse en uzak köy bile bir ilim bahçesine dönüşebilir. Şikâyet etmek yerine bir mum yakmak, karanlığa verilebilecek en asil cevaptır.`,
    literaryNote: 'Reşat Nuri’nin sıcak ve samimi günlük dili, fedakârlığı, öğretmenlik idealini ve zor şartlarda üretken kalabilme iradesini öğrencilere sevdirir.',
    glossary: [
      { term: 'Kerpiç', meaning: 'Saman ve çamurun kurutulmasıyla yapılan geleneksel yapı malzemesi.' },
      { term: 'Asil', meaning: 'Yüce, soylu, değerli.' },
      { term: 'Azim', meaning: 'Engelleri aşmak için gösterilen kararlı çaba.' }
    ],
    scenarioPrompt: 'İmkânları sınırlı bir sınıf kütüphanesini arkadaşlarıyla birlikte güzelleştiren öğrencilerin hikâyesini senaryolaştır.'
  },
  // 17 — Retorik & Hitabe
  {
    id: 'edb_6_17',
    grade: 6,
    orderInGrade: 17,
    difficulty: 3,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'İmam Gazzâlî’den Genç Öğrenciye Mektup',
    author: 'İmam Gazzâlî',
    era: '11. Yüzyıl • İslam Eğitim Klasiği',
    sourceBook: 'Eyyühe’l-Veled (Ey Oğul)',
    content: `Ey kıymetli evlat! İlim öğrenmenin amacı başkalarına üstünlük taslamak veya tartışmalarda galip gelmek değildir. Eğer okuduğun her sayfa senin ahlakını güzelleştirmiyor, merhametini artırmıyor ve seni daha dürüst bir insan yapmıyorsa, o bilgi yalnızca zihninde taşıdığın ağır bir yük olarak kalır.

Vaktin en kıymetli sermayendir; boşa harcanan bir saati dünyanın bütün hazineleri geri getiremez. Her gün kendine şu soruyu sor: Bugün zihnime hangi doğru bilgiyi, kalbime hangi güzel huyu kattım?`,
    literaryNote: 'Gazzâlî’nin bir öğrencisine hitaben kaleme aldığı bu mektup, bilgi ile ahlak arasındaki kopmaz bağı ve zaman bilincini doğrudan kalbe seslenen bir üslupla aktarır.',
    glossary: [
      { term: 'Sermaye', meaning: 'Bir işe başlarken elde bulunan en değerli kaynak.' },
      { term: 'Üstünlük taslamak', meaning: 'Kendini başkalarından büyük gösterip övünmek.' }
    ],
    scenarioPrompt: 'Telefon veya oyun başında saatlerini harcadığını fark edip zamanını planlamaya karar veren bir öğrencinin kendiyle yaptığı iç muhasebeyi yaz.'
  },
  // 18 — Şiir
  {
    id: 'edb_6_18',
    grade: 6,
    orderInGrade: 18,
    difficulty: 3,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'İstanbul’u Dinliyorum',
    author: 'Orhan Veli Kanık',
    era: '20. Yüzyıl • Garip Akımı',
    sourceBook: 'Vazgeçemediğim',
    content: `İstanbul’u dinliyorum, gözlerim kapalı;
Önce hafiften bir rüzgâr esiyor;
Yavaş yavaş sallanıyor
Yapraklar, ağaçlarda;
Uzaklarda, çok uzaklarda,
Sucuların hiç durmayan çıngırakları;
İstanbul’u dinliyorum, gözlerim kapalı.

İstanbul’u dinliyorum, gözlerim kapalı;
Kuşlar geçiyor, derken;
Yükseklerden, sürü sürü, çığlık çığlık.
Ağlar çekiliyor dalyanlarda;
Bir kadının suya değiyor ayakları;
İstanbul’u dinliyorum, gözlerim kapalı.`,
    literaryNote: 'Orhan Veli, işitme duyusunu merkeze alarak bir şehri gözleri kapalı dinlemenin şiirsel gücünü gösterir. Duyuları harekete geçiren betimleme yazıları için harika bir modeldir.',
    glossary: [
      { term: 'Dalyan', meaning: 'Deniz kıyısında balık avlamak için kurulan ağ düzeneği.' },
      { term: 'Çıngırak', meaning: 'Sallandıkça ince ses çıkaran küçük zil.' }
    ],
    scenarioPrompt: 'Kendi yaşadığın şehri veya okul bahçesini gözlerini kapatıp dinlediğini hayal ederek duyduğun seslerle kısa bir sahne kurgula.'
  }
];
