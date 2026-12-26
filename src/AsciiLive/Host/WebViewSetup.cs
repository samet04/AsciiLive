using AsciiLive.Wallpapers;
using Microsoft.Web.WebView2.Core;

namespace AsciiLive.Host;

/// <summary>Gemeinsame WebView2-Umgebung (ein Browser-Prozess für Galerie und alle Monitore).</summary>
public static class WebViewSetup
{
    private static Task<CoreWebView2Environment>? _env;

    /// <summary>Der gemeinsame Browser-Prozess ist abgestürzt: alle WebViews müssen neu erstellt werden.</summary>
    public static event Action? BrowserProcessExited;

    private static DateTime _lastBrowserExit = DateTime.MinValue;

    /// <summary>
    /// Fängt Abstürze von Grafik- oder Seitenprozess ab. Ohne das bleiben Vorschauen unscharf
    /// (nur noch der Leucht-Layer) und Wallpaper weiß, weil die Zeichenflächen verloren sind.
    /// </summary>
    public static void WatchCrashes(CoreWebView2 core, string who, Action reload)
    {
        core.ProcessFailed += async (_, e) =>
        {
            Log($"{who}: {e.ProcessFailedKind} ({e.Reason}, Exit {e.ExitCode}) {e.ProcessDescription}");
            switch (e.ProcessFailedKind)
            {
                case CoreWebView2ProcessFailedKind.BrowserProcessExited:
                    _env = null;
                    // feuert für jedes WebView – nur einmal neu aufbauen
                    if ((DateTime.Now - _lastBrowserExit).TotalSeconds > 5)
                    {
                        _lastBrowserExit = DateTime.Now;
                        await Task.Delay(1500);
                        BrowserProcessExited?.Invoke();
                    }
                    break;
                case CoreWebView2ProcessFailedKind.GpuProcessExited:
                case CoreWebView2ProcessFailedKind.RenderProcessExited:
                case CoreWebView2ProcessFailedKind.RenderProcessUnresponsive:
                case CoreWebView2ProcessFailedKind.FrameRenderProcessExited:
                    // kurz warten, bis Chromium den Prozess neu gestartet hat, dann neu laden
                    await Task.Delay(1500);
                    try { reload(); } catch (Exception ex) { Log(who + ": Neu laden fehlgeschlagen: " + ex.Message); }
                    break;
            }
        };
    }

    /// <summary>Schreibt eine Zeile nach %APPDATA%\AsciiLive\error.log.</summary>
    public static void Log(string line)
    {
        try
        {
            Directory.CreateDirectory(Settings.AppSettings.AppDataDir);
            File.AppendAllText(Path.Combine(Settings.AppSettings.AppDataDir, "error.log"), $"[{DateTime.Now:O}] {line}\r\n");
        }
        catch { /* ignorieren */ }
    }

    /// <summary>Der Bildschirmschoner ist ein eigener Prozess (oft auf einem eigenen Desktop) und braucht deshalb einen eigenen Browser-Ordner.</summary>
    public static bool ForSaver { get; set; }

    public static Task<CoreWebView2Environment> GetEnvironmentAsync()
    {
        return _env ??= CoreWebView2Environment.CreateAsync(
            browserExecutableFolder: null,
            userDataFolder: Features.StoreApp.IsPackaged
                ? Path.Combine(Features.StoreApp.CacheDir, "WebView2")
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AsciiLive", ForSaver ? "WebView2-Saver" : "WebView2"),
            options: new CoreWebView2EnvironmentOptions
            {
                // Chromium soll nicht glauben, das Fenster sei verdeckt (es liegt ja hinter den Symbolen)
                // und darf Timer/Rendering im Hintergrund nicht drosseln.
                AdditionalBrowserArguments =
                    "--disable-features=CalculateNativeWinOcclusion " +
                    "--disable-background-timer-throttling " +
                    "--disable-renderer-backgrounding " +
                    "--disable-backgrounding-occluded-windows " +
                    "--autoplay-policy=no-user-gesture-required",
            });
    }

    /// <summary>Ordner als https://…asciilive.example erreichbar machen und Browser-Extras abschalten.</summary>
    public static void Configure(CoreWebView2 core, bool isWallpaper)
    {
        core.SetVirtualHostNameToFolderMapping(WallpaperLibrary.BuiltinHost, WallpaperLibrary.BuiltinDir, CoreWebView2HostResourceAccessKind.Allow);
        core.SetVirtualHostNameToFolderMapping(WallpaperLibrary.UserHost, WallpaperLibrary.UserDir, CoreWebView2HostResourceAccessKind.Allow);
        core.SetVirtualHostNameToFolderMapping(WallpaperLibrary.UiHost, WallpaperLibrary.UiDir, CoreWebView2HostResourceAccessKind.Allow);

        ServeCommunity(core);

        var s = core.Settings;
        s.AreDefaultContextMenusEnabled = false;
        s.IsZoomControlEnabled = false;
        s.IsStatusBarEnabled = false;
        s.IsPinchZoomEnabled = false;
        s.IsSwipeNavigationEnabled = false;
        s.IsGeneralAutofillEnabled = false;
        s.IsPasswordAutosaveEnabled = false;
        s.AreBrowserAcceleratorKeysEnabled = isWallpaper ? false : Program.DevMode;
        s.AreDevToolsEnabled = Program.DevMode;
        s.IsWebMessageEnabled = true; // Wallpaper empfangen darüber z. B. Audio-Bänder

        // Links und Popups nie im Wallpaper/Galerie-Fenster öffnen
        core.NewWindowRequested += (_, e) => e.Handled = true;
        // Keine Seite darf zu einer fremden Adresse weiterleiten
        core.NavigationStarting += (_, e) => { if (!IsOurs(e.Uri)) e.Cancel = true; };
        core.FrameNavigationStarting += (_, e) => { if (!IsOurs(e.Uri)) e.Cancel = true; };
    }

    private static bool IsOurs(string uri) =>
        !Uri.TryCreate(uri, UriKind.Absolute, out var u) || u.Scheme is "about" or "data" or "blob" || u.Host.EndsWith(".asciilive.example", StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// Wallpaper aus der Community sind fremder Code. Sie werden nicht als Ordner freigegeben, sondern Datei für Datei mit einer
    /// strengen Content-Security-Policy ausgeliefert: kein Zugriff aufs Internet, keine fremden Skripte, keine Formulare.
    /// Die Engine (_shared) kommt immer aus dem Programmordner.
    /// </summary>
    private static void ServeCommunity(CoreWebView2 core)
    {
        const string prefix = "https://" + WallpaperLibrary.CommunityHost + "/";
        core.AddWebResourceRequestedFilter(prefix + "*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
        core.WebResourceRequested += (_, e) =>
        {
            if (!e.Request.Uri.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return;
            try
            {
                var path = Uri.UnescapeDataString(new Uri(e.Request.Uri).AbsolutePath).TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                var root = path.StartsWith("_shared" + Path.DirectorySeparatorChar, StringComparison.Ordinal) ? WallpaperLibrary.BuiltinDir : WallpaperLibrary.CommunityDir;
                var file = Path.GetFullPath(Path.Combine(root, path));
                if (!file.StartsWith(Path.GetFullPath(root) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) || !File.Exists(file))
                {
                    e.Response = core.Environment.CreateWebResourceResponse(null, 404, "Not Found", "");
                    return;
                }
                var headers = "Content-Type: " + MimeType(file) + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n" +
                    "Content-Security-Policy: default-src 'self' blob: data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; " +
                    "worker-src 'self' blob:; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
                e.Response = core.Environment.CreateWebResourceResponse(new MemoryStream(File.ReadAllBytes(file)), 200, "OK", headers);
            }
            catch (Exception ex)
            {
                Log("Community: " + ex.Message);
                e.Response = core.Environment.CreateWebResourceResponse(null, 500, "Error", "");
            }
        };
    }

    private static string MimeType(string file) => Path.GetExtension(file).ToLowerInvariant() switch
    {
        ".html" => "text/html; charset=utf-8",
        ".js" => "text/javascript; charset=utf-8",
        ".json" => "application/json; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".webp" => "image/webp",
        ".gif" => "image/gif",
        ".svg" => "image/svg+xml",
        ".mp4" => "video/mp4",
        ".webm" => "video/webm",
        ".woff2" => "font/woff2",
        _ => "text/plain; charset=utf-8",
    };
}
