/* Vellora - Tema (Koyu / Açık) ve Çoklu Dil (TR / EN / DE) Yönetim Katmanı */
window.VelloraI18n = (function () {
  'use strict';

  var THEME_KEY = 'vellora_theme';
  var LANG_KEY = 'vellora_lang';
  var SUPPORTED = ['tr', 'en', 'de'];

  /* ---------- Tema Yönetimi ---------- */
  function getSavedTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t === 'light' || t === 'dark') return t;
    } catch (e) {}
    return 'dark';
  }

  var currentTheme = getSavedTheme();
  document.documentElement.setAttribute('data-theme', currentTheme);

  function setTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    try { localStorage.setItem(THEME_KEY, currentTheme); } catch (e) {}
    updateThemeBtn();
    window.dispatchEvent(new CustomEvent('vellora:theme', { detail: { theme: currentTheme } }));
  }

  function toggleTheme() {
    setTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  /* ---------- Dil Yönetimi ---------- */
  function getSavedLang() {
    try {
      var l = localStorage.getItem(LANG_KEY);
      if (SUPPORTED.indexOf(l) > -1) return l;
    } catch (e) {}
    return 'tr';
  }

  var currentLang = getSavedLang();
  document.documentElement.setAttribute('lang', currentLang);

  /* Veritabanı / dinamik değer çeviri sözlükleri */
  var DATA_TR = {
    cats: {
      ekonomik: {
        tr: { name: 'Ekonomik Hatchback', desc: 'Şehir içi için akıllı seçim. Düşük yakıt tüketimi, kolay park ve uygun fiyat.' },
        en: { name: 'Economy Hatchback', desc: 'Smart choice for city driving. Low fuel consumption, easy parking, and great value.' },
        de: { name: 'Economy Kompakt', desc: 'Clevere Wahl für die Stadt. Niedriger Verbrauch, einfaches Parken und fairer Preis.' }
      },
      hibrit: {
        tr: { name: 'Hibrit Konfor', desc: 'Benzinli motor ve elektrik desteğiyle düşük tüketim, sessiz şehir sürüşü.' },
        en: { name: 'Hybrid Comfort', desc: 'Quiet urban driving and superior fuel economy with hybrid electric assistance.' },
        de: { name: 'Hybrid Komfort', desc: 'Leises Fahren in der Stadt und geringer Verbrauch dank Hybridantrieb.' }
      },
      sedan: {
        tr: { name: 'Prestige Sedan', desc: 'İş seyahatleri ve uzun yollar için konforlu, sessiz ve geniş iç hacimli sedan.' },
        en: { name: 'Prestige Sedan', desc: 'Refined, quiet, and spacious executive sedans built for business and highway comfort.' },
        de: { name: 'Prestige Limousine', desc: 'Komfortable, leise und geräumige Limousinen für Geschäftsreisen und Langstrecken.' }
      },
      suv: {
        tr: { name: 'Premium SUV', desc: 'Aile ve tatil için geniş bagaj, yüksek sürüş konumu ve her yola uygun yapı.' },
        en: { name: 'Premium SUV', desc: 'Commanding driving position, generous luggage space, and all-road versatility.' },
        de: { name: 'Premium SUV', desc: 'Erhöhte Sitzposition, großer Kofferraum und souveräne Vielseitigkeit auf jeder Strecke.' }
      },
      minivan: {
        tr: { name: 'Aile & Minivan', desc: '8 kişiye kadar yolcu ve geniş bagaj. Kalabalık aileler ve grup transferleri için ideal.' },
        en: { name: 'Family & VIP Van', desc: 'Up to 8 passengers with generous cargo room. Ideal for families and VIP group transfers.' },
        de: { name: 'Familien & VIP Van', desc: 'Bis zu 8 Sitzplätze und viel Stauraum. Ideal für Familien und Gruppentransfers.' }
      },
      elektrikli: {
        tr: { name: 'Elektrikli GT', desc: 'Sıfır emisyon, sessiz sürüş ve hızlı şarj desteği ile geleceğin yolculuğu.' },
        en: { name: 'Electric GT', desc: 'Zero emissions, instant torque, whisper-quiet cabin, and DC fast-charging support.' },
        de: { name: 'Elektro GT', desc: 'Null Emissionen, lautloser Antrieb und Schnellladefunktion für modernes Reisen.' }
      },
      luks: {
        tr: { name: 'Lüks Cabrio', desc: 'Özel günler ve unutulmaz yolculuklar için üstü açılabilir lüks coupe.' },
        en: { name: 'Luxury Convertible', desc: 'Open-top grand tourers and roadsters crafted for unforgettable occasions.' },
        de: { name: 'Luxus Cabrio', desc: 'Exklusive Cabriolets und Roadster für besondere Anlässe und Küstenrouten.' }
      }
    },
    colors: {
      'Beyaz': { en: 'White', de: 'Weiß' },
      'Mavi': { en: 'Iron Blue', de: 'Blau' },
      'Gümüş': { en: 'Silver', de: 'Silber' },
      'Turuncu': { en: 'Copper Orange', de: 'Kupferorange' },
      'Zümrüt Siyah': { en: 'Emerald Black', de: 'Smaragdschwarz' },
      'Kahve': { en: 'Bronze Brown', de: 'Bronzebraun' },
      'Antrasit Gri': { en: 'Anthracite Grey', de: 'Anthrazitgrau' },
      'Bronz': { en: 'Terra Bronze', de: 'Terra Bronze' },
      'Siyah': { en: 'Obsidian Black', de: 'Schwarz' },
      'Oltu Siyahı': { en: 'Oltu Black', de: 'Oltu-Schwarz' },
      'Kırmızı': { en: 'Crimson Red', de: 'Karmesinrot' },
      'Gri': { en: 'Titanium Grey', de: 'Titangrau' }
    },
    trans: {
      'Otomatik': { en: 'Automatic', de: 'Automatik' },
      'Manuel': { en: 'Manual', de: 'Schaltgetriebe' }
    },
    fuel: {
      'Benzin': { en: 'Petrol', de: 'Benzin' },
      'Dizel': { en: 'Diesel', de: 'Diesel' },
      'Hibrit': { en: 'Hybrid', de: 'Hybrid' },
      'Elektrik': { en: 'Electric', de: 'Elektro' }
    },
    extras: {
      driver: { tr: 'Ek sürücü', en: 'Additional driver', de: 'Zusatzfahrer' },
      seat: { tr: 'Bebek koltuğu', en: 'Child safety seat', de: 'Kindersitz' },
      full: { tr: 'Tam kasko', en: 'Full zero-deductible coverage', de: 'Vollkasko ohne SB' },
      delivery: { tr: 'Adrese teslimat', en: 'Doorstep delivery', de: 'Zustellung an Wunschadresse' },
      bike: { tr: 'Arka bagaj bisiklet taşıyıcı', en: 'Rear trunk bike carrier', de: 'Heck-Fahrradträger' },
      roofbox: { tr: 'Tavan port bagaj (420 Lt)', en: 'Aerodynamic roof box (420 L)', de: 'Dachbox (420 L)' },
      ski: { tr: 'Kayak taşıyıcı & kar zinciri', en: 'Ski rack & snow chains', de: 'Skiträger & Schneeketten' },
      wifi: { tr: 'Araç içi 5G Wi-Fi & şarj kiti', en: 'In-car 5G Wi-Fi & charger kit', de: '5G-WLAN & Lade-Kit' },
      pet: { tr: 'Evcil hayvan koltuk koruma kiti', en: 'Pet seat hammock & harness kit', de: 'Haustier-Schutzpaket' },
      cooler: { tr: '12V araç içi mini soğutucu dolap', en: '12V mini travel cooler', de: '12V Mini-Reisekühlbox' },
      hgs: { tr: 'Hızlı geçiş HGS & otoyol paketi', en: 'Fast-track HGS highway pass', de: 'HGS Maut- & Brückenpaket' }
    },
    extraNamesToKey: {
      'Ek sürücü': 'driver',
      'Bebek koltuğu': 'seat',
      'Tam kasko': 'full',
      'Adrese teslimat': 'delivery',
      'Arka bagaj bisiklet taşıyıcı': 'bike',
      'Tavan port bagaj (420 Lt)': 'roofbox',
      'Kayak taşıyıcı & kar zinciri': 'ski',
      'Araç içi 5G Wi-Fi & şarj kiti': 'wifi',
      'Evcil hayvan koltuk koruma kiti': 'pet',
      '12V araç içi mini soğutucu dolap': 'cooler',
      'Hızlı geçiş HGS & otoyol paketi': 'hgs'
    },
    locs: {
      'Elazığ Havalimanı': { en: 'Elazığ Airport', de: 'Flughafen Elazığ' },
      'Elazığ Terminal': { en: 'Elazığ Intercity Terminal', de: 'Busbahnhof Elazığ' },
      'Elazığ Fırat Üniversitesi': { en: 'Elazığ Fırat University', de: 'Fırat-Universität Elazığ' },
      'İstanbul Havalimanı': { en: 'Istanbul Airport (IST)', de: 'Flughafen Istanbul (IST)' },
      'Sabiha Gökçen Havalimanı': { en: 'Sabiha Gökçen Airport (SAW)', de: 'Flughafen Sabiha Gökçen' },
      'Ankara Esenboğa': { en: 'Ankara Esenboğa Airport', de: 'Flughafen Ankara Esenboğa' },
      'İzmir Adnan Menderes': { en: 'İzmir Adnan Menderes Airport', de: 'Flughafen İzmir' },
      'Antalya Havalimanı': { en: 'Antalya Airport', de: 'Flughafen Antalya' },
      'Bodrum Milas': { en: 'Bodrum Milas Airport', de: 'Flughafen Bodrum-Milas' }
    }
  };

  /* Statik ve dinamik arayüz metinleri */
  var UI = {
    tr: {
      pageTitle: 'Vellora Rent A Car | Premium Araç Kiralama',
      navFeatured: 'Öne Çıkanlar', navFleet: 'Filo', navEconomy: 'Ekonomik', navSuv: 'SUV',
      navElectric: 'Elektrikli', navLuxury: 'Lüks', navCampaigns: 'Kampanyalar',
      navServices: 'Hizmetler', navBooking: 'Rezervasyon', navBlog: 'Blog', navSupport: 'Destek', navFaq: 'SSS',
      blogKicker: 'Premium Blog', blogTitle: 'Premium Blog',
      blogSub: 'Rota önerileri, elektrikli sürüş ipuçları ve güvenli araç kiralama rehberleri.',
      blogTabTravel: 'Rota & Seyahat', blogTabEv: 'Elektrikli & Hibrit', blogTabGuide: 'Kiralama & Güvenlik',
      blogReadBtn: 'İçeriği Görüntüle', blogGoBtn: 'Bloga Git',
      blogShowAll: 'Tüm Blog İçeriklerini Gör ({n})', blogShowLess: 'Daha Az Göster',
      blogTipsHeading: 'Editörün Öne Çıkan İpuçları',
      blogBookCta: '{name} Araçları İncele & Kirala', blogAuthor: 'Vellora Editör Ekibi',
      navSearchTitle: 'Araç ara', navAccountTitle: 'Rezervasyonumu sorgula',
      themeToLight: 'Açık temaya geç', themeToDark: 'Koyu temaya geç', langLabel: 'Dil seçimi',
      offlineText: 'Sunucuya ulaşılamıyor. Klasörde node server.js komutunu çalıştırıp http://localhost:3000 adresini açın.',
      infobarText: 'Hafta sonu başlayan kiralamalarda %15 indirim. İlk rezervasyonda ek sürücü ücretsiz.',
      infobarLink: 'Hemen rezervasyon yap >',
      hero1Eyebrow: 'Yeni sezon filosu', hero1Title: 'Vellora Prestige', hero1Sub: 'Yolun tadını çıkarın.',
      moreLink: 'Detaylar >', bookLink: 'Kirala >',
      featKicker: 'Seçkin Filo Koleksiyonu', featHeading: 'Öne Çıkan Modeller',
      featSub: 'Şehir içi konfordan uzun yol prestijine uzanan güncel Vellora seçkisi.',
      featDetailBtn: 'Detayları İncele', featBookBtn: 'Hemen Kirala',
      perDay: ' / gün', perDayShort: '/gün', perDayFrom: " / gün'den", onceFee: ' tek sefer',
      hero2Title: 'SUV', hero2Sub1: 'Her yola, her yüke hazır.',
      hero2Sub2Pre: 'Günlük ', hero2Sub2Post: "'den başlayan fiyatlarla.",
      hero3Eyebrow: 'Sıfır emisyon', hero3Title: 'Elektrikli', hero3Sub: 'Sessiz. Güçlü. Geleceğin yolculuğu.',
      promo1Title: 'Ekonomik', promo1SubPre: 'Şehir içi için akıllı seçim. Günlük ', promo1SubPost: "'den.",
      promo2Title: 'Lüks & Cabrio', promo2Sub: 'Özel günler için unutulmaz bir deneyim.',
      promo3Title: 'Adrese teslimat', promo3SubPre: 'Aracınız istediğiniz adrese gelsin. Tek sefer ', promo3SubPost: '.',
      promo3Link: 'Nasıl çalışır >',
      promo4Title: '7/24 Yol yardımı', promo4Sub: 'Kasko ve yol yardımı tüm kiralamalara dahil.', promo4Link: 'Daha fazla bilgi >',
      catTitle: 'Filomuz', catSub: 'Her sınıftan farklı modeller. Beğendiğiniz aracı seçin, rezervasyona tek tıkla geçin.',
      allTab: 'Tümü', detailShort: 'Detay', rentShort: 'Kirala',
      pkEyebrow: 'Dönemsel & Uzun Dönem Fırsatlar', pkTitle: 'Kampanyalarımız',
      pkSub: 'Seçili Vellora modellerinde kısa ve uzun dönem kiralama ayrıcalıklarını keşfedin.',
      pkTabWeekend: 'Hafta Sonu %15', pkTabLong: 'Uzun Dönem', pkTabVip: 'VIP & Ek Sürücü',
      pkExploreBtn: 'Keşfet ve Kirala',
      srvEyebrow: 'Ekipman & Ayrıcalıklar', srvTitle: 'Hizmetlerimiz & Araç Aksesuarları',
      srvSub: 'Bagaj bisiklet taşıyıcısından tavan port bagaja, çocuk koltuğundan araç içi 5G Wi-Fi kitine kadar yolculuğunuzu kişiselleştirin.',
      srvTabSport: 'Bisiklet & Port Bagaj', srvTabFamily: 'Aile & Pati Dostu', srvTabTech: 'Teknoloji & Soğutucu', srvTabVip: 'VIP Teslimat & Kasko',
      srvAdd: '+ Pakete Ekle', srvAdded: '✓ Pakete Eklendi', srvGoBook: 'Rezervasyona Devam Et >',
      srvPickedCount: '{n} adet hizmet / aksesuar seçildi', srvFormPicked: 'Seçilen Ek Aksesuarlar: ', clearBtn: 'Temizle',
      whyTitle: 'Neden Vellora?', statVehicles: 'Araçlık modern filo', statLocations: 'Teslim noktası',
      statCategories: 'Farklı araç sınıfı', statSupport: 'Yol yardımı ve destek',
      bookTitle: 'Aracını seç, yola çık.', bookSub: 'Müsaitlik ve fiyat anında hesaplanır. Alıştan 24 saat öncesine kadar ücretsiz iptal.',
      lblFullname: 'Ad Soyad', phFullname: 'Ayşe Yılmaz',
      lblPhone: 'Telefon', phPhone: '05xx xxx xx xx',
      lblEmail: 'E-posta', optOptional: '(isteğe bağlı)', phEmail: 'ornek@mail.com',
      lblLocation: 'Teslim noktası', optChoose: 'Seçiniz',
      lblPickup: 'Alış tarihi', optPickupTime: '(saat 10:00)', lblDropoff: 'Teslim tarihi',
      lblCarClass: 'Araç sınıfı', lblModel: 'Model', optPickClassFirst: 'Önce araç sınıfı seçin',
      optAnyModel: 'Fark etmez (sınıftan herhangi bir model)', notAvail: ' · müsait değil',
      hintDefault: 'Müsaitliği görmek için nokta ve tarihleri seçin.',
      hintModelAvail: 'Seçtiğiniz tarihlerde bu noktada bu modelden {n} araç müsait.',
      hintClassAvail: 'Seçtiğiniz tarihlerde bu noktada bu sınıfta {n} araç müsait.',
      hintManyAvail: 'Bu tarihlerde {n} araç sınıfı müsait. Müsait olmayanlar listede pasif görünür.',
      hintNoneAvail: 'Bu tarihlerde bu noktada müsait araç yok. Başka bir tarih veya nokta deneyin.',
      lblAddress: 'Teslimat adresi', phAddress: 'Mahalle, cadde, bina no, ilçe / il',
      sumDuration: 'Süre', sumDaily: 'Günlük toplam', sumWeekend: 'Hafta sonu indirimi (%15)', sumTotal: 'Toplam',
      daysUnit: '{n} gün', seatsUnit: '{n} kişi', seatsCapUnit: '{n} kişilik', bagsUnit: '{n} bavul',
      classSuffix: '{name} sınıfı', insuranceBadge: 'Kasko & 7/24 Yardım',
      weekendWithPrice: 'Hafta sonu %15 indirimle: {p}/gün',
      previewAnyNote: 'Model seçmezseniz sınıftaki müsait bir araç atanır. {p}/gün',
      noteFirstFree: 'İlk rezervasyonunuza özel: ek sürücü ücretsiz.',
      noteEnterPhone: 'Telefon numaranızı girince ilk rezervasyon avantajı uygulanır.',
      noteWeekendApplied: 'Hafta sonu alış indirimi uygulandı.',
      noteDeliveryIncluded: 'Adrese teslimat tek sefer ücreti toplama dahildir.',
      submitBooking: 'Rezervasyonu tamamla', savingBooking: 'Rezervasyon kaydediliyor…',
      errFixFields: 'Lütfen işaretli alanları düzeltin.',
      errFullname: 'Lütfen ad ve soyadınızı girin.',
      errPhone: 'Geçerli bir cep telefonu girin (05xx xxx xx xx).',
      errEmail: 'E-posta adresi geçersiz.',
      errLocation: 'Teslim noktası seçin.',
      errCar: 'Araç sınıfı seçin.',
      errPickup: 'Alış tarihi seçin.',
      errDropoff: 'Teslim tarihi seçin.',
      errDropoffOrder: 'Teslim tarihi alış tarihinden sonra olmalı.',
      errAddress: 'Teslimat için açık adresinizi yazın.',
      errSupportName: 'Adınızı yazın.',
      errSupportMsg: 'Mesajınız en az 5 karakter olmalı.',
      myBookingsTitle: 'Rezervasyonlarım',
      resConfirmed: 'Rezervasyonunuz onaylandı',
      resConfirmedSub: 'Aşağıdaki kodu ve telefon numaranızı saklayın. Rezervasyonu bunlarla sorgulayabilir veya iptal edebilirsiniz.',
      copyCode: 'Kodu kopyala', copiedCode: 'Kopyalandı',
      statusActive: 'Aktif', statusCancelled: 'İptal edildi',
      rowCustomer: 'Müşteri', rowPayment: 'Ödeme',
      payPaidCard: 'Online Kart (•••• {last4}) · Ödendi',
      payPaidOnline: 'Online Kredi Kartı · Ödendi',
      payAtPickupBadge: 'Teslimatta POS ile Ödenecek',
      paySectionTitle: 'Ödeme Yöntemi', paySslBadge: '🔒 256-bit SSL & 3D Secure',
      payOnlineTitle: 'Online Kredi / Banka Kartı', payOnlineSub: 'Anında onay · 3D Secure güvencesi',
      payPickupTitle: 'Teslimatta Ödeme (POS)', payPickupSub: 'Şubede veya kapıda kredi kartı ile',
      cardVisHolderLbl: 'KART SAHİBİ', cardVisHolderDef: 'AD SOYAD',
      cardVisExpLbl: 'SON KULL.', cardVisExpDef: 'AA/YY',
      lblCardHolder: 'Kart üzerindeki ad soyad', phCardHolder: 'AYŞE YILMAZ',
      lblCardNumber: 'Kart numarası', lblCardExpiry: 'Son kullanma (AA/YY)', phCardExpiry: '08/29',
      lblCardCvv: 'CVV güvenlik kodu',
      cardSecNote: 'Kart numaranız ve CVV kodunuz sunucuda asla saklanmaz; yalnızca makbuz için son 4 hane kaydedilir.',
      pickupPosNote: 'Rezervasyonunuz hemen kesinleşir. Kiralama tutarı, araç teslimi sırasında şubemizde veya kapıda mobil POS cihazı ile sürücü adına kayıtlı kredi kartından tahsil edilir.',
      errCardHolder: 'Kart üzerindeki ad ve soyadı girin.',
      errCardNumber: 'Geçerli 16 haneli kart numarası girin.',
      errCardExpiry: 'Son kullanma tarihini AA/YY biçiminde girin.',
      errCardExpired: 'Kartın son kullanma tarihi geçmiş.',
      errCardCvv: 'Geçerli 3 veya 4 haneli CVV girin.',
      rowVehicle: 'Araç', rowPlate: 'Plaka', rowLocation: 'Teslim noktası', rowDate: 'Tarih',
      rowExtras: 'Ek hizmetler', rowAddress: 'Teslimat adresi', rowDiscount: 'İndirim', rowTotal: 'Toplam',
      freeTag: ' (ücretsiz)', cancelBtn: 'Rezervasyonu iptal et',
      cancelConfirm: '{code} kodlu rezervasyonu iptal etmek istiyor musunuz?',
      cancelExpiredNote: 'Ücretsiz iptal süresi (alıştan 24 saat önce) geçti. İptal için 0850 000 00 00 numaralı hattı arayın.',
      cancelUntilNote: 'Ücretsiz iptal: {d} tarihine kadar.',
      fleetCountChip: 'Filoda {n} araç', modelsInClass: '{name} sınıfındaki modeller',
      detailNote: 'Kasko ve 7/24 yol yardımı dahildir. Modeller "veya benzeri" olarak sunulur. Müsaitlik için rezervasyon formunda nokta ve tarih seçin.',
      bookThisModel: 'Bu modeli kirala', bookThisClass: 'Bu sınıfı kirala',
      searchTitle: 'Araç ara', searchPh: 'Örn. elektrikli, SUV, otomatik, 5 kişi…', searchEmpty: 'Sonuç bulunamadı. Başka bir arama deneyin.',
      lookupTitle: 'Rezervasyonumu sorgula', lookupDesc: 'Rezervasyon kodunuzu ve rezervasyonda kullandığınız telefon numarasını girin.',
      lookupCodeLbl: 'Rezervasyon kodu', lookupBtn: 'Sorgula', lookupErr: 'Kod ve telefon numarasını girin.',
      supportTitle: 'Size nasıl yardımcı olabiliriz?', supportSub: 'Mesajınız kayıt altına alınır, ekibimiz telefonla dönüş yapar.',
      lblSName: 'Adınız', lblSMsg: 'Mesajınız', phSMsg: 'Nasıl yardımcı olabiliriz?',
      supportSubmit: 'Mesajı gönder', supportSent: 'Mesajınız alındı. En kısa sürede sizi arayacağız.',
      directContact: 'Doğrudan ulaşın', directPhoneSub: '7/24 yol yardımı ve rezervasyon desteği',
      directMailSub: 'En geç 24 saat içinde yanıt',
      faqTitle: 'Merak Edilen Sorular',
      faqSub: 'Araç kiralama süreci, kampanyalar, teslimat ve iptal koşulları hakkında en sık sorulanlar.',
      faqCtaText: 'Başka bir sorunuz mu var? <strong>Vella Yapay Zeka Asistanı</strong> anında yanıtlamaya hazır.',
      faqAskVella: "Vella'ya Sor", faqWriteSupport: 'Destek Ekibine Yaz',
      footerTagline: 'Premium araç kiralamada şeffaf fiyat ve kesintisiz destek.',
      footerContactH: 'İletişim', footerRoadside: '7/24 yol yardımı',
      footerCorpH: 'Kurumsal', footerAbout: 'Hakkımızda', footerTerms: 'Kiralama koşulları', footerPrivacy: 'Gizlilik',
      footerDisclaimer: 'Bu site, Nesne Tabanlı Programlama dönem projesi kapsamında hazırlanmış bir tasarım prototipidir. Gösterilen marka, fiyat ve iletişim bilgileri örnek amaçlıdır. Araç görselleri yapay zeka ve açık lisanslı (Wikimedia Commons) kaynaklardan derlenmiştir. Sohbet asistanı yapay zeka (Gemini) ile desteklenmektedir.',
      vellaOnline: 'Gemini AI çevrimiçi', vellaLocal: 'Yerleşik asistan modu', vellaRole: 'AI asistan',
      vellaPh: 'Bir şey sorun…', vellaGoBook: '{name} için rezervasyona git',
      vellaWelcome: 'Merhaba, ben Vella, Vellora\'nın yapay zeka asistanıyım. 7 farklı araç sınıfımız ve 15 modelimiz arasından size uygun aracı bulmak, fiyat ve rezervasyon konusunda yardımcı olmak için buradayım.',
      vellaChips: [
        '6 kişiyiz, hangi araç uygun?',
        '3 günlük SUV ne kadar tutar?',
        'Ödeme ve kapıda POS var mı?',
        'Ehliyet ve yaş sınırı nedir?',
        'Elektrikli araç şarj ve menzil?',
        'Hafta sonu & uzun dönem indirimi?',
        'Hangi şubeler ve adrese teslimat var?',
        'Bebek koltuğu ve ek hizmetler neler?',
        'Elazığ ve Harput rotası için öneri?',
        'İptal ve kasko koşulları neler?'
      ],
      faqs: [
        ['Araç kiralamak için yaş sınırı ve ehliyet süresi şartı nedir?', 'Vellora filosundan araç kiralayabilmek için sürücünün en az 21 yaşında olması ve minimum 2 yıllık geçerli sürücü belgesine sahip olması gerekmektedir. Araç teslimi sırasında kimlik belgesi ve sürücü adına kayıtlı kredi kartı ibraz edilir.'],
        ['Hafta sonu %15 indirimi ve ücretsiz ek sürücü kampanyası nasıl uygulanır?', 'Herhangi bir kupon koduna gerek yoktur. Rezervasyon formunda alış gününü Cumartesi veya Pazar seçtiğinizde %15 hafta sonu indirimi otomatik düşülür. İlk kez kiralama yapan telefon numaralarında ise "Ek sürücü" seçeneği işaretlendiğinde ücret otomatik olarak 0 ₺ yansır.'],
        ['Rezervasyonumu ücretsiz olarak nasıl iptal edebilirim?', 'Alış saatinden (10:00) en az 24 saat öncesine kadar tüm rezervasyonlarınızı kesintisiz ve ücretsiz iptal edebilirsiniz. Üst menüdeki kullanıcı simgesine tıklayıp rezervasyon kodunuzu (VL-XXXXXX) ve telefon numaranızı girmeniz yeterlidir.'],
        ['Kasko, sigorta ve 7/24 yol yardımı günlük fiyata dahil mi?', 'Evet. Vellora\'da gördüğünüz tüm günlük kiralama fiyatlarına standart kasko güvencesi ve Türkiye genelinde 7/24 yol yardımı dahildir. Lastik patlaması, akü bitmesi veya arıza durumlarında 0850 000 00 00 hattımızdan anında destek alabilirsiniz.'],
        ['Aracı evime, otelime veya iş yerime teslim ediyor musunuz?', 'Evet. Rezervasyon formundaki ek hizmetler bölümünden "Adrese teslimat" seçeneğini işaretleyip açık adresinizi yazmanız yeterlidir. Tek seferlik teslimat ücretiyle aracınız alış günü saat 10:00\'da kapınıza getirilir.'],
        ['Seçtiğim modelin birebir aynısı mı teslim ediliyor?', 'Rezervasyon sırasında belirli bir model seçtiyseniz, seçtiğiniz teslim noktasında o modele ait müsait 23 VLR plakalı aracımız doğrudan sizin adınıza ayrılır. "Fark etmez" seçeneğini tercih ederseniz seçtiğiniz sınıftan müsait bir araç tahsis edilir.'],
        ['Yapay zeka asistanı Vella bana hangi konularda yardımcı olur?', 'Sağ alt köşedeki Vella simgesine tıklayarak yolcu sayınıza, bavul ihtiyacınıza, yakıt tercihinize veya bütçenize en uygun aracı saniyeler içinde öğrenebilir; Vella\'nın önerdiği aracı tek tıkla rezervasyon formuna aktarabilirsiniz.']
      ]
    },
    en: {
      pageTitle: 'Vellora Rent A Car | Premium Car Rental',
      navFeatured: 'Featured', navFleet: 'Fleet', navEconomy: 'Economy', navSuv: 'SUV',
      navElectric: 'Electric', navLuxury: 'Luxury', navCampaigns: 'Offers',
      navServices: 'Extras', navBooking: 'Book Now', navBlog: 'Blog', navSupport: 'Support', navFaq: 'FAQ',
      blogKicker: 'Premium Blog', blogTitle: 'Premium Blog',
      blogSub: 'Scenic routes, EV charging insights, and expert car rental guides.',
      blogTabTravel: 'Routes & Travel', blogTabEv: 'EV & Hybrid', blogTabGuide: 'Rental & Safety',
      blogReadBtn: 'View Content', blogGoBtn: 'Go to Blog',
      blogShowAll: 'View All Blog Articles ({n})', blogShowLess: 'Show Less',
      blogTipsHeading: 'Key Driving Takeaways',
      blogBookCta: 'Explore & Rent {name}', blogAuthor: 'Vellora Editorial Desk',
      navSearchTitle: 'Search vehicles', navAccountTitle: 'Manage my booking',
      themeToLight: 'Switch to light mode', themeToDark: 'Switch to dark mode', langLabel: 'Language',
      offlineText: 'Cannot reach server. Run node server.js in the project folder and open http://localhost:3000.',
      infobarText: '15% off weekend pickups. Free additional driver on your first booking.',
      infobarLink: 'Book now >',
      hero1Eyebrow: 'New season fleet', hero1Title: 'Vellora Prestige', hero1Sub: 'Enjoy every mile.',
      moreLink: 'Details >', bookLink: 'Rent >',
      featKicker: 'Curated Fleet Collection', featHeading: 'Featured Models',
      featSub: 'Explore Vellora’s signature lineup spanning urban comfort to executive grand touring.',
      featDetailBtn: 'View Details', featBookBtn: 'Rent Now',
      perDay: ' / day', perDayShort: '/day', perDayFrom: ' / day', onceFee: ' one-time',
      hero2Title: 'SUV', hero2Sub1: 'Ready for every road and every journey.',
      hero2Sub2Pre: 'Starting from ', hero2Sub2Post: ' per day.',
      hero3Eyebrow: 'Zero emissions', hero3Title: 'Electric', hero3Sub: 'Silent. Powerful. Built for tomorrow.',
      promo1Title: 'Economy', promo1SubPre: 'Smart urban mobility. From ', promo1SubPost: '/day.',
      promo2Title: 'Luxury & Convertible', promo2Sub: 'An unforgettable open-top driving experience.',
      promo3Title: 'Doorstep Delivery', promo3SubPre: 'Delivered straight to your address. One-time ', promo3SubPost: '.',
      promo3Link: 'How it works >',
      promo4Title: '24/7 Roadside Assist', promo4Sub: 'Comprehensive insurance and 24/7 assistance included.', promo4Link: 'Learn more >',
      catTitle: 'Our Fleet', catSub: 'Distinct models across 7 segments. Pick your favorite car and book in one click.',
      allTab: 'All', detailShort: 'Details', rentShort: 'Rent',
      pkEyebrow: 'Seasonal & Long-Term Privileges', pkTitle: 'Special Offers',
      pkSub: 'Discover exclusive short- and long-term rental privileges on selected Vellora models.',
      pkTabWeekend: 'Weekend 15% Off', pkTabLong: 'Long Term', pkTabVip: 'VIP & Extra Driver',
      pkExploreBtn: 'Explore & Rent',
      srvEyebrow: 'Gear & Concierge Packages', srvTitle: 'Services & Vehicle Accessories',
      srvSub: 'Customize your trip with rear bike racks, aerodynamic roof boxes, ISOFIX child seats, and in-car 5G Wi-Fi.',
      srvTabSport: 'Bike & Roof Box', srvTabFamily: 'Family & Pet Care', srvTabTech: '5G Wi-Fi & Cooler', srvTabVip: 'VIP Delivery & Cover',
      srvAdd: '+ Add Package', srvAdded: '✓ Added', srvGoBook: 'Continue to Booking >',
      srvPickedCount: '{n} service / accessory package(s) selected', srvFormPicked: 'Selected Accessories: ', clearBtn: 'Clear',
      whyTitle: 'Why Vellora?', statVehicles: 'Modern fleet vehicles', statLocations: 'Pickup hubs',
      statCategories: 'Vehicle classes', statSupport: 'Roadside assistance',
      bookTitle: 'Choose your car, hit the road.', bookSub: 'Live availability and instant pricing. Free cancellation up to 24 hours before pickup.',
      lblFullname: 'Full Name', phFullname: 'Jane Doe',
      lblPhone: 'Mobile Phone', phPhone: '05xx xxx xx xx',
      lblEmail: 'Email', optOptional: '(optional)', phEmail: 'name@example.com',
      lblLocation: 'Pickup Location', optChoose: 'Select',
      lblPickup: 'Pickup Date', optPickupTime: '(10:00 AM)', lblDropoff: 'Return Date',
      lblCarClass: 'Vehicle Class', lblModel: 'Specific Model', optPickClassFirst: 'Select a vehicle class first',
      optAnyModel: 'Any available model in this class', notAvail: ' · sold out',
      hintDefault: 'Select pickup location and dates to check live availability.',
      hintModelAvail: '{n} vehicle(s) of this model available at this hub for your dates.',
      hintClassAvail: '{n} vehicle(s) available in this class for your dates.',
      hintManyAvail: '{n} vehicle classes available for your dates. Unavailable ones are dimmed.',
      hintNoneAvail: 'No vehicles available for these dates at this hub. Try another date or hub.',
      lblAddress: 'Delivery Address', phAddress: 'Street, building no, district / hotel name',
      sumDuration: 'Duration', sumDaily: 'Base & Extras', sumWeekend: 'Weekend Discount (15%)', sumTotal: 'Total',
      daysUnit: '{n} day(s)', seatsUnit: '{n} seats', seatsCapUnit: '{n}-seater', bagsUnit: '{n} bags',
      classSuffix: '{name} Class', insuranceBadge: 'Insurance & 24/7 Assist',
      weekendWithPrice: 'Weekend 15% off: {p}/day',
      previewAnyNote: 'An available vehicle in this class will be assigned. {p}/day',
      noteFirstFree: 'First-booking privilege: additional driver is free.',
      noteEnterPhone: 'Enter your phone number to unlock first-booking free additional driver.',
      noteWeekendApplied: '15% weekend pickup discount applied.',
      noteDeliveryIncluded: 'One-time doorstep delivery fee is included in total.',
      submitBooking: 'Complete Reservation', savingBooking: 'Confirming reservation…',
      errFixFields: 'Please check the highlighted fields.',
      errFullname: 'Please enter your first and last name.',
      errPhone: 'Enter a valid mobile number (05xx xxx xx xx).',
      errEmail: 'Invalid email address.',
      errLocation: 'Please select a pickup location.',
      errCar: 'Please select a vehicle class.',
      errPickup: 'Please select a pickup date.',
      errDropoff: 'Please select a return date.',
      errDropoffOrder: 'Return date must be after pickup date.',
      errAddress: 'Please enter a full delivery address.',
      errSupportName: 'Please enter your name.',
      errSupportMsg: 'Message must be at least 5 characters.',
      myBookingsTitle: 'My Reservations',
      resConfirmed: 'Reservation Confirmed',
      resConfirmedSub: 'Save your booking code and phone number below to look up or cancel anytime.',
      copyCode: 'Copy Code', copiedCode: 'Copied',
      statusActive: 'Active', statusCancelled: 'Cancelled',
      rowCustomer: 'Renter', rowPayment: 'Payment',
      payPaidCard: 'Online Card (•••• {last4}) · Paid',
      payPaidOnline: 'Online Card · Paid',
      payAtPickupBadge: 'Pay at Pickup (POS)',
      paySectionTitle: 'Payment Method', paySslBadge: '🔒 256-bit SSL & 3D Secure',
      payOnlineTitle: 'Online Credit / Debit Card', payOnlineSub: 'Instant confirmation · 3D Secure',
      payPickupTitle: 'Pay at Pickup (POS)', payPickupSub: 'By credit card at branch or doorstep',
      cardVisHolderLbl: 'CARDHOLDER', cardVisHolderDef: 'FULL NAME',
      cardVisExpLbl: 'EXPIRES', cardVisExpDef: 'MM/YY',
      lblCardHolder: 'Cardholder Name', phCardHolder: 'JANE DOE',
      lblCardNumber: 'Card Number', lblCardExpiry: 'Expiry Date (MM/YY)', phCardExpiry: '08/29',
      lblCardCvv: 'CVV Security Code',
      cardSecNote: 'Your full card number and CVV are never stored on our server; only the last 4 digits are kept for your receipt.',
      pickupPosNote: 'Your reservation is confirmed immediately. Payment is collected via POS terminal using a credit card in the driver’s name upon pickup or doorstep delivery.',
      errCardHolder: 'Please enter the cardholder’s first and last name.',
      errCardNumber: 'Please enter a valid 16-digit card number.',
      errCardExpiry: 'Enter expiry date as MM/YY.',
      errCardExpired: 'This card has expired.',
      errCardCvv: 'Enter a valid 3 or 4-digit CVV code.',
      rowVehicle: 'Vehicle', rowPlate: 'License Plate', rowLocation: 'Pickup Hub', rowDate: 'Schedule',
      rowExtras: 'Extras', rowAddress: 'Delivery Address', rowDiscount: 'Discount', rowTotal: 'Total',
      freeTag: ' (free)', cancelBtn: 'Cancel Reservation',
      cancelConfirm: 'Are you sure you want to cancel reservation {code}?',
      cancelExpiredNote: 'Free cancellation window (24h prior to pickup) has passed. Call 0850 000 00 00.',
      cancelUntilNote: 'Free cancellation until {d}.',
      fleetCountChip: '{n} in fleet', modelsInClass: 'Models in {name}',
      detailNote: 'Comprehensive insurance and 24/7 roadside assistance included. Select hub and dates below to check live stock.',
      bookThisModel: 'Rent This Model', bookThisClass: 'Rent This Class',
      searchTitle: 'Search Fleet', searchPh: 'e.g. electric, SUV, automatic, 5 seats…', searchEmpty: 'No matching vehicles found.',
      lookupTitle: 'Manage My Booking', lookupDesc: 'Enter your reservation code and the phone number used during booking.',
      lookupCodeLbl: 'Reservation Code', lookupBtn: 'Look Up', lookupErr: 'Please enter both reservation code and phone number.',
      supportTitle: 'How can we help you?', supportSub: 'Your message is logged directly to our desk and our team will call you back.',
      lblSName: 'Your Name', lblSMsg: 'Your Message', phSMsg: 'How can we assist you?',
      supportSubmit: 'Send Message', supportSent: 'Message received. Our team will reach out shortly.',
      directContact: 'Direct Contact', directPhoneSub: '24/7 roadside & reservation desk',
      directMailSub: 'Response within 24 hours',
      faqTitle: 'Frequently Asked Questions',
      faqSub: 'Everything you need to know about rental requirements, discounts, doorstep delivery, and cancellation.',
      faqCtaText: 'Still have questions? <strong>Vella AI Assistant</strong> is ready to answer instantly.',
      faqAskVella: 'Ask Vella AI', faqWriteSupport: 'Contact Support',
      footerTagline: 'Transparent pricing and 24/7 concierge support in premium car rental.',
      footerContactH: 'Contact', footerRoadside: '24/7 roadside assistance',
      footerCorpH: 'Company', footerAbout: 'About Us', footerTerms: 'Rental Terms', footerPrivacy: 'Privacy Policy',
      footerDisclaimer: 'This platform is an Object-Oriented Programming term project prototype. Brand, pricing, and contact details are illustrative. Vehicle imagery is curated from AI studio renders and Wikimedia Commons; Vella chat is powered by Google Gemini.',
      vellaOnline: 'Gemini AI online', vellaLocal: 'Built-in assistant mode', vellaRole: 'AI Concierge',
      vellaPh: 'Ask Vella anything…', vellaGoBook: 'Book {name}',
      vellaWelcome: 'Hello! I am Vella, Vellora\'s AI concierge. Ask me for vehicle recommendations across our 7 classes and 15 models, live pricing, accessories, or cancellation rules.',
      vellaChips: [
        'Best car for 6 people?',
        'How much is a 3-day SUV rental?',
        'How does payment / POS work?',
        'Age & license requirements?',
        'EV range & charging guide?',
        'Weekend & 7+ day discounts?',
        'Pickup hubs & doorstep delivery?',
        'Child seat, Wi-Fi & accessories?',
        'Elazığ & Harput route tips?',
        'Free cancellation & insurance?'
      ],
      faqs: [
        ['What are the minimum age and driver’s license requirements?', 'Drivers must be at least 21 years old and hold a valid driver’s license for a minimum of 2 years. A valid ID/passport and a credit card in the driver’s name are required at pickup.'],
        ['How do the 15% weekend discount and free additional driver work?', 'No promo code is needed. Selecting a Saturday or Sunday pickup automatically deducts 15%. First-time customers automatically receive the "Additional driver" option for 0 ₺ when entering their phone number.'],
        ['How can I cancel my reservation for free?', 'You can cancel free of charge up to 24 hours before pickup (10:00 AM). Simply click the account icon in the top bar and enter your booking code (VL-XXXXXX) and phone number.'],
        ['Are insurance and 24/7 roadside assistance included in daily rates?', 'Yes. Every daily rate on Vellora includes standard comprehensive coverage and nationwide 24/7 roadside support via 0850 000 00 00.'],
        ['Do you deliver vehicles to homes, hotels, or campuses?', 'Yes. Check "Doorstep delivery" in the booking form and enter your address. Your car will be delivered right to your door at 10:00 AM on pickup day for a flat one-time fee.'],
        ['Will I receive the exact vehicle model I select?', 'If you pick a specific model, an available 23 VLR-plated vehicle of that exact model at your chosen hub is reserved for you. Choosing "Any model" assigns an available vehicle from that class.'],
        ['How can Vella AI Assistant help me?', 'Click the Vella icon in the bottom-right corner to get instant recommendations based on passenger count, luggage, fuel type, or budget—and jump straight to booking in one click.']
      ]
    },
    de: {
      pageTitle: 'Vellora Rent A Car | Premium Autovermietung',
      navFeatured: 'Highlights', navFleet: 'Flotte', navEconomy: 'Economy', navSuv: 'SUV',
      navElectric: 'Elektro', navLuxury: 'Luxus', navCampaigns: 'Angebote',
      navServices: 'Extras', navBooking: 'Buchen', navBlog: 'Blog', navSupport: 'Kontakt', navFaq: 'FAQ',
      blogKicker: 'Premium Blog', blogTitle: 'Premium Blog',
      blogSub: 'Routentipps, Ratgeber für Elektroautos und sicheres Mieten.',
      blogTabTravel: 'Routen & Reise', blogTabEv: 'Elektro & Hybrid', blogTabGuide: 'Miete & Sicherheit',
      blogReadBtn: 'Inhalt ansehen', blogGoBtn: 'Zum Blog',
      blogShowAll: 'Alle Blogbeiträge ansehen ({n})', blogShowLess: 'Weniger anzeigen',
      blogTipsHeading: 'Wichtige Praxistipps',
      blogBookCta: '{name} entdecken & mieten', blogAuthor: 'Vellora Redaktion',
      navSearchTitle: 'Fahrzeug suchen', navAccountTitle: 'Buchung verwalten',
      themeToLight: 'Zum hellen Modus wechseln', themeToDark: 'Zum dunklen Modus wechseln', langLabel: 'Sprache',
      offlineText: 'Server nicht erreichbar. Bitte node server.js starten und http://localhost:3000 öffnen.',
      infobarText: '15 % Wochenendrabatt bei Abholung Sa/So. Kostenloser Zusatzfahrer bei Ihrer ersten Buchung.',
      infobarLink: 'Jetzt buchen >',
      hero1Eyebrow: 'Flotte der neuen Saison', hero1Title: 'Vellora Prestige', hero1Sub: 'Genießen Sie jede Fahrt.',
      moreLink: 'Details >', bookLink: 'Mieten >',
      featKicker: 'Exklusive Flottenkollektion', featHeading: 'Ausgewählte Modelle',
      featSub: 'Vom wendigen Stadtkomfort bis zur repräsentativen Langstrecken-Limousine.',
      featDetailBtn: 'Details ansehen', featBookBtn: 'Jetzt mieten',
      perDay: ' / Tag', perDayShort: '/Tag', perDayFrom: ' / Tag', onceFee: ' einmalig',
      hero2Title: 'SUV', hero2Sub1: 'Bereit für jede Strecke und jedes Gepäck.',
      hero2Sub2Pre: 'Schon ab ', hero2Sub2Post: ' pro Tag.',
      hero3Eyebrow: 'Null Emissionen', hero3Title: 'Elektro', hero3Sub: 'Leise. Kraftvoll. Die Zukunft erfahren.',
      promo1Title: 'Economy', promo1SubPre: 'Clever durch die Stadt. Ab ', promo1SubPost: '/Tag.',
      promo2Title: 'Luxus & Cabrio', promo2Sub: 'Unvergessliche Momente unter freiem Himmel.',
      promo3Title: 'Zustellung', promo3SubPre: 'Direkt an Ihre Wunschadresse. Einmalig ', promo3SubPost: '.',
      promo3Link: 'So funktioniert’s >',
      promo4Title: '24/7 Pannenhilfe', promo4Sub: 'Vollkasko-Schutz und Pannenhilfe immer inklusive.', promo4Link: 'Mehr erfahren >',
      catTitle: 'Unsere Flotte', catSub: '15 Modelle in 7 Fahrzeugklassen. Wählen Sie Ihr Wunschfahrzeug mit einem Klick.',
      allTab: 'Alle', detailShort: 'Details', rentShort: 'Mieten',
      pkEyebrow: 'Saison- & Langzeitvorteile', pkTitle: 'Unsere Angebote',
      pkSub: 'Entdecken Sie attraktive Kurz- und Langzeitkonditionen für ausgewählte Vellora-Modelle.',
      pkTabWeekend: 'Wochenende -15%', pkTabLong: 'Langzeitmiete', pkTabVip: 'VIP & Zusatzfahrer',
      pkExploreBtn: 'Entdecken & Mieten',
      srvEyebrow: 'Zubehör & VIP-Services', srvTitle: 'Services & Fahrzeugzubehör',
      srvSub: 'Fahrradträger, Dachboxen, ISOFIX-Kindersitze oder unbegrenztes 5G-WLAN individuell hinzubuchen.',
      srvTabSport: 'Fahrrad & Dachbox', srvTabFamily: 'Familie & Haustier', srvTabTech: '5G-WLAN & Kühlbox', srvTabVip: 'VIP-Lieferung & Schutz',
      srvAdd: '+ Hinzufügen', srvAdded: '✓ Ausgewählt', srvGoBook: 'Weiter zur Buchung >',
      srvPickedCount: '{n} Service- / Zubehörpaket(e) ausgewählt', srvFormPicked: 'Gewähltes Zubehör: ', clearBtn: 'Zurücksetzen',
      whyTitle: 'Warum Vellora?', statVehicles: 'Moderne Fahrzeuge', statLocations: 'Abholstationen',
      statCategories: 'Fahrzeugklassen', statSupport: 'Pannenhilfe & Support',
      bookTitle: 'Fahrzeug wählen & starten.', bookSub: 'Live-Verfügbarkeit und Sofortpreis. Kostenlose Stornierung bis 24 Std. vor Abholung.',
      lblFullname: 'Vor- und Nachname', phFullname: 'Max Mustermann',
      lblPhone: 'Telefonnummer', phPhone: '05xx xxx xx xx',
      lblEmail: 'E-Mail', optOptional: '(optional)', phEmail: 'name@beispiel.de',
      lblLocation: 'Abholstation', optChoose: 'Bitte wählen',
      lblPickup: 'Abholdatum', optPickupTime: '(10:00 Uhr)', lblDropoff: 'Rückgabedatum',
      lblCarClass: 'Fahrzeugklasse', lblModel: 'Wunschmodell', optPickClassFirst: 'Zuerst Fahrzeugklasse wählen',
      optAnyModel: 'Beliebiges Modell dieser Klasse', notAvail: ' · ausgebucht',
      hintDefault: 'Wählen Sie Station und Zeitraum für die Live-Verfügbarkeit.',
      hintModelAvail: '{n} Fahrzeug(e) dieses Modells im gewählten Zeitraum verfügbar.',
      hintClassAvail: '{n} Fahrzeug(e) in dieser Klasse im gewählten Zeitraum verfügbar.',
      hintManyAvail: '{n} Fahrzeugklassen verfügbar. Ausgebuchte Klassen sind deaktiviert.',
      hintNoneAvail: 'Keine Fahrzeuge im gewählten Zeitraum verfügbar. Bitte anderes Datum wählen.',
      lblAddress: 'Zustelladresse', phAddress: 'Straße, Hausnummer, Stadtteil / Hotel',
      sumDuration: 'Mietdauer', sumDaily: 'Mietpreis & Extras', sumWeekend: 'Wochenendrabatt (15%)', sumTotal: 'Gesamtbetrag',
      daysUnit: '{n} Tag(e)', seatsUnit: '{n} Sitze', seatsCapUnit: '{n}-Sitzer', bagsUnit: '{n} Koffer',
      classSuffix: 'Klasse {name}', insuranceBadge: 'Kasko & 24/7 Hilfe',
      weekendWithPrice: 'Wochenende -15%: {p}/Tag',
      previewAnyNote: 'Ein verfügbares Fahrzeug dieser Klasse wird zugeteilt. {p}/Tag',
      noteFirstFree: 'Neukundenvorteil: Zusatzfahrer kostenlos.',
      noteEnterPhone: 'Telefonnummer eingeben, um den kostenlosen Zusatzfahrer zu aktivieren.',
      noteWeekendApplied: '15 % Wochenendrabatt wurde abgezogen.',
      noteDeliveryIncluded: 'Einmalige Zustellgebühr im Gesamtpreis enthalten.',
      submitBooking: 'Buchung abschließen', savingBooking: 'Buchung wird gespeichert…',
      errFixFields: 'Bitte überprüfen Sie die markierten Felder.',
      errFullname: 'Bitte Vor- und Nachnamen eingeben.',
      errPhone: 'Bitte gültige Mobilnummer eingeben (05xx xxx xx xx).',
      errEmail: 'Ungültige E-Mail-Adresse.',
      errLocation: 'Bitte Abholstation wählen.',
      errCar: 'Bitte Fahrzeugklasse wählen.',
      errPickup: 'Bitte Abholdatum wählen.',
      errDropoff: 'Bitte Rückgabedatum wählen.',
      errDropoffOrder: 'Rückgabedatum muss nach dem Abholdatum liegen.',
      errAddress: 'Bitte vollständige Zustelladresse eingeben.',
      errSupportName: 'Bitte Namen eingeben.',
      errSupportMsg: 'Nachricht muss mindestens 5 Zeichen lang sein.',
      myBookingsTitle: 'Meine Buchungen',
      resConfirmed: 'Buchung bestätigt',
      resConfirmedSub: 'Bewahren Sie Ihren Buchungscode und Ihre Telefonnummer zur Abfrage oder Stornierung auf.',
      copyCode: 'Code kopieren', copiedCode: 'Kopiert',
      statusActive: 'Aktiv', statusCancelled: 'Storniert',
      rowCustomer: 'Mieter', rowPayment: 'Zahlung',
      payPaidCard: 'Online-Karte (•••• {last4}) · Bezahlt',
      payPaidOnline: 'Online-Kreditkarte · Bezahlt',
      payAtPickupBadge: 'Zahlung bei Abholung (POS)',
      paySectionTitle: 'Zahlungsart', paySslBadge: '🔒 256-Bit-SSL & 3D Secure',
      payOnlineTitle: 'Online per Kredit- / Debitkarte', payOnlineSub: 'Sofortbestätigung · 3D Secure',
      payPickupTitle: 'Zahlung bei Übergabe (POS)', payPickupSub: 'Per Kreditkarte in der Filiale oder an der Tür',
      cardVisHolderLbl: 'KARTENINHABER', cardVisHolderDef: 'VOR- NACHNAME',
      cardVisExpLbl: 'GÜLTIG BIS', cardVisExpDef: 'MM/JJ',
      lblCardHolder: 'Karteninhaber', phCardHolder: 'MAX MUSTERMANN',
      lblCardNumber: 'Kartennummer', lblCardExpiry: 'Gültig bis (MM/JJ)', phCardExpiry: '08/29',
      lblCardCvv: 'CVV-Prüfziffer',
      cardSecNote: 'Ihre vollständige Kartennummer und CVV werden niemals gespeichert; lediglich die letzten 4 Ziffern erscheinen auf dem Beleg.',
      pickupPosNote: 'Ihre Buchung wird sofort bestätigt. Die Zahlung erfolgt bei Fahrzeugübergabe bequem per POS-Terminal mit Kreditkarte.',
      errCardHolder: 'Bitte Vor- und Nachnamen des Karteninhabers eingeben.',
      errCardNumber: 'Bitte gültige 16-stellige Kartennummer eingeben.',
      errCardExpiry: 'Ablaufdatum im Format MM/JJ eingeben.',
      errCardExpired: 'Diese Karte ist abgelaufen.',
      errCardCvv: 'Bitte gültige 3- oder 4-stellige CVV eingeben.',
      rowVehicle: 'Fahrzeug', rowPlate: 'Kennzeichen', rowLocation: 'Station', rowDate: 'Zeitraum',
      rowExtras: 'Extras', rowAddress: 'Zustelladresse', rowDiscount: 'Rabatt', rowTotal: 'Gesamt',
      freeTag: ' (kostenlos)', cancelBtn: 'Buchung stornieren',
      cancelConfirm: 'Möchten Sie die Buchung {code} wirklich stornieren?',
      cancelExpiredNote: 'Kostenlose Stornierungsfrist (24 Std. vor Abholung) abgelaufen. Hotline: 0850 000 00 00.',
      cancelUntilNote: 'Kostenlos stornierbar bis {d}.',
      fleetCountChip: '{n} in der Flotte', modelsInClass: 'Modelle in {name}',
      detailNote: 'Vollkasko und 24/7-Pannenhilfe inklusive. Für Verfügbarkeit bitte Station und Datum wählen.',
      bookThisModel: 'Dieses Modell mieten', bookThisClass: 'Diese Klasse mieten',
      searchTitle: 'Fahrzeugsuche', searchPh: 'z. B. Elektro, SUV, Automatik, 5 Sitze…', searchEmpty: 'Keine passenden Fahrzeuge gefunden.',
      lookupTitle: 'Buchung abfragen', lookupDesc: 'Geben Sie Ihren Buchungscode und Ihre Telefonnummer ein.',
      lookupCodeLbl: 'Buchungscode', lookupBtn: 'Abfragen', lookupErr: 'Bitte Code und Telefonnummer eingeben.',
      supportTitle: 'Wie können wir Ihnen helfen?', supportSub: 'Ihre Nachricht wird gespeichert und unser Team ruft Sie zeitnah zurück.',
      lblSName: 'Ihr Name', lblSMsg: 'Ihre Nachricht', phSMsg: 'Wie können wir helfen?',
      supportSubmit: 'Nachricht senden', supportSent: 'Nachricht erhalten. Wir melden uns in Kürze.',
      directContact: 'Direktkontakt', directPhoneSub: '24/7 Pannenhilfe & Reservierung',
      directMailSub: 'Antwort innerhalb von 24 Stunden',
      faqTitle: 'Häufig gestellte Fragen',
      faqSub: 'Wichtige Antworten zu Mietbedingungen, Rabatten, Zustellung und kostenloser Stornierung.',
      faqCtaText: 'Noch Fragen? <strong>Vella KI-Assistent</strong> antwortet sofort.',
      faqAskVella: 'Vella fragen', faqWriteSupport: 'Support schreiben',
      footerTagline: 'Transparente Preise und 24/7-Betreuung bei Ihrer Premium-Autovermietung.',
      footerContactH: 'Kontakt', footerRoadside: '24/7 Pannenhilfe',
      footerCorpH: 'Unternehmen', footerAbout: 'Über uns', footerTerms: 'Mietbedingungen', footerPrivacy: 'Datenschutz',
      footerDisclaimer: 'Diese Website ist ein Studienprojekt im Fach Objektorientierte Programmierung. Marken-, Preis- und Kontaktdaten dienen nur zu Demonstrationszwecken.',
      vellaOnline: 'Gemini KI online', vellaLocal: 'Integrierter Assistent', vellaRole: 'KI-Assistent',
      vellaPh: 'Frage eingeben…', vellaGoBook: '{name} buchen',
      vellaWelcome: 'Hallo! Ich bin Vella, der KI-Assistent von Vellora. Fragen Sie mich nach dem passenden Fahrzeug aus 7 Klassen und 15 Modellen, Preisen oder Stornierungsregeln.',
      vellaChips: [
        'Welches Auto für 6 Personen?',
        'Was kostet ein SUV für 3 Tage?',
        'Zahlung online oder per POS?',
        'Mindestalter & Führerschein?',
        'Reichweite & Laden bei Elektroautos?',
        'Wochenend- & Langzeitrabatt?',
        'Abholstationen & Hauszustellung?',
        'Kindersitz, WLAN & Zubehör?',
        'Routentipps für Elazığ & Harput?',
        'Kostenlose Stornierung & Vollkasko?'
      ],
      faqs: [
        ['Was sind Mindestalter und Führerscheinanforderungen?', 'Fahrer müssen mindestens 21 Jahre alt sein und seit mindestens 2 Jahren einen gültigen Führerschein besitzen. Bei Übergabe sind Ausweis und Kreditkarte vorzulegen.'],
        ['Wie funktionieren 15 % Wochenendrabatt und kostenloser Zusatzfahrer?', 'Kein Gutscheincode nötig: Bei Abholung am Samstag oder Sonntag werden automatisch 15 % abgezogen. Neukunden erhalten den Zusatzfahrer bei der ersten Buchung für 0 ₺.'],
        ['Wie kann ich meine Buchung kostenlos stornieren?', 'Bis 24 Stunden vor Abholung (10:00 Uhr) ist jede Stornierung kostenlos. Klicken Sie oben auf das Kontosymbol und geben Sie Buchungscode (VL-XXXXXX) sowie Telefonnummer ein.'],
        ['Sind Vollkasko und 24/7-Pannenhilfe im Tagespreis enthalten?', 'Ja, alle angezeigten Tagespreise beinhalten Vollkaskoschutz sowie landesweite 24/7-Pannenhilfe unter 0850 000 00 00.'],
        ['Liefern Sie das Fahrzeug auch nach Hause oder ins Hotel?', 'Ja. Wählen Sie im Buchungsformular „Zustellung an Wunschadresse“ und tragen Sie Ihre Adresse ein. Das Fahrzeug wird um 10:00 Uhr geliefert.'],
        ['Erhalte ich genau das ausgewählte Fahrzeugmodell?', 'Wenn Sie ein bestimmtes Modell auswählen, wird ein verfügbares 23-VLR-Fahrzeug dieses Modells an Ihrer Station fest für Sie reserviert.'],
        ['Wobei hilft mir der KI-Assistent Vella?', 'Über das Vella-Symbol unten rechts erhalten Sie sekundenschnell Fahrzeugempfehlungen nach Personenzahl, Gepäck oder Budget – inklusive Direktübernahme ins Buchungsformular.']
      ]
    }
  };

  /* Kampanyalar ve Hizmetler çevirileri */
  var CAMPAIGN_I18N = {
    'pk-sedan': {
      en: { badge: '15% Off', title: 'Weekend Privilege on Prestige Sedans', desc: 'Enjoy an automatic 15% discount on Saturday & Sunday pickups across our executive sedan lineup.', perks: ['Full Insurance', 'Automatic', 'Free Cancel'] },
      de: { badge: '15 % Rabatt', title: 'Wochenendvorteil für Prestige-Limousinen', desc: 'Automatisch 15 % Rabatt bei Abholung am Samstag oder Sonntag für alle Business-Limousinen.', perks: ['Vollkasko inkl.', 'Automatik', 'Gratis Storno'] }
    },
    'pk-suv': {
      en: { badge: 'Free Extra Driver', title: 'Complimentary Additional Driver on Premium SUVs', desc: 'Share the wheel on family road trips with generous cargo space—0 ₺ extra driver on your first booking.', perks: ['0 ₺ Extra Driver', '4 Large Bags', '24/7 Assist'] },
      de: { badge: 'Gratis Zusatzfahrer', title: 'Zusatzfahrer inklusive in der Premium-SUV-Flotte', desc: 'Teilen Sie sich das Steuer auf langen Familienreisen – 0 ₺ für den Zusatzfahrer bei Erstbuchung.', perks: ['0 ₺ Zusatzfahrer', '4 Koffer', '24/7 Hilfe'] }
    },
    'pk-ev': {
      en: { badge: 'Long-Term Deal', title: '7+ Day Flexible Electric GT Mobility Pack', desc: 'Zero-emission next-gen EVs with fast-charging cable kit and full coverage for weekly & monthly stays.', perks: ['Fast-Charge Kit', '7–60 Days Flex', 'Authorized Care'] },
      de: { badge: 'Langzeitvorteil', title: 'Flexibles 7+ Tage Paket für Elektro-GT-Modelle', desc: 'Emissionsfrei unterwegs inklusive Schnellladekabel-Set und Komplettschutz für Wochen- & Monatsmieten.', perks: ['Schnelllade-Set', '7–60 Tage flexibel', 'Top gewartet'] }
    },
    'pk-hybrid': {
      en: { badge: 'Fuel Saver', title: 'Corporate & Personal Advantage in Hybrid Comfort', desc: 'Silent electric boost in city traffic and ultra-low fuel consumption for smart short or long trips.', perks: ['Low Consumption', 'Automatic', 'Instant Confirm'] },
      de: { badge: 'Sparwunder', title: 'Effizienzvorteil in der Hybrid-Komfortklasse', desc: 'Leise Elektrounterstützung im Stadtverkehr und minimaler Verbrauch für Privat- und Geschäftskunden.', perks: ['Wenig Verbrauch', 'Automatik', 'Sofortbestätigung'] }
    },
    'pk-luxury': {
      en: { badge: 'VIP Doorstep', title: 'Bespoke Doorstep Delivery on Luxury Convertibles', desc: 'Your open-top sports roadster or grand tourer arrives detailed at your doorstep at 10:00 AM sharp.', perks: ['Doorstep Drop', 'VIP Detailing', '24h Free Cancel'] },
      de: { badge: 'VIP-Zustellung', title: 'Exklusive Wunschzustellung für Luxus-Cabrios', desc: 'Ihr frisch aufbereitetes Cabrio wird pünktlich um 10:00 Uhr direkt vor Ihre Tür oder Ihr Hotel geliefert.', perks: ['Hauszustellung', 'VIP-Vorbereitung', '24h Storno frei'] }
    },
    'pk-van': {
      en: { badge: '8-Seat Family', title: 'V-Class & Multivan Group Travel Gear Support', desc: '8-seat VIP lounge cabin, 5-bag luggage capacity, and seamless roof-box & child-seat compatibility.', perks: ['8 Seats + 5 Bags', 'Gear Ready', 'Full Protection'] },
      de: { badge: '8-Sitzer VIP', title: 'V-Klasse & Multivan Gruppenreisen mit Zubehör', desc: '8-Sitzer-VIP-Kabine, riesiger Gepäckraum und volle Kompatibilität mit Dachboxen & Kindersitzen.', perks: ['8 Sitze + 5 Koffer', 'Zubehörbereit', 'Vollschutz'] }
    }
  };

  var SERVICE_I18N = {
    bike: {
      en: { name: 'Rear Trunk Bike Carrier Rack', compat: 'SUV, Sedan & Hatchback', meta: 'Holds 2–3 Bikes · Lockable Mount', desc: 'Scratch-free padded rear carrier rack to bring your bicycles safely to coastal and nature trails.' },
      de: { name: 'Heck-Fahrradträger', compat: 'SUV, Limousine & Kompakt', meta: 'Für 2–3 Fahrräder · Abschließbar', desc: 'Lackschonender Heckträger mit Gummipolsterung für sicheren Fahrradtransport auf allen Routen.' }
    },
    roofbox: {
      en: { name: 'Aerodynamic Roof Cargo Box', compat: 'Fits SUV & Minivan', meta: '420L Capacity · +3 Large Suitcases', desc: 'Weatherproof dual-side lockable roof box for extra luggage without sacrificing cabin comfort.' },
      de: { name: 'Aerodynamische Dachbox 420 L', compat: 'Für SUV & Minivan', meta: '420 Liter Volumen · +3 Koffer', desc: 'Wasserdichte, beidseitig abschließbare Dachbox für maximales Zusatzgepäck bei vollem Innenraumkomfort.' }
    },
    ski: {
      en: { name: 'Ski Rack & Snow Chain Winter Kit', compat: 'Mountain & Winter Routes', meta: '4 Pairs of Skis / 2 Boards + Chains', desc: 'Roof ski clamp carrier paired with easy-fit snow chains for worry-free winter resort trips.' },
      de: { name: 'Skiträger & Schneeketten-Set', compat: 'Winter- & Bergrouten', meta: '4 Paar Ski / 2 Boards + Ketten', desc: 'Dach-Skiträger kombiniert mit schnell montierbaren Schneeketten für Ihren Winterurlaub.' }
    },
    seat: {
      en: { name: 'ISOFIX Baby & Child Safety Seat', compat: 'Fits All Vehicles', meta: '0–36 kg Adjustable · Steam Sanitized', desc: 'European i-Size certified child seat, steam-sanitized and sealed prior to every rental.' },
      de: { name: 'ISOFIX Baby- & Kindersitz', compat: 'Für alle Modelle', meta: '0–36 kg verstellbar · Hygienisch rein', desc: 'Nach i-Size-Norm geprüfter Kindersitz, vor jeder Übergabe dampfgereinigt und versiegelt.' }
    },
    wifi: {
      en: { name: 'Unlimited In-Car 5G Wi-Fi & Charger', compat: 'Connects Up to 8 Devices', meta: '5G Hotspot + Multi USB-C / MagSafe', desc: 'Uninterrupted high-speed 5G internet, magnetic phone mount, and fast charging for all passengers.' },
      de: { name: 'Unbegrenztes 5G-WLAN & Lade-Kit', compat: 'Bis zu 8 Geräte gleichzeitig', meta: '5G-Hotspot + Multi-USB-C / MagSafe', desc: 'Schnelles Internet während der gesamten Fahrt inklusive Magnethalterung und Schnellladeadapter.' }
    },
    cooler: {
      en: { name: '12V In-Car Mini Travel Cooler', compat: 'Trunk & Rear 12V Socket', meta: '24L Thermoelectric Cooling', desc: 'Whisper-quiet 24-liter cooler keeping drinks and snacks chilled on summer road trips.' },
      de: { name: '12V Mini-Reisekühlbox (24 L)', compat: 'Kofferraum & Fond-12V', meta: '24 Liter thermoelektrische Kühlung', desc: 'Leise Kühlbox für kalte Getränke und frische Snacks auf langen Sommer- und Campingfahrten.' }
    },
    pet: {
      en: { name: 'Pet-Friendly Hammock & Harness Kit', compat: 'Pet Friendly Fleet', meta: 'Waterproof Seat Cover + Tether', desc: 'Waterproof rear-seat hammock protector, safety belt harness clip, and collapsible travel bowl.' },
      de: { name: 'Haustier-Reise- & Schutzpaket', compat: 'Haustierfreundlich', meta: 'Wasserdichte Schondecke + Gurtclip', desc: 'Wasserdichte Rücksitz-Schondecke, Sicherheitsgurt-Adapter und Reisenapf für Ihren Vierbeiner.' }
    },
    delivery: {
      en: { name: 'VIP Doorstep & Hotel Delivery', compat: 'Elazığ & All Hubs', meta: '10:00 AM Doorstep Handover', desc: 'Skip the counter—your chosen vehicle arrives directly at your home, hotel, or university campus.' },
      de: { name: 'VIP-Haus- & Hotelzustellung', compat: 'Elazığ & alle Stationen', meta: 'Übergabe um 10:00 Uhr vor Ort', desc: 'Kein Umweg zum Büro: Ihr Fahrzeug wird pünktlich zum Haus, Hotel oder Campus gebracht.' }
    },
    full: {
      en: { name: 'Zero-Deductible Full Protection', compat: 'Zero Excess Shield', meta: 'Glass · Headlights · Tires · Scratch', desc: 'Extends standard insurance to cover windshield, headlights, mirrors, tires, and minor bodywork.' },
      de: { name: 'Vollkasko ohne Selbstbeteiligung', compat: 'Null-Risiko-Schutz', meta: 'Glas · Scheinwerfer · Reifen inkl.', desc: 'Rundum-Sorglos-Schutz inklusive Glas-, Scheinwerfer-, Spiegel-, Reifen- und Kleinschäden.' }
    },
    hgs: {
      en: { name: 'Fast-Track HGS Highway & Bridge Pass', compat: 'Toll Roads Ready', meta: 'Preloaded HGS Tag · Nonstop Lanes', desc: 'Drive effortlessly through all Turkish toll highways and bridges without worrying about balance.' },
      de: { name: 'HGS Maut- & Brücken-Expresspaket', compat: 'Autobahn & Brücken', meta: 'Voraktivierter HGS-Transponder', desc: 'Freie Durchfahrt an allen mautpflichtigen Autobahnen und Brücken ohne Wartezeit.' }
    }
  };

  function t(key, vars) {
    var pack = UI[currentLang] || UI.tr;
    var str = pack[key] !== undefined ? pack[key] : (UI.tr[key] || key);
    if (vars && typeof str === 'string') {
      Object.keys(vars).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      });
    }
    return str;
  }

  function catName(cat) {
    if (!cat) return '';
    var e = DATA_TR.cats[cat.slug];
    return (e && e[currentLang] && e[currentLang].name) || cat.name;
  }

  function catDesc(cat) {
    if (!cat) return '';
    var e = DATA_TR.cats[cat.slug];
    return (e && e[currentLang] && e[currentLang].desc) || cat.description;
  }

  function color(trColor) {
    if (currentLang === 'tr' || !trColor) return trColor;
    var c = DATA_TR.colors[trColor];
    return (c && c[currentLang]) || trColor;
  }

  function trans(trTrans) {
    if (currentLang === 'tr' || !trTrans) return trTrans;
    var x = DATA_TR.trans[trTrans];
    return (x && x[currentLang]) || trTrans;
  }

  function fuel(trFuel) {
    if (currentLang === 'tr' || !trFuel) return trFuel;
    var x = DATA_TR.fuel[trFuel];
    return (x && x[currentLang]) || trFuel;
  }

  function extraName(extraObj) {
    if (!extraObj) return '';
    var k = extraObj.key || DATA_TR.extraNamesToKey[extraObj.name];
    var x = k ? DATA_TR.extras[k] : null;
    return (x && x[currentLang]) || extraObj.name;
  }

  function payBadge(r) {
    if (!r || r.payment_method === 'pay_at_pickup') return t('payAtPickupBadge');
    if (r.card_last4) return t('payPaidCard', { last4: r.card_last4 });
    return t('payPaidOnline');
  }

  function errMsg(raw) {
    var msg = String(raw || '');
    if (currentLang === 'tr' || !msg) return msg;
    var map = [
      ['eşleşen rezervasyon bulunamadı', { en: 'No reservation found matching this code and phone number.', de: 'Keine Buchung mit diesem Code und dieser Telefonnummer gefunden.' }],
      ['modelden bu tarihlerde', { en: 'No available vehicles of this model at this hub for your selected dates. Try another model or date.', de: 'Kein Fahrzeug dieses Modells im gewählten Zeitraum verfügbar. Bitte anderes Modell oder Datum wählen.' }],
      ['müsait araç kalmadı', { en: 'No available vehicles in this class for your selected dates. Please try another date or class.', de: 'Keine Fahrzeuge in dieser Klasse im gewählten Zeitraum verfügbar. Bitte anderes Datum wählen.' }],
      ['zaten iptal', { en: 'This reservation has already been cancelled.', de: 'Diese Buchung wurde bereits storniert.' }],
      ['Ücretsiz iptal süresi', { en: 'Free cancellation window (24h before pickup) has expired. Please call 0850 000 00 00.', de: 'Kostenlose Stornierungsfrist (24 Std. vor Abholung) abgelaufen. Bitte 0850 000 00 00 anrufen.' }],
      ['Alış tarihi geçmişte', { en: 'Pickup date cannot be in the past.', de: 'Abholdatum darf nicht in der Vergangenheit liegen.' }],
      ['sonra olmalı', { en: 'Return date must be after pickup date.', de: 'Rückgabedatum muss nach dem Abholdatum liegen.' }],
      ['Kart üzerindeki', { en: 'Please enter the cardholder’s first and last name.', de: 'Bitte Vor- und Nachnamen des Karteninhabers eingeben.' }],
      ['16 haneli kart', { en: 'Please enter a valid 16-digit card number.', de: 'Bitte gültige 16-stellige Kartennummer eingeben.' }],
      ['son kullanma tarihi geçmiş', { en: 'This card has expired.', de: 'Diese Karte ist abgelaufen.' }],
      ['AA/YY', { en: 'Enter expiry date as MM/YY.', de: 'Ablaufdatum im Format MM/JJ eingeben.' }],
      ['CVV', { en: 'Enter a valid 3 or 4-digit CVV code.', de: 'Bitte gültige CVV-Prüfziffer eingeben.' }]
    ];
    for (var i = 0; i < map.length; i++) {
      if (msg.indexOf(map[i][0]) > -1) return map[i][1][currentLang] || msg;
    }
    return msg;
  }

  function locName(name) {
    if (currentLang === 'tr' || !name) return name;
    var x = DATA_TR.locs[name];
    return (x && x[currentLang]) || name;
  }

  function campaign(c) {
    if (currentLang === 'tr') return c;
    var tr = CAMPAIGN_I18N[c.id] && CAMPAIGN_I18N[c.id][currentLang];
    var catObj = window.Vellora && window.Vellora.cat ? window.Vellora.cat(c.slug) : null;
    if (!tr) return c;
    return Object.assign({}, c, {
      badge: tr.badge,
      segment: catObj ? catName(catObj) : c.segment,
      title: tr.title,
      desc: tr.desc,
      perks: tr.perks
    });
  }

  var BLOG_I18N = {
    'blog-harput': {
      en: {
        catLabel: 'Routes & Travel', readTime: '4 min read', date: 'Nov 24, 2026',
        title: 'Weekend Scenic Drive: From Elazığ Hub to Harput Castle & Lake Hazar',
        excerpt: 'Pick up your SUV at Elazığ Airport or Fırat University and explore historic Harput streets followed by sunset views along Lake Hazar.',
        tags: ['Elazığ & Harput', 'SUV Routes', 'Weekend'],
        paras: [
          'Starting at 10:00 AM from our Elazığ Airport or Fırat University delivery point, the 15-minute climb up to historic Harput rewards drivers with panoramic views over the Elazığ plain and millennia-old stone architecture.',
          'After visiting Harput Castle and Ulu Mosque, head 30 km south along the smooth D885 highway toward Lake Hazar. High-clearance SUVs like the Range Rover Velar D200 and Volvo XC60 D4 make winding lakeside curves effortless while carrying family luggage with ease.'
        ],
        tips: ['Pick up on Saturday or Sunday for an automatic 15% weekend discount.', 'Add an aerodynamic roof box or bike carrier for lakeside camping.', 'Reserve in advance during spring and autumn weekends.']
      },
      de: {
        catLabel: 'Routen & Reise', readTime: '4 Min. Lesezeit', date: '24. Nov. 2026',
        title: 'Wochenendroute: Von Elazığ zur Burg Harput und zum Hazar-See',
        excerpt: 'Starten Sie am Flughafen Elazığ oder an der Fırat-Universität zu einer Panoramafahrt über das historische Harput bis zum Sonnenuntergang am Hazar-See.',
        tags: ['Elazığ & Harput', 'SUV-Routen', 'Wochenende'],
        paras: [
          'Nach der Fahrzeugübergabe um 10:00 Uhr führt eine kurze Panoramastraße hinauf ins historische Harput mit weitem Blick über die Ebene.',
          'Anschließend erreichen Sie über gut ausgebaute Straßen in rund 30 Minuten den Hazar-See. Ein Premium SUV wie der Range Rover Velar oder Volvo XC60 bietet dabei souveränen Komfort und reichlich Gepäckraum.'
        ],
        tips: ['Samstags oder sonntags starten und automatisch 15 % Wochenendrabatt sichern.', 'Dachbox oder Fahrradträger für Ausflüge am See hinzubuchen.', 'Kostenloser Zusatzfahrer bei Ihrer ersten Buchung.']
      }
    },
    'blog-ev': {
      en: {
        catLabel: 'EV & Hybrid', readTime: '5 min read', date: 'Nov 18, 2026',
        title: 'Long-Distance EV Touring: Charging Guide for Togg T10X & Audi e-tron GT',
        excerpt: 'Reach 80% battery in ~25 minutes at DC fast chargers, maximize range with regenerative braking, and plan effortless intercity EV trips.',
        tags: ['Electric GT', 'DC Fast Charge', 'Zero Emissions'],
        paras: [
          'Modern electric grand tourers have transformed highway travel. Both the Togg T10X V2 Long Range and Audi e-tron GT come equipped with high-speed DC charging capability and a dedicated Type-2 cable kit in the trunk.',
          'Keeping battery state-of-charge between 20% and 80% on highway stops delivers peak charging speeds, letting you top up during a quick coffee break while enjoying a whisper-quiet cabin.'
        ],
        tips: ['Every Vellora EV includes a fast-charging cable kit free of charge.', 'Use Eco/Comfort mode on highways to extend real-world range by up to 12%.', 'Pre-condition cabin temperature before unplugging in cold weather.']
      },
      de: {
        catLabel: 'Elektro & Hybrid', readTime: '5 Min. Lesezeit', date: '18. Nov. 2026',
        title: 'Langstrecke im Elektroauto: Ladeguide für Togg T10X & Audi e-tron GT',
        excerpt: 'In rund 25 Minuten auf 80 % am DC-Schnelllader, effiziente Rekuperation und entspannte Routenplanung ohne Emissionen.',
        tags: ['Elektro GT', 'DC-Schnellladen', 'Null Emissionen'],
        paras: [
          'Mit dem Togg T10X V2 und dem Audi e-tron GT wird elektrisches Reisen auf der Langstrecke zum flüsterleisen Erlebnis. Ein Schnellladekabel-Set liegt bei jeder Miete im Kofferraum bereit.',
          'Im optimalen Ladefenster zwischen 20 % und 80 % genügen kurze Kaffeepausen an DC-Stationen für hunderte weitere Kilometer.'
        ],
        tips: ['Schnellladekabel-Kit ist bei allen Elektro-Modellen inklusive.', 'Sanfte Rekuperation auf Gefällstrecken erhöht die Reichweite spürbar.', 'Ideal für 7+ Tage flexible Langzeitpakete.']
      }
    },
    'blog-insurance': {
      en: {
        catLabel: 'Rental & Safety', readTime: '3 min read', date: 'Nov 12, 2026',
        title: 'Understanding Rental Coverage, Zero-Deductible Protection & Handover Checks',
        excerpt: 'The difference between standard insurance and full glass/tire coverage, quick handover tips, and how 24/7 roadside support works.',
        tags: ['Full Coverage', '24/7 Assistance', 'Peace of Mind'],
        paras: [
          'Every daily rate at Vellora already includes standard comprehensive insurance and nationwide 24/7 roadside assistance—so there are never hidden mandatory fees at the counter.',
          'For complete peace of mind against stone chips on windshields, headlights, mirrors, or tires, adding our Zero-Deductible Full Coverage package shields you from unexpected minor repair costs.'
        ],
        tips: ['Bring your valid ID and a credit card in the driver’s name (min. age 21, 2+ years license).', 'Save 0850 000 00 00 for instant 24/7 roadside support anywhere in Turkey.', 'Free cancellation applies up to 24 hours before pickup.']
      },
      de: {
        catLabel: 'Miete & Sicherheit', readTime: '3 Min. Lesezeit', date: '12. Nov. 2026',
        title: 'Vollkasko, Null-Selbstbeteiligung und Tipps zur Fahrzeugübergabe',
        excerpt: 'Unterschiede zwischen Basisschutz und Glas-/Reifenschutz sowie alles Wichtige zur schnellen Übergabe um 10:00 Uhr.',
        tags: ['Vollkasko', '24/7 Pannenhilfe', 'Sicherheit'],
        paras: [
          'Bei Vellora sind Basiskasko und landesweite 24/7-Pannenhilfe bereits in jedem Tagespreis enthalten – ohne versteckte Schaltergebühren.',
          'Wer zusätzlich Glas-, Scheinwerfer-, Spiegel- und Reifenschäden komplett absichern möchte, wählt einfach unser Vollkasko-Paket ohne Selbstbeteiligung.'
        ],
        tips: ['Ausweis, Führerschein (mind. 2 Jahre) und Kreditkarte bereithalten.', 'Kostenlose Stornierung bis 24 Stunden vor Abholung möglich.', 'Notrufnummer 0850 000 00 00 ist rund um die Uhr erreichbar.']
      }
    },
    'blog-winter': {
      en: {
        catLabel: 'Rental & Safety', readTime: '4 min read', date: 'Nov 05, 2026',
        title: 'Winter & Mountain Driving Guide: Choosing the Right SUV & Snow Gear',
        excerpt: 'Safe following distances on cold asphalt, tire readiness, and pairing Volvo XC60 or Velar with ski racks and snow chains.',
        tags: ['Winter Routes', 'Ski & Snow Chains', 'Volvo XC60'],
        paras: [
          'Heading to winter resorts like Hazarbaba, Erciyes, or Uludağ calls for confident traction, heated cabin comfort, and smart cargo organization.',
          'Pairing our Premium SUV fleet with the Ski Rack & Snow Chain Kit keeps wet skis outside the cabin while ensuring extra grip on steep alpine passes.'
        ],
        tips: ['Select the Ski Carrier & Snow Chain Kit in the Extras section.', 'Avoid abrupt braking on icy morning roads and double your following distance.', 'Keep our 12V charger & 5G Wi-Fi kit handy for mountain navigation.']
      },
      de: {
        catLabel: 'Miete & Sicherheit', readTime: '4 Min. Lesezeit', date: '05. Nov. 2026',
        title: 'Sicher durch den Winter: SUV-Auswahl & Winterausrüstung in den Bergen',
        excerpt: 'Worauf es bei Kälte und Schnee ankommt und wie Skiträger samt Schneeketten Ihren Winterurlaub entspannter machen.',
        tags: ['Winterfahrt', 'Ski & Schneeketten', 'Volvo XC60'],
        paras: [
          'Für Winterreisen in Skigebiete bieten unsere Premium-SUVs hohe Bodenfreiheit, starke Traktion und viel Platz für Wintergepäck.',
          'Mit dem optionalen Skiträger- & Schneeketten-Set bleiben Skier sicher auf dem Dach verstaut und der Innenraum trocken.'
        ],
        tips: ['Skiträger & Schneeketten direkt online zur Buchung hinzufügen.', 'Bei Frost den Sicherheitsabstand verdoppeln und sanft lenken.', '24/7-Pannenhilfe ist auch auf Gebirgsrouten inklusive.']
      }
    },
    'blog-hybrid': {
      en: {
        catLabel: 'EV & Hybrid', readTime: '3 min read', date: 'Oct 29, 2026',
        title: 'Smart Urban Fuel Economy: Why Self-Charging Hybrids Excel in City Traffic',
        excerpt: 'Save up to 40% on urban fuel costs with Toyota Corolla Hybrid & C-HR Hybrid—no charging cables required.',
        tags: ['Hybrid Comfort', 'Fuel Economy', 'Urban Drive'],
        paras: [
          'Stop-and-go city traffic is where self-charging hybrid powertrains shine brightest. Braking energy is automatically captured and reused for silent electric launches at traffic lights.',
          'Models like the Toyota Corolla Hybrid and C-HR Hybrid combine automatic transmission ease with remarkably low fuel bills on both daily commutes and intercity business trips.'
        ],
        tips: ['No plug-in charging needed—refuel at any petrol station.', 'Automatic transmission comes standard on all Hybrid Comfort models.', 'Combine with Saturday/Sunday pickup for 15% off daily rates.']
      },
      de: {
        catLabel: 'Elektro & Hybrid', readTime: '3 Min. Lesezeit', date: '29. Okt. 2026',
        title: 'Sparsam in der Stadt: Warum selbstladende Hybride im Alltag überzeugen',
        excerpt: 'Bis zu 40 % weniger Verbrauch im Stadtverkehr mit Toyota Corolla Hybrid & C-HR Hybrid – ganz ohne Ladekabel.',
        tags: ['Hybrid Komfort', 'Sparsam', 'Stadtverkehr'],
        paras: [
          'Im dichten Stadtverkehr nutzt der Hybridantrieb jede Bremsphase zur Energierückgewinnung und rollt beim Anfahren nahezu lautlos elektrisch an.',
          'Sowohl der Toyota Corolla Hybrid als auch der C-HR Hybrid bieten serienmäßig Automatikgetriebe und hohe Reichweite ohne Ladepausen.'
        ],
        tips: ['Kein externes Aufladen erforderlich – normales Tanken genügt.', 'Serienmäßig mit komfortabler Automatik ausgestattet.', 'Perfekt für Geschäfts- und Städtereisen.']
      }
    },
    'blog-family': {
      en: {
        catLabel: 'Routes & Travel', readTime: '4 min read', date: 'Oct 20, 2026',
        title: 'Traveling Together: 8-Seater VIP Van Comfort for Families & Groups',
        excerpt: 'Skip splitting into two cars—enjoy 8 executive seats, 5 large suitcases, and ISOFIX child seat support in a single VIP cabin.',
        tags: ['8-Seater VIP', 'Family Travel', 'V-Class & Multivan'],
        paras: [
          'Traveling with extended family or a group of friends is far more enjoyable—and economical on fuel and tolls—when everyone shares one spacious lounge cabin.',
          'Our Mercedes-Benz V-Class 250d and Volkswagen Multivan 2.0 TDI seat up to 8 passengers comfortably while accommodating 5 large suitcases plus optional ISOFIX child seats or roof boxes.'
        ],
        tips: ['First-time Vellora renters get an additional driver for 0 ₺.', 'Add sanitized i-Size ISOFIX child seats for young passengers.', 'Pre-loaded HGS highway pass makes toll crossings seamless.']
      },
      de: {
        catLabel: 'Routen & Reise', readTime: '4 Min. Lesezeit', date: '20. Okt. 2026',
        title: 'Gemeinsam reisen: 8-Sitzer VIP-Van-Komfort für Familien & Gruppen',
        excerpt: 'Statt zwei Autos zu mieten: 8 Komfortsitze, 5 große Koffer und ISOFIX-Option in der Mercedes V-Klasse oder im VW Multivan.',
        tags: ['8-Sitzer VIP', 'Familienreise', 'V-Klasse & Multivan'],
        paras: [
          'Gruppen- und Familienreisen sind entspannter und günstiger bei Kraftstoff sowie Maut, wenn alle gemeinsam in einem großzügigen VIP-Van reisen.',
          'Die Mercedes-Benz V-Klasse 250d und der VW Multivan bieten Platz für 8 Personen, 5 große Koffer und lassen sich ideal mit Dachbox oder Kindersitzen kombinieren.'
        ],
        tips: ['Zusatzfahrer bei Erstbuchung kostenlos aktivieren.', 'Hygienisch gereinigte ISOFIX-Kindersitze direkt zubuchen.', 'HGS-Mautpaket für unterbrechungsfreie Autobahnfahrten nutzen.']
      }
    }
  };

  function blogPost(p) {
    if (currentLang === 'tr') return p;
    var tr = BLOG_I18N[p.id] && BLOG_I18N[p.id][currentLang];
    if (!tr) return p;
    return Object.assign({}, p, tr);
  }

  function service(s) {
    if (currentLang === 'tr') return s;
    var tr = SERVICE_I18N[s.key] && SERVICE_I18N[s.key][currentLang];
    if (!tr) return s;
    return Object.assign({}, s, tr);
  }

  function setText(sel, val) {
    var n = document.querySelector(sel);
    if (n && val != null) n.textContent = val;
  }

  function applyStaticDOM() {
    document.title = t('pageTitle');
    document.documentElement.setAttribute('lang', currentLang);

    setText('#nav-featured', t('navFeatured'));
    setText('#nav-fleet', t('navFleet'));
    setText('#nav-economy', t('navEconomy'));
    setText('#nav-suv', t('navSuv'));
    setText('#nav-electric', t('navElectric'));
    setText('#nav-luxury', t('navLuxury'));
    setText('#nav-campaigns', t('navCampaigns'));
    setText('#nav-services', t('navServices'));
    setText('#nav-booking', t('navBooking'));
    setText('#nav-blog', t('navBlog'));
    setText('#nav-support', t('navSupport'));
    setText('#nav-faq', t('navFaq'));

    var ns = document.getElementById('nav-search');
    if (ns) { ns.title = t('navSearchTitle'); ns.setAttribute('aria-label', t('navSearchTitle')); }
    var na = document.getElementById('nav-account');
    if (na) { na.title = t('navAccountTitle'); na.setAttribute('aria-label', t('navAccountTitle')); }

    var ib = document.querySelector('.infobartext');
    if (ib) {
      ib.innerHTML = '';
      ib.appendChild(document.createTextNode(t('infobarText') + ' '));
      var a = document.createElement('a');
      a.id = 'infobar-link';
      a.href = '#rezervasyon';
      a.textContent = t('infobarLink');
      ib.appendChild(a);
    }

    setText('#filo .eyebrow', t('hero1Eyebrow'));
    setText('.mp1-title1', t('hero1Title'));
    setText('.mp1-title2', t('hero1Sub'));
    setText('#hero1-more', t('moreLink'));
    setText('#hero1-book', t('bookLink'));

    setText('#one-cikanlar .editorial-kicker span', t('featKicker'));
    setText('#one-cikanlar .section-title', t('featHeading'));
    setText('#one-cikanlar .section-sub', t('featSub'));
    setText('.featured-price-main small', t('perDay'));
    setText('#feat-detail-btn', t('featDetailBtn'));
    setText('#feat-book-btn', t('featBookBtn'));

    setText('.mp2-title1', t('hero2Title'));
    var mp2Descs = document.querySelectorAll('#suv .mp2-desc');
    if (mp2Descs[0]) mp2Descs[0].textContent = t('hero2Sub1');
    if (mp2Descs[1]) {
      var suvPrice = (mp2Descs[1].querySelector('[data-price]') || {}).textContent || '…';
      mp2Descs[1].innerHTML = '';
      mp2Descs[1].appendChild(document.createTextNode(t('hero2Sub2Pre')));
      var bSuv = document.createElement('b');
      bSuv.setAttribute('data-price', 'suv');
      bSuv.textContent = suvPrice;
      mp2Descs[1].appendChild(bSuv);
      mp2Descs[1].appendChild(document.createTextNode(t('hero2Sub2Post')));
    }
    setText('#hero2-more', t('moreLink'));
    setText('#hero2-book', t('bookLink'));

    setText('#elektrikli .eyebrow', t('hero3Eyebrow'));
    setText('.mp3-title', t('hero3Title'));
    setText('.mp3desc', t('hero3Sub'));
    setText('#hero3-more', t('moreLink'));
    setText('#hero3-book', t('bookLink'));

    setText('#ekonomik .promo-title', t('promo1Title'));
    var p1Span = document.querySelector('#ekonomik .mp-default-text > span');
    if (p1Span) {
      var ekPrice = (p1Span.querySelector('[data-price]') || {}).textContent || '…';
      p1Span.innerHTML = '';
      p1Span.appendChild(document.createTextNode(t('promo1SubPre')));
      var bEk = document.createElement('b');
      bEk.setAttribute('data-price', 'ekonomik');
      bEk.textContent = ekPrice;
      p1Span.appendChild(bEk);
      p1Span.appendChild(document.createTextNode(t('promo1SubPost')));
    }
    setText('#promo1-more', t('moreLink'));
    setText('#promo1-book', t('bookLink'));

    setText('#luks .promo-title', t('promo2Title'));
    setText('#luks .mp-default-text > span', t('promo2Sub'));
    setText('#promo2-more', t('moreLink'));
    setText('#promo2-book', t('bookLink'));

    setText('.promo3 .promo-title', t('promo3Title'));
    var p3Span = document.querySelector('.promo3 .mp-default-text > span');
    if (p3Span) {
      var delPrice = (p3Span.querySelector('[data-extra-price]') || {}).textContent || '…';
      p3Span.innerHTML = '';
      p3Span.appendChild(document.createTextNode(t('promo3SubPre')));
      var bDel = document.createElement('b');
      bDel.setAttribute('data-extra-price', 'delivery');
      bDel.textContent = delPrice;
      p3Span.appendChild(bDel);
      p3Span.appendChild(document.createTextNode(t('promo3SubPost')));
    }
    setText('#promo3-more', t('promo3Link'));

    setText('.promo4 .promo-title', t('promo4Title'));
    setText('.promo4 .mp-default-text > span', t('promo4Sub'));
    setText('#promo4-more', t('promo4Link'));

    setText('#katalog .section-title', t('catTitle'));
    setText('#katalog .section-sub', t('catSub'));

    setText('#kampanyalar .pk-eyebrow', t('pkEyebrow'));
    setText('#kampanyalar .section-title', t('pkTitle'));
    setText('#kampanyalar .section-sub', t('pkSub'));

    setText('#hizmetler .pk-eyebrow', t('srvEyebrow'));
    setText('#hizmetler .section-title', t('srvTitle'));
    setText('#hizmetler .section-sub', t('srvSub'));
    setText('#srv-clear-all', t('clearBtn'));
    setText('#srv-go-book', t('srvGoBook'));

    setText('#filo-detay .section-title', t('whyTitle'));
    var featPs = document.querySelectorAll('#filo-detay .feature p');
    if (featPs[0]) featPs[0].textContent = t('statVehicles');
    if (featPs[1]) featPs[1].textContent = t('statLocations');
    if (featPs[2]) featPs[2].textContent = t('statCategories');
    if (featPs[3]) featPs[3].textContent = t('statSupport');

    setText('#rezervasyon .section-title', t('bookTitle'));
    setText('#rezervasyon .section-sub', t('bookSub'));
    setText('label[for="fullname"]', t('lblFullname'));
    var fn = document.getElementById('fullname'); if (fn) fn.placeholder = t('phFullname');
    setText('label[for="phone"]', t('lblPhone'));
    var ph = document.getElementById('phone'); if (ph) ph.placeholder = t('phPhone');
    var lblEm = document.querySelector('label[for="email"]');
    if (lblEm) lblEm.innerHTML = t('lblEmail') + ' <em class="opt">' + t('optOptional') + '</em>';
    var em = document.getElementById('email'); if (em) em.placeholder = t('phEmail');
    setText('label[for="location"]', t('lblLocation'));
    var locFirst = document.querySelector('#location option[value=""]');
    if (locFirst) locFirst.textContent = t('optChoose');
    var lblPk = document.querySelector('label[for="pickup"]');
    if (lblPk) lblPk.innerHTML = t('lblPickup') + ' <em class="opt">' + t('optPickupTime') + '</em>';
    setText('label[for="dropoff"]', t('lblDropoff'));
    setText('label[for="car"]', t('lblCarClass'));
    var carFirst = document.querySelector('#car option[value=""]');
    if (carFirst) carFirst.textContent = t('optChoose');
    setText('label[for="model"]', t('lblModel'));
    setText('label[for="address"]', t('lblAddress'));
    var addr = document.getElementById('address'); if (addr) addr.placeholder = t('phAddress');

    // Ödeme alanı çevirileri
    setText('#pay-section-title', t('paySectionTitle'));
    setText('#pay-ssl-badge', t('paySslBadge'));
    setText('#pay-online-title', t('payOnlineTitle'));
    setText('#pay-online-sub', t('payOnlineSub'));
    setText('#pay-pickup-title', t('payPickupTitle'));
    setText('#pay-pickup-sub', t('payPickupSub'));
    setText('#card-lbl-holder-vis', t('cardVisHolderLbl'));
    setText('#card-lbl-exp-vis', t('cardVisExpLbl'));
    var chInput = document.getElementById('card-holder');
    var chPrev = document.getElementById('card-preview-holder');
    if (chPrev && (!chInput || !chInput.value.trim())) chPrev.textContent = t('cardVisHolderDef');
    var ceInput = document.getElementById('card-expiry');
    var cePrev = document.getElementById('card-preview-exp');
    if (cePrev && (!ceInput || !ceInput.value.trim())) cePrev.textContent = t('cardVisExpDef');
    setText('label[for="card-holder"]', t('lblCardHolder'));
    if (chInput) chInput.placeholder = t('phCardHolder');
    setText('label[for="card-number"]', t('lblCardNumber'));
    setText('label[for="card-expiry"]', t('lblCardExpiry'));
    if (ceInput) ceInput.placeholder = t('phCardExpiry');
    setText('label[for="card-cvv"]', t('lblCardCvv'));
    setText('#card-sec-note', t('cardSecNote'));
    setText('#pickup-pos-note', t('pickupPosNote'));
    setText('#offline-banner', t('offlineText'));

    var sumSpans = document.querySelectorAll('#booking-form .summary > div > span');
    if (sumSpans[0]) sumSpans[0].textContent = t('sumDuration');
    if (sumSpans[1]) sumSpans[1].textContent = t('sumDaily');
    if (sumSpans[2]) sumSpans[2].textContent = t('sumWeekend');
    if (sumSpans[3]) sumSpans[3].textContent = t('sumTotal');
    setText('#submit-booking', t('submitBooking'));

    // Veriler hazırsa tüm [data-price] ve [data-extra-price] değerlerini seçili dile göre biçimlendir
    if (window.Vellora && window.Vellora.categories && window.Vellora.categories.length) {
      document.querySelectorAll('[data-price]').forEach(function (n) {
        var c = window.Vellora.cat(n.getAttribute('data-price'));
        if (c) n.textContent = window.Vellora.fmt(c.daily_price);
      });
      document.querySelectorAll('[data-extra-price]').forEach(function (n) {
        var ex = (window.Vellora.extras || []).filter(function (x) { return x.key === n.getAttribute('data-extra-price'); })[0];
        if (ex) n.textContent = window.Vellora.fmt(ex.price);
      });
    }

    setText('#rezervasyonlarim .section-title', t('myBookingsTitle'));

    setText('#pblog-notch-title', t('blogTitle'));
    setText('#blog-kicker', t('blogKicker'));
    setText('#blog .section-title', t('blogTitle'));
    setText('#blog .section-sub', t('blogSub'));

    setText('#iletisim .section-title', t('supportTitle'));
    setText('#iletisim .section-sub', t('supportSub'));
    setText('label[for="s-name"]', t('lblSName'));
    var sn = document.getElementById('s-name'); if (sn) sn.placeholder = t('lblSName');
    setText('label[for="s-phone"]', t('lblPhone'));
    var sp = document.getElementById('s-phone'); if (sp) sp.placeholder = t('phPhone');
    setText('label[for="s-message"]', t('lblSMsg'));
    var sm = document.getElementById('s-message'); if (sm) sm.placeholder = t('phSMsg');
    setText('#support-submit', t('supportSubmit'));
    setText('.support-info h3', t('directContact'));
    var sInfoSpans = document.querySelectorAll('.support-info p span');
    if (sInfoSpans[0]) sInfoSpans[0].textContent = t('directPhoneSub');
    if (sInfoSpans[1]) sInfoSpans[1].textContent = t('directMailSub');
    setText('#support-lookup', t('lookupTitle'));

    setText('#sss .section-title', t('faqTitle'));
    setText('#sss .section-sub', t('faqSub'));
    var faqItems = document.querySelectorAll('#sss .faq-item');
    var faqData = (UI[currentLang] || UI.tr).faqs || UI.tr.faqs;
    faqItems.forEach(function (item, idx) {
      if (!faqData[idx]) return;
      var qSpan = item.querySelector('.faq-q span:first-child');
      var aP = item.querySelector('.faq-a p');
      if (qSpan) qSpan.textContent = faqData[idx][0];
      if (aP) aP.textContent = faqData[idx][1];
    });
    var ctaP = document.querySelector('.faq-cta p');
    if (ctaP) ctaP.innerHTML = t('faqCtaText');
    setText('#faq-ask-vella', t('faqAskVella'));
    setText('.faq-cta-btns a', t('faqWriteSupport'));

    var fCols = document.querySelectorAll('.footer-cols > div');
    if (fCols[0]) {
      var fp0 = fCols[0].querySelector('p');
      if (fp0) fp0.textContent = t('footerTagline');
    }
    if (fCols[1]) {
      var fh1 = fCols[1].querySelector('h4');
      if (fh1) fh1.textContent = t('footerContactH');
      var fp1 = fCols[1].querySelector('p');
      if (fp1 && fp1.lastChild) fp1.lastChild.textContent = t('footerRoadside');
    }
    if (fCols[2]) {
      var fh2 = fCols[2].querySelector('h4');
      if (fh2) fh2.textContent = t('footerCorpH');
    }
    setText('#footer-about', t('footerAbout'));
    setText('#footer-terms', t('footerTerms'));
    setText('#footer-privacy', t('footerPrivacy'));
    setText('.footertext1', t('footerDisclaimer'));

    updateThemeBtn();
    updateLangUI();
  }

  function updateThemeBtn() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    var isLight = currentTheme === 'light';
    var label = isLight ? t('themeToDark') : t('themeToLight');
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('data-mode', currentTheme);
  }

  function updateLangUI() {
    var codeEl = document.getElementById('lang-current');
    if (codeEl) codeEl.textContent = currentLang.toUpperCase();
    document.querySelectorAll('.lang-opt').forEach(function (b) {
      var active = b.getAttribute('data-lang') === currentLang;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    var lb = document.getElementById('lang-btn');
    if (lb) lb.title = t('langLabel');
  }

  function setLang(lang) {
    if (SUPPORTED.indexOf(lang) === -1) return;
    currentLang = lang;
    try { localStorage.setItem(LANG_KEY, currentLang); } catch (e) {}
    applyStaticDOM();
    window.dispatchEvent(new CustomEvent('vellora:lang', { detail: { lang: currentLang } }));
  }

  function initControls() {
    var themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', toggleTheme);
    }
    var langWrap = document.getElementById('lang-wrap');
    var langBtn = document.getElementById('lang-btn');
    var langMenu = document.getElementById('lang-menu');
    if (langBtn && langMenu && langWrap) {
      langBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = langMenu.hidden;
        langMenu.hidden = !open;
        langBtn.setAttribute('aria-expanded', String(open));
      });
      document.querySelectorAll('.lang-opt').forEach(function (opt) {
        opt.addEventListener('click', function () {
          langMenu.hidden = true;
          langBtn.setAttribute('aria-expanded', 'false');
          setLang(opt.getAttribute('data-lang'));
        });
      });
      document.addEventListener('click', function (e) {
        if (!langMenu.hidden && !langWrap.contains(e.target)) {
          langMenu.hidden = true;
          langBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }
    applyStaticDOM();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initControls);
  } else {
    initControls();
  }

  return {
    t: t,
    lang: function () { return currentLang; },
    setLang: setLang,
    theme: function () { return currentTheme; },
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    catName: catName,
    catDesc: catDesc,
    color: color,
    trans: trans,
    fuel: fuel,
    extraName: extraName,
    payBadge: payBadge,
    errMsg: errMsg,
    locName: locName,
    campaign: campaign,
    service: service,
    blogPost: blogPost,
    applyStaticDOM: applyStaticDOM
  };
})();

