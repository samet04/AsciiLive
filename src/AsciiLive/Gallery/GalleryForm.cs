using System.Text.Json.Nodes;
using AsciiLive.Desktop;
using AsciiLive.Host;
using AsciiLive.Wallpapers;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AsciiLive.Gallery;

/// <summary>
/// Das Hauptfenster mit der Galerie. Die Oberfläche selbst ist HTML (ui/gallery.html) –
/// hier werden nur die Nachrichten zwischen Oberfläche und App weitergereicht.
/// </summary>
public sealed class GalleryForm : Form
{
    private readonly TrayApp _app;
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(15, 15, 16) };
    private bool _ready;

    public GalleryForm(TrayApp app)
    {
        _app = app;
        Text = "AsciiLive";
        Icon = Program.AppIcon;
        BackColor = Color.FromArgb(15, 15, 16);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        Size = new Size(1320, 840);
        MinimumSize = new Size(960, 600);
        Controls.Add(_web);
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        // Minimiert: Vorschauen anhalten. Die App startet Chromium ohne Hintergrund-Drosselung
        // (nötig für die Wallpaper), deshalb schalten wir die Galerie hier selbst ab.
        _web.Visible = WindowState != FormWindowState.Minimized;
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        SetDarkTitleBar(true);
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        try
        {
            await WebViewSetup.InitAsync(_web);
            WebViewSetup.Configure(_web.CoreWebView2, isWallpaper: false);
            WebViewSetup.WatchCrashes(_web.CoreWebView2, "Gallery", () => { if (!IsDisposed) _web.CoreWebView2.Reload(); });
            _web.CoreWebView2.WebMessageReceived += OnWebMessage;
            _web.CoreWebView2.NavigationCompleted += (_, e) => { if (!e.IsSuccess) Features.Support.Error($"Gallery did not load: {e.WebErrorStatus}"); else Features.Support.Debug(() => "Gallery loaded"); };
            WebViewSetup.WatchErrors(_web.CoreWebView2, "Gallery");
            _web.CoreWebView2.Navigate($"https://{WallpaperLibrary.UiHost}/gallery.html");
            _ready = true;
        }
        catch (WebView2RuntimeNotFoundException)
        {
            Program.ShowWebView2Missing();
            Close();
        }
    }

    /// <summary>Titelleiste passend zur Darstellung der Galerie (Windows 10 20H1+ / 11).</summary>
    private void SetDarkTitleBar(bool dark)
    {
        if (!IsHandleCreated) return;
        int on = dark ? 1 : 0;
        NativeMethods.DwmSetWindowAttribute(Handle, 20, ref on, sizeof(int));
        int caption = dark ? 0x00100F0F : 0x00F1EFEF; // COLORREF (BGR): #0f0f10 bzw. #efeff1
        NativeMethods.DwmSetWindowAttribute(Handle, 35, ref caption, sizeof(int));
        BackColor = dark ? Color.FromArgb(15, 15, 16) : Color.FromArgb(247, 247, 248);
    }

    private void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!WebViewSetup.IsGallery(e.Source)) return; // Befehle nimmt die App nur von der Galerie an
        JsonObject? msg;
        try { msg = JsonNode.Parse(e.WebMessageAsJson) as JsonObject; }
        catch { return; }
        if (msg == null) return;

        var cmd = Str(msg, "cmd");
        var id = Str(msg, "id");
        var monitor = Str(msg, "monitor");
        var values = msg["values"] as JsonObject;
        if (cmd is not ("clip" or "perf" or "values")) Features.Support.Debug(() => $"Gallery: {cmd} {id} {monitor}".TrimEnd()); // nie den Inhalt der Nachricht

        switch (cmd)
        {
            case "init":
                PostState();
                break;
            case "apply" when id != null:
                _app.Apply(id, values?.DeepClone() as JsonObject, monitor);
                break;
            case "values" when id != null:
                _app.SetValues(id, values?.DeepClone() as JsonObject);
                break;
            case "stop":
                _app.StopWallpaper(monitor);
                break;
            case "titlebar":
                SetDarkTitleBar(msg["dark"]?.GetValue<bool>() ?? true);
                break;
            case "importPhoto":
                BeginInvoke(new Action(_app.ImportPhotos)); // Dialog nicht im WebView-Callback öffnen
                break;
            case "importVideo":
                BeginInvoke(new Action(_app.ImportVideos));
                break;
            case "importCancel":
                _app.CancelImport();
                break;
            case "importFiles": // ins Fenster gezogene Dateien; den Pfad kennt nur WebView2, nicht die Seite
                var dropped = e.AdditionalObjects?.OfType<CoreWebView2File>().Select(f => f.Path).Where(File.Exists).ToArray();
                if (dropped is { Length: > 0 }) BeginInvoke(new Action(() => _ = _app.ImportFiles(dropped)));
                break;
            case "delete" when id != null:
                BeginInvoke(new Action(() => _app.DeleteWallpaper(id)));
                break;
            case "pause":
                _app.SetPaused(msg["value"]?.GetValue<bool>() ?? false);
                break;
            case "setting":
                _app.SetSetting(msg["key"]?.GetValue<string>() ?? "", msg["value"]);
                break;
            case "openFolder":
                _app.OpenFolder(msg["target"]?.GetValue<string>());
                break;
            case "rescan":
                _app.Rescan();
                break;
            case "checkUpdates":
                BeginInvoke(new Action(async () => await _app.CheckForUpdates(manual: true)));
                break;
            case "playlist" when msg["playlist"] is JsonObject pl:
                _app.SetPlaylist(pl);
                break;
            case "playlistStep":
                _app.PlaylistStep(msg["dir"]?.GetValue<int>() ?? 1);
                break;
            case "hotkey":
                _app.SetHotkey(Str(msg, "action") ?? "", Str(msg, "combo") ?? "");
                break;
            case "hotkeyRecord":
                _app.PauseHotkeys(msg["on"]?.GetValue<bool>() ?? false);
                break;
            case "hotkeysReset":
                _app.ResetHotkeys();
                break;
            case "perf":
                _app.WatchPerf(msg["on"]?.GetValue<bool>() ?? false);
                break;
            case "dayNight" when msg["dayNight"] is JsonObject dn:
                _app.SetDayNight(dn);
                break;
            case "pomodoro":
                _app.PomodoroAction(Str(msg, "action") ?? "toggle");
                break;
            case "exportLayout" when Str(msg, "json") is { } json:
                BeginInvoke(new Action(() => _app.ExportLayout(json, Str(msg, "name") ?? "layout"))); // Dialog nicht im WebView-Callback öffnen
                break;
            case "communityInstall" when id != null:
                _app.InstallCommunity(id, Str(msg, "name") ?? id);
                break;
            case "supportFile":
                BeginInvoke(new Action(_app.CreateSupportFile));
                break;
            case "openLogs":
                _app.OpenFolder("logs");
                break;
            case "saverTest":
                Features.ScreenSaver.Test();
                break;
            case "clip" when Str(msg, "op") is { } op:
                if (op == "end") BeginInvoke(new Action(() => _app.ClipData(op, null, Str(msg, "name"), Str(msg, "ext")))); // Dialog nicht im WebView-Callback öffnen
                else _app.ClipData(op, Str(msg, "data"), null, null);
                break;
            case "community":
                _app.OpenCommunity();
                break;
            case "lockscreen":
                BeginInvoke(new Action(async () => await _app.SetLockScreen(manual: true)));
                break;
        }
    }

    private static string? Str(JsonObject o, string key) =>
        o[key] is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;

    public void Post(JsonObject obj)
    {
        if (!_ready || IsDisposed || _web.CoreWebView2 == null) return;
        _web.CoreWebView2.PostWebMessageAsJson(obj.ToJsonString());
    }

    public void PostState(string? select = null) => Post(_app.BuildState(select));

    public void PostStatus() => Post(new JsonObject
    {
        ["type"] = "status",
        ["monitors"] = _app.BuildMonitors(),
        ["paused"] = _app.Settings.Paused,
        ["span"] = _app.Settings.Span,
    });

    public void PostToast(string text) => Post(new JsonObject { ["type"] = "toast", ["text"] = text });

    protected override void Dispose(bool disposing)
    {
        if (disposing) { _app.WatchPerf(false); _web.Dispose(); }
        base.Dispose(disposing);
    }
}
