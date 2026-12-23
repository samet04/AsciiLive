using AsciiLive.Desktop;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AsciiLive.Host;

/// <summary>
/// Ein randloses Fenster pro Monitor, das das Wallpaper in einer WebView2 zeigt und
/// hinter die Desktop-Symbole gehängt wird.
/// </summary>
public sealed class WallpaperHostForm : Form
{
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
    private readonly bool _testWindow;
    private DesktopTarget? _target;
    private string? _pendingUrl;
    private bool _paused;

    public Screen Screen { get; }

    /// <summary>Seite fertig geladen: jetzt kommen Nachrichten an (z. B. Stand des Pomodoro-Timers).</summary>
    public event Action<WallpaperHostForm>? Loaded;

    public bool Ready { get; private set; }

    /// <summary>Welches Wallpaper dieses Fenster gerade zeigt.</summary>
    public string? WallpaperId { get; set; }

    /// <summary>Zuletzt angeforderte Adresse (inkl. Eigenschaften).</summary>
    public string? Url => _pendingUrl;

    public WallpaperHostForm(Screen screen, bool testWindow)
    {
        Screen = screen;
        _testWindow = testWindow;
        Text = testWindow ? "AsciiLive – Testfenster" : "AsciiLive Wallpaper";
        BackColor = Color.Black;
        ShowInTaskbar = testWindow;
        StartPosition = FormStartPosition.Manual;
        Icon = Program.AppIcon;

        if (testWindow)
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            var wa = screen.WorkingArea;
            Bounds = new Rectangle(wa.X + wa.Width / 8, wa.Y + wa.Height / 8, wa.Width * 3 / 4, wa.Height * 3 / 4);
            UpdateTitle();
        }
        else
        {
            FormBorderStyle = FormBorderStyle.None;
            // Erst außerhalb des sichtbaren Bereichs anzeigen, dann einbetten – verhindert kurzes Aufblitzen.
            Bounds = new Rectangle(-32000, -32000, screen.Bounds.Width, screen.Bounds.Height);
        }
        Controls.Add(_web);
    }

    public void UpdateTitle()
    {
        if (_testWindow) Text = Settings.Loc.Get("testWindow") + " (" + Screen.DeviceName.TrimStart('\\', '.') + ")";
    }

    protected override bool ShowWithoutActivation => !_testWindow;

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            if (!_testWindow) cp.ExStyle |= (int)(NativeMethods.WS_EX_TOOLWINDOW | NativeMethods.WS_EX_NOACTIVATE);
            return cp;
        }
    }

    /// <summary>In den Desktop einbetten. Liefert false, wenn das nicht geklappt hat.</summary>
    public bool Embed(DesktopTarget target)
    {
        _target = target;
        return DesktopEmbedder.Attach(Handle, target, Screen.Bounds);
    }

    // Achtung: Handle nur lesen, wenn es existiert – sonst würde WinForms ein neues Fenster erzeugen.
    public bool IsEmbeddedAlive => _testWindow || (_target != null && !IsDisposed && IsHandleCreated && DesktopEmbedder.IsAlive(Handle, _target));

    public void Reposition()
    {
        if (_target != null && !IsDisposed && IsHandleCreated) DesktopEmbedder.Reposition(Handle, _target, Screen.Bounds);
    }

    public async Task InitializeAsync()
    {
        var env = await WebViewSetup.GetEnvironmentAsync();
        await _web.EnsureCoreWebView2Async(env);
        WebViewSetup.Configure(_web.CoreWebView2, isWallpaper: true);
        WebViewSetup.WatchCrashes(_web.CoreWebView2, "Wallpaper " + Screen.DeviceName, () =>
        {
            if (!IsDisposed && _pendingUrl != null) _web.CoreWebView2.Navigate(_pendingUrl);
        });
        _web.CoreWebView2.NavigationCompleted += async (_, _) =>
        {
            Loaded?.Invoke(this);
            // Pausenzustand nach jedem Laden erneut setzen
            if (_paused) await ApplyPauseAsync();
        };
        Ready = true;
        if (_pendingUrl != null) _web.CoreWebView2.Navigate(_pendingUrl);
    }

    public void Navigate(string url)
    {
        _pendingUrl = url;
        if (Ready) _web.CoreWebView2.Navigate(url);
    }

    /// <summary>Nachricht an die Seite (z. B. Audio-Bänder). Wird ignoriert, solange nicht bereit oder pausiert.</summary>
    public void PostJson(string json)
    {
        if (!Ready || IsDisposed || _paused) return;
        try { _web.CoreWebView2.PostWebMessageAsJson(json); } catch { /* Seite lädt gerade */ }
    }

    public bool IsPaused => _paused;

    /// <summary>Aktuelles Bild des Wallpapers als PNG speichern (in voller Monitorauflösung).</summary>
    public async Task<bool> CaptureAsync(string path)
    {
        if (!Ready || IsDisposed) return false;
        await using var fs = File.Create(path);
        await _web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, fs);
        return fs.Length > 0;
    }

    public void Reload()
    {
        if (Ready && !IsDisposed) _web.CoreWebView2.Reload();
    }

    public async void SetPaused(bool paused)
    {
        if (_paused == paused) return;
        _paused = paused;
        await ApplyPauseAsync();
    }

    private async Task ApplyPauseAsync()
    {
        if (!Ready || IsDisposed) return;
        try
        {
            await _web.CoreWebView2.ExecuteScriptAsync(
                $"window.AsciiLive && window.AsciiLive.setPaused && window.AsciiLive.setPaused({(_paused ? "true" : "false")});");
        }
        catch (Exception ex)
        {
            System.Diagnostics.Debug.WriteLine("Pause: " + ex.Message);
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) _web.Dispose();
        base.Dispose(disposing);
    }
}
