// Okuma parçaları. {kelime} veya {metindeki hâli|listedeki kelime} biçiminde işaretlenen
// kelimeler uygulamada vurgulanır ve dokununca anlamı gösterilir.
const STORIES = [
  {
    id: "bees", title: "The Silent Decline of Bees", tr: "Arıların Sessiz Azalışı", topic: "Çevre",
    en: [
      "Over the past two decades, bee populations have {declined|decline} at an {unprecedented} rate. Scientists {attribute} this {phenomenon} to a combination of factors, {namely} pesticides, disease and the loss of natural {habitat}. {Although|although} bees are small, their role in agriculture is {vital}: they pollinate {approximately} one third of the crops we {consume}.",
      "Some chemicals used on farms do not kill bees directly, but they {interfere} with the insects' ability to find their way home. {Consequently|consequently}, entire colonies may {collapse} within weeks. {In addition|in addition}, warmer winters have {enabled|enable} parasites to {flourish}, which makes bees even more {vulnerable}.",
      "Governments have {launched|launch} several programmes to {tackle} the problem. Some countries have {prohibited|prohibit} the most {hazardous} pesticides, {whereas} others encourage farmers to plant wild flowers. Experts {emphasize} that these measures must be {sustained|sustain} for many years if they are to {yield} results.",
    ],
    trText: [
      "Son yirmi yılda arı popülasyonları eşi görülmemiş bir hızla azaldı. Bilim insanları bu olguyu birkaç etkenin birleşimine, yani pestisitlere, hastalıklara ve doğal yaşam alanlarının kaybına bağlıyor. Arılar küçük olsa da tarımdaki rolleri hayati önemdedir: tükettiğimiz ürünlerin yaklaşık üçte birini tozlaştırırlar.",
      "Çiftliklerde kullanılan bazı kimyasallar arıları doğrudan öldürmez, ancak bu böceklerin yuvalarının yolunu bulma yeteneğine müdahale eder. Sonuç olarak bütün koloniler haftalar içinde çökebilir. Buna ek olarak, daha ılık geçen kışlar parazitlerin çoğalmasına olanak sağlamış ve bu da arıları daha da savunmasız hâle getirmiştir.",
      "Hükümetler sorunu ele almak için çeşitli programlar başlattı. Bazı ülkeler en tehlikeli pestisitleri yasaklarken diğerleri çiftçileri kır çiçekleri ekmeye teşvik ediyor. Uzmanlar, sonuç vermeleri için bu önlemlerin uzun yıllar sürdürülmesi gerektiğini vurguluyor.",
    ],
  },
  {
    id: "sleep", title: "Sleep and Memory", tr: "Uyku ve Hafıza", topic: "Sağlık",
    en: [
      "For a long time, sleep was {perceived|perceive} as a passive state in which the brain simply rests. Recent research, {however}, {reveals|reveal} that sleep plays a {crucial} role in learning. During deep sleep, the brain {retains|retain} important information and {discards|discard} what is {trivial}.",
      "In one {comprehensive} study, students who slept after learning new words remembered {considerably} more of them the next day than those who stayed awake. {Hence|hence}, staying up all night before an exam may be {detrimental} {rather than} helpful.",
      "{Adequate|adequate} sleep also {enhances|enhance} concentration. Lack of sleep, {on the other hand}, makes people more {prone} to mistakes and can {undermine} their mood. Doctors {advocate} a {steady} routine: going to bed and waking up at the same time every day.",
    ],
    trText: [
      "Uzun süre uyku, beynin sadece dinlendiği pasif bir durum olarak algılandı. Ancak son araştırmalar, uykunun öğrenmede kritik bir rol oynadığını ortaya koyuyor. Derin uyku sırasında beyin önemli bilgileri muhafaza eder ve önemsiz olanları atar.",
      "Kapsamlı bir çalışmada, yeni kelimeleri öğrendikten sonra uyuyan öğrenciler ertesi gün, uyanık kalanlara göre bunların önemli ölçüde daha fazlasını hatırladı. Bu nedenle sınavdan önce bütün gece uyumamak yararlı olmaktan çok zararlı olabilir.",
      "Yeterli uyku konsantrasyonu da artırır. Öte yandan uykusuzluk insanları hatalara daha yatkın hâle getirir ve ruh hâllerini olumsuz etkileyebilir. Doktorlar düzenli bir rutini savunuyor: her gün aynı saatte yatıp aynı saatte kalkmak.",
    ],
  },
  {
    id: "plastic", title: "Plastic in the Ocean", tr: "Okyanustaki Plastik", topic: "Çevre",
    en: [
      "Every year, millions of tonnes of plastic are {discarded|discard} and {eventually} end up in the sea. Because plastic does not {break down} easily, it can {persist} in the water for hundreds of years. Sea animals often mistake it for food, and many of them die as a {consequence}.",
      "The problem is not {confined|confine} to large pieces. Tiny particles called microplastics have been {detected|detect} in fish, salt and even drinking water. Scientists are still trying to {figure out} how these particles {affect} human health.",
      "Many cities have decided to {phase out} single-use plastic bags. {Nevertheless|nevertheless}, experts argue that such steps are not {sufficient} {unless} people {cut down on} plastic in their daily lives.",
    ],
    trText: [
      "Her yıl milyonlarca ton plastik atılıyor ve sonunda denize ulaşıyor. Plastik kolayca parçalanmadığı için suda yüzlerce yıl kalabiliyor. Deniz hayvanları onu sıklıkla yiyecek sanıyor ve bunun sonucunda birçoğu ölüyor.",
      "Sorun büyük parçalarla sınırlı değil. Mikroplastik denen küçük parçacıklar balıklarda, tuzda ve hatta içme suyunda tespit edildi. Bilim insanları bu parçacıkların insan sağlığını nasıl etkilediğini hâlâ anlamaya çalışıyor.",
      "Birçok şehir tek kullanımlık plastik poşetleri aşamalı olarak kaldırmaya karar verdi. Yine de uzmanlar, insanlar günlük hayatlarında plastik kullanımını azaltmadıkça bu adımların yeterli olmadığını savunuyor.",
    ],
  },
  {
    id: "ai", title: "Artificial Intelligence at Work", tr: "İş Hayatında Yapay Zekâ", topic: "Teknoloji",
    en: [
      "Artificial intelligence is {transforming|transform} the way people work. Tasks that were once {tedious}, such as sorting documents, can now be {carried out|carry out} by software in seconds. {As a result|as a result}, many companies are able to {boost} their productivity.",
      "{Despite|despite} these benefits, the technology has become {controversial}. Critics fear that machines will {replace} millions of workers and that some jobs will become {obsolete}. Others {point out} that new technologies have always {generated|generate} new kinds of jobs as well.",
      "To {cope} with these changes, workers will need to {acquire} new skills throughout their lives. Schools, {likewise}, must {adapt} their programmes so that young people can {keep up with} the pace of change.",
    ],
    trText: [
      "Yapay zekâ insanların çalışma biçimini dönüştürüyor. Bir zamanlar sıkıcı olan, belgeleri sınıflandırmak gibi görevler artık yazılımlar tarafından saniyeler içinde yapılabiliyor. Sonuç olarak birçok şirket verimliliğini artırabiliyor.",
      "Bu faydalara rağmen teknoloji tartışmalı hâle geldi. Eleştirmenler makinelerin milyonlarca çalışanın yerini alacağından ve bazı mesleklerin modasının geçeceğinden korkuyor. Diğerleri ise yeni teknolojilerin her zaman yeni iş türleri de yarattığına dikkat çekiyor.",
      "Bu değişikliklerle başa çıkmak için çalışanların hayatları boyunca yeni beceriler edinmesi gerekecek. Okullar da aynı şekilde programlarını uyarlamalı ki gençler değişimin hızına ayak uydurabilsin.",
    ],
  },
  {
    id: "city", title: "The Lost City", tr: "Kayıp Şehir", topic: "Tarih",
    en: [
      "In 1911, an explorer {came across|come across} the ruins of an ancient city hidden in the mountains of Peru. The buildings had survived largely {intact}, {even though} they had been {abandoned|abandon} for nearly four centuries.",
      "Archaeologists have {devised|devise} various theories to {account for} the city's purpose. The most {plausible} one is that it was a royal estate. Its walls were built with such {precise} stonework that they have {withstood|withstand} many earthquakes.",
      "Today the site is visited by {roughly} a million tourists a year. This popularity, {however}, {threatens|threaten} the ruins, so the government has {imposed|impose} strict limits on the number of visitors.",
    ],
    trText: [
      "1911'de bir kâşif, Peru dağlarında saklı antik bir şehrin kalıntılarına rastladı. Binalar, yaklaşık dört yüzyıldır terk edilmiş olmalarına rağmen büyük ölçüde sağlam kalmıştı.",
      "Arkeologlar şehrin amacını açıklamak için çeşitli teoriler geliştirdi. En akla yatkın olanı, burasının bir kraliyet malikânesi olduğu. Duvarları öylesine kusursuz bir taş işçiliğiyle inşa edilmiş ki pek çok depreme dayanmış.",
      "Bugün burayı yılda kabaca bir milyon turist ziyaret ediyor. Ancak bu popülerlik kalıntıları tehdit ediyor; bu yüzden hükümet ziyaretçi sayısına katı sınırlar koydu.",
    ],
  },
  {
    id: "language", title: "Learning a Second Language", tr: "İkinci Bir Dil Öğrenmek", topic: "Eğitim",
    en: [
      "It is a common {misconception} that only children can {acquire} a foreign language successfully. {While|while} young learners do have certain advantages, adults can also {attain} a high level of fluency, {provided that} their practice is {consistent}.",
      "Research {implies|imply} that adults learn grammar {relatively} quickly because they can {interpret} rules and {deduce} patterns. {By contrast|by contrast}, children {rely} more on imitation and need much more exposure to the language.",
      "For adults, the main {drawback} is often a lack of time and the fear of making mistakes. Teachers {therefore} {foster} a relaxed atmosphere in which learners are not {reluctant} to speak.",
    ],
    trText: [
      "Yabancı bir dili yalnızca çocukların başarıyla edinebileceği yaygın bir yanılgıdır. Küçük öğrencilerin belli avantajları olsa da yetişkinler de pratikleri tutarlı olmak şartıyla yüksek bir akıcılık düzeyine ulaşabilir.",
      "Araştırmalar, yetişkinlerin kuralları yorumlayıp kalıpları çıkarabildikleri için dilbilgisini nispeten hızlı öğrendiğini gösteriyor. Buna karşılık çocuklar daha çok taklide dayanır ve dile çok daha fazla maruz kalmaya ihtiyaç duyar.",
      "Yetişkinler için asıl dezavantaj genellikle zaman eksikliği ve hata yapma korkusudur. Bu yüzden öğretmenler, öğrencilerin konuşmaktan çekinmediği rahat bir ortamı teşvik eder.",
    ],
  },
  {
    id: "water", title: "Water Scarcity", tr: "Su Kıtlığı", topic: "Çevre",
    en: [
      "Water is {essential} for life, yet it is becoming {scarce} in many parts of the world. {Due to|due to} population growth and climate change, demand for fresh water now {exceeds|exceed} supply in more than forty countries.",
      "Long periods of {drought} have {depleted|deplete} underground reserves, and farmers, whose {livelihood} depends on rain, are among the first to suffer. In the worst cases, water {shortage} has led to {famine}.",
      "Engineers have {come up with} several solutions. Some countries {utilize} desalination plants, which turn sea water into drinking water, {whereas} others {restrict} the use of water for gardens and swimming pools. All these measures, {however}, {entail} high costs.",
    ],
    trText: [
      "Su yaşam için temeldir, ancak dünyanın birçok yerinde kıt hâle geliyor. Nüfus artışı ve iklim değişikliği nedeniyle tatlı su talebi artık kırktan fazla ülkede arzı aşıyor.",
      "Uzun kuraklık dönemleri yer altı rezervlerini tüketti ve geçimi yağmura bağlı olan çiftçiler ilk zarar görenler arasında. En kötü durumlarda su kıtlığı açlığa yol açtı.",
      "Mühendisler birkaç çözüm geliştirdi. Bazı ülkeler deniz suyunu içme suyuna dönüştüren arıtma tesislerinden yararlanırken, diğerleri bahçeler ve yüzme havuzları için su kullanımını kısıtlıyor. Ancak bütün bu önlemler yüksek maliyetler gerektiriyor.",
    ],
  },
  {
    id: "vaccine", title: "Vaccines and Public Health", tr: "Aşılar ve Halk Sağlığı", topic: "Sağlık",
    en: [
      "Before vaccines were developed, diseases such as smallpox {wiped out|wipe out} entire communities. Thanks to a worldwide vaccination programme, smallpox was {eradicated|eradicate} in 1980, a {remarkable} achievement in the history of medicine.",
      "Vaccines {stimulate} the immune system to recognise a virus without causing the disease. When an {outbreak} {occurs|occur}, people who have been vaccinated are far less {susceptible} to infection.",
      "Like all medicines, vaccines may have {adverse} effects, but these are usually mild. Experts agree that the benefits far {outweigh} the risks. {Nonetheless|nonetheless}, some parents remain {reluctant} to vaccinate their children, which is why doctors {emphasize} the importance of {accurate} information.",
    ],
    trText: [
      "Aşılar geliştirilmeden önce çiçek hastalığı gibi hastalıklar bütün toplulukları yok ediyordu. Dünya çapında yürütülen bir aşı programı sayesinde çiçek hastalığının kökü 1980'de kazındı; bu, tıp tarihinde dikkate değer bir başarıydı.",
      "Aşılar, hastalığa yol açmadan bağışıklık sistemini bir virüsü tanıması için uyarır. Bir salgın meydana geldiğinde aşılanmış kişiler enfeksiyona çok daha az açıktır.",
      "Tüm ilaçlar gibi aşıların da olumsuz etkileri olabilir, ancak bunlar genellikle hafiftir. Uzmanlar faydaların risklerden çok daha ağır bastığı konusunda hemfikir. Yine de bazı ebeveynler çocuklarını aşılatmakta isteksiz; bu yüzden doktorlar doğru bilginin önemini vurguluyor.",
    ],
  },
  {
    id: "cities", title: "The Rise of Cities", tr: "Şehirlerin Yükselişi", topic: "Toplum",
    en: [
      "In 1950, less than a third of the world's population lived in cities. Today, the {vast} majority of people in {affluent} countries live in urban areas, and the same {trend} can be seen almost everywhere.",
      "Cities {enable} people to find jobs, education and health care more easily. {Moreover|moreover}, they are centres of innovation where new ideas {emerge} and {flourish}. {However|however}, {excessive} growth can also {give rise to} serious problems such as traffic, pollution and a {shortage} of housing.",
      "Urban planners believe that {sophisticated} public transport and green spaces can {mitigate} these problems. {Ultimately|ultimately}, the {welfare} of billions of people will depend on how well cities are designed.",
    ],
    trText: [
      "1950'de dünya nüfusunun üçte birinden azı şehirlerde yaşıyordu. Bugün varlıklı ülkelerdeki insanların büyük çoğunluğu kentsel alanlarda yaşıyor ve aynı eğilim neredeyse her yerde görülüyor.",
      "Şehirler insanların iş, eğitim ve sağlık hizmeti bulmasını kolaylaştırır. Üstelik yeni fikirlerin ortaya çıkıp geliştiği yenilik merkezleridir. Ancak aşırı büyüme trafik, kirlilik ve konut sıkıntısı gibi ciddi sorunlara da yol açabilir.",
      "Şehir plancıları gelişmiş toplu taşımanın ve yeşil alanların bu sorunları hafifletebileceğine inanıyor. Nihayetinde milyarlarca insanın refahı, şehirlerin ne kadar iyi tasarlandığına bağlı olacak.",
    ],
  },
  {
    id: "mars", title: "Exploring Mars", tr: "Mars'ı Keşfetmek", topic: "Bilim",
    en: [
      "For centuries, people have {contemplated|contemplate} the possibility of life on Mars. {Although|although} the planet is cold and {hostile} today, scientists {presume} that it once {possessed|possess} rivers and lakes.",
      "Several robots have been sent to {scrutinize} its surface. They have {obtained|obtain} rock samples and {detected|detect} traces of water ice. These findings have {reinforced|reinforce} the {hypothesis} that simple life forms may once have existed there.",
      "Sending humans to Mars, {however}, remains a {considerable} challenge. Astronauts would have to {endure} a journey of several months and would be {vulnerable} to dangerous radiation. {Therefore|therefore}, many experts believe that a crewed mission is not yet {feasible}.",
    ],
    trText: [
      "Yüzyıllardır insanlar Mars'ta yaşam olasılığını düşünüyor. Gezegen bugün soğuk ve yaşamaya elverişsiz olsa da bilim insanları onun bir zamanlar nehirlere ve göllere sahip olduğunu varsayıyor.",
      "Yüzeyini dikkatle incelemek için birkaç robot gönderildi. Bu robotlar kaya örnekleri elde etti ve su buzu izleri tespit etti. Bu bulgular, orada bir zamanlar basit yaşam formlarının var olmuş olabileceği hipotezini güçlendirdi.",
      "Ancak Mars'a insan göndermek hâlâ önemli bir zorluk. Astronotlar aylarca süren bir yolculuğa katlanmak zorunda kalır ve tehlikeli radyasyona karşı savunmasız olurlar. Bu nedenle birçok uzman, insanlı bir görevin henüz uygulanabilir olmadığını düşünüyor.",
    ],
  },
  {
    id: "social", title: "Social Media and Teenagers", tr: "Sosyal Medya ve Gençler", topic: "Psikoloji",
    en: [
      "Smartphones have become {ubiquitous}, and many teenagers spend several hours a day on social media. Psychologists are trying to {assess} how this habit {affects|affect} young people's mental health.",
      "Some studies suggest that {excessive} use {contributes|contribute} to anxiety and low self-esteem, {notably} among girls. Other studies, {in contrast}, have found only a {marginal} link, and they warn against {exaggerating|exaggerate} the risks.",
      "Most experts agree that social media is not harmful in itself; what matters is how it is used. {Instead of|instead of} banning phones, they {advocate} teaching teenagers to {distinguish} between healthy and unhealthy online behaviour.",
    ],
    trText: [
      "Akıllı telefonlar her yerde bulunur hâle geldi ve birçok genç günde birkaç saatini sosyal medyada geçiriyor. Psikologlar bu alışkanlığın gençlerin ruh sağlığını nasıl etkilediğini değerlendirmeye çalışıyor.",
      "Bazı araştırmalar aşırı kullanımın, özellikle kızlar arasında, kaygıya ve düşük özgüvene katkıda bulunduğunu öne sürüyor. Buna karşın diğer araştırmalar yalnızca küçük bir bağlantı buldu ve riskleri abartmaya karşı uyarıyor.",
      "Uzmanların çoğu, sosyal medyanın kendi başına zararlı olmadığı, önemli olanın nasıl kullanıldığı konusunda hemfikir. Telefonları yasaklamak yerine gençlere sağlıklı ve sağlıksız çevrim içi davranışları ayırt etmeyi öğretmeyi savunuyorlar.",
    ],
  },
  {
    id: "energy", title: "Renewable Energy", tr: "Yenilenebilir Enerji", topic: "Enerji",
    en: [
      "For more than a century, the world has {relied|rely} on coal, oil and gas. These fuels, {however}, {generate} large amounts of carbon {emissions|emission}, which are the main cause of global warming.",
      "Solar and wind power have become {viable} alternatives. The cost of solar panels has fallen {substantially}, and in some countries renewable sources already {account for} more than half of all electricity.",
      "The main {constraint} is that the sun does not always shine and the wind does not always blow. Engineers are {therefore} developing better batteries to store energy. If these efforts succeed, fossil fuels could be {phased out|phase out} within a few decades.",
    ],
    trText: [
      "Yüzyılı aşkın bir süredir dünya kömüre, petrole ve gaza bağımlı. Ancak bu yakıtlar, küresel ısınmanın ana nedeni olan büyük miktarda karbon salınımı üretiyor.",
      "Güneş ve rüzgâr enerjisi uygulanabilir alternatifler hâline geldi. Güneş panellerinin maliyeti büyük ölçüde düştü ve bazı ülkelerde yenilenebilir kaynaklar şimdiden tüm elektriğin yarısından fazlasını oluşturuyor.",
      "Asıl kısıtlama, güneşin her zaman parlamaması ve rüzgârın her zaman esmemesi. Bu yüzden mühendisler enerjiyi depolamak için daha iyi bataryalar geliştiriyor. Bu çabalar başarılı olursa fosil yakıtlar birkaç on yıl içinde aşamalı olarak bırakılabilir.",
    ],
  },
];
