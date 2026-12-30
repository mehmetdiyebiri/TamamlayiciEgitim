import { EdebiyatWork } from '../../types/edebiyat';

export const GRADE_7_WORKS: EdebiyatWork[] = [
  // 1 - Şiir (Türk & İslam, Kolay)
  {
    id: 'ed-7-01',
    grade: 7,
    orderInGrade: 1,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Sessiz Gemi',
    author: 'Yahya Kemal Beyatlı',
    era: 'Cumhuriyet Dönemi (1884–1958)',
    sourceBook: 'Kendi Gök Kubbemiz',
    content: `Artık demir almak günü gelmişse zamandan,
Meçhule giden bir gemi kalkar bu limandan.
Hiç yolcusu yokmuş gibi sessizce alır yol;
Sallanmaz o kalkışta ne mendil ne de bir kol.

Rıhtımda kalanlar bu seyahatten elemli,
Günlerce siyah ufka bakar gözleri nemli.
Bîçâre gönüller! Ne giden son gemidir bu!
Hicranlı hayatın ne de son mâtemidir bu!

Dünyada sevilmiş ve seven nâfile bekler;
Bilmez ki giden sevgililer dönmeyecekler.
Birçok gidenin her biri memnun ki yerinden,
Birçok seneler geçti; dönen yok seferinden.`,
    literaryNote: 'Yahya Kemal, veda ve ebediyet duygusunu bir limandan ayrılan gemi istiaresiyle (metaforuyla) kurar. Aruz ölçüsünün ahengini sade ve duru bir Türkçeye dönüştürmesi, şiiri modern Türk edebiyatının zirvelerinden biri kılar.',
    glossary: [
      { term: 'Meçhul', meaning: 'Bilinmeyen, gizli ve sır olan diyar veya durum.' },
      { term: 'Hicran', meaning: 'Ayrılığın kalpte bıraktığı derin acı ve özlem.' },
      { term: 'Bîçâre', meaning: 'Çaresiz, elinden bir şey gelmeyen.' },
      { term: 'Nâfile', meaning: 'Boşuna, sonuçsuz yere.' }
    ],
    scenarioPrompt: 'Çok sevdiğin bir öğretmeninin veya mahalleden taşınan yakın bir dostunun ardından vedalaşma anını "liman, gemi ve ufuk" imgelerini kullanarak 1 paragraflık duygusal bir sahne olarak kurgula.'
  },
  // 2 - Vecize (Türk & İslam, Kolay)
  {
    id: 'ed-7-02',
    grade: 7,
    orderInGrade: 2,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Aklın ve Kalbin Dengesi',
    author: 'İmam Gazâlî',
    era: 'Büyük Selçuklu Dönemi (1058–1111)',
    sourceBook: 'İhyâu Ulûmi’d-Dîn',
    content: `İlim, amel (eylem) için bir ağaç gibidir; amel de o ağacın meyvesidir. Meyvesi olmayan ağaç yalnızca gölge verir, fakat insanı doyurmaz. Bilgiyi hayatına taşımayan kişi, elinde fener tuttuğu hâlde karanlıkta yürümeye devam eden yolcuya benzer.`,
    literaryNote: 'İmam Gazâlî, bilgiyi yalnızca zihinde biriktirilen soyut bir yük olmaktan çıkarıp ahlaki davranışla bütünleştirir. Ağaç-meyve ve fener benzetmeleri, soyut bir düşünceyi genç okurun zihninde tek çırpıda canlandırır.',
    glossary: [
      { term: 'Amel', meaning: 'İnanç ve bilgiye uygun olarak yapılan bilinçli iş, eylem.' },
      { term: 'İlim', meaning: 'Gerçeği yöntemli biçimde kavrayan derin bilgi.' }
    ],
    scenarioPrompt: 'Okulda çevre bilinci konusunda çok şey bilen ama yere çöp atan bir arkadaşına bu vecizedeki "fener" benzetmesini kullanarak nazik bir uyarı diyaloğu yaz.'
  },
  // 3 - Şiir (Türk & İslam, Kolay)
  {
    id: 'ed-7-03',
    grade: 7,
    orderInGrade: 3,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Bülbül (Seçme Kıta)',
    author: 'Mehmet Âkif Ersoy',
    era: 'Millî Mücadele Dönemi (1873–1936)',
    sourceBook: 'Safahat',
    content: `Bütün dünyâya küskündüm, dün akşam pek bunalmıştım;
Nihâyet, bir zaman kırlarda gezmiş, köyde kalmıştım.
Şehirden kaçmak isterken sular zaten kararmıştı,
Pek ıssız bir karanlık sonradan vâdiyi sarmıştı.

Işık yok, yolcu yok, ses yok, bütün hilkat kesilmiş lâl...
Bu istiğrâkı tek bir nefha olsun etmiyor ihlâl.
Muhîtin hâli “insâniyyet”in timsâlidir, sandım;
Dönüp mâzîye tırmandım, ne hicranlar, neler andım!

Eşin var, âşiyânın var, bahârın var ki beklerdin;
Kıyâmetler koparmak neydi ey bülbül, nedir derdin?
O zümrüt tahta kondun, bir semâvî saltanat kurdun;
Cihânın yurdu hep çiğnense, çiğnenmez senin yurdun!`,
    literaryNote: 'Bursa’nın işgali üzerine yazılan bu şiirde Âkif, tabiatın sükûneti ile vatan acısı arasında güçlü bir tezat kurar. Bülbülün yurdu ile insanın vatanı arasındaki karşılaştırma, millî hassasiyeti destansı bir tona taşır.',
    glossary: [
      { term: 'Hilkat', meaning: 'Yaratılış, varlık âlemi, tabiat.' },
      { term: 'Lâl', meaning: 'Dilsiz, sessizliğe bürünmüş.' },
      { term: 'Âşiyân', meaning: 'Kuş yuvası, sıcak barınak.' },
      { term: 'Semâvî', meaning: 'Göğe ait, yüce.' }
    ],
    scenarioPrompt: 'Savaşta evini kaybetmiş bir çocuğun penceresine konan bir serçeyle hayalî konuşmasını, "âşiyân (yuva)" kavramını merkeze alarak 6-8 cümleyle senaryolaştır.'
  },
  // 4 - Vecize (Dünya, Kolay)
  {
    id: 'ed-7-04',
    grade: 7,
    orderInGrade: 4,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'dunya',
    title: 'Gerçek Bilgelik ve Öğrenme',
    author: 'Konfüçyüs',
    era: 'Antik Çin (MÖ 551–479)',
    sourceBook: 'Konuşmalar (Lunyu)',
    content: `Bildiğini bilmek, bilmediğini de bilmediğini kabul etmek gerçek bilginin başlangıcıdır. Düşünmeden öğrenmek zaman kaybıdır; öğrenmeden düşünmek ise tehlikelidir.`,
    literaryNote: 'Konfüçyüs, özlü bir simetri (paralelizm) kurarak bilgi ve tefekkür arasındaki ayrılmaz bağı vurgular. Bu vecize, bilimsel merak ile alçakgönüllülüğün aynı kökten beslendiğini gösterir.',
    glossary: [
      { term: 'Tefekkür', meaning: 'Bir konu üzerinde derinlemesine ve sistemli düşünme.' },
      { term: 'Simetri', meaning: 'İfadede karşılıklı denge ve paralellik.' }
    ],
    scenarioPrompt: 'Bir grup projesinde araştırmadan sadece tahmin yürüten arkadaşınla, araştırıp hiç yorum katmayan diğer arkadaşını bu vecizeyle ortak bir çalışma planında buluştur.'
  },
  // 5 - Kitap Alıntısı (Türk & İslam, Kolay)
  {
    id: 'ed-7-05',
    grade: 7,
    orderInGrade: 5,
    difficulty: 1,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Hastane Koridorunda Sabır ve Umut',
    author: 'Peyami Safa',
    era: 'Cumhuriyet Dönemi (1899–1961)',
    sourceBook: 'Dokuzuncu Hariciye Koğuşu',
    content: `Büyük kapıdan girince, koridorun derinliğine doğru uzanan o ağır ve dingin sessizlik insanı birdenbire başka bir âleme taşır. Duvarların soluk rengi, pencerelerden süzülen ince gün ışığı ve uzaktan duyulan hafif ayak sesleri, burada zamanın dışarıdaki kadar aceleci akmadığını fısıldar. Genç bir zihin, bedenin zayıf düştüğü anlarda çevresindeki en küçük ayrıntıyı bile keskin bir dikkatle duymaya başlar.

İnsan acıyla yüzleştiğinde önce içine kapanır, sonra kendi ruhunun kuytu odalarını keşfeder. Pencereden görünen tek bir ağaç dalı, rüzgârla kıpırdayan birkaç yaprak ya da kapı aralığından uzanan şefkatli bir bakış, uzun gecelerin yorgunluğunu hafifleten birer teselliye dönüşür. Sabır, yalnızca beklemek değil; beklerken umudun kıvılcımını diri tutabilme sanatıdır.

Bu koğuşta geçen günler bana şunu öğretti: Sağlık, insanın sahipken farkına varmadığı en sessiz nimettir. İnsan, kırılganlığını anladığı ölçüde hem kendine hem de başkalarının acısına daha derin bir merhametle yaklaşır. Çileli günler geride kaldığında, ruhun kazandığı o berrak bakış insanla ömür boyu yürür.`,
    literaryNote: 'Peyami Safa, psikolojik roman geleneğimizde insan ruhunun inceliklerini ve mekânla kurduğu bağı ustalıkla işler. Dış mekân betimlemelerinin iç dünyadaki duygulara ayna tutması, anlatıma güçlü bir derinlik kazandırır.',
    glossary: [
      { term: 'Hariciye', meaning: 'Eskiden hastanelerde cerrahi bölümler için kullanılan ad.' },
      { term: 'Dingin', meaning: 'Sakin, huzurlu, telaşsız.' },
      { term: 'Merhamet', meaning: 'Başkalarının acısını yüreğinde hissedip şefkat gösterme.' }
    ],
    scenarioPrompt: 'Hastalık veya sakatlık sebebiyle bir süre evden çıkamayan bir arkadaşına moral vermek için yaptığın ziyarette, ona pencereden görünen küçük güzellikleri fark ettirdiğin bir diyalog yaz.'
  },
  // 6 - Şiir (Türk & İslam, Orta)
  {
    id: 'ed-7-06',
    grade: 7,
    orderInGrade: 6,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Kaldırımlar (Seçme Kıta)',
    author: 'Necip Fazıl Kısakürek',
    era: 'Cumhuriyet Dönemi (1904–1983)',
    sourceBook: 'Çile',
    content: `Sokaktayım, kimsesiz bir sokak ortasında;
Yürüyorum, arkama bakmadan yürüyorum.
Yolumun karanlığa saplanan noktasında,
Sanki beni bekleyen bir hayâl görüyorum.

Kara gökler kül rengi bulutlarla kapanık;
Evlerin bacasını kolluyor yıldırımlar.
İn cin uykuda, yalnız iki yoldaş uyanık;
Biri benim, biri de serseri kaldırımlar.

İçimde damla damla bir korku birikiyor;
Sanıyorum, her sokak başını kesmiş devler...
Üstüme camlarını, hep simsiyah, dikiyor;
Gözüne mil çekilmiş bir âmâ gibi evler.`,
    literaryNote: 'Necip Fazıl, modern şehirdeki yalnızlığı kişileştirme (teşhis) sanatıyla kaldırımlara ve evlere aktarır. Ses tekrarları ve keskin imgeler, okuru doğrudan akşam vakti ıssız bir sokağın atmosferine çeker.',
    glossary: [
      { term: 'Kişileştirme (Teşhis)', meaning: 'İnsan dışındaki varlıklara insana özgü duygu ve özellikler verme sanatı.' },
      { term: 'Âmâ', meaning: 'Görme yetisini yitirmiş, gözleri görmeyen.' }
    ],
    scenarioPrompt: 'Yağmurlu bir akşam okuldan eve yürürken sokak lambalarının, kaldırım taşlarının ve ağaçların sana eşlik eden birer arkadaş gibi konuştuğu kısa bir betimleme sahnesi yaz.'
  },
  // 7 - Retorik (Türk & İslam, Orta)
  {
    id: 'ed-7-07',
    grade: 7,
    orderInGrade: 7,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Yarınki Türkiye’nin Mimarlarına Çağrı',
    author: 'Nurettin Topçu',
    era: 'Cumhuriyet Dönemi (1909–1975)',
    sourceBook: 'Yarınki Türkiye',
    content: `Ey gençlik! Bir milletin gerçek yükselişi yalnızca taş üstüne taş koymakla, yüksek binalar ve geniş yollar inşa etmekle tamamlanmaz. Asıl inşa, insanın gönlünde, ahlakında ve mesuliyet şuurunda başlar. Kendi ruhunu disiplinle terbiye etmeyen, ilme hürmet göstermeyen ve emeğe alın teriyle bağlanmayan bir nesil, en görkemli mirası bile koruyamaz.

Yarınki dünyayı kuracak olanlar, kolayın peşinden koşanlar değil; hakikat uğruna zahmeti göze alan idealist gönüllerdir. Okul sıralarında kazandığınız her bilgiyi bir merhamet ve hizmet vesilesi olarak görün. Çünkü bir kalemi doğru tutmak, bir sözü hakkaniyetle söylemek ve bir gönlü incitmeden yaşamak, medeniyetin en sağlam temel taşlarıdır.`,
    literaryNote: 'Nurettin Topçu, hitabetinde "ahlak ve sorumluluk (mesuliyet)" kavramlarını merkeze alır. Doğrudan gençliğe seslenmesi ve maddi inşa ile manevi inşa arasında kurduğu karşılaştırma, metne yüksek bir ikna gücü kazandırır.',
    glossary: [
      { term: 'Mesuliyet', meaning: 'Sorumluluk, yapılan işin hesabını verebilme bilinci.' },
      { term: 'Hakkaniyet', meaning: 'Adalet, doğruluk ve hak gözetme ilkesi.' },
      { term: 'Hürmet', meaning: 'İçten gelen saygı ve değer verme.' }
    ],
    scenarioPrompt: 'Okul meclisi başkanlığına aday olan bir öğrenci olarak arkadaşlarına "Yarının okulunu nasıl kuracağız?" konulu 2 kısa paragraflık etkileyici bir konuşma metni hazırla.'
  },
  // 8 - Kitap Alıntısı (Dünya, Orta)
  {
    id: 'ed-7-08',
    grade: 7,
    orderInGrade: 8,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'dunya',
    title: 'İnsan Ne İle Yaşar?',
    author: 'Lev Tolstoy',
    era: '19. Yüzyıl Rus Edebiyatı (1828–1910)',
    sourceBook: 'İnsan Ne İle Yaşar?',
    content: `Kışın en sert gününde ayakkabıcı Semyon, cebindeki son parayla bir kürk almak için kasabaya inmişti. Fakat alacaklarını toplayamadığı için eli boş ve gönlü kırgın bir hâlde köyüne dönüyordu. Yol kenarındaki küçük şapelin duvarına yaslanmış, soğuktan tir tir titreyen yabancı bir adam gördüğünde önce kendi yokluğunu düşünüp hızla uzaklaşmak istedi.

Birkaç adım atmıştı ki vicdanının sessiz ama sarsıcı sesi onu durdurdu. "Benim sırtımda eski de olsa bir kaftan var, onun ise hiçbir şeyi yok; burada bırakırsam soğuktan donacak" diyerek geri döndü. Kendi kaftanını yabancının omuzlarına sardı, çizmelerini çıkardı ve evinde kıt kanaat bulunan ekmeği paylaşmak üzere onu kolundan tutup evine götürdü.

O akşam küçük kulübede yalnızca sıcak bir çorba değil, yürekleri ısıtan bambaşka bir huzur dolaşıyordu. Semyon’un eşi Matryona bile ilk öfkesini unutup sofraya en temiz ekmeği koyduğunda, yabancının yüzünde güneş gibi bir tebessüm belirdi. Çünkü insanı ayakta tutan şey yalnızca kendi kaygısı değil, yüreğinde taşıdığı sevgi ve paylaşma kudretiydi.`,
    literaryNote: 'Tolstoy, yalın bir halk hikâyesi diliyle insanlığın en temel sorusuna yanıt arar: İnsanı yaşatan nedir? Semyon’un kendi çıkarı ile vicdanı arasındaki kısa iç çatışması, merhametin somut bir eylemle nasıl büyüdüğünü gösterir.',
    glossary: [
      { term: 'Vicdan', meaning: 'İnsanın kendi davranışlarını iyilik ve doğruluk ölçüsüyle yargılayan iç sesi.' },
      { term: 'Kudret', meaning: 'Güç, derin etki ve yapabilme kabiliyeti.' }
    ],
    scenarioPrompt: 'Okul kantininde parası yetmeyen bir arkadaşını fark eden bir öğrencinin önce tereddüt edip sonra paylaşmayı seçtiği anı anlatan kısa bir hikâye sahnesi yaz.'
  },
  // 9 - Vecize (Türk & İslam, Orta)
  {
    id: 'ed-7-09',
    grade: 7,
    orderInGrade: 9,
    difficulty: 2,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Kudret ve Affetmek',
    author: 'Hz. Ömer (r.a.)',
    era: 'Hulefâ-yi Râşidîn Dönemi (584–644)',
    sourceBook: 'Hikmetli Sözler',
    content: `İnsanların en akıllısı, insanların kusurlarını örten ve özürlerini kabul edendir. Güçlü olduğun hâlde affedebilmek, öfkeyi yutabilmek ve adaletten şaşmamak gerçek yiğitliğin ölçüsüdür.`,
    literaryNote: 'Klasik İslam ahlak düşüncesinde "hilm" (yumuşak huyluluk ve öfkesine hâkimiyet), zayıflık değil en yüksek olgunluk göstergesidir. Bu söz, güç sahibi olunduğunda sergilenen merhametin değerini vurgular.',
    glossary: [
      { term: 'Hilm', meaning: 'Öfke anında soğukkanlılığını koruma, yumuşak huyluluk.' },
      { term: 'Adalet', meaning: 'Herkese hak ettiğini verme, dengeli ve dürüst davranma.' }
    ],
    scenarioPrompt: 'Haklı olduğun bir tartışmada arkadaşın hatasını anlayıp özür dilediğinde, ona kırıcı olmadan nasıl karşılık vereceğini gösteren bir diyalog yaz.'
  },
  // 10 - Şiir (Türk & İslam, Orta)
  {
    id: 'ed-7-10',
    grade: 7,
    orderInGrade: 10,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Çanakkale Şehitlerine (Seçme Kıta)',
    author: 'Mehmet Âkif Ersoy',
    era: 'Millî Edebiyat Dönemi (1873–1936)',
    sourceBook: 'Safahat – Âsım',
    content: `Şu Boğaz harbi nedir? Var mı ki dünyâda eşi?
En kesîf orduların yükleniyor dördü beşi,
Tepeden yol bularak geçmek için Marmara’ya
Kaç donanmayla sarılmış ufacık bir karaya.

Vurulup tertemiz alnından, uzanmış yatıyor,
Bir hilâl uğruna, yâ Rab, ne güneşler batıyor!
Ey, bu topraklar için toprağa düşmüş asker!
Gökten ecdâd inerek öpse o pâk alnı değer.

Ne büyüksün ki kanın kurtarıyor Tevhîd’i...
Bedr’in arslanları ancak, bu kadar şanlı idi.
Sana dar gelmeyecek makberi kimler kazsın?
“Gömelim gel seni târîhe” desem, sığmazsın.`,
    literaryNote: 'Türk edebiyatının en kudretli destan parçalarından olan bu mısralarda Âkif, "hilâl-güneş" tezadı ve "tarihe sığmamak" mübalağası ile fedakârlığı ölümsüzleştirir. Sorular ve ünlemler, şiire yüksek bir hitabet coşkusu katar.',
    glossary: [
      { term: 'Kesîf', meaning: 'Yoğun, sık ve kalabalık.' },
      { term: 'Ecdâd', meaning: 'Atalar, geçmiş büyük nesiller.' },
      { term: 'Pâk', meaning: 'Tertemiz, arınmış.' },
      { term: 'Makber', meaning: 'Mezar, kabir.' }
    ],
    scenarioPrompt: '18 Mart Çanakkale Şehitlerini Anma töreninde bir ortaokul öğrencisinin şehit dedesine yazdığı 1 paragraflık mektup kaleme al.'
  },
  // 11 - Kitap Alıntısı (Türk & İslam, Orta)
  {
    id: 'ed-7-11',
    grade: 7,
    orderInGrade: 11,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Fîl ve Karanlık Oda Hikâyesi',
    author: 'Mevlânâ Celâleddîn-i Rûmî',
    era: 'Anadolu Selçuklu Dönemi (1207–1273)',
    sourceBook: 'Mesnevî (Özgün Uyarlama)',
    content: `Uzak bir ülkeden getirilen büyük bir fil, halkın görmesi için penceresiz ve karanlık bir ahıra konulmuştu. İçeride hiç ışık olmadığı için meraklı insanlar fili gözleriyle göremiyor, yalnızca elleriyle yoklayarak onun nasıl bir varlık olduğunu anlamaya çalışıyordu. Herkes karanlıkta dokunduğu parçaya göre bir hüküm verip dışarıda bunu hararetle savunuyordu.

Filin hortumuna dokunan kişi, "Bu yaratık tıpkı kıvrımlı bir su oluğuna benziyor" dedi. Kulağına dokunan, onun geniş bir yelpaze olduğunu iddia etti; bacağına sarılan ise filin kalın bir sütun olduğuna yemin etti. Sırtına elini koyan bir başkası da hepsine itiraz ederek filin büyük bir tahttan ibaret olduğunu söyledi.

Oysa herkesin elinde birer mum olsaydı, sözlerindeki o sert ayrılık bir anda ortadan kalkacaktı. İnsanlar çoğu zaman hakikatin yalnızca kendi dokundukları küçük bir yönünü görür ve bütünün ondan ibaret olduğunu sanırlar. Gerçek bilgelik, karanlıkta tartışmak yerine ışığı yakıp bütünü görebilmek ve başkalarının bakışına da kulak verebilmektir.`,
    literaryNote: 'Mevlânâ’nın Mesnevî’de anlattığı bu meşhur kıssa (alegori), ön yargıların ve tek taraflı bakış açılarının nasıl yanlış hükümlere yol açtığını anlatır. "Mum" imgesi, akıl, ilim ve empati ışığını temsil eder.',
    glossary: [
      { term: 'Alegori', meaning: 'Soyut bir düşünceyi somut bir hikâye veya sembolle anlatma yöntemi.' },
      { term: 'Hüküm', meaning: 'Bir konu hakkında varılan kesin yargı, karar.' }
    ],
    scenarioPrompt: 'Sınıfta bir olay hakkında herkesin sadece gördüğü küçük bir parçaya göre farklı kişileri suçladığı bir durumu, "karanlık odadaki fil" örneğiyle çözen bir sahne yaz.'
  },
  // 12 - Retorik (Dünya, Orta)
  {
    id: 'ed-7-12',
    grade: 7,
    orderInGrade: 12,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'dunya',
    title: 'Zamanın Kıymeti Üzerine Mektup',
    author: 'Lucius Annaeus Seneca',
    era: 'Antik Roma (MÖ 4 – MS 65)',
    sourceBook: 'Lucilius’a Ahlak Mektupları',
    content: `Sevgili dostum, insanlar mallarını ve topraklarını korumak söz konusu olduğunda son derece titiz davranırlar; kimsenin sınırlarına bir karış bile girmesine izin vermezler. Oysa konu zaman olunca şaşırtıcı bir savurganlık içine düşerler. Geri alınması mümkün olmayan tek hazinemizi, yani ömrümüzün saatlerini önemsiz uğraşlara ve boş tartışmalara kolayca dağıtıveririz.

Bize verilen ömür aslında kısa değildir; onu kısaltan, büyük bölümünü dikkatsizce harcamamızdır. Her günü kendi başına bir ömür gibi değerlendir, her saatini bilinçli bir gayretle, güzel bir kitapla ya da faydalı bir işle anlamlandır. Zamanına sahip çıkan insan, kendi hayatının da gerçek hâkimi olur.`,
    literaryNote: 'Seneca, okura doğrudan "dostum" diye seslenerek samimi bir sohbet retoriği kurar. Maddi mülkiyet ile zaman arasındaki karşıtlık, zaman yönetiminin önemini unutulmaz bir biçimde vurgular.',
    glossary: [
      { term: 'Savurganlık', meaning: 'Elindeki değeri ölçüsüz ve düşüncesizce tüketme.' },
      { term: 'Gayret', meaning: 'İyi bir amaç uğruna gösterilen kararlı çaba.' }
    ],
    scenarioPrompt: 'Ekran başında saatlerini farkında olmadan harcayan bir arkadaşına Seneca’nın "malını koruyan ama zamanını dağıtan insan" örneğini kullanarak kısa bir mektup yaz.'
  },
  // 13 - Vecize (Türk & İslam, Orta)
  {
    id: 'ed-7-13',
    grade: 7,
    orderInGrade: 13,
    difficulty: 2,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Sözün Ağırlığı ve Sükût',
    author: 'Şeyh Sâdî-i Şîrâzî',
    era: '13. Yüzyıl Klasik İslam Edebiyatı (1210–1292)',
    sourceBook: 'Gülistan',
    content: `Söz, insanın ağzından çıkmadan önce onun esiridir; ağızdan çıktıktan sonra ise insan sözünün esiri olur. İki şey aklın noksanlığına delildir: Söyleyecek yerde susmak, susacak yerde konuşmak.`,
    literaryNote: 'Sâdî-i Şîrâzî, Gülistan’da ölçülü konuşmanın ahlaki boyutunu iki keskin cümleyle özetler. İlk cümledeki "esir" metaforu, düşünmeden söylenen sözlerin geri alınamaz etkisini çarpıcı biçimde hatırlatır.',
    glossary: [
      { term: 'Sükût', meaning: 'Anlamlı ve ölçülü suskunluk.' },
      { term: 'Noksanlık', meaning: 'Eksiklik, tam olmama hâli.' }
    ],
    scenarioPrompt: 'Sosyal medyada veya arkadaş grubunda öfkeyle mesaj yazmak üzere olan birini bu vecizeyi hatırlatarak nasıl durduracağını anlatan kısa bir sahne kurgula.'
  },
  // 14 - Şiir (Türk & İslam, Derinlik)
  {
    id: 'ed-7-14',
    grade: 7,
    orderInGrade: 14,
    difficulty: 3,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Su Kasidesi (Seçme Beyitler)',
    author: 'Fuzûlî',
    era: '16. Yüzyıl Divan Edebiyatı (1483–1556)',
    sourceBook: 'Fuzûlî Divanı',
    content: `Saçma ey göz eşkden gönlümdeki odlara su
Kim bu denlü dutuşan odlara kılmaz çâre su

Âb-gûndur günbed-i devvâr rengi bilmezem
Yâ muhît olmış gözümden günbed-i devvâra su

Suya virsün bâğbân gülzârı zahmet çekmesün
Bir gül açılmaz yüzün tek virse bin gülzâra su

(Günümüz Türkçesiyle: Ey göz, gönlümdeki hasret ateşlerine gözyaşından su saçma; çünkü böylesine tutuşan ateşe su çare olmaz. Bahçıvan gül bahçesini sele versin, boşuna zahmet çekmesin; bin gül bahçesine su verse bile senin yüzün gibi bir gül açılmaz.)`,
    literaryNote: 'Fuzûlî’nin Hz. Peygamber (s.a.v.) sevgisiyle kaleme aldığı Su Kasidesi, Divan edebiyatının en ünlü naatlarındandır. "Su" redifi her beyitte bambaşka anlam katmanları (gözyaşı, rahmet, hayat, bahçe) kazanarak olağanüstü bir ahenk oluşturur.',
    glossary: [
      { term: 'Eşk', meaning: 'Gözyaşı.' },
      { term: 'Od', meaning: 'Ateş, gönüldeki hasret koru.' },
      { term: 'Bâğbân', meaning: 'Bahçıvan.' },
      { term: 'Gülzâr', meaning: 'Gül bahçesi.' }
    ],
    scenarioPrompt: '"Su" kelimesini hem hayat veren bir nimet hem de arınmanın sembolü olarak kullandığın 4 dizelik özgün bir şiir veya 1 paragraflık deneme yaz.'
  },
  // 15 - Kitap Alıntısı (Dünya, Derinlik)
  {
    id: 'ed-7-15',
    grade: 7,
    orderInGrade: 15,
    difficulty: 3,
    genre: 'kitap_alintisi',
    tradition: 'dunya',
    title: 'Gümüş Şamdanların Bağışladığı Hayat',
    author: 'Victor Hugo',
    era: '19. Yüzyıl Fransız Edebiyatı (1802–1885)',
    sourceBook: 'Sefiller',
    content: `Jandarmalar, gecenin içinde kaçarken yakaladıkları Jean Valjean’ı çuvalındaki gümüş takımlarla birlikte Piskopos Myriel’in kapısına getirdiler. Valjean’ın yüzünde yılların kırgınlığı, sertliği ve yeniden kürek cezasına dönmenin kaçınılmaz korkusu okunuyordu. Herkes yaşlı piskoposun hırsızlığı doğrulayıp onu hemen cezalandırtmasını bekliyordu.

Fakat piskopos hiç tereddüt etmeden Valjean’a doğru yürüdü ve herkesin şaşkın bakışları arasında gülümsedi: "Ah, sizi tekrar gördüğüme sevindim! Ama şamdanları da vermiştim, onları neden almadan gittiniz?" diyerek şöminenin üzerindeki iki gümüş şamdanı getirip onun ellerine bıraktı. Jandarmalar şaşkınlıkla geri çekilip kapıdan çıktılar.

Oda yeniden sessizleştiğinde piskopos, Valjean’ın gözlerinin içine bakarak alçak ama unutulmaz bir sesle konuştu: "Kardeşim, artık kötülüğe değil iyiliğe aitsiniz. Ben sizin ruhunuzu karanlık düşüncelerden kurtarıp aydınlığa emanet ediyorum." O gece Jean Valjean’ın yüreğindeki buzlar çözüldü ve bambaşka, dürüst bir insanın hayatı başladı.`,
    literaryNote: 'Victor Hugo, Sefiller’de bir insanın yalnızca cezayla değil, sarsıcı bir merhamet ve güvenle nasıl dönüşebileceğini gösterir. Gümüş şamdanlar, romanda affetmenin ve yeniden doğuşun kalıcı simgesidir.',
    glossary: [
      { term: 'Şamdan', meaning: 'Üzerine mum konulan süslü ayaklık.' },
      { term: 'Emanet', meaning: 'Güvenilerek korunsun diye birine bırakılan kıymetli şey.' }
    ],
    scenarioPrompt: 'Hata yapan bir sınıf arkadaşına onu dışlamak yerine ikinci bir şans ve sorumluluk vererek kazanmayı seçtiğin bir okul hikâyesi kurgula.'
  },
  // 16 - Şiir (Türk & İslam, Derinlik)
  {
    id: 'ed-7-16',
    grade: 7,
    orderInGrade: 16,
    difficulty: 3,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Sakarya Türküsü (Seçme Kıta)',
    author: 'Necip Fazıl Kısakürek',
    era: 'Cumhuriyet Dönemi (1904–1983)',
    sourceBook: 'Çile',
    content: `İnsan bu, su misali, kıvrım kıvrım akar ya;
Bir yanda akan benim, öbür yanda Sakarya.
Su iner yokuşlardan, hep basamak basamak;
Benimse alın yazım, yokuşlarda susamak.

Her şey akar, su, tarih, yıldız, insan ve fikir;
Oluklar çift; birinden nur akar; birinden kir.
Akışta demetlenmiş, büyük, küçük, kâinat;
Şu çıkan buluta bak, bu inen suya inat!

Yol onun, varlık onun, gerisi hep angarya;
Yüzüstü çok süründün, ayağa kalk, Sakarya!`,
    literaryNote: 'Necip Fazıl, Sakarya Nehri’ni tarihin, kültürün ve diriliş iradesinin sembolü hâline getirir. "Bir yanda akan benim, öbür yanda Sakarya" dizesiyle bireyin kaderini milletin tarihî yürüyüşüyle birleştirir.',
    glossary: [
      { term: 'Kâinat', meaning: 'Evren, yaratılmış bütün varlıklar âlemi.' },
      { term: 'Angarya', meaning: 'Gereksiz, yorucu ve asıl gayeden uzaklaştıran boş yük.' },
      { term: 'Nur', meaning: 'Aydınlık, manevi ışık.' }
    ],
    scenarioPrompt: 'Üst üste zorluklar yaşadıktan sonra pes etmek üzere olan bir sporcu veya öğrenciye, "Ayağa kalk!" çağrısından ilham alarak moral veren kısa bir sahne yaz.'
  },
  // 17 - Retorik (Türk & İslam, Derinlik)
  {
    id: 'ed-7-17',
    grade: 7,
    orderInGrade: 17,
    difficulty: 3,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Şikâyetnâme’den Adalet ve Edep Sesi',
    author: 'Fuzûlî',
    era: '16. Yüzyıl Divan Edebiyatı (1483–1556)',
    sourceBook: 'Şikâyetnâme (Sadeleştirilmiş Bölüm)',
    content: `Selâm verdim, rüşvet değildir deyü almadılar; hüküm gösterdim, faydasızdır deyü iltifat kılmadılar. Gerçi görünüşte itaat eder gibi baş salladılar, lâkin bütün hâlleriyle sorduğum her söze ilgisizlikle karşılık verdiler. Gördüm ki haklı bir ferman bile, emaneti ehil olmayanların eline düştüğünde sessiz bir kâğıt parçasına dönüşebiliyormuş.

Ey makam sahipleri! İnsanların umudunu oyalamak ve hakkı geciktirmek, bir şehrin yalnızca düzenini değil gönül bağlarını da zedeler. Adalet, güçlülerin ayrıcalığı değil, kapıya gelen en garip insanın sığınağıdır; sözün kıymeti ise ancak doğrulukla ve vefayla yaşar.`,
    literaryNote: 'Fuzûlî’nin Nişancı Celâlzâde Mustafa Çelebi’ye yazdığı Şikâyetnâme, Türk edebiyatının en meşhur hiciv ve mektup şaheseridir. "Selâm verdim, rüşvet değildir deyü almadılar" cümlesi, ince ironisiyle yüzyıllardır adalet bilincinin simgesi olmuştur.',
    glossary: [
      { term: 'İroni', meaning: 'Söylenen sözün tersini incelikle sezdirerek eleştirme sanatı.' },
      { term: 'Ehil', meaning: 'Bir işi layıkıyla yapabilecek bilgi, ahlak ve yetkinliğe sahip kişi.' },
      { term: 'İltifat', meaning: 'İlgi gösterme, değer verip yüzüne bakma.' }
    ],
    scenarioPrompt: 'Bir okul kulübünde görevlerin adaletli ve liyakatle (ehil kişilere) dağıtılmasının önemini, Fuzûlî’nin zarif eleştiri üslubundan esinlenerek 1-2 paragrafta anlat.'
  },
  // 18 - Vecize (Dünya, Derinlik)
  {
    id: 'ed-7-18',
    grade: 7,
    orderInGrade: 18,
    difficulty: 3,
    genre: 'vecize',
    tradition: 'dunya',
    title: 'İlim ve Karakter',
    author: 'Michel de Montaigne',
    era: '16. Yüzyıl Fransız Edebiyatı (1533–1592)',
    sourceBook: 'Denemeler',
    content: `Çok doldurulmuş bir kafa yerine, iyi düzenlenmiş bir kafa tercih edilmelidir. Bilgiyi yalnızca ezberleyip papağan gibi tekrarlamak değil, onu sindirip kendi hükmümüz ve karakterimiz hâline getirmek asıl eğitimdir.`,
    literaryNote: 'Deneme türünün kurucusu Montaigne, ezberci öğrenme ile düşünen ve sorgulayan eğitim arasındaki farkı çarpıcı bir karşılaştırmayla ortaya koyar. "İyi düzenlenmiş kafa" ifadesi, eleştirel düşünmenin özüdür.',
    glossary: [
      { term: 'Eleştirel Düşünme', meaning: 'Bilgiyi sorgulayarak, kanıtlarla tartarak ve neden-sonuç ilişkisi kurarak değerlendirme.' },
      { term: 'Sindirmek', meaning: 'Öğrenilen bilgiyi içselleştirip hayata uyarlamak.' }
    ],
    scenarioPrompt: 'Sınava sadece ezber yaparak hazırlanan bir arkadaşına Montaigne’in "iyi düzenlenmiş kafa" sözünü kullanarak konuyu anlayarak çalışmanın yöntemlerini anlattığın bir diyalog yaz.'
  }
];
