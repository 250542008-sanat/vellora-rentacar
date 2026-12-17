using System.IO;
using System.Text.Json;

namespace Vellora.Desktop.Theme;

public sealed class DesktopPreferences
{
    public string Theme { get; set; } = "dark";
    public string Language { get; set; } = "tr";
}

/// <summary>
/// Masaüstü tema (koyu/açık) ve dil (TR/EN/DE) tercihlerini yerel kullanıcı klasöründe saklar.
/// </summary>
public static class AppPreferences
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

    private static string PreferencesFilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Vellora",
        "desktop-prefs.json");

    public static DesktopPreferences Load()
    {
        try
        {
            var path = PreferencesFilePath;
            if (!File.Exists(path)) return new DesktopPreferences();
            var json = File.ReadAllText(path);
            var loaded = JsonSerializer.Deserialize<DesktopPreferences>(json);
            if (loaded is null) return new DesktopPreferences();
            return new DesktopPreferences
            {
                Theme = string.Equals(loaded.Theme, "light", StringComparison.OrdinalIgnoreCase) ? "light" : "dark",
                Language = loaded.Language?.ToLowerInvariant() is "en" or "de" ? loaded.Language.ToLowerInvariant() : "tr"
            };
        }
        catch
        {
            return new DesktopPreferences();
        }
    }

    public static void Save(DesktopPreferences prefs)
    {
        try
        {
            var path = PreferencesFilePath;
            var dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            File.WriteAllText(path, JsonSerializer.Serialize(prefs, JsonOptions));
        }
        catch
        {
            // Tercih yazma hatası uygulamanın çalışmasını engellemez.
        }
    }
}
