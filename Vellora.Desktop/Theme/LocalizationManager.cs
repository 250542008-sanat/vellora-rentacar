namespace Vellora.Desktop.Theme;

public enum AppLanguage
{
    Tr,
    En,
    De
}

/// <summary>
/// Web vitriniyle uyumlu Türkçe / İngilizce / Almanca çoklu dil sözlüğü.
/// </summary>
public static class LocalizationManager
{
    public static AppLanguage Current { get; private set; } = AppLanguage.Tr;

    public static event Action<AppLanguage>? LanguageChanged;

    public static AppLanguage FromCode(string? code) => (code ?? string.Empty).Trim().ToLowerInvariant() switch
    {
        "en" => AppLanguage.En,
        "de" => AppLanguage.De,
        _ => AppLanguage.Tr
    };

    public static string ToCode(AppLanguage lang) => lang switch
    {
        AppLanguage.En => "en",
        AppLanguage.De => "de",
        _ => "tr"
    };

    public static void SetLanguage(AppLanguage lang, bool persist = true)
    {
        Current = lang;
        if (persist)
        {
            var prefs = AppPreferences.Load();
            prefs.Language = ToCode(lang);
            AppPreferences.Save(prefs);
        }

        LanguageChanged?.Invoke(lang);
    }

    public static string T(string key)
    {
        var idx = Current switch
        {
            AppLanguage.En => 1,
            AppLanguage.De => 2,
            _ => 0
        };

        return Strings.TryGetValue(key, out var row) ? row[idx] : key;
    }

    private static readonly Dictionary<string, string[]> Strings = new(StringComparer.Ordinal)
    {
        // Genel & Başlık
        ["app.title"] = new[] { "Vellora Rent A Car · Otomasyon Sistemi", "Vellora Rent A Car · Automation System", "Vellora Rent A Car · Verwaltungssystem" },
        ["header.brand"] = new[] { "VELLORA RENT A CAR  ·  YOLUN TADINI ÇIKARIN", "VELLORA RENT A CAR  ·  ENJOY THE DRIVE", "VELLORA RENT A CAR  ·  GUTE FAHRT" },
        ["header.admin"] = new[] { "Yönetici", "Admin", "Admin" },
        ["header.refresh"] = new[] { "Tüm Verileri Yenile", "Refresh All", "Aktualisieren" },
        ["theme.to_light"] = new[] { "Açık Mod", "Light Mode", "Hellmodus" },
        ["theme.to_dark"] = new[] { "Koyu Mod", "Dark Mode", "Dunkelmodus" },
        ["grid.search_prompt"] = new[] { "Tabloda ara (plaka, ad, model, kod)...", "Search table (plate, name, model, code)...", "Tabelle durchsuchen (Kennzeichen, Name, Code)..." },
        ["export.filter"] = new[] { "Excel Dosyası (*.xlsx)|*.xlsx|PDF Dosyası (*.pdf)|*.pdf", "Excel File (*.xlsx)|*.xlsx|PDF File (*.pdf)|*.pdf", "Excel-Datei (*.xlsx)|*.xlsx|PDF-Datei (*.pdf)|*.pdf" },
        ["export.done"] = new[] { "Rapor dışa aktarıldı:\n{0}", "Report exported to:\n{0}", "Bericht exportiert nach:\n{0}" },
        ["export.title"] = new[] { "Dışa Aktarma Başarılı", "Export Successful", "Export erfolgreich" },

        // Giriş Formu
        ["login.form_title"] = new[] { "Vellora Rent A Car · Yönetici Girişi", "Vellora Rent A Car · Admin Sign In", "Vellora Rent A Car · Admin-Anmeldung" },
        ["login.subtitle"] = new[] { "Yolun tadını çıkarın · Masaüstü Yönetim Otomasyonu", "Enjoy the drive · Desktop Management Suite", "Gute Fahrt · Desktop-Verwaltung" },
        ["login.user_lbl"] = new[] { "Kullanıcı Adı", "Username", "Benutzername" },
        ["login.user_hint"] = new[] { "Kullanıcı adı", "Username", "Benutzername" },
        ["login.pass_lbl"] = new[] { "Şifre", "Password", "Passwort" },
        ["login.pass_hint"] = new[] { "Şifre (varsayılan: vellora2025)", "Password (default: vellora2025)", "Passwort (Standard: vellora2025)" },
        ["login.submit"] = new[] { "Yönetim Paneline Giriş Yap", "Sign In to Admin Panel", "Am Admin-Panel anmelden" },
        ["login.error"] = new[] { "Kullanıcı adı veya şifre hatalı.", "Invalid username or password.", "Benutzername oder Passwort ungültig." },

        // Sekmeler (WinForms mnemonic için & -> &&)
        ["tab.dashboard"] = new[] { "Gösterge Paneli", "Dashboard", "Übersicht" },
        ["tab.reservations"] = new[] { "Rezervasyon && Kiralama", "Reservations && Rentals", "Buchungen && Vermietung" },
        ["tab.vehicles"] = new[] { "Filo && Araçlar (CRUD)", "Fleet && Vehicles (CRUD)", "Flotte && Fahrzeuge (CRUD)" },
        ["tab.catalog"] = new[] { "Sınıflar && Modeller", "Categories && Models", "Kategorien && Modelle" },
        ["tab.customers"] = new[] { "Müşteriler (CRUD)", "Customers (CRUD)", "Kunden (CRUD)" },
        ["tab.ai"] = new[] { "Vella AI && Web Mesajları", "Vella AI && Web Messages", "Vella AI && Web-Nachrichten" },

        // Gösterge Paneli
        ["kpi.total"] = new[] { "Toplam Filo", "Total Fleet", "Gesamtflotte" },
        ["kpi.avail"] = new[] { "Bugün Müsait", "Available Today", "Heute verfügbar" },
        ["kpi.rented"] = new[] { "Bugün Kirada", "Rented Today", "Heute vermietet" },
        ["kpi.maint"] = new[] { "Bakımda", "In Maintenance", "In Wartung" },
        ["kpi.active_res"] = new[] { "Aktif Rezervasyon", "Active Bookings", "Aktive Buchungen" },
        ["kpi.revenue"] = new[] { "Aktif Ciro", "Active Revenue", "Aktiver Umsatz" },
        ["dash.grp_cat"] = new[] { "Araç Sınıfı Bazlı Filo ve Ciro Özeti", "Fleet && Revenue Summary by Category", "Flotten- && Umsatzübersicht" },
        ["dash.grp_recent"] = new[] { "Son Rezervasyon Hareketleri", "Recent Reservations", "Aktuelle Buchungen" },
        ["dash.grp_chart"] = new[] { "Araç Sınıfı Bazlı Görsel Analiz", "Category Visual Analytics", "Kategorie-Grafikanalyse" },
        ["dash.chart_mode_fleet"] = new[] { "Grafik: Filo (Araç)", "Chart: Fleet (Cars)", "Diagramm: Flotte" },
        ["dash.chart_mode_rev"] = new[] { "Grafik: Ciro (₺)", "Chart: Revenue (₺)", "Diagramm: Umsatz (₺)" },
        ["dash.chart_series_fleet"] = new[] { "Aktif Araç", "Active Vehicles", "Aktive Fahrzeuge" },
        ["dash.chart_series_rev"] = new[] { "Ciro (₺)", "Revenue (₺)", "Umsatz (₺)" },

        // Rezervasyon Sekmesi
        ["res.grp_form"] = new[] { "Yeni Kiralama / Rezervasyon Oluştur", "Create New Rental / Reservation", "Neue Buchung erstellen" },
        ["res.grp_list"] = new[] { "Kayıtlı Rezervasyonlar (Web + Masaüstü Ortak)", "Reservations (Web + Desktop)", "Buchungen (Web + Desktop)" },
        ["res.name"] = new[] { "Müşteri Ad Soyad", "Customer Full Name", "Vor- && Nachname" },
        ["res.phone"] = new[] { "Cep Telefonu", "Mobile Phone", "Mobiltelefon" },
        ["res.email"] = new[] { "E-posta (isteğe bağlı)", "Email (optional)", "E-Mail (optional)" },
        ["res.location"] = new[] { "Teslim Şubesi", "Pickup Location", "Abholstation" },
        ["res.location_null"] = new[] { "Teslim şubesi seçin", "Select pickup location", "Abholstation wählen" },
        ["res.pickup"] = new[] { "Alış Tarihi (saat 10:00)", "Pickup Date (10:00)", "Abholdatum (10:00 Uhr)" },
        ["res.dropoff"] = new[] { "Teslim Tarihi", "Drop-off Date", "Rückgabedatum" },
        ["res.category"] = new[] { "Araç Sınıfı", "Vehicle Category", "Fahrzeugkategorie" },
        ["res.category_null"] = new[] { "Araç sınıfı seçin", "Select category", "Kategorie wählen" },
        ["res.model"] = new[] { "Tercih Edilen Model (isteğe bağlı)", "Preferred Model (optional)", "Wunschmodell (optional)" },
        ["res.model_null"] = new[] { "Fark etmez (sınıftan herhangi bir model)", "Any model in this category", "Beliebiges Modell dieser Klasse" },
        ["res.photo_preview"] = new[] { "Seçili Araç Görseli", "Selected Vehicle Preview", "Ausgewähltes Fahrzeug" },
        ["res.chk_driver"] = new[] { "Ek Sürücü (+120 ₺/gün · ilk kiralamada ücretsiz)", "Extra Driver (+120 ₺/day · free on 1st booking)", "Zusatzfahrer (+120 ₺/Tag · 1. Buchung gratis)" },
        ["res.chk_seat"] = new[] { "Bebek Koltuğu (+80 ₺/gün)", "Child Seat (+80 ₺/day)", "Kindersitz (+80 ₺/Tag)" },
        ["res.chk_full"] = new[] { "Tam Kasko (+250 ₺/gün)", "Full Insurance (+250 ₺/day)", "Vollkasko (+250 ₺/Tag)" },
        ["res.chk_delivery"] = new[] { "Adrese Teslimat (+300 ₺ tek sefer)", "Door Delivery (+300 ₺ once)", "Lieferung an Adresse (+300 ₺ einmalig)" },
        ["res.address"] = new[] { "Teslimat Adresi", "Delivery Address", "Lieferadresse" },
        ["res.address_null"] = new[] { "Açık teslimat adresi", "Full delivery address", "Vollständige Lieferadresse" },
        ["res.avail_hint"] = new[] { "Şube, sınıf ve tarih seçerek müsaitliği görüntüleyin.", "Select location, category and dates to view availability.", "Station, Kategorie und Datum für Verfügbarkeit wählen." },
        ["res.avail_ok"] = new[] { "Seçilen tarihlerde bu şubede {0} uygun araç müsait (Örn: {1}).", "{0} vehicle(s) available for selected dates (e.g. {1}).", "{0} Fahrzeug(e) im Zeitraum verfügbar (z. B. {1})." },
        ["res.avail_none"] = new[] { "Uyarı: Seçilen tarihlerde bu şubede müsait araç kalmadı!", "Warning: No vehicles available for selected dates!", "Warnung: Keine Fahrzeuge im Zeitraum verfügbar!" },
        ["res.quote_none"] = new[] { "Toplam Tutar: –", "Total Amount: –", "Gesamtbetrag: –" },
        ["res.quote_fmt"] = new[] { "{0} Gün · Günlük: {1:N0} ₺ · Toplam: {2:N0} ₺{3}", "{0} Days · Daily: {1:N0} ₺ · Total: {2:N0} ₺{3}", "{0} Tage · Tagessatz: {1:N0} ₺ · Gesamt: {2:N0} ₺{3}" },
        ["res.btn_create"] = new[] { "Rezervasyonu Onayla ve Kaydet", "Confirm && Save Booking", "Buchung bestätigen" },
        ["res.btn_complete"] = new[] { "Teslim Al / Tamamla", "Complete Return", "Rückgabe abschließen" },
        ["res.btn_cancel"] = new[] { "Seçili Rezervasyonu İptal Et", "Cancel Selected Booking", "Buchung stornieren" },
        ["res.comp_title"] = new[] { "Aracı Teslim Al ve Kiralamayı Tamamla", "Complete Vehicle Return", "Fahrzeugrückgabe abschließen" },
        ["res.comp_info"] = new[] { "Rezervasyon: {0} · {1} ({2})\nMevcut Tutar: {3:N0} ₺ · Günlük Tarife: {4:N0} ₺", "Booking: {0} · {1} ({2})\nCurrent Total: {3:N0} ₺ · Daily Rate: {4:N0} ₺", "Buchung: {0} · {1} ({2})\nAktueller Betrag: {3:N0} ₺ · Tagessatz: {4:N0} ₺" },
        ["res.comp_late_lbl"] = new[] { "Geç Teslim Günü (0 = zamanında, ceza: 1.5x günlük)", "Late Return Days (0 = on time, penalty: 1.5x daily)", "Verspätete Tage (0 = pünktlich, Strafe: 1,5x Tag)" },
        ["res.comp_preview"] = new[] { "Gecikme Cezası: +{0:N0} ₺   |   Son Toplam: {1:N0} ₺", "Late Penalty: +{0:N0} ₺   |   Final Total: {1:N0} ₺", "Verzugsgebühr: +{0:N0} ₺   |   Endbetrag: {1:N0} ₺" },
        ["res.comp_ok"] = new[] { "Teslim Al ve Tamamla", "Confirm Return", "Rückgabe bestätigen" },
        ["res.comp_cancel"] = new[] { "Vazgeç", "Cancel", "Abbrechen" },
        ["res.comp_done_title"] = new[] { "Kiralama Tamamlandı · Makbuz", "Rental Completed · Receipt", "Miete abgeschlossen · Beleg" },
        ["res.comp_done_msg"] = new[]
        {
            "Araç başarıyla teslim alındı ve tekrar müsait durumuna geçti!\n\nKod: {0}\nPlaka: {1} · Müşteri: {2}\nKiralama Tutarı: {3:N0} ₺\nGecikme Cezası ({4} gün): +{5:N0} ₺\nAra Toplam (KDV Hariç): {6:N0} ₺\nKDV (%20): {7:N0} ₺\nGENEL TOPLAM: {8:N0} ₺",
            "Vehicle returned and marked available again!\n\nCode: {0}\nPlate: {1} · Customer: {2}\nRental Total: {3:N0} ₺\nLate Penalty ({4} days): +{5:N0} ₺\nSubtotal (Excl. VAT): {6:N0} ₺\nVAT (20%): {7:N0} ₺\nGRAND TOTAL: {8:N0} ₺",
            "Fahrzeug zurückgenommen und wieder verfügbar!\n\nCode: {0}\nKennzeichen: {1} · Kunde: {2}\nMietbetrag: {3:N0} ₺\nVerzugsgebühr ({4} Tage): +{5:N0} ₺\nNettobetrag: {6:N0} ₺\nMwSt. (20 %): {7:N0} ₺\nGESAMTSUMME: {8:N0} ₺"
        },
        ["res.btn_contract"] = new[] { "Sözleşme Özeti Göster", "Contract Summary", "Vertragsübersicht" },
        ["res.btn_print"] = new[] { "Baskı Önizleme", "Print Preview", "Druckvorschau" },
        ["res.btn_export"] = new[] { "Excel / PDF Aktar", "Export Excel / PDF", "Excel / PDF Export" },
        ["res.err_loc"] = new[] { "Teslim şubesi seçin.", "Please select a pickup location.", "Bitte wählen Sie eine Abholstation." },
        ["res.err_cat"] = new[] { "Araç sınıfı seçin.", "Please select a vehicle category.", "Bitte wählen Sie eine Fahrzeugkategorie." },
        ["res.created_title"] = new[] { "Rezervasyon Onaylandı", "Reservation Confirmed", "Buchung bestätigt" },
        ["res.created_msg"] = new[] { "Rezervasyon başarıyla oluşturuldu!\n\nKod: {0}\nAraç: {1} · {2}\nToplam: {3:N0} ₺", "Reservation created successfully!\n\nCode: {0}\nVehicle: {1} · {2}\nTotal: {3:N0} ₺", "Buchung erfolgreich erstellt!\n\nCode: {0}\nFahrzeug: {1} · {2}\nGesamt: {3:N0} ₺" },
        ["res.cancel_title"] = new[] { "İptal Onayı", "Confirm Cancellation", "Stornierung bestätigen" },
        ["res.cancel_confirm"] = new[] { "{0} kodlu ({1}) rezervasyonu iptal etmek istiyor musunuz?", "Cancel booking {0} for {1}?", "Buchung {0} ({1}) wirklich stornieren?" },

        // Sözleşme Özeti Diyaloğu
        ["contract.header"] = new[] { "VELLORA RENT A CAR · KİRALAMA SÖZLEŞMESİ", "VELLORA RENT A CAR · RENTAL CONTRACT", "VELLORA RENT A CAR · MIETVERTRAG" },
        ["contract.code"] = new[] { "Rezervasyon Kodu", "Booking Code", "Buchungscode" },
        ["contract.customer"] = new[] { "Müşteri", "Customer", "Kunde" },
        ["contract.vehicle"] = new[] { "Araç & Plaka", "Vehicle & Plate", "Fahrzeug & Kennz." },
        ["contract.location"] = new[] { "Teslim Şubesi", "Pickup Hub", "Abholstation" },
        ["contract.dates"] = new[] { "Alış – İade", "Pickup – Return", "Abholung – Rückgabe" },
        ["contract.days_unit"] = new[] { "gün", "days", "Tage" },
        ["contract.extras"] = new[] { "Ek Hizmetler", "Extras", "Extras" },
        ["contract.none"] = new[] { "Yok", "None", "Keine" },
        ["contract.discount"] = new[] { "İndirim Tutarı", "Discount", "Rabatt" },
        ["contract.total"] = new[] { "GENEL TOPLAM", "GRAND TOTAL", "GESAMTSUMME" },

        // Filo & Araç CRUD
        ["veh.grp_edit"] = new[] { "Araç Ekle / Güncelle / Sil", "Add / Update / Delete Vehicle", "Fahrzeug verwalten (CRUD)" },
        ["veh.grp_grid"] = new[] { "Filo Araç Listesi (Satıra tıklayarak düzenleyebilirsiniz)", "Fleet Inventory (Click a row to edit)", "Flottenliste (Zeile zum Bearbeiten wählen)" },
        ["veh.photo_empty"] = new[] { "Araç görseli önizlemesi", "Vehicle photo preview", "Fahrzeugvorschau" },
        ["veh.model"] = new[] { "Araç Modeli", "Vehicle Model", "Fahrzeugmodell" },
        ["veh.location"] = new[] { "Bulunduğu Şube", "Location", "Standort" },
        ["veh.plate"] = new[] { "Plaka (23 VLR ...)", "Plate (23 VLR ...)", "Kennzeichen (23 VLR ...)" },
        ["veh.year"] = new[] { "Model Yılı", "Model Year", "Baujahr" },
        ["veh.status"] = new[] { "Durum", "Status", "Status" },
        ["veh.status_active"] = new[] { "Aktif", "Active", "Aktiv" },
        ["veh.status_maint"] = new[] { "Bakımda", "Maintenance", "Wartung" },
        ["veh.btn_add"] = new[] { "Yeni Araç Ekle", "Add New Vehicle", "Fahrzeug hinzufügen" },
        ["veh.btn_upd"] = new[] { "Seçili Aracı Güncelle", "Update Vehicle", "Fahrzeug aktualisieren" },
        ["veh.btn_del"] = new[] { "Seçili Aracı Sil", "Delete Vehicle", "Fahrzeug löschen" },
        ["veh.btn_clr"] = new[] { "Formu Temizle", "Clear Form", "Formular leeren" },
        ["veh.btn_export"] = new[] { "Filo Listesini Excel / PDF Aktar", "Export Fleet (Excel / PDF)", "Flotte exportieren (Excel/PDF)" },
        ["veh.del_title"] = new[] { "Silme Onayı", "Confirm Delete", "Löschen bestätigen" },
        ["veh.del_confirm"] = new[] { "Seçili aracı filodan kalıcı olarak silmek istiyor musunuz?", "Permanently remove the selected vehicle from the fleet?", "Ausgewähltes Fahrzeug dauerhaft entfernen?" },

        // Sınıflar & Modeller
        ["cat.grp_cat"] = new[] { "Araç Sınıfları ve Günlük Fiyat Yönetimi", "Categories && Daily Rate Management", "Kategorien && Tagespreise" },
        ["cat.new_price"] = new[] { "Yeni Günlük Fiyat (₺):", "New Daily Price (₺):", "Neuer Tagespreis (₺):" },
        ["cat.btn_save_price"] = new[] { "Seçili Sınıf Fiyatını Güncelle", "Update Category Rate", "Kategoriepreis speichern" },
        ["cat.grp_mod"] = new[] { "Araç Modelleri (CRUD)", "Vehicle Models (CRUD)", "Fahrzeugmodelle (CRUD)" },
        ["cat.mod_cat"] = new[] { "Araç Sınıfı", "Category", "Kategorie" },
        ["cat.mod_name"] = new[] { "Model Adı", "Model Name", "Modellname" },
        ["cat.mod_color"] = new[] { "Renk", "Color", "Farbe" },
        ["cat.mod_img"] = new[] { "Görsel Yolu", "Image Path", "Bildpfad" },
        ["cat.mod_browse_title"] = new[] { "Araç Görseli Seç", "Select Vehicle Image", "Fahrzeugbild auswählen" },
        ["cat.mod_browse_filter"] = new[] { "Görseller (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp", "Images (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp", "Bilder (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp" },
        ["cat.btn_add"] = new[] { "Yeni Model Ekle", "Add New Model", "Modell hinzufügen" },
        ["cat.btn_upd"] = new[] { "Seçili Modeli Güncelle", "Update Model", "Modell aktualisieren" },
        ["cat.btn_del"] = new[] { "Seçili Modeli Sil", "Delete Model", "Modell löschen" },

        // Müşteriler CRUD
        ["cust.grp_form"] = new[] { "Müşteri Kartı (Ekle / Güncelle / Sil)", "Customer Card (Add / Update / Delete)", "Kundenkarte (CRUD)" },
        ["cust.grp_grid"] = new[] { "Kayıtlı Müşteriler ve Harcama Özeti", "Registered Customers && Spend Summary", "Registrierte Kunden && Umsatz" },
        ["cust.name"] = new[] { "Ad Soyad", "Full Name", "Vor- && Nachname" },
        ["cust.phone"] = new[] { "Cep Telefonu", "Mobile Phone", "Mobiltelefon" },
        ["cust.email"] = new[] { "E-posta", "Email", "E-Mail" },
        ["cust.btn_add"] = new[] { "Yeni Müşteri Ekle", "Add New Customer", "Kunde hinzufügen" },
        ["cust.btn_upd"] = new[] { "Seçili Müşteriyi Güncelle", "Update Customer", "Kunde aktualisieren" },
        ["cust.btn_del"] = new[] { "Seçili Müşteriyi Sil", "Delete Customer", "Kunde löschen" },

        // Yapay Zeka & Web Mesajları (10 hazır cümle)
        ["ai.grp_admin"] = new[] { "Yönetici Vella Yapay Zeka Danışmanı", "Admin Vella AI Fleet Advisor", "Admin Vella KI-Flottenberater" },
        ["ai.grp_feed"] = new[] { "Web Vitrini Canlı Vella Soruları && Müşteri Destek Mesajları (Otomatik Senkronize)", "Web Showcase Live Vella Chats && Support Messages (Auto-Sync)", "Web-Live-Chats && Supportnachrichten (Auto-Sync)" },
        ["ai.chip_1"] = new[] { "Canlı filo ve ciro analizi yap", "Analyze live fleet && revenue", "Live-Flotte && Umsatz analysieren" },
        ["ai.chip_2"] = new[] { "Bakımdaki araçlar hangileri?", "Which vehicles are in maintenance?", "Welche Fahrzeuge sind in Wartung?" },
        ["ai.chip_3"] = new[] { "6 kişiyiz, bütçe 1700 TL araç öner", "6 passengers, budget 1700 TL advice", "6 Personen, Budget 1700 TL Tipp" },
        ["ai.chip_4"] = new[] { "Aktif kampanya ve indirimler neler?", "Active campaigns && discounts?", "Aktive Aktionen && Rabatte?" },
        ["ai.chip_5"] = new[] { "Güncel günlük sınıf fiyatları neler?", "Current daily category rates?", "Aktuelle Tagessätze nach Klasse?" },
        ["ai.chip_6"] = new[] { "Hangi şube ve havalimanlarında varsınız?", "Which branches && hubs are active?", "Welche Standorte sind aktiv?" },
        ["ai.chip_7"] = new[] { "En ucuz ve en lüks sınıf hangileri?", "Cheapest && most luxurious classes?", "Günstigste && luxuriöseste Klasse?" },
        ["ai.chip_8"] = new[] { "Elektrikli ve hibrit seçenekler neler?", "Electric && hybrid options?", "Elektro- && Hybridmodelle?" },
        ["ai.chip_9"] = new[] { "İptal, kasko ve adrese teslimat şartları?", "Cancellation, insurance && delivery?", "Storno, Kasko && Lieferung?" },
        ["ai.chip_10"] = new[] { "Bugün kiradaki araçlar ve doluluk oranı?", "Today's rented cars && occupancy?", "Heutige Vermietungen && Auslastung?" },
        ["ai.welcome"] = new[]
        {
            "Merhaba! Vellora filosunun canlı veritabanı verilerine bağlıyım. Filo doluluğu, bakımdaki araçlar, ciro analizi, şubeler, kampanyalar veya müşteri senaryolarına göre araç önerisi sorabilirsiniz.",
            "Hello! I am connected to Vellora's live fleet database. Ask about fleet availability, maintenance status, revenue analytics, hubs, campaigns, or customer recommendations.",
            "Hallo! Ich bin mit der Live-Flottendatenbank von Vellora verbunden. Fragen Sie nach Verfügbarkeit, Wartungsstatus, Umsatzanalysen, Standorten oder Fahrzeugempfehlungen."
        },
        ["ai.prompt_null"] = new[] { "Yönetici olarak Vella'ya soru sorun...", "Ask Vella as administrator...", "Vella als Admin fragen..." },
        ["ai.btn_ask"] = new[] { "Vella'ya Sor", "Ask Vella", "Vella fragen" },
        ["ai.msg_null"] = new[] { "Detayını okumak için yukarıdaki tablodan bir Vella sohbeti veya destek mesajı seçin...", "Select a Vella chat or support message above to read details...", "Wählen Sie oben einen Chat oder eine Nachricht für Details aus..." },
        ["ai.btn_sync"] = new[] { "Şimdi Yenile", "Sync Now", "Aktualisieren" },
        ["ai.btn_del"] = new[] { "Seçili Kaydı Sil", "Delete Entry", "Eintrag löschen" },
        ["ai.you"] = new[] { "Siz", "You", "Sie" },
        ["ai.err_prefix"] = new[] { "Hata", "Error", "Fehler" },

        // Hata Mesaj Kutuları
        ["err.validation_title"] = new[] { "Doğrulama / İş Kuralı Uyarısı", "Validation / Business Rule", "Validierung / Geschäftsregel" },
        ["err.system_title"] = new[] { "Sistem Hatası", "System Error", "Systemfehler" },
        ["err.system_msg"] = new[] { "İşlem sırasında beklenmeyen bir hata oluştu:\n{0}", "An unexpected error occurred:\n{0}", "Ein unerwarteter Fehler ist aufgetreten:\n{0}" },

        // Tablo Sütun Başlıkları
        ["col.cat_name"] = new[] { "Araç Sınıfı", "Category", "Kategorie" },
        ["col.daily"] = new[] { "Günlük (₺)", "Daily (₺)", "Tagessatz (₺)" },
        ["col.active_veh"] = new[] { "Aktif Araç", "Active Fleet", "Aktive Flotte" },
        ["col.res_count"] = new[] { "Rez. Adet", "Bookings", "Buchungen" },
        ["col.revenue"] = new[] { "Ciro (₺)", "Revenue (₺)", "Umsatz (₺)" },
        ["col.code"] = new[] { "Kod", "Code", "Code" },
        ["col.status"] = new[] { "Durum", "Status", "Status" },
        ["col.customer"] = new[] { "Müşteri", "Customer", "Kunde" },
        ["col.phone"] = new[] { "Telefon", "Phone", "Telefon" },
        ["col.plate"] = new[] { "Plaka", "Plate", "Kennzeichen" },
        ["col.model"] = new[] { "Model", "Model", "Modell" },
        ["col.location"] = new[] { "Teslim Şubesi", "Location", "Standort" },
        ["col.pickup"] = new[] { "Alış", "Pickup", "Abholung" },
        ["col.dropoff"] = new[] { "İade", "Return", "Rückgabe" },
        ["col.days"] = new[] { "Gün", "Days", "Tage" },
        ["col.total"] = new[] { "Toplam (₺)", "Total (₺)", "Gesamt (₺)" },
        ["col.color"] = new[] { "Renk", "Color", "Farbe" },
        ["col.year"] = new[] { "Yıl", "Year", "Jahr" },
        ["col.branch"] = new[] { "Bulunduğu Şube", "Branch", "Standort" },
        ["col.class_title"] = new[] { "Sınıf Adı", "Category", "Kategorie" },
        ["col.seats"] = new[] { "Koltuk", "Seats", "Sitze" },
        ["col.bags"] = new[] { "Bavul", "Bags", "Gepäck" },
        ["col.trans"] = new[] { "Vites", "Transmission", "Getriebe" },
        ["col.fuel"] = new[] { "Yakıt", "Fuel", "Kraftstoff" },
        ["col.desc"] = new[] { "Açıklama", "Description", "Beschreibung" },
        ["col.model_name"] = new[] { "Model Adı", "Model Name", "Modellname" },
        ["col.img_path"] = new[] { "Görsel Yolu", "Image Path", "Bildpfad" },
        ["col.full_name"] = new[] { "Ad Soyad", "Full Name", "Name" },
        ["col.mobile"] = new[] { "Cep Telefonu", "Mobile", "Mobiltelefon" },
        ["col.email"] = new[] { "E-posta", "Email", "E-Mail" },
        ["col.tot_res"] = new[] { "Toplam Rez.", "Total Book.", "Buchungen" },
        ["col.act_res"] = new[] { "Aktif Rez.", "Active Book.", "Aktive Buch." },
        ["col.spent"] = new[] { "Aktif Harcama (₺)", "Active Spend (₺)", "Umsatz (₺)" },
        ["col.created"] = new[] { "Kayıt Tarihi", "Created At", "Erstellt am" },
        ["col.msg_sender"] = new[] { "Kaynak / Gönderen", "Source / Sender", "Absender" },
        ["col.msg_channel"] = new[] { "Kanal / Telefon", "Channel / Phone", "Telefon" },
        ["col.msg_body"] = new[] { "Müşteri Sorusu & Vella Yanıtı / Mesaj", "Customer Query & Vella Reply", "Anfrage & Antwort" },
        ["col.msg_time"] = new[] { "Tarih / Saat", "Timestamp", "Zeitstempel" }
    };
}
