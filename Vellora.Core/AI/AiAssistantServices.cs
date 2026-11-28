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
             Türkçe, net, profesyonel ve en fazla 5-6 cümleyle yanıt ver.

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
/// İnternet veya API anahtarı olmadığında canlı SQLite verisini analiz eden yerleşik asistan.
/// </summary>
public sealed class LocalRuleBasedAssistantService : IAiAssistantService
{
    public string ProviderName => "Vella Yerleşik Akıllı Analiz Motoru";
    public bool IsCloudConnected => false;

    public Task<string> AskAsync(string prompt, FleetSnapshot s, CancellationToken cancellationToken = default)
    {
        var t = (prompt ?? string.Empty).ToLowerInvariant();
        string reply;

        if (t.Contains("bakım") || t.Contains("bakim") || t.Contains("arıza"))
        {
            reply = s.MaintenanceVehicles.Count == 0
                ? "Şu anda filoda bakımda olan hiçbir araç bulunmuyor; tüm araçlar aktif durumda."
                : $"Şu anda {s.MaintenanceVehicles.Count} araç bakımda: " +
                  string.Join(", ", s.MaintenanceVehicles.Select(v => $"{v.Plate} ({v.ModelName} · {v.LocationName})")) + ".";
        }
        else if (t.Contains("özet") || t.Contains("ozet") || t.Contains("durum") || t.Contains("analiz") || t.Contains("ciro") || t.Contains("gelir"))
        {
            var occ = s.TotalVehicles > 0 ? (double)s.RentedToday / s.TotalVehicles * 100 : 0;
            reply = $"Canlı Filo Özeti: {s.TotalVehicles} aracın {s.AvailableToday} tanesi müsait, {s.RentedToday} tanesi bugün kirada (%{occ:0.0} doluluk) ve {s.InMaintenance} araç bakımda. " +
                    $"Toplam {s.ActiveReservations} aktif rezervasyondan {s.TotalRevenue:N0} ₺ ciro elde edildi ({s.TotalCustomers} kayıtlı müşteri).";
        }
        else if (Regex.IsMatch(t, @"\d+\s*(kişi|kisi)") || t.Contains("öner") || t.Contains("oner") || t.Contains("bütçe") || t.Contains("butce"))
        {
            var pm = Regex.Match(t, @"(\d+)\s*(kişi|kisi)");
            var bm = Regex.Match(t.Replace(".", ""), @"(\d{3,5})\s*(₺|tl|lira)?");
            int people = pm.Success ? int.Parse(pm.Groups[1].Value) : 0;
            int budget = bm.Success ? int.Parse(bm.Groups[1].Value) : 0;

            var matches = s.Categories
                .Where(c => (people == 0 || c.Seats >= people) && (budget == 0 || c.DailyPrice <= budget))
                .ToList();

            if (matches.Count == 0)
            {
                reply = "Belirttiğiniz kişi ve bütçe kriterlerine uygun sınıf bulunamadı (en geniş aracımız 8 kişilik Aile & Minivan). Bütçeyi esneterek tekrar deneyebilirsiniz.";
            }
            else
            {
                var pick = budget > 0 ? matches[^1] : matches[0];
                var sampleModels = string.Join(", ", s.Models.Where(m => m.CategoryId == pick.Id).Select(m => m.Name));
                reply = $"Önerim: {pick.Name} ({pick.DailyPrice:N0} ₺/gün, {pick.Seats} kişilik, {pick.Transmission}). " +
                        $"Bu sınıftaki modellerimiz: {sampleModels}. Hafta sonu başlangıçlı kiralamalarda %15 indirim uygulanır.";
            }
        }
        else if (t.Contains("fiyat") || t.Contains("ücret") || t.Contains("sınıf"))
        {
            reply = "Güncel günlük sınıf fiyatlarımız: " +
                    string.Join(" · ", s.Categories.Select(c => $"{c.Name}: {c.DailyPrice:N0} ₺")) + ".";
        }
        else if (t.Contains("indirim") || t.Contains("kampanya"))
        {
            reply = "Aktif kampanyalar: (1) Cumartesi/Pazar başlayan kiralamalarda %15 indirim, (2) Yeni müşterinin ilk kiralamasında ek sürücü ücretsiz, (3) 7+ günlük kiralamalarda %10 uzun dönem indirimi.";
        }
        else
        {
            reply = $"Merhaba! Filoda {s.Categories.Count} sınıf, {s.Models.Count} model ve {s.TotalVehicles} araç ({s.AvailableToday} müsait) bulunuyor. " +
                    "Bana 'Filo ve ciro analizi yap', 'Bakımdaki araçlar hangileri?' veya '6 kişilik bütçe 1700 TL araç öner' gibi sorular sorabilirsiniz.";
        }

        return Task.FromResult(reply);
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
