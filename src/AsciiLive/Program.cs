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

    [STAThread]
    private static void Main(string[] args)
    {
        if (Features.ScreenSaver.HandleArgs(args)) return; // von Windows als Bildschirmschoner gestartet
        DevMode = args.Contains("--dev", StringComparer.OrdinalIgnoreCase);
        bool startInTray = args.Contains("--tray", StringComparer.OrdinalIgnoreCase) || Features.StoreApp.StartedAtLogin;

        using var mutex = new Mutex(initiallyOwned: true, MutexName, out bool isFirst);
        if (!isFirst)
        {
            // Läuft schon: die laufende Instanz bitten, die Galerie zu zeigen.
            try { using var ev = EventWaitHandle.OpenExisting(ShowEventName); ev.Set(); } catch { /* egal */ }
            return;
        }

        ApplicationConfiguration.Initialize();
        LoadIcon();

        Application.ThreadException += (_, e) => ShowError(e.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, e) => { if (e.ExceptionObject is Exception ex) ShowError(ex); };

        Settings.Migration.Run();
        using var app = new TrayApp(showGallery: !startInTray);
        Application.Run(app);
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

    /// <summary>Icon laden (steckt in der .exe, ApplicationIcon im .csproj).</summary>
    public static void LoadIcon()
    {
        try { if (Environment.ProcessPath is { } exe && Icon.ExtractAssociatedIcon(exe) is { } ico) AppIcon = ico; }
        catch { /* Standard-Icon verwenden */ }
    }

    private static void ShowError(Exception ex)
    {
        try
        {
            var log = Path.Combine(Settings.AppSettings.AppDataDir, "error.log");
            Directory.CreateDirectory(Settings.AppSettings.AppDataDir);
            File.AppendAllText(log, $"[{DateTime.Now:O}] {ex}\r\n\r\n");
        }
        catch { /* ignorieren */ }
        MessageBox.Show(Settings.Loc.Get("error") + "\n\n" + ex.Message + "\n\n" + Settings.Loc.Get("errorLog"),
            "AsciiLive", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
}
