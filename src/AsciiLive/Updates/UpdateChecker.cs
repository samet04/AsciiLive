using System.Net;
using System.Text.Json.Nodes;

namespace AsciiLive.Updates;

/// <summary>Neuestes Release auf GitHub.</summary>
public sealed record ReleaseInfo(Version Version, string Tag, string PageUrl, string Notes, string? DownloadUrl)
{
    /// <summary>Installer dieses Releases, wie GitHub ihn meldet.</summary>
    public string? SetupUrl { get; init; }
    public string? SetupSha256 { get; init; }
    public long SetupSize { get; init; }
}

/// <summary>
/// Fragt die GitHub-API nach dem neuesten Release. Es werden keine Daten über den Nutzer gesendet,
/// nur eine normale Anfrage an api.github.com. Entwürfe und Vorabversionen zählen nicht.
/// </summary>
public static class UpdateChecker
{
    /// <summary>Repository, in dem die Releases liegen.</summary>
    public const string Repo = "samet04/AsciiLive";

    private static readonly HttpClient Http = CreateClient();

    private static HttpClient CreateClient()
    {
        var c = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        c.DefaultRequestHeaders.UserAgent.ParseAdd("AsciiLive-UpdateCheck/" + Current.ToString(3));
        c.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        return c;
    }

    /// <summary>Version dieser App (Major.Minor.Build).</summary>
    public static Version Current
    {
        get
        {
            var v = typeof(UpdateChecker).Assembly.GetName().Version ?? new Version(0, 0, 0);
            return new Version(v.Major, v.Minor, Math.Max(0, v.Build));
        }
    }

    /// <summary>Neuestes Release oder null, wenn es noch keins gibt. Wirft bei Netzwerkfehlern.</summary>
    public static async Task<ReleaseInfo?> GetLatestAsync()
    {
        using var resp = await Http.GetAsync($"https://api.github.com/repos/{Repo}/releases/latest");
        if (resp.StatusCode == HttpStatusCode.NotFound) return null; // noch kein Release veröffentlicht
        resp.EnsureSuccessStatusCode();
        var json = JsonNode.Parse(await resp.Content.ReadAsStringAsync());
        var tag = json?["tag_name"]?.GetValue<string>() ?? "";
        if (!TryParseVersion(tag, out var version)) return null;
        // Mit Installer installiert → Setup laden, sonst die ZIP
        string? zip = null, setup = null, sha = null;
        long size = 0;
        if (json?["assets"] is JsonArray assets)
            foreach (var a in assets)
            {
                var name = a?["name"]?.GetValue<string>() ?? "";
                var url = a?["browser_download_url"]?.GetValue<string>();
                if (name.EndsWith("win-x64.zip", StringComparison.OrdinalIgnoreCase)) zip ??= url;
                else if (name.StartsWith("AsciiLive-Setup", StringComparison.OrdinalIgnoreCase) && name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && setup == null)
                {
                    setup = url;
                    size = a?["size"]?.GetValue<long>() ?? 0;
                    var digest = a?["digest"]?.GetValue<string>() ?? "";
                    if (digest.StartsWith("sha256:", StringComparison.Ordinal)) sha = digest[7..];
                }
            }
        var download = (IsInstalled && setup != null) ? setup : zip ?? setup;
        return new ReleaseInfo(
            version, tag,
            json?["html_url"]?.GetValue<string>() ?? $"https://github.com/{Repo}/releases/latest",
            (json?["body"]?.GetValue<string>() ?? "").Trim(),
            download) { SetupUrl = setup, SetupSha256 = sha, SetupSize = size };
    }

    private static string UpdateDir => Path.Combine(Path.GetTempPath(), "AsciiLive-Update");

    /// <summary>Kann die App sich selbst aktualisieren? Nur mit Installer installiert und wenn GitHub eine Prüfsumme nennt.</summary>
    public static bool CanSelfUpdate(ReleaseInfo r) => IsInstalled && r.SetupUrl != null && r.SetupSha256 != null;

    /// <summary>
    /// Startet den Updater: eine Kopie von Uninstall.exe (dasselbe Programm wie der Installer). Eine Kopie, weil die Datei
    /// im Programmordner beim Update ersetzt wird. Er lädt, prüft, beendet AsciiLive, spielt ein und startet neu.
    /// </summary>
    public static void StartSelfUpdate(ReleaseInfo r)
    {
        CleanUp();
        var dir = Path.Combine(UpdateDir, Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(dir);
        var exe = Path.Combine(dir, "AsciiLiveUpdate.exe");
        File.Copy(Path.Combine(AppContext.BaseDirectory, "Uninstall.exe"), exe, overwrite: true);
        var psi = new System.Diagnostics.ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = dir };
        foreach (var a in new[] { "/update", "--url", r.SetupUrl!, "--sha256", r.SetupSha256!, "--size", r.SetupSize.ToString(System.Globalization.CultureInfo.InvariantCulture),
                     "--version", r.Version.ToString(3), "--dir", AppContext.BaseDirectory.TrimEnd('\\'), "--lang", Settings.Loc.Lang })
            psi.ArgumentList.Add(a);
        System.Diagnostics.Process.Start(psi)?.Dispose();
    }

    /// <summary>Reste früherer Updates im Temp-Ordner löschen (ein noch offener Updater bleibt liegen).</summary>
    public static void CleanUp()
    {
        try { foreach (var d in Directory.Exists(UpdateDir) ? Directory.GetDirectories(UpdateDir) : Array.Empty<string>()) try { Directory.Delete(d, true); } catch { /* noch in Benutzung */ } }
        catch { /* egal */ }
    }

    /// <summary>Wurde AsciiLive mit dem Installer installiert? (Er legt Uninstall.exe neben die .exe.)</summary>
    public static bool IsInstalled =>
        File.Exists(Path.Combine(AppContext.BaseDirectory, "Uninstall.exe"));

    /// <summary>"v1.2.0", "1.2", "v1.2.0-beta" → 1.2.0</summary>
    public static bool TryParseVersion(string tag, out Version version)
    {
        var s = tag.Trim().TrimStart('v', 'V');
        int dash = s.IndexOfAny(new[] { '-', '+', ' ' });
        if (dash >= 0) s = s[..dash];
        if (Version.TryParse(s.Contains('.') ? s : s + ".0", out var v))
        {
            version = new Version(v.Major, v.Minor, Math.Max(0, v.Build));
            return true;
        }
        version = new Version(0, 0, 0);
        return false;
    }
}
