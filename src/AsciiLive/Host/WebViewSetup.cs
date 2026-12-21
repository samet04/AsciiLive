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

    public static Task<CoreWebView2Environment> GetEnvironmentAsync()
    {
        return _env ??= CoreWebView2Environment.CreateAsync(
            browserExecutableFolder: null,
            userDataFolder: Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AsciiLive", "WebView2"),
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
    }
}
