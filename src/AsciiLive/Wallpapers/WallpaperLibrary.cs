using System.Text.Json;
using System.Text.Json.Nodes;

namespace AsciiLive.Wallpapers;

/// <summary>Ein gefundenes Wallpaper (Ordner mit wallpaper.json).</summary>
public sealed class WallpaperInfo
{
    public required string Id { get; init; }          // z. B. "builtin/kirschbluete" oder "user/meinbaum"
    public required string Source { get; init; }      // "builtin" | "user" | "community"
    public required string Folder { get; init; }      // absoluter Pfad
    public required string Url { get; init; }         // https://builtin.asciilive.example/kirschbluete/index.html
    public required JsonObject Manifest { get; init; }

    public string Name => Manifest["name"]?.GetValue<string>() ?? Path.GetFileName(Folder);

    /// <summary>Name in der gewünschten Sprache (aus "i18n" im Manifest), sonst der deutsche Name.</summary>
    public string LocalName(string lang) =>
        (lang == "de" ? null : Manifest["i18n"]?[lang]?["name"] ?? Manifest["i18n"]?["en"]?["name"]) is JsonValue v && v.TryGetValue<string>(out var n) && !string.IsNullOrEmpty(n) ? n : Name;

    /// <summary>Braucht das Wallpaper die Audio-Bänder des Systemtons?</summary>
    /// <summary>Reagiert das Wallpaper auf die Maus? Dann reicht die App die Mausposition weiter.</summary>
    /// <summary>Spiel ("game": true): Die Maus wird häufiger abgefragt.</summary>
    public bool IsGame => Manifest["game"] is JsonValue g && g.TryGetValue<bool>(out var gb) && gb;
    public bool UsesMouse => Manifest["mouse"] is JsonValue m && m.TryGetValue<bool>(out var mb) && mb;

    /// <summary>Will das Wallpaper auch das Mausrad ("wheel": true, zusätzlich zu "mouse")?</summary>
    public bool UsesWheel => UsesMouse && Manifest["wheel"] is JsonValue r && r.TryGetValue<bool>(out var rb) && rb;

    /// <summary>
    /// Braucht das Wallpaper eine Datenquelle nur, wenn eine bestimmte Kachel im Layout steckt?
    /// manifestKey: z. B. "audioTile" → Wert "spectrum"; geprüft wird die Eigenschaft "layout".
    /// </summary>
    public bool HasTile(string manifestKey, JsonObject? values)
    {
        if (Manifest[manifestKey] is not JsonValue v || !v.TryGetValue<string>(out var tile) || string.IsNullOrEmpty(tile)) return false;
        if (values?["layout"] is not JsonValue lv || !lv.TryGetValue<string>(out var layout) || string.IsNullOrEmpty(layout)) return false;
        return layout.Contains("\"type\":\"" + tile + "\"", StringComparison.Ordinal);
    }

    public bool UsesAudio => Manifest["audio"] is JsonValue v && v.TryGetValue<bool>(out var b) && b;

    /// <summary>Möchte der Nutzer für dieses Wallpaper (oder eine Wetter-Kachel darin) den automatischen Standort?</summary>
    public static bool WantsLocation(JsonObject? values)
    {
        if (values == null) return false;
        if (values["autoPlace"] is JsonValue a && a.TryGetValue<bool>(out var on) && on) return true;
        return values["layout"] is JsonValue l && l.TryGetValue<string>(out var s) && s.Contains("\"autoPlace\":true", StringComparison.Ordinal);
    }

    /// <summary>Hat der Nutzer bei diesem Wallpaper „Mischen → echtes Wetter“ gewählt?</summary>
    public static bool WantsWeather(JsonObject? values) => values?["layer"] is JsonValue l && l.TryGetValue<string>(out var s) && s == "live";

    /// <summary>URL inklusive der Eigenschaften als ?p={json}. theme: Farbthema, loc: "Breite,Länge".</summary>
    public string BuildUrl(JsonObject? values, int fpsMax = 0, string? lang = null, string? theme = null, string? loc = null, string? pet = null, int petFloor = 0, double depth = 0, bool weather = false, bool season = false, bool black = false)
    {
        var q = new List<string>();
        if (values != null && values.Count > 0) q.Add("p=" + Uri.EscapeDataString(values.ToJsonString()));
        if (fpsMax > 0) q.Add("fpsMax=" + fpsMax);
        if (!string.IsNullOrEmpty(lang)) q.Add("lang=" + lang);
        if (!string.IsNullOrEmpty(theme)) q.Add("theme=" + Uri.EscapeDataString(theme));
        if (!string.IsNullOrEmpty(loc) && WantsLocation(values)) q.Add("loc=" + Uri.EscapeDataString(loc));
        if (!string.IsNullOrEmpty(pet)) q.Add("pet=" + Uri.EscapeDataString(pet) + "&petFloor=" + petFloor);
        if (depth > 0) q.Add(FormattableString.Invariant($"depth={depth:0.##}"));
        if (season) q.Add("rs=1");
        if (black) q.Add("bk=1");
        if (weather) q.Add("wx=1"); // Wettercode und Wind kommen als Nachricht, siehe WeatherService
        return q.Count == 0 ? Url : Url + "?" + string.Join("&", q);
    }
}

/// <summary>
/// Sucht Wallpaper in drei Ordnern:
///  - mitgeliefert:  &lt;Programmordner&gt;\wallpapers
///  - eigene:        %USERPROFILE%\Documents\AsciiLive\wallpapers
///  - Community:     %USERPROFILE%\Documents\AsciiLive\community
/// Jeder Unterordner mit einer wallpaper.json ist ein Wallpaper. Ordner, die mit "_" beginnen, werden übersprungen.
/// </summary>
public sealed class WallpaperLibrary
{
    public const string BuiltinHost = "builtin.asciilive.example";
    public const string UserHost = "user.asciilive.example";
    /// <summary>Nur Videodateien aus dem Ordner des Nutzers (siehe WebViewSetup).</summary>
    public const string MediaHost = "media.asciilive.example";
    public const string CommunityHost = "community.asciilive.example";
    public const string UiHost = "ui.asciilive.example";

    public static string BuiltinDir => Path.Combine(AppContext.BaseDirectory, "wallpapers");
    public static string UiDir => Path.Combine(AppContext.BaseDirectory, "ui");
    public static string UserDir => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "AsciiLive", "wallpapers");

    /// <summary>Aus der Community geladen: eigener Ordner und eigene Adresse, damit sie vom Rest getrennt bleiben (siehe CommunityStore).</summary>
    public static string CommunityDir => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "AsciiLive", "community");

    public IReadOnlyList<WallpaperInfo> Items { get; private set; } = Array.Empty<WallpaperInfo>();

    public WallpaperInfo? Find(string? id) => id == null ? null : Items.FirstOrDefault(w => w.Id == id);

    public void Scan()
    {
        EnsureUserDir();
        var list = new List<WallpaperInfo>();
        list.AddRange(ScanDir(BuiltinDir, "builtin", BuiltinHost));
        list.AddRange(ScanDir(UserDir, "user", UserHost));
        list.AddRange(ScanDir(CommunityDir, "community", CommunityHost));
        Items = list;
        Features.Support.SetOwnNames(list.Where(w => w.Source == "user").Select(w => Path.GetFileName(w.Folder)));
    }

    /// <summary>
    /// Legt den Ordner für eigene Wallpaper an und kopiert die gemeinsame Engine (_shared) hinein,
    /// damit eigene Wallpaper genauso "../_shared/ascii.js" einbinden können.
    /// </summary>
    private static void EnsureUserDir()
    {
        try
        {
            Directory.CreateDirectory(UserDir);
            var src = Path.Combine(BuiltinDir, "_shared");
            var dst = Path.Combine(UserDir, "_shared");
            if (!Directory.Exists(src)) return;
            Directory.CreateDirectory(dst);
            foreach (var file in Directory.GetFiles(src))
                File.Copy(file, Path.Combine(dst, Path.GetFileName(file)), overwrite: true);

            var readme = Path.Combine(UserDir, "README.txt");
            if (!File.Exists(readme))
                File.WriteAllText(readme,
                    "AsciiLive – eigene Wallpaper / custom wallpapers\r\n" +
                    "================================================\r\n\r\n" +
                    "DE: Jeder Unterordner mit einer wallpaper.json erscheint in der Galerie. Am einfachsten einen\r\n" +
                    "    mitgelieferten Ordner (Programmordner\\wallpapers) hierher kopieren, umbenennen und main.js anpassen.\r\n" +
                    "    Danach in der Galerie unter Einstellungen 'Neu laden'. Den Ordner _shared bitte nicht ändern.\r\n\r\n" +
                    "EN: Every subfolder with a wallpaper.json shows up in the gallery. Easiest: copy a bundled folder\r\n" +
                    "    (program folder\\wallpapers) here, rename it and edit main.js. Then press 'Reload' in the\r\n" +
                    "    gallery settings. Please don't change the _shared folder – it is updated on every start.\r\n");
        }
        catch (Exception ex)
        {
            Features.Support.Error("Folder for own wallpapers: " + ex.Message);
        }
    }

    private static IEnumerable<WallpaperInfo> ScanDir(string root, string source, string host)
    {
        if (!Directory.Exists(root)) yield break;
        foreach (var dir in Directory.GetDirectories(root).OrderBy(d => d, StringComparer.OrdinalIgnoreCase))
        {
            var name = Path.GetFileName(dir);
            if (name.StartsWith('_')) continue;
            var manifestPath = Path.Combine(dir, "wallpaper.json");
            if (!File.Exists(manifestPath)) continue;

            JsonObject? manifest = null;
            try
            {
                manifest = JsonNode.Parse(File.ReadAllText(manifestPath), documentOptions: new JsonDocumentOptions
                {
                    CommentHandling = JsonCommentHandling.Skip,
                    AllowTrailingCommas = true,
                }) as JsonObject;
            }
            catch (Exception ex)
            {
                Features.Support.Error($"{(source == "user" ? "own wallpaper" : manifestPath)}: wallpaper.json: {ex.Message}");
            }
            if (manifest == null) continue;
            // "hidden": true → bleibt im Code, erscheint aber nicht in der App
            if (manifest["hidden"] is JsonValue hv && hv.TryGetValue<bool>(out var hidden) && hidden) continue;

            var entry = manifest["entry"]?.GetValue<string>() ?? "index.html";
            yield return new WallpaperInfo
            {
                Id = $"{source}/{name}",
                Source = source,
                Folder = dir,
                Url = $"https://{host}/{Uri.EscapeDataString(name)}/{entry}",
                Manifest = manifest,
            };
        }
    }
}
