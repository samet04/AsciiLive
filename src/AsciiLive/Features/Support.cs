using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using AsciiLive.Settings;
using Microsoft.Win32;

namespace AsciiLive.Features;

/// <summary>
/// Protokoll und Support-Datei. Wichtiges und Fehler stehen immer im Protokoll; mit dem Debug-Protokoll kommt dazu, was die App im Einzelnen tut.
/// Nie ins Protokoll gehören: Standort, Ort des Wetters, eigene Texte und Notizen, laufende Titel, Adressen der Wallpaper (darin stehen die Werte).
/// Der Benutzername und die Namen eigener Wallpaper werden beim Schreiben ersetzt.
/// </summary>
internal static partial class Support
{
    private const long Limit = 2 << 20;
    private static readonly object Gate = new();
    private static readonly long Start = Environment.TickCount64;
    private static (string Text, int Count) _last = ("", 0);
    private static volatile bool _detail;
    private static (string From, string To)[] _own = Array.Empty<(string, string)>();

    public static string Folder => Path.Combine(AppSettings.AppDataDir, "logs");
    private static string LogFile => Path.Combine(Folder, "asciilive.log");
    private static string OldFile => Path.Combine(Folder, "asciilive.1.log");
    /// <summary>Liegt da, solange die App läuft. Steht sie beim Start noch da, ist die App zuletzt nicht ordentlich zu Ende gegangen.</summary>
    private static string Marker => Path.Combine(Folder, "running");

    /// <summary>Debug-Protokoll eingeschaltet?</summary>
    public static bool Detail
    {
        get => _detail;
        set { if (_detail == value) return; _detail = value; Info(value ? "Debug log on" : "Debug log off"); }
    }

    public static void Begin(string[] args)
    {
        try
        {
            Directory.CreateDirectory(Folder);
            var legacy = Path.Combine(AppSettings.AppDataDir, "error.log"); // bis 1.9.0
            if (File.Exists(legacy)) { if (File.Exists(OldFile)) File.Delete(legacy); else File.Move(legacy, OldFile); }
            bool clean = !File.Exists(Marker);
            File.WriteAllText(Marker, "");
            Info($"--- AsciiLive {Version} on {Windows()}{(args.Length > 0 ? ", started with " + string.Join(' ', args.Where(a => a.StartsWith("--"))) : "")}");
            if (!clean) Info("The last session did not end normally (crash, power loss or ended by Windows)");
        }
        catch { /* ohne Protokoll läuft die App genauso */ }
    }

    public static void End(string why)
    {
        Info("Ended: " + why);
        try { File.Delete(Marker); } catch { /* egal */ }
    }

    public static void Info(string text) => Write('I', text);
    public static void Error(string text) => Write('E', text);

    /// <summary>Nur mit eingeschaltetem Debug-Protokoll. Der Text wird sonst gar nicht erst gebaut.</summary>
    public static void Debug(Func<string> text)
    {
        if (!_detail) return;
        try { if (text() is { Length: > 0 } t) Write('D', t); } catch { /* ein Protokoll darf nie stören */ }
    }

    private static void Write(char kind, string text)
    {
        try
        {
            text = Hide(text);
            lock (Gate)
            {
                // immer dieselbe Meldung: nur beim 1., 2., 4., 8. … Mal schreiben
                _last = _last.Text == text ? (text, _last.Count + 1) : (text, 1);
                if ((_last.Count & (_last.Count - 1)) != 0) return;
                var times = _last.Count > 1 ? $" (x{_last.Count})" : "";
                var line = string.Create(CultureInfo.InvariantCulture, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff} +{(Environment.TickCount64 - Start) / 1000.0:0.0}s {kind} {(Host.WebViewSetup.ForSaver ? "[screen saver] " : "")}{text.Replace("\r", "").Replace("\n", "\r\n    ")}{times}\r\n");
                Directory.CreateDirectory(Folder);
                var file = new FileInfo(LogFile);
                if (file.Exists && file.Length > Limit) File.Move(LogFile, OldFile, overwrite: true);
                using var fs = new FileStream(LogFile, FileMode.Append, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete);
                fs.Write(Encoding.UTF8.GetBytes(line));
            }
        }
        catch { /* Platte voll, kein Zugriff … */ }
    }

    // ================================================================== Persönliches heraushalten

    /// <summary>Namen eigener Wallpaper stammen oft von Fotos und Videos. Im Protokoll steht eine Kennung, an der man sie wiedererkennt.</summary>
    public static void SetOwnNames(IEnumerable<string> folders) => _own = folders.Distinct().Where(n => n.Length > 2 && n[0] != '_').OrderByDescending(n => n.Length)
        .SelectMany(n => new[] { (n, Tag(n)), (Uri.EscapeDataString(n), Tag(n)) }).Distinct().ToArray();

    /// <summary>Hinter dem ? einer Wallpaper-Adresse stehen Einstellungen des Nutzers.</summary>
    public static string WithoutQueries(string text) => Regex.Replace(text, @"\?[^\s'""]*", "?…");

    private static string Tag(string name)
    {
        uint h = 5381;
        foreach (var c in name) h = h * 33 ^ c;
        return $"#{h & 0xffff:x4}";
    }

    public static string Hide(string text)
    {
        foreach (var (from, to) in Folders)
        {
            text = text.Replace(from, to, StringComparison.OrdinalIgnoreCase)
                       .Replace(from.Replace('\\', '/'), to, StringComparison.OrdinalIgnoreCase)
                       .Replace(from.Replace("\\", "\\\\"), to, StringComparison.OrdinalIgnoreCase);
        }
        if (Environment.UserName.Length > 2)
            text = Regex.Replace(text, @"(?<=[\\/])" + Regex.Escape(Environment.UserName) + @"(?=[\\/])", "<user>", RegexOptions.IgnoreCase);
        text = PrivateFile().Replace(text, "$1\\…"); // Namen eigener Dateien, etwa beim Importieren
        foreach (var (from, to) in _own) text = text.Replace(from, to, StringComparison.OrdinalIgnoreCase);
        return OwnId().Replace(text, m => m.Groups[1].Value + Tag(m.Groups[2].Value));
    }

    // auch Namen, die nicht (mehr) in der Bibliothek stehen: "user/…" und Importe wie "foto-…"
    [GeneratedRegex(@"((?<![\w])user/|(?<![\w-])(?:foto|video)-(?!editor))(?!#)([^\s""'?&,;:/\\)<>|]+)")]
    private static partial Regex OwnId();

    [GeneratedRegex(@"(%(?:USERPROFILE|DOCUMENTS|DESKTOP)%)(?![\\/]+AsciiLive)[\\/][^\r\n""'|<>]+")]
    private static partial Regex PrivateFile();

    /// <summary>Persönliche Ordner, der genaueste zuerst.</summary>
    private static readonly (string, string)[] Folders = new[]
    {
        (Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "%DOCUMENTS%"),
        (Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "%DESKTOP%"),
        (Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "%LOCALAPPDATA%"),
        (Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "%APPDATA%"),
        (Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "%USERPROFILE%"),
    }.Where(f => f.Item1.Length > 3).ToArray();

    /// <summary>Einstellungen ohne Persönliches: Schalter, Zahlen, Farben und kurze Schlüsselwörter bleiben, eigene Texte nicht.</summary>
    public static JsonNode? Clean(string key, JsonNode? node, bool foreign = false)
    {
        switch (node)
        {
            case JsonObject o:
                var res = new JsonObject();
                foreach (var (k, v) in o) res[Id(k)] = Clean(k, v, foreign || k.StartsWith("user/") || k.StartsWith("community/"));
                return res;
            case JsonArray a:
                return new JsonArray(a.Select(x => Clean(key, x, foreign)).ToArray());
            case JsonValue n when key is "locationLat" or "locationLon":
                return "<set>";
            case JsonValue v when v.GetValueKind() == JsonValueKind.String:
                var s = v.ToString();
                if (s.Length == 0 || Color().IsMatch(s)) return s;
                if (!foreign && !Private.Contains(key) && IsId(s)) return Id(s);
                return !foreign && !Private.Contains(key) && Word().IsMatch(s) ? s : $"<{s.Length} characters>";
            default:
                return node?.DeepClone();
        }
    }

    private static bool IsId(string s) => s.StartsWith("builtin/") || s.StartsWith("community/") || s.StartsWith("user/");
    private static string Id(string s) => s.StartsWith("user/") ? "user/" + Tag(s[5..]) : s;

    private static readonly HashSet<string> Private = new(StringComparer.OrdinalIgnoreCase) { "text", "layout", "weatherCity", "city", "city1", "city2", "city3", "city4", "city5", "place", "name", "title", "label", "note", "notes", "src", "url", "date", "customChars" };

    [GeneratedRegex("^#[0-9a-fA-F]{3,8}$")] private static partial Regex Color();
    [GeneratedRegex(@"^[A-Za-z0-9_.:+-]{1,32}$")] private static partial Regex Word();

    // ================================================================== Support-Datei

    /// <summary>Schreibt die Support-Datei: erst die Angaben zum Rechner, dann die Protokolle, das neueste zuletzt.</summary>
    public static void WriteFile(string path, AppSettings settings, IEnumerable<string>? live)
    {
        var t = new StringBuilder("ascii live support file\n=======================\n");
        t.Append("Created ").AppendLine(DateTimeOffset.Now.ToString("yyyy-MM-dd HH:mm:ss zzz", CultureInfo.InvariantCulture));
        t.AppendLine("This file contains no location, no notes or texts of yours, no media titles and no user name. Please have a look before you send it.");
        t.AppendLine();
        foreach (var (name, read) in Facts())
        {
            string value;
            try { value = read(); } catch (Exception ex) { value = "? (" + ex.Message + ")"; }
            t.Append((name + ":").PadRight(20)).AppendLine(value);
        }
        if (live != null) { t.AppendLine("\n----- right now -----"); foreach (var l in live) t.AppendLine(l); }
        t.AppendLine("\n----- settings -----");
        try { t.AppendLine(Clean("", JsonSerializer.SerializeToNode(settings, AppSettings.Options))?.ToJsonString(new JsonSerializerOptions { WriteIndented = true, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping })); }
        catch (Exception ex) { t.AppendLine("? " + ex.Message); }
        foreach (var f in new[] { OldFile, LogFile })
        {
            if (!File.Exists(f)) continue;
            t.AppendLine($"\n----- {Path.GetFileName(f)} -----");
            try { t.AppendLine(Tail(f, 1 << 20)); } catch (Exception ex) { t.AppendLine("? " + ex.Message); }
        }
        File.WriteAllText(path, Hide(t.ToString().Replace("\r", "")).Replace("\n", "\r\n"), new UTF8Encoding(encoderShouldEmitUTF8Identifier: true));
    }

    private static string Tail(string file, int max)
    {
        using var fs = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        if (fs.Length > max) fs.Seek(-max, SeekOrigin.End);
        using var r = new StreamReader(fs, Encoding.UTF8);
        if (fs.Position > 0) r.ReadLine(); // angeschnittene erste Zeile
        return r.ReadToEnd();
    }

    public static string Version => typeof(Support).Assembly.GetName().Version?.ToString(3) ?? "?";

    private static string Windows()
    {
        using var k = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion");
        int build = Environment.OSVersion.Version.Build;
        return $"Windows {(build >= 22000 ? 11 : 10)} {k?.GetValue("DisplayVersion")} (build {build}.{k?.GetValue("UBR")}, {RuntimeInformation.OSArchitecture})";
    }

    private static IEnumerable<(string, Func<string>)> Facts()
    {
        yield return ("AsciiLive", () => $"{Version} ({RuntimeInformation.ProcessArchitecture}, {(StoreApp.IsPackaged ? "Microsoft Store" : Updates.UpdateChecker.IsInstalled ? "installer" : "ZIP")}), .NET {Environment.Version}");
        yield return ("Windows", Windows);
        yield return ("Language", () => $"{Loc.Lang} (Windows: {CultureInfo.InstalledUICulture.Name})");
        yield return ("WebView2", () => Microsoft.Web.WebView2.Core.CoreWebView2Environment.GetAvailableBrowserVersionString() ?? "not installed");
        yield return ("Processor", () => $"{(Registry.GetValue(@"HKEY_LOCAL_MACHINE\HARDWARE\DESCRIPTION\System\CentralProcessor\0", "ProcessorNameString", null) as string)?.Trim()}, {Environment.ProcessorCount} threads");
        yield return ("Memory", () => $"{GC.GetGCMemoryInfo().TotalAvailableMemoryBytes / 1073741824.0:0.#} GB");
        yield return ("Graphics", Graphics);
        yield return ("Power", () => { var p = SystemInformation.PowerStatus; return p.BatteryChargeStatus.HasFlag(BatteryChargeStatus.NoSystemBattery) ? "no battery" : $"battery {p.BatteryLifePercent:0%}, {p.PowerLineStatus}"; });
        yield return ("Session", () => SystemInformation.TerminalServerSession ? "remote desktop" : "local");
        yield return ("Proxy", () => { var to = new Uri("https://api.open-meteo.com/"); return HttpClient.DefaultProxy.GetProxy(to) is { } p && p != to ? "yes" : "no"; });
        int i = 0;
        foreach (var s in Screen.AllScreens)
        {
            var screen = s;
            yield return ("Monitor " + ++i, () => $"{screen.Bounds.Width}x{screen.Bounds.Height} at {screen.Bounds.X},{screen.Bounds.Y}, {Scale(screen)} %{(screen.Primary ? ", primary" : "")}, {screen.DeviceName}");
        }
        yield return ("Desktop windows", DesktopWindows);
        // Programme, die ebenfalls am Desktop oder an der Shell ändern und sich mit Live-Wallpapern in die Quere kommen können
        yield return ("Also running", () =>
        {
            var known = new[] { "wallpaper32", "wallpaper64", "Lively", "Rainmeter", "DisplayFusion", "Fences", "Stardock.Desktop.Fences", "StartAllBackCfg", "StartAllBackX64", "DeskScapes", "Wallpaper", "TranslucentTB", "Seelen-UI", "komorebi", "RTSS", "NexusFont", "WinXShell" };
            var hits = Process.GetProcesses().Select(p => { using (p) return p.ProcessName; }).Where(n => known.Contains(n, StringComparer.OrdinalIgnoreCase)).Distinct().ToList();
            return hits.Count == 0 ? "no other known desktop tools" : string.Join(", ", hits);
        });
        yield return ("Explorer add-ons", () => File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "dxgi.dll")) ? "ExplorerPatcher" : "none known");
    }

    private static string Graphics()
    {
        using var root = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}");
        var list = new List<string>();
        foreach (var n in root?.GetSubKeyNames().Where(x => x.All(char.IsDigit)) ?? Array.Empty<string>())
        {
            using var k = root!.OpenSubKey(n);
            if (k?.GetValue("DriverDesc") is string d) list.Add($"{d} (driver {k.GetValue("DriverVersion")}, {k.GetValue("DriverDate")})");
        }
        return list.Count == 0 ? "?" : string.Join("; ", list.Distinct());
    }

    private static string DesktopWindows()
    {
        var pm = Desktop.NativeMethods.FindWindow("Progman", null);
        bool icons = Desktop.NativeMethods.FindWindowEx(pm, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero, worker = Desktop.NativeMethods.FindWindowEx(pm, IntPtr.Zero, "WorkerW", null) != IntPtr.Zero;
        return pm == IntPtr.Zero ? "no Progman (is Explorer running?)" : $"Progman, icons inside: {(icons ? "yes" : "no")}, WorkerW inside: {(worker ? "yes" : "no")}";
    }

    public static int Scale(Screen s)
    {
        var b = s.Bounds;
        var hm = MonitorFromPoint(new Point(b.X + b.Width / 2, b.Y + b.Height / 2), 2);
        return GetDpiForMonitor(hm, 0, out uint x, out _) == 0 ? (int)Math.Round(x / 96.0 * 100) : 100;
    }

    [DllImport("user32.dll")] private static extern IntPtr MonitorFromPoint(Point pt, uint flags);
    [DllImport("shcore.dll")] private static extern int GetDpiForMonitor(IntPtr hmonitor, int type, out uint x, out uint y);
}
