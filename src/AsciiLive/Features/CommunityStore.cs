using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using AsciiLive.Wallpapers;

namespace AsciiLive.Features;

/// <summary>
/// Lädt Wallpaper aus der Community-Galerie der Webseite. Das Verzeichnis nennt zu jeder Datei Größe und Prüfsumme; geladen wird nur
/// von dort, nur bekannte Dateitypen und nur, was genau passt. Trotzdem ist es fremder Code: Die Galerie warnt vor dem Laden,
/// und die Wallpaper laufen abgeschottet ohne Internetzugriff (WebViewSetup.ServeCommunity).
/// </summary>
public static partial class CommunityStore
{
    private const string Base = "https://samet04.github.io/AsciiLive/community/";
    private const int MaxFiles = 60;
    private const long MaxBytes = 30L * 1024 * 1024;
    private static readonly HashSet<string> Allowed = new(StringComparer.OrdinalIgnoreCase)
        { ".html", ".js", ".json", ".css", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".txt", ".md", ".woff2", ".mp4", ".webm" };

    [GeneratedRegex("^[a-z0-9][a-z0-9-]{0,50}\\z")]
    private static partial Regex Slug();

    [GeneratedRegex("^[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*){0,4}\\z")]
    private static partial Regex FilePath();

    /// <summary>Lädt ein Wallpaper und liefert seine Id ("community/name").</summary>
    public static async Task<string> InstallAsync(string slug, IProgress<int> progress, CancellationToken ct)
    {
        if (!Slug().IsMatch(slug)) throw new InvalidDataException("id");
        using var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(60), MaxResponseContentBufferSize = 4 * 1024 * 1024 };
        http.DefaultRequestHeaders.UserAgent.ParseAdd("AsciiLive");

        var index = JsonNode.Parse(await http.GetStringAsync(Base + "index.json", ct)) as JsonObject;
        var item = (index?["wallpapers"] as JsonArray)?.OfType<JsonObject>().FirstOrDefault(o => o["id"]?.GetValue<string>() == slug) ?? throw new FileNotFoundException(slug);
        var files = (item["files"] as JsonArray)?.OfType<JsonObject>()
            .Select(f => (Path: f["path"]!.GetValue<string>(), Size: f["size"]!.GetValue<long>(), Hash: f["sha256"]!.GetValue<string>())).ToList() ?? new();
        if (files.Count is 0 or > MaxFiles || files.Any(f => f.Size < 0) || files.Sum(f => f.Size) > MaxBytes) throw new InvalidDataException("size");
        if (files.Any(f => !FilePath().IsMatch(f.Path) || !Allowed.Contains(Path.GetExtension(f.Path))) || files.All(f => f.Path != "wallpaper.json")) throw new InvalidDataException("files");

        Directory.CreateDirectory(WallpaperLibrary.CommunityDir);
        var tmp = Path.Combine(WallpaperLibrary.CommunityDir, "_" + slug + "-" + Guid.NewGuid().ToString("N")[..8]);
        try
        {
            long total = Math.Max(1, files.Sum(f => f.Size)), done = 0;
            foreach (var (path, size, hash) in files)
            {
                ct.ThrowIfCancellationRequested();
                using var res = await http.GetAsync($"{Base}wallpapers/{slug}/{path}", HttpCompletionOption.ResponseHeadersRead, ct);
                res.EnsureSuccessStatusCode();
                var data = await ReadAsync(res, size, ct);
                if (data.Length != size || !Convert.ToHexString(SHA256.HashData(data)).Equals(hash, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException(path);
                var target = Path.Combine(tmp, path.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                await File.WriteAllBytesAsync(target, data, ct);
                done += size;
                progress.Report((int)(done * 100 / total));
            }
            Check(tmp);
            var final = Path.Combine(WallpaperLibrary.CommunityDir, slug);
            if (Directory.Exists(final)) Directory.Delete(final, recursive: true);
            Directory.Move(tmp, final);
            return "community/" + slug;
        }
        finally
        {
            try { if (Directory.Exists(tmp)) Directory.Delete(tmp, recursive: true); } catch { /* Rest bleibt liegen, stört nicht (beginnt mit _) */ }
        }
    }

    /// <summary>Höchstens so viel lesen, wie das Verzeichnis angibt.</summary>
    private static async Task<byte[]> ReadAsync(HttpResponseMessage res, long size, CancellationToken ct)
    {
        await using var s = await res.Content.ReadAsStreamAsync(ct);
        using var ms = new MemoryStream();
        var buf = new byte[81920];
        int n;
        while ((n = await s.ReadAsync(buf, ct)) > 0)
        {
            if (ms.Length + n > size) throw new InvalidDataException("size");
            ms.Write(buf, 0, n);
        }
        return ms.ToArray();
    }

    /// <summary>Startseite muss im Ordner liegen; Rechte auf Ton, Standort und Systemdaten bekommen Community-Wallpaper nicht.</summary>
    private static void Check(string dir)
    {
        var file = Path.Combine(dir, "wallpaper.json");
        if (JsonNode.Parse(File.ReadAllText(file), documentOptions: new JsonDocumentOptions { CommentHandling = JsonCommentHandling.Skip, AllowTrailingCommas = true }) is not JsonObject m) throw new InvalidDataException("wallpaper.json");
        var entry = m["entry"]?.GetValue<string>() ?? "index.html";
        if (!FilePath().IsMatch(entry) || !File.Exists(Path.Combine(dir, entry.Replace('/', Path.DirectorySeparatorChar)))) throw new InvalidDataException("entry");
        foreach (var key in new[] { "systemTile", "mediaTile", "pomodoroTile", "audioTile", "audio", "editor", "editorType", "hidden" }) m.Remove(key);
        (m["properties"] as JsonObject)?.Remove("autoPlace");
        File.WriteAllText(file, m.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
    }
}
