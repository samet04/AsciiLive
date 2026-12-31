namespace AsciiLive;

internal static class Program
{
    /// <summary>--dev: DevTools (F12) in Galerie und Wallpapern erlauben.</summary>
    public static bool DevMode { get; private set; }

    public static Icon AppIcon { get; private set; } = SystemIcons.Application;

    private const string MutexName = "AsciiLive.SingleInstance";
    public const string ShowEventName = "AsciiLive.ShowGallery";

    /// <summary>Signal des Installers: AsciiLive sauber beenden (vor Update oder Deinstallation).</summary>
    public const string ExitEventName = "AsciiLive.Exit";

    /// <summary>Nach dem Beenden gleich wieder starten (für Einstellungen, die der Browser nur beim Start übernimmt).</summary>
    public static bool RestartOnExit { get; set; }

    /// <summary>Voller Pfad, damit nie ein gleichnamiges Programm aus einem anderen Ordner startet.</summary>
    public static string Explorer => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");

    [STAThread]
    private static void Main(string[] args)
    {
        if (Features.ScreenSaver.HandleArgs(args)) return; // von Windows als Bildschirmschoner gestartet
        if (args.Contains("--support", StringComparer.OrdinalIgnoreCase)) { WriteSupportFile(); return; } // falls die App gar nicht erst startet
        DevMode = args.Contains("--dev", StringComparer.OrdinalIgnoreCase);
        bool startInTray = args.Contains("--tray", StringComparer.OrdinalIgnoreCase) || Features.StoreApp.StartedAtLogin;

        var mutex = new Mutex(initiallyOwned: true, MutexName, out bool isFirst);
        if (!isFirst)
        {
            // Läuft schon: die laufende Instanz bitten, die Galerie zu zeigen.
            try { using var ev = EventWaitHandle.OpenExisting(ShowEventName); ev.Set(); } catch { /* egal */ }
            mutex.Dispose();
            return;
        }

        ApplicationConfiguration.Initialize();
        LoadIcon();

        Application.ThreadException += (_, e) => ShowError(e.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, e) => { if (e.ExceptionObject is Exception ex) ShowError(ex); };
        TaskScheduler.UnobservedTaskException += (_, e) => Features.Support.Error("Background task: " + e.Exception);

        Settings.Migration.Run();
        Features.Support.Begin(args);
        Microsoft.Win32.SystemEvents.SessionEnding += (_, e) => Features.Support.End("Windows " + e.Reason);
        using (var app = new TrayApp(showGallery: !startInTray)) Application.Run(app);
        Features.Support.End(RestartOnExit ? "restarting" : "closed");
        mutex.ReleaseMutex();
        mutex.Dispose();
        if (RestartOnExit && Environment.ProcessPath is { } exe) System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(exe) { UseShellExecute = false })?.Dispose();
    }

    public static void ShowWebView2Missing()
    {
        var r = MessageBox.Show(Settings.Loc.Get("webview2Missing"), "AsciiLive", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
        if (r == DialogResult.Yes)
            OpenUrl("https://developer.microsoft.com/microsoft-edge/webview2/");
    }

    public static void OpenUrl(string url)
    {
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(url) { UseShellExecute = true }); }
        catch { /* ignorieren */ }
    }

    /// <summary>
    /// Schreibt die Support-Datei auf den Desktop und zeigt sie im Explorer. Lässt Windows das nicht zu (überwachter Ordnerzugriff), liegt sie
    /// bei den Protokollen. Rückgabe: Hat es auf dem Desktop geklappt?
    /// </summary>
    public static bool WriteSupportFile(Settings.AppSettings? settings = null, IEnumerable<string>? live = null)
    {
        if (settings == null) // ohne laufende App (--support)
        {
            settings = Settings.AppSettings.Load();
            Settings.Loc.Set(settings.Language);
            var own = Wallpapers.WallpaperLibrary.UserDir;
            if (Directory.Exists(own)) Features.Support.SetOwnNames(Directory.GetDirectories(own).Select(d => Path.GetFileName(d)));
        }
        var lines = live?.ToList();
        foreach (var dir in new[] { Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Features.Support.Folder })
        {
            try
            {
                Directory.CreateDirectory(dir);
                var file = Path.Combine(dir, "AsciiLive-Support.txt");
                Features.Support.WriteFile(file, settings, lines);
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Explorer, $"/select,\"{file}\"") { UseShellExecute = true })?.Dispose();
                return dir != Features.Support.Folder;
            }
            catch (Exception ex) { Features.Support.Error("Support file: " + ex.Message); }
        }
        return false;
    }

    /// <summary>Icon laden (steckt in der .exe, ApplicationIcon im .csproj).</summary>
    public static void LoadIcon()
    {
        try { if (Environment.ProcessPath is { } exe && Icon.ExtractAssociatedIcon(exe) is { } ico) AppIcon = ico; }
        catch { /* Standard-Icon verwenden */ }
    }

    private static void ShowError(Exception ex)
    {
        Features.Support.Error("Unhandled: " + ex);
        MessageBox.Show(Settings.Loc.Get("error") + "\n\n" + ex.Message + "\n\n" + Settings.Loc.Get("errorLog"),
            "AsciiLive", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
}
