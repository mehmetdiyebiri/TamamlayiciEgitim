import { EdebiyatWork } from '../../types/edebiyat';

export const GRADE_8_WORKS: EdebiyatWork[] = [
  // 1 - Şiir (Türk & İslam, Kolay)
  {
    id: 'ed-8-01',
    grade: 8,
    orderInGrade: 1,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Ne İçindeyim Zamanın',
    author: 'Ahmet Hamdi Tanpınar',
    era: 'Cumhuriyet Dönemi (1901–1962)',
    sourceBook: 'Bütün Şiirleri',
    content: `Ne içindeyim zamanın,
Ne de büsbütün dışında;
Yekpâre, geniş bir ânın
Parçalanmaz akışında.

Bir garip rüya rengiyle
Uyuşmuş gibi her şekil,
Rüzgârda uçan tüy bile
Benim kadar hafif değil.

Başım sükûtu öğüten
Uçsuz bucaksız değirmen;
İçim murâdına ermiş
Abasız, postsuz bir derviş.`,
    literaryNote: 'Tanpınar, zamanı saatlerin böldüğü mekanik parçalar yerine "yekpâre" (bütün) bir akış olarak kavrar. "Sükûtu öğüten değirmen" imgesi, zihnin sessizlik içindeki derin tefekkür hâlini eşsiz bir estetikle ifade eder.',
    glossary: [
      { term: 'Yekpâre', meaning: 'Tek parça hâlinde, bölünmez bütün.' },
      { term: 'Sükût', meaning: 'Derin sessizlik ve huzur.' },
      { term: 'Murâdına Ermek', meaning: 'Gönlündeki asıl hedefe ve iç huzura kavuşmak.' }
    ],
    scenarioPrompt: 'Zamanın çok hızlı aktığı yoğun bir sınav haftasında, zihnini dinlendirdiğin 10 dakikalık huzurlu bir anı "yekpâre an" duygusuyla betimle.'
  },
  // 2 - Vecize (Türk & İslam, Kolay)
  {
    id: 'ed-8-02',
    grade: 8,
    orderInGrade: 2,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Kitap ve Özgürlük',
    author: 'Cemil Meriç',
    era: 'Cumhuriyet Dönemi (1916–1987)',
    sourceBook: 'Bu Ülke',
    content: `Kitap, istikbale yollanan bir mektuptur. Okumak, iki ruh arasında âşıkane bir mülakattır; karanlık odalara açılan en geniş penceredir. Kendi medeniyetini tanımayan, başkasının gölgesinde kaybolur.`,
    literaryNote: 'Cemil Meriç, güçlü aforizmalarıyla Türk düşünce hayatının en etkileyici kalemlerindendir. Kitabı "geleceğe yollanan mektup" ve "iki ruh arasındaki mülakat" olarak tanımlaması, okuma eylemini canlı bir buluşmaya dönüştürür.',
    glossary: [
      { term: 'İstikbal', meaning: 'Gelecek zaman, yarın.' },
      { term: 'Mülakat', meaning: 'Yüz yüze yapılan derin görüşme ve söyleşi.' },
      { term: 'Aforizma', meaning: 'Az sözle çok derin bir düşünceyi ifade eden özlü söz.' }
    ],
    scenarioPrompt: '100 yıl sonra bu okulu okuyacak bir 8. sınıf öğrencisine hitaben, kitapların sana açtığı dünyayı anlatan kısa bir "istikbale mektup" yaz.'
  },
  // 3 - Şiir (Türk & İslam, Kolay)
  {
    id: 'ed-8-03',
    grade: 8,
    orderInGrade: 3,
    difficulty: 1,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Sana Bana Vatanıma Ülkemin İnsanlarına Dair',
    author: 'Erdem Bayazıt',
    era: 'Çağdaş Türk Şiiri (1939–2008)',
    sourceBook: 'Sebep Ey',
    content: `Adın yeşil, duruşun dağlar gibi vakur,
Gözlerinde bir umut ışığı hep hazır durur.
Beton duvarlar arasında soluklanırken şehir,
Gönlümüzde çağlar durur ezelden gelen nehir.

Bize bir destan gerek, yeniden dirilmek için,
Güneşin doğuşuna yüzümüzü dönmek için.
Kalemimiz hakikatin izinde yürür sessiz,
Yarına uzanan köprüler kurarız hepimiz.`,
    literaryNote: 'Erdem Bayazıt, modern şehir hayatının mekanik baskısına karşılık insanın manevi direncini, doğayla ve değerleriyle kurduğu bağı gür bir sesle dile getirir. "Beton duvarlar" ile "ezelden gelen nehir" karşıtlığı şiirin ana eksenidir.',
    glossary: [
      { term: 'Vakur', meaning: 'Ağırbaşlı, onurlu ve sarsılmaz duruşlu.' },
      { term: 'Ezel', meaning: 'Başlangıcı olmayan sonsuz geçmiş.' }
    ],
    scenarioPrompt: 'Gökdelenler ve yoğun trafik arasında kendi iç huzurunu ve değerlerini koruyabilen bir gencin günlüğünden 1 paragraflık bir sayfa yaz.'
  },
  // 4 - Vecize (Dünya, Kolay)
  {
    id: 'ed-8-04',
    grade: 8,
    orderInGrade: 4,
    difficulty: 1,
    genre: 'vecize',
    tradition: 'dunya',
    title: 'İç Kale ve Huzur',
    author: 'Marcus Aurelius',
    era: 'Antik Roma (121–180)',
    sourceBook: 'Kendime Düşünceler',
    content: `Dışarıdaki olayların hepsini kontrol edemezsin, ama kendi zihnini ve vereceğin tepkiyi kontrol etme gücün vardır. Bunu kavradığında sarsılmaz bir güç bulursun. Hayatının mutluluğu, düşüncelerinin kalitesine bağlıdır.`,
    literaryNote: 'Stoacı düşünce geleneğinin en ünlü eseri olan Kendime Düşünceler, bir imparatorun kendine yazdığı ahlaki muhasebe notlarından oluşur. Özellikle sınav ve hayat stresi karşısında iç dengeyi korumanın felsefi anahtarını sunar.',
    glossary: [
      { term: 'Muhasebe', meaning: 'Kişinin kendi duygu, düşünce ve davranışlarını içtenlikle sorgulaması.' },
      { term: 'İç Kale', meaning: 'Dış etkenlerin kolayca sarsamayacağı sağlam zihinsel ve ahlaki duruş.' }
    ],
    scenarioPrompt: 'LGS denemesinde beklediğinden düşük bir sonuç aldığında paniğe kapılmak yerine Marcus Aurelius’un "kontrol edebildiklerim / edemediklerim" ilkesiyle kendine yazdığın bir toparlanma notu oluştur.'
  },
  // 5 - Kitap Alıntısı (Türk & İslam, Kolay)
  {
    id: 'ed-8-05',
    grade: 8,
    orderInGrade: 5,
    difficulty: 1,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Bursa’da Zaman ve Medeniyetin Sesi',
    author: 'Ahmet Hamdi Tanpınar',
    era: 'Cumhuriyet Dönemi (1901–1962)',
    sourceBook: 'Beş Şehir (Seçme Uyarlama)',
    content: `Bursa’ya her gidişimde bana öyle gelir ki bu şehirde zaman, başka yerlerdeki gibi unutulup gitmez; bir çınar gölgesinde, bir şadırvan sesinde ve eski bir taşın serinliğinde usulca yaşamaya devam eder. Yeşil Türbe’nin çinilerine vuran sabah ışığı, yüzyıllar öncesinin inceliğini ve sabrını bugünün insanına tek bir kelime etmeden anlatır.

Eski ustalar bir çeşme yaparken yalnızca su akıtmayı değil, o suyun sesine bir musiki, taşına bir zarafet ve etrafına bir huzur katmayı düşünmüşler. Bu yüzden geçmişin büyük eserleri yalnızca tarih kitaplarında kalan soğuk hatıralar değildir; onlar bize güzel yaşamanın, ölçülü olmanın ve doğayla barışık bir şehir kurmanın sırlarını fısıldar.

Bir milletin hafızası, şehirlerinin ruhunda saklıdır. Tarihî bir avluda yürürken durup bir an dinleyen genç, hem dedelerinin estetik dünyasını duyar hem de kendi geleceğini hangi sağlam kökler üzerinde yükselteceğini keşfeder.`,
    literaryNote: 'Tanpınar, Beş Şehir’de tarih, mimari, musiki ve tabiatı tek bir kültür potasında eritir. Deneme türünün Türk edebiyatındaki en zarif örneklerinden olan bu metin, mekânlara yalnızca gözle değil, tarih bilinciyle bakmayı öğretir.',
    glossary: [
      { term: 'Şadırvan', meaning: 'Genellikle cami avlularında bulunan, çevresinden su akan üstü kubbeli havuz.' },
      { term: 'Estetik', meaning: 'Güzellik duygusu, sanatsal incelik ve uyum.' },
      { term: 'Hafıza', meaning: 'Bireyin veya bir toplumun geçmişini saklayan canlı bellek.' }
    ],
    scenarioPrompt: 'Yaşadığın şehirdeki tarihî bir camiyi, köprüyü, çeşmeyi veya eski bir sokağı gezerken onun taşlarının sana geçmişten neler anlattığını betimleyen 1 paragraflık bir deneme yaz.'
  },
  // 6 - Şiir (Türk & İslam, Orta)
  {
    id: 'ed-8-06',
    grade: 8,
    orderInGrade: 6,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Zindandan Mehmed’e Mektup (Seçme Kıta)',
    author: 'Necip Fazıl Kısakürek',
    era: 'Cumhuriyet Dönemi (1904–1983)',
    sourceBook: 'Çile',
    content: `Zindan iki hece, Mehmed’im lâfta!
Baba katiliyle baban bir safta!
Bir de, geri adam, boynunda yafta...
Hâlimi düşünüp yanma Mehmed’im!
Kavuşmak mı? Belki... Daha ölmedim!

Avlu... Bir uzun yol... Tuğla döşeli,
Kırmızı tuğlalar altı köşeli.
Bu yol da tutuktur hapse düşeli...
Git ve gel... Yüz adım... Bin yıllık konak.
Ne ayak dayanır buna, ne tırnak!

Mehmed’im, sevinin, başlar yüksekte!
Ölsek de sevinin, eve dönsek de!
Sanma bu tekerlek kalır tümsekte!
Yarın, elbet bizim, elbet bizimdir!
Gün doğmuş, gün batmış, ebed bizimdir!`,
    literaryNote: 'Bir babanın zorlu şartlar altında bile oğluna metanet, onur ve gelecek ümidi aşıladığı bu şiir, güçlü kafiye düzeni ve vurucu imgeleriyle öne çıkar. "Sanma bu tekerlek kalır tümsekte!" dizesi, umudun ve kararlılığın kalıcı bir sloganına dönüşmüştür.',
    glossary: [
      { term: 'Metanet', meaning: 'Zorluklar karşısında dayanıklı ve soğukkanlı duruş.' },
      { term: 'Yafta', meaning: 'Bir kimseye haksız veya önyargılı biçimde yapıştırılan etiket.' },
      { term: 'Ebed', meaning: 'Sonu olmayan gelecek, sonsuzluk.' }
    ],
    scenarioPrompt: '"Sanma bu tekerlek kalır tümsekte!" dizesini ana fikir olarak kullanıp zor bir dönemden geçen bir öğrenci topluluğuna hitap eden umut verici bir mektup yaz.'
  },
  // 7 - Retorik (Türk & İslam, Orta)
  {
    id: 'ed-8-07',
    grade: 8,
    orderInGrade: 7,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'İnsan Olmanın Sorumluluğu ve Özgürlük',
    author: 'Aliya İzzetbegoviç',
    era: '20. Yüzyıl İslam Düşüncesi (1925–2003)',
    sourceBook: 'Doğu ve Batı Arasında İslam / Konuşmalar',
    content: `İnsanı diğer bütün varlıklardan ayıran en yüce vasıf, yalnızca akıl yürütebilmesi değil; iyi ile kötü arasında bilinçli bir seçim yapabilme özgürlüğüdür. Ahlak, dışarıdan dayatılan bir korkunun değil, insanın kendi vicdanıyla verdiği hür bir kararın meyvesidir. Bu yüzden gerçek eğitim, zihinleri tek tip kalıplara dökmek değil; hakikati arayan, adaletten yana saf tutan ve zulme karşı susmayan şahsiyetler yetiştirmektir.

Unutmayın ki en karanlık zamanlarda bile insanın onurunu koruyan şey, inandığı değerlere sadakatidir. Nefrete nefretle karşılık vermek kolaydır; zor ve asil olan, haklı mücadeleyi verirken dahi merhameti, hukuku ve insanlığı elden bırakmamaktır. Gelecek, ancak hem güçlü hem de adil olabilen insanların omuzlarında yükselecektir.`,
    literaryNote: 'Bilge Kral olarak anılan Aliya İzzetbegoviç, retoriğinde yüksek felsefi kavramları (özgürlük, ahlak, şahsiyet, adalet) son derece berrak ve sade bir dille ifade eder. Metin, gücün adalet ve merhametle dengelenmesi gerektiğini vurgular.',
    glossary: [
      { term: 'Şahsiyet', meaning: 'Kendi ilkeleri, ahlaki omurgası ve özgün duruşu olan kişilik.' },
      { term: 'Sadakat', meaning: 'İnanılan değerlere ve verilen söze içtenlikle bağlı kalma.' },
      { term: 'Vasıf', meaning: 'Bir varlığı diğerlerinden ayıran temel nitelik.' }
    ],
    scenarioPrompt: 'Bir münazara yarışmasında "Güçlü olmak mı önemlidir, adil olmak mı?" konusunda Aliya İzzetbegoviç’in yaklaşımını savunan 2 kısa paragraflık açılış konuşması yaz.'
  },
  // 8 - Kitap Alıntısı (Dünya, Orta)
  {
    id: 'ed-8-08',
    grade: 8,
    orderInGrade: 8,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'dunya',
    title: 'Vicdanın Sesi ve İç Hesaplaşma',
    author: 'Fyodor Dostoyevski',
    era: '19. Yüzyıl Rus Edebiyatı (1821–1881)',
    sourceBook: 'Suç ve Ceza (Tematik Seçki)',
    content: `Genç adam daracık odasında bir uçtan bir uca yürürken, zihninde kurduğu soğuk ve kibirli hesapların artık kendisine hiç huzur vermediğini dehşetle fark etti. O güne dek büyük amaçlar uğruna küçük kuralların çiğnenebileceğini sanmış, kendi aklını her şeyin üstünde bir mahkeme gibi görmüştü. Oysa yanlış bir adım atıldığında ilk kırılan şey dışarıdaki duvarlar değil, insanın kendi içindeki emniyet duygusuydu.

Sokağa çıktığında kalabalığın arasında yapayalnızdı; sıradan bir bakış bile yüreğinde ağır bir ürperti uyandırıyordu. Çünkü insan, başkalarından kaçabilse bile kendi vicdanının sesinden bir an olsun uzaklaşamıyordu. Kibirle örülen bütün gerekçeler, hakikatin sessiz ve sarsılmaz terazisi karşısında birer birer dağılıyordu.

Sonunda anladı ki gerçek büyüklük, insanlara tepeden bakan kuramlar üretmek değil; en sıradan bir canın bile dokunulmaz değerine hürmet etmektir. İnsanı özgürleştiren şey, hatasını kibirle gizlemek değil, samimiyetle yüzleşip yeniden doğru yola dönme cesaretini gösterebilmektir.`,
    literaryNote: 'Dostoyevski, dünya edebiyatında insan psikolojisinin ve vicdan azabının en derin tahlilcisidir. Bu bölüm, "amaca giden her yol mübahtır" anlayışının insan ruhunu nasıl tükettiğini ve ahlaki sınırların insanı koruyan gerçek kale olduğunu gösterir.',
    glossary: [
      { term: 'Tahlil', meaning: 'Bir duyguyu, olayı veya metni derinlemesine çözümleme.' },
      { term: 'Kibir', meaning: 'Kendini başkalarından üstün görme, büyüklenme.' },
      { term: 'Kuram', meaning: 'Uygulamadan bağımsız olarak zihinde kurulan soyut teori.' }
    ],
    scenarioPrompt: 'Bir yarışmada kazanmak için kural dışı bir kısayola başvurmaktan son anda vazgeçen bir öğrencinin iç konuşmasını (monolog) 1 paragraf olarak yaz.'
  },
  // 9 - Vecize (Türk & İslam, Orta)
  {
    id: 'ed-8-09',
    grade: 8,
    orderInGrade: 9,
    difficulty: 2,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'Ümitsizlik ve Gayret',
    author: 'Mehmet Âkif Ersoy',
    era: 'Millî Mücadele Dönemi (1873–1936)',
    sourceBook: 'Safahat',
    content: `Âtiyi karanlık görerek azmi bırakmak, alçak bir ölüm varsa eminim budur ancak. Ye’se (ümitsizliğe) düşmek bir mümin için yakışmaz; çalışmak, sebat etmek ve zorlukların üstüne yürümek insanın şerefidir.`,
    literaryNote: 'Mehmet Âkif’in bütün eserlerine sinen temel fikir "ye’se (ümitsizliğe) kapılmamak ve azimle çalışmaktır." En ağır tarihsel bunalımlarda dahi topluma diri bir irade aşılayan bu söz, sınava ve hayata hazırlanan gençler için güçlü bir rehberdir.',
    glossary: [
      { term: 'Âti', meaning: 'Gelecek, istikbal.' },
      { term: 'Azim', meaning: 'Engeller karşısında yılmadan hedefe yürüme kararlılığı.' },
      { term: 'Ye’s', meaning: 'Derin umutsuzluk, karamsarlık.' }
    ],
    scenarioPrompt: 'Zor bir matematik veya fen konusunu birkaç kez deneyip yapamadığı için pes eden bir arkadaşına Âkif’in bu sözüyle destek olduğun bir konuşma sahnesi yaz.'
  },
  // 10 - Şiir (Türk & İslam, Orta)
  {
    id: 'ed-8-10',
    grade: 8,
    orderInGrade: 10,
    difficulty: 2,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Sürgün Ülkeden Başkentler Başkentine (Seçme Kıta)',
    author: 'Sezai Karakoç',
    era: 'Cumhuriyet Dönemi (1933–2021)',
    sourceBook: 'Gün Doğmadan',
    content: `Senin kalbinden sürgün oldum ilkin
Bütün sürgünlüklerim bir bakıma bu sürgünün bir süreği
Bütün törenlerin şölenlerin ayinlerin yortuların dışında
Sana geldim ayaklarına kapanmaya geldim

Af dilemeye geldim affa layık olmasam da
Uzatma dünya sürgünümü benim
Güneşi bahardan koparıp
Aşkın inancın ve umudun eşiğine bırakmaya geldim

Ey yeşil sarıklı ulu hocalar bunu bana öğretmediniz
Bu kesik dansa karşı bana bir şey öğretmediniz
Kadının üstün olduğu ama mutlu olmadığı
Günlere geldim bunu bana öğretmediniz`,
    literaryNote: 'Sezai Karakoç, İkinci Yeni’nin imgeli ve derin şiir dilini İslam medeniyetinin diriliş düşüncesiyle buluşturur. "Sürgün" ve "başkent" metaforları, insanın manevi köklerine duyduğu hasreti yüksek bir lirizmle dile getirir.',
    glossary: [
      { term: 'Lirizm', meaning: 'Duyguların coşkulu, içten ve derin bir estetikle ifade edilmesi.' },
      { term: 'Metafor (İstiare)', meaning: 'Bir kavramı başka bir varlığın imgesiyle derinleştirerek anlatma.' }
    ],
    scenarioPrompt: 'İnsanın kendi köklerine, değerlerine ve iç dünyasına dönüş yolculuğunu "ev, yol ve ışık" imgelerini kullanarak 6-8 dizelik bir serbest şiirle anlat.'
  },
  // 11 - Kitap Alıntısı (Türk & İslam, Orta)
  {
    id: 'ed-8-11',
    grade: 8,
    orderInGrade: 11,
    difficulty: 2,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Doğu ile Batı’yı Okumak ve Kendi Sesini Bulmak',
    author: 'Cemil Meriç',
    era: 'Cumhuriyet Dönemi (1916–1987)',
    sourceBook: 'Bu Ülke (Tematik Seçki)',
    content: `İnsan zihni, etrafına örülen önyargı duvarlarını yıktığı gün gerçek anlamda düşünmeye başlar. Kimi zaman yalnızca tek bir pencereden bakıp bütün dünyanın o dar çerçeveden ibaret olduğunu zannederiz. Oysa hakikat, ne körü körüne taklitte ne de dış dünyaya tamamen kapanmaktadır; hakikat, kendi köklerinden beslenerek bütün insanlığın birikimini eleştirel bir süzgeçten geçirebilmektedir.

Bir toplumun gençleri kendi dilinin inceliklerini, şairlerinin gönül dünyasını ve düşünürlerinin mirasını tanımazsa, başka kültürler karşısında özgüvenini yitirir. Kendi evini bilmeyen yolcu, gittiği yabancı şehirlerde hep kiracı kalır. Dilini zenginleştiren, kavramlarını derinleştiren ve tarihini bilinçle okuyan genç ise dünyanın neresine giderse gitsin kendi özgün sesini duyurabilir.

Bu yüzden okumak yalnızca boş vakitleri dolduran bir eğlence değildir; okumak, insanın kendi ufkunu genişletmesi ve düşüncelerini esaretten kurtarmasıdır. Her sağlam kitap, zihnimize dikilmiş yeni bir fidan ve geleceğe bırakılmış berrak bir ışıktır.`,
    literaryNote: 'Cemil Meriç, güçlü benzetmeler ("kendi evini bilmeyen yolcu", "önyargı duvarları") ile kültürel özgüven ve eleştirel okuma bilincini işler. LGS düzeyinde ana düşünce ve çıkarım becerisi kazandıran örnek bir düşünce yazısıdır.',
    glossary: [
      { term: 'Önyargı', meaning: 'Yeterli bilgi ve gözleme dayanmadan önceden verilen kalıp hüküm.' },
      { term: 'Ufuk', meaning: 'İnsanın anlayış, görüş ve hayal genişliği.' },
      { term: 'Taklit', meaning: 'Özgünlük üretmeden başkasını aynen kopyalama.' }
    ],
    scenarioPrompt: 'Hem kendi kültürünü iyi tanıyan hem de dünya bilim ve sanatını yakından takip eden bir gencin neden daha başarılı olacağını savunan 2 paragraflık bir deneme yaz.'
  },
  // 12 - Retorik (Dünya, Orta)
  {
    id: 'ed-8-12',
    grade: 8,
    orderInGrade: 12,
    difficulty: 2,
    genre: 'retorik',
    tradition: 'dunya',
    title: 'Sorgulanmamış Hayat Üzerine Savunma',
    author: 'Sokrates (Aktaran: Platon)',
    era: 'Antik Yunan (MÖ 469–399)',
    sourceBook: 'Sokrates’in Savunması',
    content: `Ey dinleyiciler! Bir insanın hayatta en çok özen göstermesi gereken şey, servetini artırmak ya da yalnızca başkalarının gözünde yüksek bir şöhrete ulaşmak değildir. Asıl özen, ruhun olabildiğince iyi, dürüst ve bilge kılınmasına gösterilmelidir. Çünkü erdem servetten doğmaz; aksine insan için gerçek değer taşıyan her türlü iyilik, erdemli bir karakterden doğar.

Ben sizleri yalnızca bildiğini sanan alışkanlıkları sorgulamaya çağırıyorum. Hiç düşünmeden, araştırmadan ve kendi vicdanına sormadan sürüklenen bir hayat, insana yakışan gerçek bir yaşayış değildir. Sorular sormaktan korkmayın; çünkü doğru soru, hakikate açılan en güvenilir kapıdır.`,
    literaryNote: 'Sokrates’in savunması, dünya retorik tarihinin temel metinlerinden biridir. Maddi kazanç ile erdem arasında kurduğu net öncelik sıralaması, hitabete sarsıcı bir ahlaki ağırlık kazandırır.',
    glossary: [
      { term: 'Erdem', meaning: 'Doğruluk, cesaret, adalet ve merhamet gibi yüksek ahlaki nitelikler.' },
      { term: 'Savunma (Apologia)', meaning: 'Bir kişinin ilkelerini ve doğrularını topluluk önünde delilleriyle açıklaması.' }
    ],
    scenarioPrompt: 'Sınıfta "Başarı yalnızca yüksek not ve kazanç mıdır, yoksa erdemli bir insan olmak mı?" tartışmasında Sokrates’in görüşünü günümüz örnekleriyle destekleyen bir konuşma hazırla.'
  },
  // 13 - Vecize (Türk & İslam, Orta)
  {
    id: 'ed-8-13',
    grade: 8,
    orderInGrade: 13,
    difficulty: 2,
    genre: 'vecize',
    tradition: 'turk_islam',
    title: 'İlim, Edep ve Medeniyet',
    author: 'İbn Haldûn',
    era: '14. Yüzyıl İslam Düşüncesi (1332–1406)',
    sourceBook: 'Mukaddime',
    content: `Coğrafya ve şartlar insanı etkiler, fakat toplumları asıl ayakta tutan şey dayanışma ruhu (asabiyet), adalet ve ilimdir. Zulüm ve haksızlık, medeniyetin harap olmasının en kesin habercisidir.`,
    literaryNote: 'Modern sosyoloji ve tarih felsefesinin öncüsü İbn Haldûn, Mukaddime’de toplumların yükseliş ve çöküş yasalarını akılcı bir gözlemle ortaya koyar. Adaletin yalnızca bireysel değil, toplumsal bir varoluş şartı olduğunu vurgular.',
    glossary: [
      { term: 'Asabiyet', meaning: 'Bir toplumu bir arada tutan güçlü dayanışma ve aidiyet bilinci.' },
      { term: 'Harap Olmak', meaning: 'Yıkılmak, düzenini ve canlılığını yitirmek.' }
    ],
    scenarioPrompt: 'Bir okulun veya mahallenin huzurlu ve başarılı olması için dayanışma ve adaletin neden vazgeçilmez olduğunu 1 paragraflık bir örnek olayla anlat.'
  },
  // 14 - Şiir (Türk & İslam, Derinlik)
  {
    id: 'ed-8-14',
    grade: 8,
    orderInGrade: 14,
    difficulty: 3,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Bâkî’nin Veda ve Hoş Sadâ Gazeli',
    author: 'Bâkî',
    era: '16. Yüzyıl Divan Edebiyatı (1526–1600)',
    sourceBook: 'Bâkî Divanı',
    content: `Âvâzeyi bu âleme Dâvûd gibi sal
Bâkî kalan bu kubbede bir hoş sadâ imiş

Fermân-ı aşka cân iledür inkiyâdumuz
Hükm-i kazâya zerre kadar yok inâdumuz

Baş eğmezüz edânîye dünyâ-yı dûn içün
Allâh’adur tevekkülümüz i’timâdumuz

(Günümüz Türkçesiyle: Sesini bu dünyaya Hz. Davut’un güzel sedası gibi duyur; çünkü bu gök kubbede kalıcı olan tek şey geride bırakılan hoş bir sestir. Biz alçak dünya menfaati için değersiz kimselere baş eğmeyiz; bizim güvenimiz ve dayanağımız yalnızca Allah’adır.)`,
    literaryNote: 'Şairler Sultanı (Sultânü’ş-Şuarâ) Bâkî, "Bâkî kalan bu kubbede bir hoş sadâ imiş" dizesinde kendi mahlasıyla (Bâkî: kalıcı olan) harika bir tevriye (çift anlamlılık) yapar. İnsan hayatının gelip geçiciliğine karşı güzel eser ve iz bırakmanın yüceliğini anlatır.',
    glossary: [
      { term: 'Hoş Sadâ', meaning: 'İnsanın ardından hayırla anılmasını sağlayan güzel iz, söz ve eser.' },
      { term: 'Tevriye', meaning: 'Bir sözü hem yakın hem uzak iki gerçek anlamını düşündürecek biçimde kullanma sanatı.' },
      { term: 'Tevekkül', meaning: 'Elinden gelen bütün gayreti gösterdikten sonra sonucu Allah’a güvenerek bırakma.' }
    ],
    scenarioPrompt: 'Mezuniyet yıllığına, bu okulda bırakmak istediğin "hoş sadâ"nın ne olacağını anlatan zarif bir veda metni yaz.'
  },
  // 15 - Kitap Alıntısı (Türk & İslam, Derinlik)
  {
    id: 'ed-8-15',
    grade: 8,
    orderInGrade: 15,
    difficulty: 3,
    genre: 'kitap_alintisi',
    tradition: 'turk_islam',
    title: 'Âsım’ın Nesli ve Bilimle Ahlakın Birleşimi',
    author: 'Mehmet Âkif Ersoy',
    era: 'Millî Edebiyat Dönemi (1873–1936)',
    sourceBook: 'Safahat – Âsım (Nesir Uyarlama)',
    content: `Hocazade, karşısındaki genç neslin gözlerindeki kıvılcımı görürken yalnızca geçmişin hatıralarıyla yetinmenin mümkün olmadığını biliyordu. Bir milletin yarınlara güvenle yürüyebilmesi için hem çağın en ileri ilim ve tekniğini kavraması hem de kendi yüreğindeki merhamet, edep ve vefa ateşini söndürmemesi gerekiyordu.

"Alınız ilmini Garb’ın, alınız san’atini; veriniz hem de mesâînize son sür’atini" diyerek gençlere açık bir istikamet çizdi. Bilim, teknoloji ve düzenli çalışma olmadan yalnızca iyi niyetle büyük zorlukların aşılamayacağını; buna karşılık ahlak ve vicdan olmadan da bilginin insanlığa huzur getiremeyeceğini vurguladı.

İşte Âsım’ın nesli, bu iki kanatla uçabilen gençlikti: Bir kanadında çağın en güçlü ilmi ve alın teri, diğer kanadında milletine ve bütün insanlığa karşı duyduğu derin sorumluluk bilinci. Bu iki kanat dengede durdukça hiçbir fırtına o yürüyüşü durduramazdı.`,
    literaryNote: 'Mehmet Âkif, "Âsım" karakteriyle ideal Türk gencinin portresini çizer: İlim ve sanatta çağın ilerisinde, ahlak ve karakterde köklerine bağlı. "İki kanat" metaforu, dengeli bir gençlik tasavvurunu berrak biçimde özetler.',
    glossary: [
      { term: 'Mesâî', meaning: 'Planlı çalışma, emek ve gayret.' },
      { term: 'İstikamet', meaning: 'Doğru yön, şaşmayan hedef çizgisi.' },
      { term: 'Tasavvur', meaning: 'Zihinde canlandırılan ideal tasarım ve vizyon.' }
    ],
    scenarioPrompt: 'Gelecekte seçmek istediğin meslekte hem alanının en yetkin uzmanı hem de topluma faydalı bir insan olmak için "iki kanat" hedefini anlatan bir vizyon metni yaz.'
  },
  // 16 - Şiir (Türk & İslam, Derinlik)
  {
    id: 'ed-8-16',
    grade: 8,
    orderInGrade: 16,
    difficulty: 3,
    genre: 'siir',
    tradition: 'turk_islam',
    title: 'Mona Rosa (Seçme Kıta)',
    author: 'Sezai Karakoç',
    era: 'Cumhuriyet Dönemi (1933–2021)',
    sourceBook: 'Gün Doğmadan',
    content: `Mona Rosa, siyah güller, ak güller;
Geyve’nin gülleri ve beyaz yatak.
Kanadı kırık kuş merhamet ister;
Ah, senin yüzünden kana batacak,
Mona Rosa, siyah güller, ak güller!

Açma pencereni perdeleri çek,
Mona Rosa seni görmemeliyim.
Bir bakışın ölmem için yetecek;
Anla Mona Rosa ben bir deliyim.
Açma pencereni perdeleri çek.

Zeytin ağaçları, söğüt gölgesi,
Bende çıkar güneş aydınlığına.
Bir nişan yüzüğü, bir kapı sesi...
Seni hatırlatır her zaman bana,
Zeytin ağaçları, söğüt gölgesi.`,
    literaryNote: 'Türk edebiyatının en meşhur akrostiş şiirlerinden olan Mona Rosa, klasik gül-bülbül imgesini modern bir iç duyarlılıkla yeniden yorumlar. Kıta başı ve sonundaki tekrar dizeleri şiire unutulmaz bir musiki ve ritim kazandırır.',
    glossary: [
      { term: 'Akrostiş', meaning: 'Dizelerin ilk harfleri yukarıdan aşağıya okunduğunda anlamlı bir ad veya söz oluşturan şiir biçimi.' },
      { term: 'İmge', meaning: 'Şairin duygu ve düşüncelerini özgün çağrışımlarla görünür kıldığı zihinsel resim.' }
    ],
    scenarioPrompt: 'Kendi belirlediğin anlamlı bir kavramın (örneğin: UMUT, VEFA, KİTAP, BARIŞ) baş harfleriyle kısa bir akrostiş şiir yaz ve kullandığın bir imgeyi 1 cümleyle açıkla.'
  },
  // 17 - Retorik (Türk & İslam, Derinlik)
  {
    id: 'ed-8-17',
    grade: 8,
    orderInGrade: 17,
    difficulty: 3,
    genre: 'retorik',
    tradition: 'turk_islam',
    title: 'Türkçenin Büyüsü ve Kelime Bilinci',
    author: 'Nihad Sâmi Banarlı',
    era: 'Cumhuriyet Dönemi (1907–1974)',
    sourceBook: 'Türkçenin Sırları (Seçme Uyarlama)',
    content: `Bir milletin dili, onun yüzyıllar boyunca işlediği, gönlünden süzüp çocuklarına emanet ettiği en kıymetli sanat eseridir. Kelimeler yalnızca kuru birer işaret değildir; her kelimenin içinde atalarımızın sevinci, hüznü, inceliği ve dünyaya bakış biçimi saklıdır. Dilini özenle koruyan ve kelimelerini yerli yerinde kullanan bir nesil, hem düşüncesini berraklaştırır hem de kendi kültürünün sesini geleceğe taşır.

Düşünce, kelimelerle kanatlanır; kelime hazinesi daralan bir zihin, derin duyguları ve karmaşık fikirleri ifade etmekte zorlanır. Bu yüzden okuduğunuz her güzel şiir, altını çizdiğiniz her zarif cümle ve günlük konuşmalarınızda seçtiğiniz her temiz Türkçe kelime, yalnızca bir ders başarısı değil, şahsiyetinizin en berrak aynasıdır.`,
    literaryNote: 'Nihad Sâmi Banarlı, Türkçeyi canlı bir kültür mirası olarak ele alır. "Düşünce kelimelerle kanatlanır" cümlesi, dil bilinci ile düşünsel derinlik arasındaki doğrudan ilişkiyi akılda kalıcı bir metaforla kurar.',
    glossary: [
      { term: 'Kelime Hazinesi', meaning: 'Bir kişinin bildiği, anladığı ve etkili biçimde kullanabildiği sözcük dağarcığı.' },
      { term: 'Berraklaşmak', meaning: 'Açık, duru ve anlaşılır hâle gelmek.' }
    ],
    scenarioPrompt: 'Günlük konuşmalarda yabancı kelimeler yerine güzel Türkçe karşılıklar kullanmanın önemini arkadaşlarına anlatan 2 kısa paragraflık ikna edici bir konuşma metni yaz.'
  },
  // 18 - Vecize (Dünya, Derinlik)
  {
    id: 'ed-8-18',
    grade: 8,
    orderInGrade: 18,
    difficulty: 3,
    genre: 'vecize',
    tradition: 'dunya',
    title: 'İnsan ve Eylem',
    author: 'Johann Wolfgang von Goethe',
    era: '18–19. Yüzyıl Alman Edebiyatı (1749–1832)',
    sourceBook: 'Özdeyişler ve Düşünceler',
    content: `Bilmek yetmez, uygulamak gerekir; istemek yetmez, harekete geçmek gerekir. İnsan her gün hiç olmazsa küçük bir ezgi dinlemeli, güzel bir şiir okumalı, seçkin bir tablo görmeli ve mümkünse birkaç anlamlı söz söylemelidir.`,
    literaryNote: 'Goethe, iki kısa cümlede hem iradenin eyleme dönüşmesini hem de ruhun günlük sanat ve edebiyatla beslenmesini öğütler. Estetik duyarlılığın yalnızca sanatçılar için değil, her insanın gündelik hayatı için bir ihtiyaç olduğunu hatırlatır.',
    glossary: [
      { term: 'İrade', meaning: 'Bir şeyi yapmaya karar verme ve o kararı uygulama gücü.' },
      { term: 'Duyarlılık', meaning: 'Güzelliğe, sanata ve insanî değerlere karşı ince algı açıklığı.' }
    ],
    scenarioPrompt: 'Goethe’nin önerisinden yola çıkarak bir öğrencinin haftalık "bilim + sanat + edebiyat" dengesini kurduğu 1 günlük ideal program ve kısa değerlendirme paragrafı yaz.'
  }
];
