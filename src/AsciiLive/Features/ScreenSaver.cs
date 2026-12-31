using System.Runtime.InteropServices;
using System.Text.Json.Nodes;
using AsciiLive.Host;
using AsciiLive.Settings;
using AsciiLive.Wallpapers;
using Microsoft.Win32;

namespace AsciiLive.Features;

/// <summary>
/// Wallpaper als Windows-Bildschirmschoner. Windows startet dafür eine .scr-Datei mit /s – das ist AsciiLive selbst, unter dem Namen
/// AsciiLive.scr neben der .exe (fester Link, braucht keinen Speicherplatz). Eingetragen wird sie nur für den angemeldeten Benutzer.
/// </summary>
public static class ScreenSaver
{
    private const string DesktopKey = @"Control Panel\Desktop";
    private static string Exe => Environment.ProcessPath ?? "";
    public static string ScrPath => Path.Combine(AppContext.BaseDirectory, "AsciiLive.scr");

    /// <summary>/s: anzeigen, /p: Vorschau im kleinen Fenster (nicht unterstützt), /c: Einstellungen (öffnet die Galerie).</summary>
    public static bool HandleArgs(string[] args)
    {
        if (args.Length == 0 || args[0].Length < 2 || (args[0][0] != '/' && args[0][0] != '-') || args[0].StartsWith("--")) return false;
        switch (char.ToLowerInvariant(args[0][1]))
        {
            case 's': Show(); return true;
            case 'p': return true;
            default: return false; // /c: ganz normal starten, die Galerie öffnet sich
        }
    }

    // ================================================================== Eintragen

    public static bool IsEnabled
    {
        get
        {
            using var k = Registry.CurrentUser.OpenSubKey(DesktopKey);
            return k?.GetValue("SCRNSAVE.EXE") is string s && string.Equals(Path.GetFileName(s), "AsciiLive.scr", StringComparison.OrdinalIgnoreCase);
        }
    }

    public static int Minutes
    {
        get
        {
            using var k = Registry.CurrentUser.OpenSubKey(DesktopKey);
            return int.TryParse(k?.GetValue("ScreenSaveTimeOut") as string, out var s) && s > 0 ? Math.Max(1, s / 60) : 10;
        }
    }

    public static void Set(bool on, int minutes)
    {
        using var k = Registry.CurrentUser.CreateSubKey(DesktopKey, writable: true);
        if (on)
        {
            EnsureScr();
            k.SetValue("SCRNSAVE.EXE", ScrPath);
            SystemParametersInfo(SPI_SETSCREENSAVETIMEOUT, (uint)Math.Clamp(minutes, 1, 600) * 60, IntPtr.Zero, SPIF_UPDATE);
            SystemParametersInfo(SPI_SETSCREENSAVEACTIVE, 1, IntPtr.Zero, SPIF_UPDATE);
        }
        else if (IsEnabled)
        {
            k.DeleteValue("SCRNSAVE.EXE", throwOnMissingValue: false);
            SystemParametersInfo(SPI_SETSCREENSAVEACTIVE, 0, IntPtr.Zero, SPIF_UPDATE);
        }
    }

    /// <summary>Nach einem Update oder Verschieben des Ordners zeigt der Link noch auf die alte Datei: beim Start erneuern.</summary>
    public static void Refresh()
    {
        try
        {
            if (!IsEnabled) return;
            EnsureScr();
            using var k = Registry.CurrentUser.CreateSubKey(DesktopKey, writable: true);
            k.SetValue("SCRNSAVE.EXE", ScrPath);
        }
        catch (Exception ex) { WebViewSetup.Log("Screen saver: " + ex.Message); }
    }

    private static void EnsureScr()
    {
        if (!Exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) return;
        if (File.Exists(ScrPath)) File.Delete(ScrPath);
        if (!CreateHardLink(ScrPath, Exe, IntPtr.Zero)) File.Copy(Exe, ScrPath, overwrite: true);
    }

    /// <summary>Zum Ausprobieren aus der Galerie: als eigener Prozess, genau wie Windows es macht.</summary>
    public static void Test() => System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Exe, "/s") { UseShellExecute = false });

    // ================================================================== Anzeigen

    private static void Show()
    {
        using var mutex = new Mutex(true, "AsciiLive.ScreenSaver", out bool first);
        if (!first) return;
        ApplicationConfiguration.Initialize();
        Program.LoadIcon();
        WebViewSetup.ForSaver = true;
        var settings = AppSettings.Load();
        WebViewSetup.UserNetwork = settings.UserNetwork;
        Loc.Set(settings.Language);
        var library = new WallpaperLibrary();
        library.Scan();
        if (library.Items.Count == 0) return;

        WallpaperInfo Pick(string monitor)
        {
            WallpaperInfo? w = settings.SaverWallpaper switch
            {
                "random" => null,
                "" => library.Find(settings.WallpaperFor(monitor)),
                var id => library.Find(id),
            };
            if (w != null) return w;
            var pool = library.Items.Where(x => x.Source == "builtin").ToList();
            return (pool.Count > 0 ? pool : library.Items.ToList())[Random.Shared.Next(pool.Count > 0 ? pool.Count : library.Items.Count)];
        }

        var areas = settings.Span
            ? new List<(Rectangle Area, string Monitor)> { (SystemInformation.VirtualScreen, Screen.PrimaryScreen?.DeviceName ?? "") }
            : Screen.AllScreens.Select(s => (Area: s.Bounds, Monitor: s.DeviceName)).ToList();
        var forms = areas.Select(a =>
        {
            var w = Pick(a.Monitor);
            var theme = settings.ColorTheme == "accent" ? TrayApp.AccentColor() : settings.ColorTheme;
            return new SaverForm(a.Area, w.BuildUrl(settings.GetValues(w.Id), settings.FpsMax, Loc.Lang, theme, season: settings.SeasonAll, black: settings.TrueBlack));
        }).ToList();
        foreach (var f in forms) f.Show();
        Cursor.Hide();

        // Ende bei Tastendruck, Klick oder deutlicher Mausbewegung. Kleines Wackeln zählt nicht.
        var start = Cursor.Position;
        var begun = Environment.TickCount64;
        for (int i = 1; i < 255; i++) GetAsyncKeyState(i); // schon gedrückte Tasten vergessen
        var timer = new System.Windows.Forms.Timer { Interval = 50 };
        timer.Tick += (_, _) =>
        {
            if (Environment.TickCount64 - begun < 700) { start = Cursor.Position; for (int i = 1; i < 255; i++) GetAsyncKeyState(i); return; }
            var p = Cursor.Position;
            bool stop = Math.Abs(p.X - start.X) + Math.Abs(p.Y - start.Y) > 14;
            for (int i = 1; i < 255 && !stop; i++) stop = (GetAsyncKeyState(i) & 0x8001) != 0;
            if (!stop) return;
            timer.Stop();
            Cursor.Show();
            foreach (var f in forms) f.Close();
            Application.ExitThread();
        };
        timer.Start();
        Application.Run();
    }

    private const uint SPI_SETSCREENSAVETIMEOUT = 0x000F, SPI_SETSCREENSAVEACTIVE = 0x0011, SPIF_UPDATE = 0x03;

    [DllImport("user32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool SystemParametersInfo(uint action, uint param, IntPtr pvParam, uint winIni);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int key);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CreateHardLink(string newFile, string existingFile, IntPtr security);
}

/// <summary>Schwarzes Vollbild-Fenster über allem, darin das Wallpaper.</summary>
internal sealed class SaverForm : Form
{
    private readonly Microsoft.Web.WebView2.WinForms.WebView2 _web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
    private readonly string _url;

    public SaverForm(Rectangle area, string url)
    {
        _url = url;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        TopMost = true;
        BackColor = Color.Black;
        Bounds = area;
        Controls.Add(_web);
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        try
        {
            await WebViewSetup.InitAsync(_web);
            WebViewSetup.Configure(_web.CoreWebView2, isWallpaper: true);
            await _web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*{cursor:none!important}';document.head.appendChild(s)})");
            _web.CoreWebView2.Navigate(_url);
        }
        catch (Exception ex) { WebViewSetup.Log("Screen saver: " + ex.Message); } // dann bleibt der Bildschirm eben schwarz
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) _web.Dispose();
        base.Dispose(disposing);
    }
}
