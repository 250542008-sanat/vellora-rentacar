using System.Drawing;
using System.IO;

namespace Vellora.Desktop.Theme;

/// <summary>
/// Araç ve model görsellerini web varlıkları veya yerel klasörden güvenli (dosya kilitsiz) yükler ve önbelleğe alır.
/// </summary>
public static class VehicleImageCache
{
    private const string DefaultImage = "images/hero-sedan.png";
    private static readonly Dictionary<string, Image> Cache = new(StringComparer.OrdinalIgnoreCase);

    public static string? ResolveImagePath(string? imagePath)
    {
        var candidate = string.IsNullOrWhiteSpace(imagePath) ? DefaultImage : imagePath.Trim();
        var resolved = FindExistingFile(candidate);
        if (resolved is not null) return resolved;

        return string.Equals(candidate, DefaultImage, StringComparison.OrdinalIgnoreCase)
            ? null
            : FindExistingFile(DefaultImage);
    }

    public static Image? GetImage(string? imagePath)
    {
        var fullPath = ResolveImagePath(imagePath);
        if (fullPath is null) return null;

        if (Cache.TryGetValue(fullPath, out var cached))
            return cached;

        try
        {
            var bytes = File.ReadAllBytes(fullPath);
            using var ms = new MemoryStream(bytes);
            using var tmp = Image.FromStream(ms);
            var bmp = new Bitmap(tmp);
            Cache[fullPath] = bmp;
            return bmp;
        }
        catch
        {
            return null;
        }
    }

    public static void Clear()
    {
        foreach (var img in Cache.Values)
            img.Dispose();
        Cache.Clear();
    }

    private static string? FindExistingFile(string rawPath)
    {
        if (Path.IsPathRooted(rawPath) && File.Exists(rawPath))
            return Path.GetFullPath(rawPath);

        var normalized = rawPath
            .Replace('/', Path.DirectorySeparatorChar)
            .Replace('\\', Path.DirectorySeparatorChar)
            .TrimStart(Path.DirectorySeparatorChar);

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (int i = 0; i < 7 && dir is not null; i++, dir = dir.Parent)
        {
            var webAsset = Path.Combine(dir.FullName, "rentacar-site", normalized);
            if (File.Exists(webAsset)) return webAsset;

            var direct = Path.Combine(dir.FullName, normalized);
            if (File.Exists(direct)) return direct;
        }

        return null;
    }
}
