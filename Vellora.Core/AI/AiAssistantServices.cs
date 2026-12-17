using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Vellora.Core.Abstractions;

namespace Vellora.Core.AI;

/// <summary>
/// Ortam değişkeni veya .env dosyasından API anahtarını okur (kod içinde asla anahtar saklanmaz).
/// </summary>
public static class EnvConfig
{
    public static (string ApiKey, string Model) LoadGeminiConfig()
    {
        var key = Environment.GetEnvironmentVariable("GEMINI_API_KEY") ?? string.Empty;
        var model = Environment.GetEnvironmentVariable("GEMINI_MODEL") ?? "gemini-2.5-flash";
        if (!string.IsNullOrWhiteSpace(key)) return (key.Trim(), model.Trim());

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (int i = 0; i < 6 && dir is not null; i++, dir = dir.Parent)
        {
            foreach (var candidate in new[] { Path.Combine(dir.FullName, ".env"), Path.Combine(dir.FullName, "rentacar-site", ".env") })
            {
                if (!File.Exists(candidate)) continue;
                foreach (var line in File.ReadAllLines(candidate))
                {
                    var m = Regex.Match(line, @"^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$");
                    if (!m.Success) continue;
                    var k = m.Groups[1].Value;
                    var v = m.Groups[2].Value.Trim('"', '\'');
                    if (k == "GEMINI_API_KEY" && v != "buraya_anahtarinizi_yazin") key = v;
                    else if (k == "GEMINI_MODEL" && !string.IsNullOrWhiteSpace(v)) model = v;
                }
                if (!string.IsNullOrWhiteSpace(key)) return (key, model);
            }
        }
        return (string.Empty, model);
    }
}

/// <summary>
/// Google Gemini REST API üzerinden canlı yapay zeka yanıtı üreten servis (HttpClient).
/// </summary>
public sealed class GeminiAssistantService : IAiAssistantService
{
    private readonly HttpClient _http;
    private readonly string _apiKey;
    private readonly string _model;

    public GeminiAssistantService(string apiKey, string model = "gemini-2.5-flash", HttpClient? httpClient = null)
    {
        _apiKey = apiKey;
        _model = string.IsNullOrWhiteSpace(model) ? "gemini-2.5-flash" : model;
        _http = httpClient ?? new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
    }

    public string ProviderName => $"Google Gemini ({_model})";
    public bool IsCloudConnected => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task<string> AskAsync(string prompt, FleetSnapshot snapshot, CancellationToken cancellationToken = default)
    {
        if (!IsCloudConnected)
            throw new InvalidOperationException("GEMINI_API_KEY tanımlı değil.");

        var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(_model)}:generateContent";
        using var req = new HttpRequestMessage(HttpMethod.Post, url);
        req.Headers.Add("x-goog-api-key", _apiKey);

        var payload = new
        {
            systemInstruction = new { parts = new[] { new { text = BuildSystemInstruction(snapshot) } } },
            contents = new[] { new { role = "user", parts = new[] { new { text = prompt } } } },
            generationConfig = new { temperature = 0.5, maxOutputTokens = 700 }
        };
        req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

        using var res = await _http.SendAsync(req, cancellationToken);
        res.EnsureSuccessStatusCode();

        using var doc = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
        var parts = doc.RootElement
            .GetProperty("candidates")[0]
            .GetProperty("content")
            .GetProperty("parts");

        var sb = new StringBuilder();
        foreach (var p in parts.EnumerateArray())
        {
            if (p.TryGetProperty("text", out var t)) sb.Append(t.GetString());
        }
        var reply = sb.ToString().Trim();
        if (string.IsNullOrEmpty(reply)) throw new InvalidOperationException("Boş AI yanıtı alındı.");
        return reply;
    }

    private static string BuildSystemInstruction(FleetSnapshot s)
    {
        var cats = string.Join("\n", s.Categories.Select(c =>
            $"- {c.Name}: {c.DailyPrice:N0} ₺/gün, {c.Seats} kişi, {c.Transmission}, {c.Fuel}, aktif filo: {c.ActiveFleetCount} araç"));
        var maint = s.MaintenanceVehicles.Count == 0
            ? "Bakımda araç yok."
            : string.Join(", ", s.MaintenanceVehicles.Select(v => $"{v.Plate} ({v.ModelName} - {v.LocationName})"));

        return $"""
            Sen "Vella", Vellora Rent A Car masaüstü otomasyonunun yapay zeka filo ve kiralama danışmanısın.
            Kullanıcının soru sorduğu dilde (Türkçe, İngilizce veya Almanca), net, profesyonel ve en fazla 5-6 cümleyle yanıt ver.

            CANLI FİLO DURUMU:
            - Toplam araç: {s.TotalVehicles} | Müsait: {s.AvailableToday} | Bugün kirada: {s.RentedToday} | Bakımda: {s.InMaintenance}
            - Aktif rezervasyon: {s.ActiveReservations} | Kayıtlı müşteri: {s.TotalCustomers} | Aktif ciro: {s.TotalRevenue:N0} ₺
            - Bakımdaki araçlar: {maint}
            - Şubeler: {string.Join(", ", s.Locations.Select(l => l.Name))}

            SINIFLAR VE FİYATLAR:
            {cats}

            KAMPANYALAR: Hafta sonu (Cumartesi/Pazar) başlayan kiralamalarda %15 indirim, yeni müşterinin ilk rezervasyonunda ek sürücü ücretsiz, 7+ günde %10 uzun dönem indirimi.
            """;
    }
}

/// <summary>
/// İnternet veya API anahtarı olmadığında canlı SQLite verisini Türkçe, İngilizce ve Almanca analiz eden yerleşik asistan.
/// </summary>
public sealed class LocalRuleBasedAssistantService : IAiAssistantService
{
    public string ProviderName => "Vella Yerleşik Akıllı Analiz Motoru";
    public bool IsCloudConnected => false;

    public Task<string> AskAsync(string prompt, FleetSnapshot s, CancellationToken cancellationToken = default)
    {
        var raw = prompt ?? string.Empty;
        var t = raw.ToLowerInvariant();
        var lang = DetectLanguage(t);
        string reply;

        if (ContainsAny(t, "bakım", "bakim", "arıza", "ariza", "maintenance", "wartung"))
        {
            var list = string.Join(", ", s.MaintenanceVehicles.Select(v => $"{v.Plate} ({v.ModelName} · {v.LocationName})"));
            reply = lang switch
            {
                "en" => s.MaintenanceVehicles.Count == 0
                    ? "There are currently no vehicles in maintenance; all fleet units are active."
                    : $"{s.MaintenanceVehicles.Count} vehicle(s) are currently in maintenance: {list}.",
                "de" => s.MaintenanceVehicles.Count == 0
                    ? "Derzeit befinden sich keine Fahrzeuge in Wartung; die gesamte Flotte ist aktiv."
                    : $"Aktuell sind {s.MaintenanceVehicles.Count} Fahrzeug(e) in Wartung: {list}.",
                _ => s.MaintenanceVehicles.Count == 0
                    ? "Şu anda filoda bakımda olan hiçbir araç bulunmuyor; tüm araçlar aktif durumda."
                    : $"Şu anda {s.MaintenanceVehicles.Count} araç bakımda: {list}."
            };
        }
        else if (ContainsAny(t, "şube", "sube", "lokasyon", "havaliman", "branch", "location", "hub", "standort", "filiale"))
        {
            var hubs = string.Join(", ", s.Locations.Select(l => l.Name));
            reply = lang switch
            {
                "en" => $"Vellora operates across {s.Locations.Count} active pickup hubs: {hubs}. Doorstep delivery is also available at 10:00 AM.",
                "de" => $"Vellora verfügt über {s.Locations.Count} aktive Abholstationen: {hubs}. Auf Wunsch liefern wir auch um 10:00 Uhr an Ihre Adresse.",
                _ => $"Vellora'nın {s.Locations.Count} aktif teslim şubesi bulunuyor: {hubs}. Ayrıca adrese teslimat seçeneğimiz mevcuttur."
            };
        }
        else if (ContainsAny(t, "doluluk", "kirada", "occupancy", "rented", "auslastung", "vermietet"))
        {
            var occ = s.TotalVehicles > 0 ? (double)s.RentedToday / s.TotalVehicles * 100 : 0;
            reply = lang switch
            {
                "en" => $"Today {s.RentedToday} of {s.TotalVehicles} vehicles are rented ({occ:0.0}% occupancy), {s.AvailableToday} are available, and {s.InMaintenance} are in maintenance.",
                "de" => $"Heute sind {s.RentedToday} von {s.TotalVehicles} Fahrzeugen vermietet ({occ:0.0}% Auslastung), {s.AvailableToday} sind verfügbar und {s.InMaintenance} in Wartung.",
                _ => $"Bugün {s.TotalVehicles} aracın {s.RentedToday} tanesi kirada (%{occ:0.0} doluluk), {s.AvailableToday} tanesi müsait ve {s.InMaintenance} tanesi bakımda."
            };
        }
        else if (ContainsAny(t, "özet", "ozet", "durum", "analiz", "ciro", "gelir", "summary", "analyze", "revenue", "umsatz", "flotte"))
        {
            var occ = s.TotalVehicles > 0 ? (double)s.RentedToday / s.TotalVehicles * 100 : 0;
            reply = lang switch
            {
                "en" => $"Live Fleet Summary: {s.AvailableToday} of {s.TotalVehicles} vehicles are available, {s.RentedToday} rented today ({occ:0.0}% occupancy), and {s.InMaintenance} in maintenance. {s.ActiveReservations} active bookings generated {s.TotalRevenue:N0} ₺ ({s.TotalCustomers} customers).",
                "de" => $"Live-Flottenübersicht: Von {s.TotalVehicles} Fahrzeugen sind {s.AvailableToday} verfügbar, {s.RentedToday} heute vermietet ({occ:0.0}% Auslastung) und {s.InMaintenance} in Wartung. {s.ActiveReservations} aktive Buchungen erzielen {s.TotalRevenue:N0} ₺ Umsatz ({s.TotalCustomers} Kunden).",
                _ => $"Canlı Filo Özeti: {s.TotalVehicles} aracın {s.AvailableToday} tanesi müsait, {s.RentedToday} tanesi bugün kirada (%{occ:0.0} doluluk) ve {s.InMaintenance} araç bakımda. Toplam {s.ActiveReservations} aktif rezervasyondan {s.TotalRevenue:N0} ₺ ciro elde edildi ({s.TotalCustomers} kayıtlı müşteri)."
            };
        }
        else if (Regex.IsMatch(t, @"\d+\s*(kişi|kisi|people|passenger|passengers|person|personen)")
              || ContainsAny(t, "öner", "oner", "bütçe", "butce", "recommend", "budget", "empfehl"))
        {
            var pm = Regex.Match(t, @"(\d+)\s*(kişi|kisi|people|passenger|passengers|person|personen)");
            var bm = Regex.Match(t.Replace(".", ""), @"(\d{3,5})\s*(₺|tl|lira)?");
            int people = pm.Success ? int.Parse(pm.Groups[1].Value) : 0;
            int budget = bm.Success ? int.Parse(bm.Groups[1].Value) : 0;

            var matches = s.Categories
                .Where(c => (people == 0 || c.Seats >= people) && (budget == 0 || c.DailyPrice <= budget))
                .ToList();

            if (matches.Count == 0)
            {
                reply = lang switch
                {
                    "en" => "No category matches that passenger count and budget (max capacity is our 8-seat Family & Minivan). Try adjusting the daily budget.",
                    "de" => "Keine Fahrzeugklasse passt zu dieser Personenzahl und diesem Budget (max. 8 Sitze im Familien-Minivan). Bitte passen Sie das Budget an.",
                    _ => "Belirttiğiniz kişi ve bütçe kriterlerine uygun sınıf bulunamadı (en geniş aracımız 8 kişilik Aile & Minivan). Bütçeyi esneterek tekrar deneyebilirsiniz."
                };
            }
            else
            {
                var pick = budget > 0 ? matches[^1] : matches[0];
                var sampleModels = string.Join(", ", s.Models.Where(m => m.CategoryId == pick.Id).Select(m => m.Name));
                reply = lang switch
                {
                    "en" => $"Recommended: {pick.Name} ({pick.DailyPrice:N0} ₺/day, {pick.Seats} seats, {pick.Transmission}). Models: {sampleModels}. Saturday/Sunday pickups receive 15% off.",
                    "de" => $"Empfehlung: {pick.Name} ({pick.DailyPrice:N0} ₺/Tag, {pick.Seats} Sitze, {pick.Transmission}). Modelle: {sampleModels}. Bei Abholung am Sa/So gelten 15 % Rabatt.",
                    _ => $"Önerim: {pick.Name} ({pick.DailyPrice:N0} ₺/gün, {pick.Seats} kişilik, {pick.Transmission}). Bu sınıftaki modellerimiz: {sampleModels}. Hafta sonu başlangıçlı kiralamalarda %15 indirim uygulanır."
                };
            }
        }
        else if (ContainsAny(t, "ekonomik", "ucuz", "lüks", "luks", "cabrio", "cheap", "affordable", "luxury", "luxurious", "günstig", "gunstig", "luxus"))
        {
            var cheapest = s.Categories.OrderBy(c => c.DailyPrice).FirstOrDefault();
            var priciest = s.Categories.OrderByDescending(c => c.DailyPrice).FirstOrDefault();
            if (cheapest is not null && priciest is not null)
            {
                reply = lang switch
                {
                    "en" => $"Most affordable: {cheapest.Name} at {cheapest.DailyPrice:N0} ₺/day. Most luxurious: {priciest.Name} at {priciest.DailyPrice:N0} ₺/day.",
                    "de" => $"Am günstigsten: {cheapest.Name} ab {cheapest.DailyPrice:N0} ₺/Tag. Luxusklasse: {priciest.Name} ab {priciest.DailyPrice:N0} ₺/Tag.",
                    _ => $"En ekonomik sınıfımız {cheapest.Name} ({cheapest.DailyPrice:N0} ₺/gün), en lüks sınıfımız ise {priciest.Name} ({priciest.DailyPrice:N0} ₺/gün) olarak hizmet vermektedir."
                };
            }
            else
            {
                reply = string.Empty;
            }
        }
        else if (ContainsAny(t, "elektrik", "hibrit", "togg", "e-tron", "corolla", "electric", "hybrid", "elektro"))
        {
            var evModels = string.Join(", ", s.Models.Where(m => m.CategorySlug is "elektrikli" or "hibrit").Select(m => $"{m.Name} ({m.DailyPrice:N0} ₺)"));
            reply = lang switch
            {
                "en" => $"Our eco-friendly Electric & Hybrid options: {evModels}. Electric vehicles include a fast-charging kit (~25 min DC 20–80%).",
                "de" => $"Unsere Elektro- & Hybridmodelle: {evModels}. Alle Elektroautos enthalten ein Schnellladekabel-Set (~25 Min. DC 20–80 %).",
                _ => $"Elektrikli ve hibrit seçeneklerimiz: {evModels}. Elektrikli araçlarımız ücretsiz hızlı şarj kablo kitiyle teslim edilir."
            };
        }
        else if (ContainsAny(t, "iptal", "sigorta", "kasko", "teslimat", "ehliyet", "yaş", "cancel", "insur", "deliver", "license", "stornier", "liefer", "führerschein"))
        {
            reply = lang switch
            {
                "en" => "Rules: Free cancellation up to 24h before pickup; standard insurance & 24/7 roadside help included (+250 ₺/day Full Insurance); doorstep delivery is 300 ₺ once; minimum age 21 with 2+ years license.",
                "de" => "Bedingungen: Kostenlose Stornierung bis 24 Std. vor Abholung; Basiskasko & 24/7-Pannenhilfe inklusive (Vollkasko +250 ₺/Tag); Lieferung 300 ₺ einmalig; Mindestalter 21 Jahre & 2 Jahre Führerschein.",
                _ => "Kiralama Koşulları: Alıştan 24 saat öncesine kadar ücretsiz iptal; standart kasko ve 7/24 yol yardım dahil (Tam Kasko +250 ₺/gün); adrese teslimat 300 ₺ tek sefer; en az 21 yaş ve 2 yıllık ehliyet gerekir."
            };
        }
        else if (ContainsAny(t, "indirim", "kampanya", "hafta sonu", "discount", "campaign", "offer", "rabatt", "aktion"))
        {
            reply = lang switch
            {
                "en" => "Active campaigns: (1) 15% off Saturday/Sunday pickups, (2) Free extra driver on first booking, (3) 10% long-term discount for 7+ day weekday rentals.",
                "de" => "Aktive Aktionen: (1) 15 % Rabatt bei Abholung am Sa/So, (2) Kostenloser Zusatzfahrer bei Erstbuchung, (3) 10 % Langzeitrabatt ab 7 Tagen Werktagsmiete.",
                _ => "Aktif kampanyalar: (1) Cumartesi/Pazar başlayan kiralamalarda %15 indirim, (2) Yeni müşterinin ilk kiralamasında ek sürücü ücretsiz, (3) 7+ günlük kiralamalarda %10 uzun dönem indirimi."
            };
        }
        else if (ContainsAny(t, "fiyat", "ücret", "ucret", "sınıf", "sinif", "price", "rate", "category", "preis", "tarif"))
        {
            var rates = string.Join(" · ", s.Categories.Select(c => $"{c.Name}: {c.DailyPrice:N0} ₺"));
            reply = lang switch
            {
                "en" => $"Current daily rates: {rates}.",
                "de" => $"Aktuelle Tagessätze: {rates}.",
                _ => $"Güncel günlük sınıf fiyatlarımız: {rates}."
            };
        }
        else
        {
            reply = lang switch
            {
                "en" => $"Hello! Our fleet has {s.Categories.Count} classes, {s.Models.Count} models, and {s.TotalVehicles} vehicles ({s.AvailableToday} available). Ask me about fleet/revenue analysis, maintenance cars, branch hubs, EVs, campaigns, or a passenger/budget recommendation.",
                "de" => $"Hallo! Unsere Flotte umfasst {s.Categories.Count} Klassen, {s.Models.Count} Modelle und {s.TotalVehicles} Fahrzeuge ({s.AvailableToday} verfügbar). Fragen Sie nach Flotten-/Umsatzanalyse, Wartungsfahrzeugen, Stationen, Elektroautos oder Empfehlungen.",
                _ => $"Merhaba! Filoda {s.Categories.Count} sınıf, {s.Models.Count} model ve {s.TotalVehicles} araç ({s.AvailableToday} müsait) bulunuyor. Filo/ciro analizi, bakımdaki araçlar, şubeler, doluluk, elektrikli araçlar veya bütçeye göre öneri sorabilirsiniz."
            };
        }

        return Task.FromResult(reply);
    }

    private static bool ContainsAny(string text, params string[] terms) =>
        terms.Any(term => text.Contains(term, StringComparison.Ordinal));

    private static string DetectLanguage(string t)
    {
        if (ContainsAny(t, "welche", "wie ", "flotte", "umsatz", "wartung", "standort", "günstig", "gunstig", "elektro", "rabatt", "stornier", "auslastung", "personen", "tage", "preis", "fahrzeuge", "führerschein", "aktion"))
            return "de";
        if (ContainsAny(t, "which", "what ", "analyze", "fleet", "revenue", "maintenance", "branch", "location", "cheap", "luxury", "electric", "cancel", "insurance", "occupancy", "passengers", "budget", "rates", "campaigns", "discounts", "vehicles", "deliver"))
            return "en";
        return "tr";
    }
}

/// <summary>
/// Gemini API anahtarı varsa bulut AI kullanan, hata veya anahtar yokluğunda kesintisiz yerel motora düşen servis.
/// </summary>
public sealed class ResilientAiAssistantService : IAiAssistantService
{
    private readonly GeminiAssistantService _cloud;
    private readonly LocalRuleBasedAssistantService _local = new();

    public ResilientAiAssistantService()
    {
        var (key, model) = EnvConfig.LoadGeminiConfig();
        _cloud = new GeminiAssistantService(key, model);
    }

    public string ProviderName => _cloud.IsCloudConnected ? _cloud.ProviderName : _local.ProviderName;
    public bool IsCloudConnected => _cloud.IsCloudConnected;

    public async Task<string> AskAsync(string prompt, FleetSnapshot snapshot, CancellationToken cancellationToken = default)
    {
        if (_cloud.IsCloudConnected)
        {
            try
            {
                return await _cloud.AskAsync(prompt, snapshot, cancellationToken);
            }
            catch
            {
                // Bulut servisine ulaşılamazsa yerel analiz motoruna yumuşak geçiş yap
            }
        }
        return await _local.AskAsync(prompt, snapshot, cancellationToken);
    }
}
