using System.Diagnostics;
using System.Text.Json.Nodes;
using AsciiLive.Desktop;
using AsciiLive.Gallery;
using AsciiLive.Host;
using AsciiLive.Settings;
using AsciiLive.Wallpapers;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace AsciiLive;

/// <summary>
/// Herz der App: lebt im Infobereich (Tray), verwaltet Einstellungen, Bibliothek,
/// ein Wallpaper-Fenster pro Monitor und das Galerie-Fenster.
/// </summary>
public sealed class TrayApp : ApplicationContext
{
    public AppSettings Settings { get; }
    public WallpaperLibrary Library { get; } = new();

    private readonly NotifyIcon _tray;
    private readonly ContextMenuStrip _menu = new();
    private readonly DesktopVisibilityWatcher _watcher = new();
    private readonly DesktopLayerWatcher _layers = new();
    private readonly EmbedRepair _repair = new();
    private readonly System.Windows.Forms.Timer _health = new() { Interval = 2000 };
    private readonly System.Windows.Forms.Timer _displayDebounce = new() { Interval = 1200 };
    private readonly SynchronizationContext _ui;
    private readonly Audio.AudioSpectrum _audio = new();
    private readonly System.Windows.Forms.Timer _audioTimer = new() { Interval = 33 };
    private readonly System.Windows.Forms.Timer _mouseTimer = new() { Interval = 33 };
    private readonly WheelListener _wheel = new();
    private readonly System.Windows.Forms.Timer _systemTimer = new() { Interval = 2000 };
    private readonly SystemStats _systemStats = new();
    private readonly System.Windows.Forms.Timer _updateTimer = new() { Interval = 15_000 }; // erste Prüfung 15 s nach dem Start
    private bool _updateBusy;
    private Updates.UpdateForm? _updateForm;
    private string? _snoozedTag; // "Später": in dieser Sitzung nicht noch einmal fragen
    private readonly Dictionary<string, string> _lastMouse = new();
    private readonly Features.HotkeyManager _hotkeys = new();
    private readonly System.Windows.Forms.Timer _playlistTimer = new();
    private readonly System.Windows.Forms.Timer _perfTimer = new() { Interval = 1000 };
    private readonly System.Windows.Forms.Timer _lockTimer = new() { Interval = 6000 };
    private readonly Features.PerfMonitor _perf = new();
    private readonly Random _rng = new();
    private readonly Features.MediaWatcher _media = new();
    private readonly System.Windows.Forms.Timer _mediaTimer = new() { Interval = 1000 };
    private string? _lastMedia;
    private readonly Features.Pomodoro _pomodoro = new();
    private readonly System.Windows.Forms.Timer _pomodoroTimer = new() { Interval = 1000 };
    private long _pomodoroPhase;
    private readonly System.Windows.Forms.Timer _focusTimer = new() { Interval = 1000 };
    private long _focusPhase;
    private readonly System.Windows.Forms.Timer _weatherTimer = new() { Interval = 60_000 };
    private string? _weather; // letzte Antwort als Nachricht an die Wallpaper
    private DateTime _weatherAt;
    private bool _weatherBusy;
    private readonly System.Windows.Forms.Timer _dayNightTimer = new() { Interval = 20_000 };
    private bool? _isDay; // zuletzt angewendete Tageszeit
    private bool _locating;
    private DateTime _locatedAt = DateTime.MinValue;
    private bool _lockBusy;
    private readonly EventWaitHandle _showEvent;
    private readonly EventWaitHandle _exitEvent;

    /// <summary>Wallpaper-Fenster je Monitor (Schlüssel: Gerätename, z. B. \\.\DISPLAY1).</summary>
    private readonly Dictionary<string, WallpaperHostForm> _hosts = new();
    private readonly List<WallpaperHostForm> _retired = new(); // laufen weiter, bis der Ersatz geladen ist
    private HashSet<string> _hiddenMonitors = new();
    private DesktopTarget? _target;
    private GalleryForm? _gallery;
    private int _restartAttempts;
    private bool _warnedNoDesktop;
    private bool _exiting;

    public TrayApp(bool showGallery)
    {
        _ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
        bool firstRun = !File.Exists(Path.Combine(AppSettings.AppDataDir, "settings.json"));
        Settings = AppSettings.Load();
        Features.Support.Detail = Settings.DebugLog;
        WebViewSetup.UserNetwork = Settings.UserNetwork;
        if (!Features.StoreApp.IsPackaged) _ = Task.Run(Updates.UpdateChecker.CleanUp);
        Loc.Set(Settings.Language);
        WebViewSetup.BrowserProcessExited += () => _ui.Post(_ => RecoverFromBrowserCrash(), null);
        Library.Scan();
        Features.Support.Info($"{Library.Items.Count} wallpapers, {Screen.AllScreens.Length} monitor(s): {string.Join("; ", Monitors().Select(m => $"{m.Screen.DeviceName} {m.Screen.Bounds.Width}x{m.Screen.Bounds.Height} {Features.Support.Scale(m.Screen)} %"))}");

        _tray = new NotifyIcon { Icon = Program.AppIcon, Text = "AsciiLive", Visible = true, ContextMenuStrip = _menu };
        _tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) ShowGallery(); };
        _menu.Opening += (_, _) => BuildMenu();
        BuildMenu();

        _watcher.PauseOnFullscreen = Settings.PauseOnFullscreen;
        _watcher.PauseWhenCovered = Settings.PauseWhenCovered;
        _watcher.PauseOnBattery = Settings.PauseOnBattery;
        _watcher.HiddenMonitorsChanged += set => { Features.Support.Debug(() => "Covered or on battery: " + (set.Count == 0 ? "none" : string.Join(", ", set))); _hiddenMonitors = set; UpdatePause(); };
        _watcher.Start();

        if (!Features.StoreApp.IsPackaged) Features.ScreenSaver.Refresh();
        _health.Tick += (_, _) => { _layers.Start(); CheckHealth(); };
        _health.Start();
        _layers.Changed += CheckVisible;
        _audioTimer.Tick += (_, _) => PumpAudio();
        _mouseTimer.Tick += (_, _) => PumpMouse();
        _systemTimer.Tick += (_, _) => PumpSystem();
        _updateTimer.Tick += async (_, _) =>
        {
            _updateTimer.Interval = 6 * 60 * 60 * 1000; // danach alle 6 Stunden
            if (Settings.CheckUpdates) await CheckForUpdates(manual: false);
        };
        if (!Features.StoreApp.IsPackaged) _updateTimer.Start(); // im Store übernimmt Windows die Updates

        _displayDebounce.Tick += (_, _) => { _displayDebounce.Stop(); Sync(rebuild: true); };
        _playlistTimer.Tick += (_, _) => { if (!Settings.Paused) PlaylistStep(1); };
        _perfTimer.Tick += (_, _) => PumpPerf();
        _lockTimer.Tick += async (_, _) => { _lockTimer.Stop(); await SetLockScreen(manual: false); };
        _mediaTimer.Tick += async (_, _) => await PumpMedia();
        _pomodoroTimer.Tick += (_, _) => CheckPomodoro();
        _focusTimer.Tick += (_, _) => CheckFocus();
        _weatherTimer.Tick += (_, _) => UpdateWeather();
        _dayNightTimer.Tick += (_, _) => CheckDayNight();
        _sampleTimer.Tick += (_, _) => Sample();
        UpdateSample();
        SystemEvents.UserPreferenceChanged += OnUserPreferenceChanged;
        _hotkeys.Pressed += OnHotkey;
        ApplyHotkeys();
        SystemEvents.DisplaySettingsChanged += OnDisplayChanged;

        // Zweite Instanz gestartet → Galerie zeigen
        _showEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.ShowEventName);
        new Thread(() =>
        {
            while (_showEvent.WaitOne())
            {
                if (_exiting) return;
                _ui.Post(_ => ShowGallery(), null);
            }
        }) { IsBackground = true, Name = "ShowGalleryListener" }.Start();

        // Installer bittet um Beenden (Update oder Deinstallation)
        _exitEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.ExitEventName);
        new Thread(() =>
        {
            if (_exitEvent.WaitOne() && !_exiting) _ui.Post(_ => ExitApp(), null);
        }) { IsBackground = true, Name = "ExitListener" }.Start();

        // Playlist "bei jedem Start": gleich zum nächsten Wallpaper wechseln
        if (Settings.Playlist.Enabled && Settings.Playlist.Interval <= 0 && PlaylistItems().Count > 1) PlaylistStep(1, sync: false);
        RestartPlaylistTimer();
        if (Settings.DayNight.Enabled) { CheckDayNight(sync: false); _dayNightTimer.Start(); }

        Sync();
        UpdateLocation();
        SetFocus(Settings.Focus);
        _weatherTimer.Start();
        UpdateWeather();
        if (showGallery || firstRun) ShowGallery();
        if (firstRun) Settings.Save();
    }

    // ================================================================== Monitore

    /// <summary>Monitore von links nach rechts, mit Anzeigename "Monitor 1", "Monitor 2", …</summary>
    public static List<(Screen Screen, string Label)> Monitors()
    {
        var list = Screen.AllScreens.OrderBy(s => s.Bounds.X).ThenBy(s => s.Bounds.Y).ToList();
        return list.Select((s, i) => (s, Loc.Get("monitor", i + 1))).ToList();
    }

    /// <summary>Schlüssel des Fensters, wenn ein Bild über alle Monitore läuft.</summary>
    private const string SpanKey = "*";

    /// <summary>Welche Wallpaper-Fenster es geben soll: eins pro Monitor oder ein einziges über alle.</summary>
    private List<(string Key, Screen Screen, Rectangle Area)> Slots()
    {
        var all = Monitors();
        if (Settings.Span && all.Count > 1 && Settings.EmbedMode != EmbedMode.Window)
            return new() { (SpanKey, all.FirstOrDefault(m => m.Screen.Primary).Screen ?? all[0].Screen, SystemInformation.VirtualScreen) };
        return all.Select(m => (m.Screen.DeviceName, m.Screen, m.Screen.Bounds)).ToList();
    }

    private string? WallpaperIdFor(string key) => key == SpanKey ? Settings.DefaultWallpaper : Settings.WallpaperFor(key);

    // ================================================================== Wallpaper-Fenster abgleichen

    /// <summary>
    /// Bringt die Wallpaper-Fenster in Einklang mit den Einstellungen: legt fehlende an, schließt
    /// überflüssige und lädt geänderte neu. Mit rebuild=true wird alles neu eingebettet
    /// (z. B. nach Explorer-Neustart oder Änderung der Monitore).
    /// </summary>
    public async void Sync(bool rebuild = false)
    {
        if (_exiting) return;
        bool refresh = false;
        if (rebuild)
        {
            refresh = _hosts.Count > 0;
            CloseAllHosts();
            _target = null;
        }

        bool testWindow = Settings.EmbedMode == EmbedMode.Window;
        var wanted = Slots().Select(m => (m.Key, m.Screen, m.Area, Wallpaper: Library.Find(WallpaperIdFor(m.Key)))).ToList();

        // Bekommt jeder Monitor wieder ein Wallpaper, laufen die alten Fenster weiter, bis die neuen da sind. Das Windows-Bild darf
        // dann nicht neu gesetzt werden: Explorer zeichnet es verzögert und legt es dabei über frisch eingebettete Fenster.
        bool full = !testWindow && wanted.Count > 0 && wanted.All(x => x.Wallpaper != null);

        // Überflüssige oder kaputte Fenster schließen
        foreach (var (id, host) in _hosts.ToList())
        {
            var entry = wanted.FirstOrDefault(x => x.Key == id);
            bool keep = entry.Screen != null && entry.Wallpaper != null && !host.IsDisposed && host.IsEmbeddedAlive &&
                        host.Area == entry.Area;
            if (!keep)
            {
                _hosts.Remove(id);
                if (full && !host.IsDisposed && host.IsEmbeddedAlive) _retired.Add(host); else CloseHost(host);
                refresh = true;
            }
        }

        if (!testWindow && wanted.Any(x => x.Wallpaper != null) &&
            (_target == null || !NativeMethods.IsWindow(_target.Parent)))
        {
            _target = DesktopEmbedder.Find(Settings.EmbedMode);
            if (_target == null)
            {
                // Explorer startet evtl. gerade neu – der Health-Timer versucht es gleich wieder.
                if (!_warnedNoDesktop)
                {
                    _warnedNoDesktop = true;
                    _tray.ShowBalloonTip(4000, "AsciiLive", Loc.Get("noDesktop"), ToolTipIcon.Warning);
                }
                if (refresh) DesktopEmbedder.RefreshSystemWallpaper();
                NotifyStatus();
                return;
            }
            Features.Support.Info("Embedding: " + _target.Description);
        }

        if (refresh && !full) DesktopEmbedder.RefreshSystemWallpaper(); // vor den neuen Fenstern

        // Fehlende Fenster anlegen, bestehende ggf. umschalten
        var created = new List<WallpaperHostForm>();
        foreach (var (key, screen, area, w) in wanted)
        {
            if (w == null) continue;
            var url = UrlFor(w, Settings.GetValues(w.Id), screen, area);
            if (_hosts.TryGetValue(key, out var existing))
            {
                if (existing.WallpaperId != w.Id) Features.Support.Debug(() => $"{key}: {existing.WallpaperId} -> {w.Id}");
                existing.WallpaperId = w.Id;
                if (existing.Url != url) existing.Navigate(url);
                continue;
            }
            var host = new WallpaperHostForm(screen, testWindow, testWindow ? null : area) { WallpaperId = w.Id };
            host.FormClosed += (_, _) =>
            {
                if (_hosts.TryGetValue(key, out var h) && ReferenceEquals(h, host)) _hosts.Remove(key);
            };
            host.Loaded += h => { PushExtras(h); if (NeedsTile(h.WallpaperId, "pomodoroTile")) h.PostJson(_pomodoro.ToJson()); _lastMedia = null; };
            _hosts[key] = host;
            host.Show();
            Features.Support.Info($"{key}: new window with {w.Id}, {area.Width}x{area.Height} at {area.X},{area.Y}");
            if (!testWindow && _target != null && !host.Embed(_target))
                Features.Support.Error("Embedding failed on " + screen.DeviceName);
            host.Navigate(url); // wird nach der Initialisierung geladen
            created.Add(host);
        }

        UpdatePause();
        NotifyStatus();

        foreach (var host in created)
        {
            if (host.IsDisposed) continue;
            try
            {
                await host.InitializeAsync();
                _warnedNoDesktop = false;
            }
            catch (WebView2RuntimeNotFoundException)
            {
                CloseAllHosts();
                Settings.DefaultWallpaper = null;
                Settings.MonitorWallpapers.Clear();
                Program.ShowWebView2Missing();
                return;
            }
            catch (Exception ex) when (host.IsDisposed || ex is ObjectDisposedException)
            {
                // Fenster wurde inzwischen geschlossen – nichts zu tun
            }
        }
        CloseRetired();
        UpdatePause();
        if (created.Count == 0) return;
        await Task.Delay(1500); // zur Sicherheit: noch einmal direkt hinter die Symbole legen, falls Explorer etwas verschoben hat
        foreach (var host in created) host.Reposition();
    }

    /// <summary>Alte Fenster schließen, die noch liefen, bis die neuen bereit waren.</summary>
    private void CloseRetired()
    {
        foreach (var h in _retired.ToList()) CloseHost(h);
        _retired.Clear();
    }

    private static void CloseHost(WallpaperHostForm host)
    {
        try { host.Close(); host.Dispose(); } catch { /* Explorer hat das Fenster evtl. schon zerstört */ }
    }

    private void CloseAllHosts()
    {
        foreach (var h in _hosts.Values.ToList()) CloseHost(h);
        _hosts.Clear();
        CloseRetired();
    }

    private void UpdatePause()
    {
        foreach (var (id, h) in _hosts)
            h.SetPaused(Settings.Paused || (id == SpanKey ? Monitors().All(m => _hiddenMonitors.Contains(m.Screen.DeviceName)) : _hiddenMonitors.Contains(id)));
        UpdateAudio();
    }

    /// <summary>Systemton nur mitlesen, wenn ein sichtbares Audio-Wallpaper läuft.</summary>
    private void UpdateAudio()
    {
        bool needed = !_exiting && _hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused && NeedsAudio(h.WallpaperId));
        if (needed && !_audio.Running) { _audio.Start(); _audioTimer.Start(); }
        else if (!needed && _audio.Running) { _audioTimer.Stop(); _audio.Stop(); }
        bool sys = !_exiting && _hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused && NeedsSystem(h.WallpaperId));
        if (sys && !_systemTimer.Enabled) { _systemStats.ReadJson(); _systemTimer.Start(); PumpSystem(); }
        else if (!sys && _systemTimer.Enabled) _systemTimer.Stop();
        bool media = !_exiting && _hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused && NeedsTile(h.WallpaperId, "mediaTile"));
        if (media && !_mediaTimer.Enabled) { _lastMedia = null; _mediaTimer.Start(); _ = PumpMedia(); }
        else if (!media && _mediaTimer.Enabled) _mediaTimer.Stop();
        PushPomodoro(); // nach einer Pause den aktuellen Stand nachreichen
        UpdateMouse();
    }

    /// <summary>Ton, Systemdaten, laufende Titel und Pomodoro bekommen Community-Wallpaper nie, egal was in ihrem Manifest steht.</summary>
    private static bool Trusted([System.Diagnostics.CodeAnalysis.NotNullWhen(true)] WallpaperInfo? w) => w != null && w.Source != "community";

    /// <summary>Systemton nur abgreifen, wenn das Wallpaper ihn braucht ("audio": true oder eine Spektrum-Kachel).</summary>
    private bool NeedsAudio(string? id)
    {
        var w = Library.Find(id);
        return Trusted(w) && (w.UsesAudio || w.HasTile("audioTile", Settings.GetValues(w.Id)));
    }

    /// <summary>Systemdaten nur liefern, wenn eine Systemmonitor-Kachel im Layout ist.</summary>
    private bool NeedsSystem(string? id)
    {
        var w = Library.Find(id);
        return Trusted(w) && w.HasTile("systemTile", Settings.GetValues(w.Id));
    }

    /// <summary>Steckt die Kachel aus dem Manifest-Eintrag (z. B. "mediaTile") im Layout?</summary>
    private bool NeedsTile(string? id, string manifestKey)
    {
        var w = Library.Find(id);
        return Trusted(w) && w.HasTile(manifestKey, Settings.GetValues(w.Id));
    }

    private async Task PumpMedia()
    {
        var o = await _media.ReadAsync();
        if (o == null || _exiting) return;
        var art = o["art"]?.GetValue<string>();
        var key = o["title"] + "|" + o["artist"] + "|" + art?.Length + "|" + art?.GetHashCode();
        if (key == _lastMedia) o.Remove("art"); // Bild nur bei einem neuen Titel mitschicken
        _lastMedia = key;
        var json = o.ToJsonString();
        foreach (var h in _hosts.Values)
            if (!h.IsDisposed && !h.IsPaused && NeedsTile(h.WallpaperId, "mediaTile")) h.PostJson(json);
    }

    // ================================================================== Pomodoro

    /// <summary>action: "toggle" (starten / anhalten) oder "reset".</summary>
    public void PomodoroAction(string action)
    {
        if (action == "reset") _pomodoro.Reset();
        else
        {
            var id = PomodoroWallpaper();
            if (id == null && !_pomodoro.Running) { Notify(Loc.Get("pomodoroNoTile")); return; }
            _pomodoro.Toggle();
        }
        _pomodoroPhase = _pomodoro.Current(PomodoroPlan()).Index;
        if (_pomodoro.Running) _pomodoroTimer.Start(); else _pomodoroTimer.Stop();
        PushPomodoro();
    }

    private string? PomodoroWallpaper() =>
        Monitors().Select(m => Settings.WallpaperFor(m.Screen.DeviceName)).FirstOrDefault(id => NeedsTile(id, "pomodoroTile"));

    private Features.Pomodoro.Plan PomodoroPlan()
    {
        var id = PomodoroWallpaper();
        return Features.Pomodoro.ReadPlan(id == null ? null : Settings.GetValues(id));
    }

    private void PushPomodoro()
    {
        foreach (var h in _hosts.Values)
            if (!h.IsDisposed && !h.IsPaused && NeedsTile(h.WallpaperId, "pomodoroTile")) h.PostJson(_pomodoro.ToJson());
    }

    /// <summary>Beim Wechsel der Phase Bescheid geben (auch wenn der Desktop verdeckt ist).</summary>
    private void CheckPomodoro()
    {
        var (idx, phase) = _pomodoro.Current(PomodoroPlan());
        if (idx == _pomodoroPhase) return;
        _pomodoroPhase = idx;
        _tray.ShowBalloonTip(6000, "AsciiLive", Loc.Get(phase switch { "focus" => "pomodoroFocus", "longBreak" => "pomodoroLong", _ => "pomodoroShort" }), ToolTipIcon.Info);
    }

    // ================================================================== Fokus-Modus

    /// <summary>Starten, anhalten, fortsetzen (neuer Stand) oder beenden (null). Die Wallpaper laufen ohne Neuladen weiter.</summary>
    public void SetFocus(Features.FocusTimer? f)
    {
        Settings.Focus = f;
        _focusPhase = f?.Phase(DateTimeOffset.UtcNow) ?? 0;
        if (f is { Held: 0 }) _focusTimer.Start(); else _focusTimer.Stop();
        foreach (var h in _hosts.Values) if (!h.IsDisposed) h.PostJson(Features.FocusTimer.Message(f));
    }

    /// <summary>Beim Wechsel Bescheid geben, auch wenn der Desktop verdeckt ist.</summary>
    private void CheckFocus()
    {
        if (Settings.Focus is not { } f) return;
        long p = f.Phase(DateTimeOffset.UtcNow);
        if (p == _focusPhase) return;
        _focusPhase = p;
        _tray.ShowBalloonTip(6000, "AsciiLive", Loc.Get(p % 2 == 0 ? "pomodoroFocus" : "pomodoroShort"), ToolTipIcon.Info);
    }

    /// <summary>Was ein frisch geladenes Wallpaper wissen muss: Fokus-Modus und Wetter.</summary>
    private void PushExtras(WallpaperHostForm h)
    {
        if (Settings.Focus != null) h.PostJson(Features.FocusTimer.Message(Settings.Focus));
        if (_weather != null && WeatherWanted) h.PostJson(_weather);
    }

    // ================================================================== Wetter in jeder Szene

    private bool WeatherWanted => Settings.WeatherAll || Settings.Values.Values.Any(WallpaperInfo.WantsWeather);

    /// <summary>Höchstens alle 15 Minuten nachfragen und nur, solange ein Wallpaper zu sehen ist.</summary>
    private async void UpdateWeather(bool force = false)
    {
        if (!WeatherWanted) { _weather = null; _weatherAt = DateTime.MinValue; return; }
        if (_weatherBusy || _exiting || (!force && (DateTime.Now - _weatherAt < TimeSpan.FromMinutes(15) || !_hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused)))) return;
        _weatherBusy = true;
        try
        {
            bool auto = Settings.WeatherAuto;
            if (auto && Settings.LocationLat == null) return; // kommt mit UpdateLocation nach
            _weatherAt = DateTime.Now;
            var json = await Features.WeatherService.GetAsync(Settings.WeatherCity, auto ? Settings.LocationLat : null, auto ? Settings.LocationLon : null, Loc.Lang);
            if (json == null || _exiting) return;
            _weather = json;
            foreach (var h in _hosts.Values) if (!h.IsDisposed) h.PostJson(json);
        }
        catch (Exception ex) { WebViewSetup.Log("Weather: " + ex.Message); }
        finally { _weatherBusy = false; }
    }

    // ================================================================== Farbthema, Standort, Tag/Nacht

    /// <summary>Farbthema für die Wallpaper; "accent" wird zur aktuellen Akzentfarbe von Windows.</summary>
    private string ResolveTheme()
    {
        if (Settings.ColorTheme != "accent") return Settings.ColorTheme;
        return AccentColor();
    }

    public static string AccentColor()
    {
        try
        {
            // AccentColor liegt als 0xAABBGGRR in der Registrierung
            if (Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\DWM", "AccentColor", null) is int v)
                return $"#{v & 0xFF:x2}{(v >> 8) & 0xFF:x2}{(v >> 16) & 0xFF:x2}";
        }
        catch { /* kein Zugriff */ }
        return "#0078d4";
    }

    private void OnUserPreferenceChanged(object? sender, UserPreferenceChangedEventArgs e)
    {
        if (e.Category is not (UserPreferenceCategory.General or UserPreferenceCategory.Color or UserPreferenceCategory.VisualStyle)) return;
        _ui.Post(_ =>
        {
            if (_exiting || Settings.ColorTheme != "accent") return;
            Sync(); // lädt nur neu, wenn sich die Adresse (Farbe) geändert hat
        }, null);
    }

    private string? LocationParam() => Settings.LocationLat is { } la && Settings.LocationLon is { } lo
        ? FormattableString.Invariant($"{la:0.0},{lo:0.0}") : null;

    /// <summary>Standort holen, wenn ihn ein Wallpaper oder der Tag/Nacht-Wechsel braucht (höchstens alle 6 Stunden).</summary>
    private async void UpdateLocation(bool force = false)
    {
        bool wanted = (Settings.DayNight.Enabled && Settings.DayNight.BySun) || Settings.Values.Values.Any(WallpaperInfo.WantsLocation) || (Settings.WeatherAuto && WeatherWanted);
        if (!wanted)
        {
            // nicht mehr gebraucht: Standort auch nicht länger aufbewahren
            if (Settings.LocationLat != null) { Settings.LocationLat = Settings.LocationLon = null; Settings.Save(); }
            _locatedAt = DateTime.MinValue;
            return;
        }
        if (_locating || _exiting || (!force && DateTime.Now - _locatedAt < TimeSpan.FromHours(6))) return;
        _locating = true;
        bool first = Settings.LocationLat == null;
        try
        {
            var (res, lat, lon) = await Features.LocationService.GetAsync();
            if (_exiting) return;
            _locatedAt = DateTime.Now;
            if (res != Features.LocationService.Result.Ok)
            {
                if (first) Notify(Loc.Get(res == Features.LocationService.Result.Denied ? "locationDenied" : "locationFailed"));
                return;
            }
            if (Settings.LocationLat == lat && Settings.LocationLon == lon) return;
            Settings.LocationLat = lat; Settings.LocationLon = lon;
            Settings.Save();
            Sync();
            CheckDayNight();
            UpdateWeather(force: true);
            _gallery?.Post(new JsonObject { ["type"] = "location", ["loc"] = LocationParam() });
        }
        catch (Exception ex) { WebViewSetup.Log("Location: " + ex.Message); }
        finally { _locating = false; }
    }

    /// <summary>Beim Wechsel zwischen Tag und Nacht das passende Wallpaper setzen. Eine eigene Wahl bleibt bis zum nächsten Wechsel.</summary>
    private void CheckDayNight(bool sync = true, bool force = false)
    {
        var dn = Settings.DayNight;
        if (!dn.Enabled || _exiting) return;
        if (dn.BySun && DateTime.Now - _locatedAt > TimeSpan.FromHours(24) && _locatedAt != DateTime.MinValue) UpdateLocation();
        bool day = Features.DayNight.IsDay(dn, DateTime.Now, Settings.LocationLat, Settings.LocationLon);
        if (!force && _isDay == day) return;
        _isDay = day;
        var id = day ? dn.Day : dn.Night;
        if (Library.Find(id) == null) return;
        Settings.DefaultWallpaper = id;
        Settings.MonitorWallpapers.Clear();
        Settings.Save();
        if (!sync) return;
        _restartAttempts = 0;
        Sync();
        ScheduleLockScreen();
    }

    /// <summary>Tag/Nacht-Einstellungen aus der Galerie übernehmen.</summary>
    public void SetDayNight(JsonObject o)
    {
        var dn = Settings.DayNight;
        string? S(string k) => o[k] is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;
        bool? B(string k) => o[k] is JsonValue v && v.TryGetValue<bool>(out var b) ? b : null;
        dn.Enabled = B("enabled") ?? dn.Enabled;
        dn.BySun = B("bySun") ?? dn.BySun;
        if (Library.Find(S("day")) != null) dn.Day = S("day")!;
        if (Library.Find(S("night")) != null) dn.Night = S("night")!;
        dn.DayStart = S("dayStart") ?? dn.DayStart;
        dn.NightStart = S("nightStart") ?? dn.NightStart;
        // Playlist und Tag/Nacht würden sich gegenseitig überschreiben
        if (dn.Enabled && Settings.Playlist.Enabled) { Settings.Playlist.Enabled = false; RestartPlaylistTimer(); }
        Settings.Save();
        _isDay = null;
        if (dn.Enabled) { _dayNightTimer.Start(); CheckDayNight(force: true); } else _dayNightTimer.Stop();
        UpdateLocation();
        _gallery?.PostState();
    }

    // ================================================================== Layouts teilen

    public void ExportLayout(string json, string name)
    {
        foreach (var c in Path.GetInvalidFileNameChars()) name = name.Replace(c, '-');
        using var dlg = new SaveFileDialog
        {
            Title = Loc.Get("exportTitle"),
            Filter = Loc.Get("layoutFiles") + " (*.asciilive)|*.asciilive",
            FileName = name + ".asciilive",
            DefaultExt = "asciilive",
        };
        if (dlg.ShowDialog(_gallery) != DialogResult.OK) return;
        try
        {
            File.WriteAllText(dlg.FileName, json);
            _gallery?.PostToast(Loc.Get("exported"));
        }
        catch (Exception ex) { _gallery?.PostToast(Loc.Get("exportFailed") + ex.Message); }
    }

    public void OpenCommunity() =>
        Process.Start(new ProcessStartInfo("https://samet04.github.io/AsciiLive/" + (Loc.Lang == "de" ? "de/" : "") + "community/") { UseShellExecute = true });

    private void PumpSystem()
    {
        string json;
        try { json = _systemStats.ReadJson(); } catch (Exception ex) { WebViewSetup.Log("System data: " + ex.Message); return; }
        foreach (var h in _hosts.Values)
            if (!h.IsDisposed && !h.IsPaused && NeedsSystem(h.WallpaperId)) h.PostJson(json);
    }

    /// <summary>Maus nur abfragen, wenn ein sichtbares Wallpaper sie braucht ("mouse": true im Manifest).</summary>
    private void UpdateMouse()
    {
        bool needed = !_exiting && Settings.EmbedMode != EmbedMode.Window &&
                      _hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused && NeedsMouse(h));
        // Spiele fragen die Maus so oft ab, wie Bilder gezeichnet werden, sonst fühlt sich die Steuerung träge an
        int interval = _hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused && Library.Find(h.WallpaperId)?.IsGame == true) ? 15 : 33;
        if (_mouseTimer.Interval != interval) _mouseTimer.Interval = interval;
        if (needed && !_mouseTimer.Enabled) { _lastMouse.Clear(); _mouseTimer.Start(); }
        else if (!needed && _mouseTimer.Enabled) { _mouseTimer.Stop(); _wheel.Listen(false); }
    }

    /// <summary>Maus für Wallpaper, die darauf reagieren, und für das Haustier.</summary>
    private bool NeedsMouse(WallpaperHostForm h) => Library.Find(h.WallpaperId)?.UsesMouse == true || (Settings.Pet != "" && h.Screen.Primary) || Settings.Depth > 0 || Settings.WeatherAll ||
        (Library.Find(h.WallpaperId) is { } w && Settings.GetValues(w.Id) is { } v && (v["layer"] is JsonValue l && l.TryGetValue<string>(out var s) && s is not ("" or "none") || v["mix"] is JsonValue x && x.TryGetValue<string>(out var y) && y != ""));

    private void PumpMouse()
    {
        var m = MouseTracker.Read();
        _wheel.Listen(m.OverDesktop && _hosts.Values.Any(h => !h.IsDisposed && !h.IsPaused && Library.Find(h.WallpaperId)?.UsesWheel == true));
        int wheel = _wheel.Take();
        foreach (var (id, h) in _hosts)
        {
            if (h.IsDisposed || h.IsPaused || !NeedsMouse(h)) continue;
            var b = h.Area;
            bool inside = m.OverDesktop && b.Contains(m.X, m.Y);
            int turned = inside && wheel != 0 && Library.Find(h.WallpaperId)?.UsesWheel == true ? wheel : 0;
            // Ein sehr kurzer Klick lag ganz zwischen zwei Abfragen: nachreichen, damit er nicht verloren geht
            if (inside && m.Tapped && !m.Down)
                h.PostJson($"{{\"type\":\"mouse\",\"inside\":true,\"down\":true,\"x\":{m.X - b.X},\"y\":{m.Y - b.Y}}}");
            var json = inside
                ? $"{{\"type\":\"mouse\",\"inside\":true,\"down\":{(m.Down ? "true" : "false")},\"x\":{m.X - b.X},\"y\":{m.Y - b.Y}{(turned != 0 ? ",\"wheel\":" + turned : "")}}}"
                : "{\"type\":\"mouse\",\"inside\":false,\"down\":false}";
            // nur bei Änderungen senden
            if (_lastMouse.TryGetValue(id, out var last) && last == json && !(inside && m.Tapped) && turned == 0) continue;
            _lastMouse[id] = json;
            h.PostJson(json);
        }
    }

    private void PumpAudio()
    {
        if (!_audio.Running) return;
        var bands = _audio.GetBands();
        var sb = new System.Text.StringBuilder("{\"type\":\"audio\",\"bands\":[");
        for (int i = 0; i < bands.Length; i++)
        {
            if (i > 0) sb.Append(',');
            sb.Append(bands[i].ToString("0.###", System.Globalization.CultureInfo.InvariantCulture));
        }
        sb.Append("]}");
        var json = sb.ToString();
        foreach (var h in _hosts.Values)
            if (NeedsAudio(h.WallpaperId)) h.PostJson(json);
    }

    /// <summary>Explorer-Neustart oder kaputte Einbettung erkennen und neu einbetten.</summary>
    private void CheckHealth()
    {
        if (_exiting || Settings.EmbedMode == EmbedMode.Window) return;
        bool wantsAny = Slots().Any(m => Library.Find(WallpaperIdFor(m.Key)) != null);
        if (!wantsAny) return;
        bool healthy = _hosts.Count > 0 && _hosts.Values.All(h => h.IsEmbeddedAlive) &&
                       Slots().All(m => Library.Find(WallpaperIdFor(m.Key)) == null || _hosts.ContainsKey(m.Key));
        if (healthy) { _restartAttempts = 0; CheckVisible(); return; }
        if (_restartAttempts++ > 30) return; // nach ca. einer Minute aufgeben, um keine Endlosschleife zu bauen
        Features.Support.Info($"Embedding lost (Explorer restarted?), trying again, attempt {_restartAttempts}");
        Sync(rebuild: true);
    }

    /// <summary>
    /// Sind die Wallpaper noch zu sehen? Beim Wechsel des virtuellen Desktops legt Explorer gern sein eigenes Bild
    /// darüber oder blendet die Ebene aus. Dann die vorhandenen Fenster wieder an ihren Platz legen, ohne sie neu zu laden.
    /// </summary>
    private void CheckVisible()
    {
        if (_exiting || _target == null || _hosts.Count == 0 || Settings.EmbedMode == EmbedMode.Window || _displayDebounce.Enabled) return;
        var states = _hosts.Values.Select(h => h.EmbedState).ToList();
        var worst = states.Max();
        var now = Environment.TickCount64;
        var step = _repair.Next(worst, DesktopEmbedder.IsUsable(_target), now);
        if (step == RepairStep.None) return; // alles gut, gerade erst versucht, oder ganz verloren (macht CheckHealth)

        if (step == RepairStep.ShowLayer) DesktopEmbedder.ShowLayer(_target);
        var target = step == RepairStep.Reorder ? _target : DesktopEmbedder.Find(Settings.EmbedMode);
        bool ok = false;
        if (target != null)
        {
            _target = target;
            // Von hinten nach vorn: Jedes Fenster kommt direkt unter die Symbole, die alten (noch laufenden) zuletzt darunter.
            foreach (var h in _retired) if (h.EmbedState != EmbedState.Lost) h.Reattach(target);
            foreach (var h in _hosts.Values) h.Reattach(target);
            ok = _hosts.Values.All(h => h.EmbedState == EmbedState.Ok);
        }
        if (_repair.Done(ok, now)) Features.Support.Info($"Wallpaper {(worst == EmbedState.Hidden ? "hidden" : "covered")} by Explorer, could not be brought back yet");
        else if (ok) Features.Support.Info($"Wallpaper was {(worst == EmbedState.Hidden ? "hidden" : "covered")} by Explorer (virtual desktop switched?), brought back ({step}, {target!.Description})");
    }

    private void OnDisplayChanged(object? sender, EventArgs e)
    {
        Features.Support.Info("Monitors changed: " + string.Join("; ", Screen.AllScreens.Select(s => $"{s.DeviceName} {s.Bounds.Width}x{s.Bounds.Height}")));
        _ui.Post(_ => { _displayDebounce.Stop(); _displayDebounce.Start(); }, null);
    }

    // ================================================================== Aktionen (Galerie & Tray)

    /// <summary>Wallpaper setzen. monitor = "all" (oder null) für alle Monitore, "span" für ein Bild über alle, sonst Gerätename.</summary>
    public void Apply(string id, JsonObject? values, string? monitor)
    {
        if (Library.Find(id) == null) return;
        if (values != null) Settings.Values[id] = values;
        Settings.Span = monitor == "span";
        if (string.IsNullOrEmpty(monitor) || monitor is "all" or "span")
        {
            Settings.DefaultWallpaper = id;
            Settings.MonitorWallpapers.Clear();
        }
        else Settings.MonitorWallpapers[monitor] = id;
        Settings.Paused = false;
        Settings.Save();
        _restartAttempts = 0;

        // Bei "neu laden" desselben Wallpapers die betroffenen Fenster wirklich neu laden
        foreach (var (mid, h) in _hosts)
            if (h.WallpaperId == id && (monitor is null or "all" or "span" || monitor == mid)) h.Reload();
        Sync();
        RestartPlaylistTimer(); // eigene Wahl bleibt ein volles Intervall stehen
        ScheduleLockScreen();
    }

    /// <summary>Eigenschaften speichern und alle Monitore mit diesem Wallpaper neu laden.</summary>
    public void SetValues(string id, JsonObject? values)
    {
        if (values == null) return;
        Settings.Values[id] = values;
        Settings.Save();
        var w = Library.Find(id);
        if (w == null) return;
        foreach (var h in _hosts.Values)
            if (h.WallpaperId == id && UrlFor(w, values, h.Screen, h.Area) is var url && h.Url != url) h.Navigate(url);
        UpdateLocation();
        UpdateWeather();
        UpdateAudio(); // neue Kacheln brauchen evtl. andere Datenquellen
    }

    /// <summary>Das Haustier lebt auf dem Hauptmonitor und läuft auf der Oberkante der Taskleiste.</summary>
    private string UrlFor(WallpaperInfo w, JsonObject? values, Screen screen, Rectangle area)
    {
        bool pet = Settings.Pet != "" && screen.Primary;
        int floor = pet ? Math.Max(0, area.Bottom - screen.WorkingArea.Bottom) : 0;
        return w.BuildUrl(values, Settings.FpsMax, Loc.Lang, ResolveTheme(), w.Source == "community" ? null : LocationParam(), pet ? Settings.Pet : null, floor, Settings.Depth, Settings.WeatherAll, Settings.SeasonAll, Settings.TrueBlack);
    }

    public void StopWallpaper(string? monitor)
    {
        if (string.IsNullOrEmpty(monitor) || monitor is "all" or "span")
        {
            Settings.DefaultWallpaper = null;
            Settings.MonitorWallpapers.Clear();
        }
        else Settings.MonitorWallpapers[monitor] = "";
        Settings.Save();
        Sync();
    }

    public void SetPaused(bool paused)
    {
        Settings.Paused = paused;
        Settings.Save();
        UpdatePause();
        NotifyStatus();
    }

    public void SetSetting(string key, JsonNode? value)
    {
        Features.Support.Debug(() => $"Setting {key} = {Features.Support.Clean(key, value)?.ToJsonString()}");
        switch (key)
        {
            case "autostart":
                try { Autostart.Set(value?.GetValue<bool>() ?? false); }
                catch (Exception ex) { _gallery?.PostToast(Loc.Get("autostartFailed") + ex.Message); }
                break;
            case "pauseOnFullscreen":
                Settings.PauseOnFullscreen = _watcher.PauseOnFullscreen = value?.GetValue<bool>() ?? true;
                _watcher.Check();
                break;
            case "pauseWhenCovered":
                Settings.PauseWhenCovered = _watcher.PauseWhenCovered = value?.GetValue<bool>() ?? true;
                _watcher.Check();
                break;
            case "pauseOnBattery":
                Settings.PauseOnBattery = _watcher.PauseOnBattery = value?.GetValue<bool>() ?? true;
                _watcher.Check();
                break;
            case "performance":
                Settings.Performance = value?.GetValue<string>() ?? "ausgewogen";
                Settings.Save();
                Sync(); // lädt die Wallpaper mit neuem FPS-Limit
                return;
            case "language":
                Settings.Language = value?.GetValue<string>() ?? "auto";
                Loc.Set(Settings.Language);
                Settings.Save();
                _gallery?.PostState();
                Sync(rebuild: false);
                foreach (var h in _hosts.Values) h.UpdateTitle();
                return;
            case "colorTheme":
                Settings.ColorTheme = value?.GetValue<string>() ?? "";
                Settings.Save();
                Sync(); // Adresse ändert sich → Wallpaper laden mit den neuen Farben
                return;
            case "theme":
                Settings.Theme = value?.GetValue<string>() ?? "system";
                break;
            case "checkUpdates":
                Settings.CheckUpdates = value?.GetValue<bool>() ?? true;
                break;
            case "hotkeysEnabled":
                Settings.HotkeysEnabled = value?.GetValue<bool>() ?? true;
                Settings.Save();
                ApplyHotkeys();
                PostHotkeys();
                return;
            case "lockScreenAuto":
                Settings.LockScreenAuto = value?.GetValue<bool>() ?? false;
                if (Settings.LockScreenAuto) ScheduleLockScreen();
                break;
            case "userNetwork":
                Settings.UserNetwork = value?.GetValue<bool>() ?? false;
                Settings.Save();
                Program.RestartOnExit = true; // die Netzsperre ist eine Startoption des Browsers und lässt sich nicht im Betrieb ändern
                _ui.Post(_ => ExitApp(), null);
                return;
            case "debugLog":
                Settings.DebugLog = Features.Support.Detail = value?.GetValue<bool>() ?? false;
                foreach (var h in _hosts.Values) h.WatchErrors();
                UpdateSample();
                break;
            case "pet":
                Settings.Pet = value?.GetValue<string>() ?? "";
                Settings.Save();
                Sync(); // Adresse ändert sich → Wallpaper laden mit Haustier
                UpdateMouse();
                return;
            case "depth":
                Settings.Depth = double.TryParse(value?.ToString(), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var depth) ? Math.Clamp(depth, 0, 1.5) : 0;
                Settings.Save();
                Sync(); // Adresse ändert sich
                UpdateMouse();
                return;
            case "trueBlack":
                Settings.TrueBlack = value?.GetValue<bool>() ?? false;
                Settings.Save();
                Sync(); // Adresse ändert sich
                return;
            case "seasonAll":
                Settings.SeasonAll = value?.GetValue<bool>() ?? false;
                Settings.Save();
                Sync(); // Adresse ändert sich
                return;
            case "weatherAll":
            case "weatherAuto":
            case "weatherCity":
                if (key == "weatherCity") { var city = (value?.GetValue<string>() ?? "").Trim(); Settings.WeatherCity = city.Length > 80 ? city[..80] : city; }
                else if (key == "weatherAll") Settings.WeatherAll = value?.GetValue<bool>() ?? false;
                else Settings.WeatherAuto = value?.GetValue<bool>() ?? false;
                Settings.Save();
                UpdateLocation();
                Sync();
                UpdateMouse();
                UpdateWeather(force: true);
                return;
            case "focus":
                SetFocus(Features.FocusTimer.FromJson(value));
                break;
            case "focusWork":
            case "focusRest":
                int min2 = value is JsonValue mv && mv.TryGetValue<int>(out var mi) ? Math.Clamp(mi, 1, 180) : 25;
                if (key == "focusWork") Settings.FocusWork = min2; else Settings.FocusRest = min2;
                break;
            case "saverOn":
            case "saverMinutes":
                try
                {
                    bool on = key == "saverOn" ? value?.GetValue<bool>() ?? false : Features.ScreenSaver.IsEnabled;
                    int min = key == "saverMinutes" && int.TryParse(value?.ToString(), out var v) ? v : Features.ScreenSaver.Minutes;
                    Features.ScreenSaver.Set(on, min);
                }
                catch (Exception ex) { WebViewSetup.Log("Screen saver: " + ex.Message); _gallery?.PostToast(Loc.Get("saverFailed") + ex.Message); }
                _gallery?.PostState();
                return;
            case "saverWallpaper":
                Settings.SaverWallpaper = value?.GetValue<string>() ?? "";
                break;
            case "embedMode":
                Settings.EmbedMode = AppSettings.EmbedModeFromString(value?.GetValue<string>());
                Settings.Save();
                Sync(rebuild: true);
                return;
        }
        Settings.Save();
    }

    public void OpenFolder(string? target)
    {
        string? path = target switch
        {
            "user" => WallpaperLibrary.UserDir,
            "builtin" => WallpaperLibrary.BuiltinDir,
            "clips" => ClipDir,
            "logs" => Features.Support.Folder,
            _ => Library.Find(target)?.Folder,
        };
        if (path == null || !Directory.Exists(path)) return;
        Process.Start(new ProcessStartInfo(Program.Explorer, $"\"{path}\"") { UseShellExecute = true });
    }

    public void Rescan(string? select = null)
    {
        Library.Scan();
        _gallery?.PostState(select);
        Sync();
    }

    public void ImportPhotos()
    {
        var first = PhotoImporter.ImportWithDialog(_gallery, out int count, out string? error);
        if (error != null)
            MessageBox.Show(_gallery, Loc.Get("importErrors") + "\n\n" + error, "AsciiLive", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        if (first == null) return;
        Rescan(select: first);
        _gallery?.PostToast(count == 1 ? Loc.Get("imported1") : Loc.Get("importedN", count));
    }

    private CancellationTokenSource? _import;
    public void ImportVideos()
    {
        if (_import != null) return;
        _ = ImportFiles(VideoImporter.PickFiles(_gallery));
    }

    public void CancelImport() => _import?.Cancel();

    /// <summary>Importiert Fotos und Videos (Dateiauswahl oder ins Fenster gezogen) und öffnet beim ersten Video den Editor.</summary>
    public async Task ImportFiles(IReadOnlyList<string> files)
    {
        if (files.Count == 0 || _import != null) return;
        var cts = _import = new CancellationTokenSource();
        string? firstPhoto = null, firstVideo = null;
        var errors = new System.Text.StringBuilder();
        try
        {
            foreach (var file in files)
            {
                var name = Path.GetFileName(file);
                try
                {
                    if (!VideoImporter.IsVideo(file)) { firstPhoto ??= PhotoImporter.Import(file); continue; }
                    PostImport(name, 0, false);
                    int last = -1;
                    var progress = new Progress<double>(p => { int n = (int)p; if (n != last && _import == cts) { last = n; PostImport(name, n, false); } });
                    var id = await VideoImporter.ImportAsync(file, progress, cts.Token);
                    firstVideo ??= id;
                }
                catch (OperationCanceledException) { break; }
                catch (Exception ex) { errors.AppendLine($"{name}: {ex.Message}"); }
            }
        }
        finally
        {
            _import = null;
            cts.Dispose();
            PostImport("", 100, true);
        }
        var first = firstVideo ?? firstPhoto;
        if (first != null) Rescan(select: first);
        if (firstVideo != null) _gallery?.Post(new JsonObject { ["type"] = "openEditor", ["id"] = firstVideo });
        else if (firstPhoto != null) _gallery?.PostToast(Loc.Get("imported1"));
        if (errors.Length > 0)
            MessageBox.Show(_gallery, Loc.Get("importErrorsAny") + "\n\n" + errors, "AsciiLive", MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    private void PostImport(string name, int percent, bool done) =>
        _gallery?.Post(new JsonObject { ["type"] = "import", ["name"] = name, ["percent"] = percent, ["done"] = done });

    public async void DeleteWallpaper(string id)
    {
        var w = Library.Find(id);
        if (w == null || w.Source is not ("user" or "community")) return;
        // Nur Ordner im Benutzer- und im Community-Verzeichnis dürfen gelöscht werden
        var full = Path.GetFullPath(w.Folder);
        if (!full.StartsWith(Path.GetFullPath(w.Source == "user" ? WallpaperLibrary.UserDir : WallpaperLibrary.CommunityDir) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) return;

        var r = MessageBox.Show(_gallery, Loc.Get("confirmDelete", w.LocalName(Loc.Lang)), "AsciiLive",
            MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2);
        if (r != DialogResult.Yes) return;

        if (Settings.DefaultWallpaper == id) Settings.DefaultWallpaper = null;
        foreach (var k in Settings.MonitorWallpapers.Where(kv => kv.Value == id).Select(kv => kv.Key).ToList())
            Settings.MonitorWallpapers[k] = "";
        Settings.Values.Remove(id);
        Settings.Save();
        foreach (var (mid, h) in _hosts.ToList())
            if (h.WallpaperId == id) { CloseHost(h); _hosts.Remove(mid); }

        // Die Vorschau in der Galerie kann das Video noch offen halten: erst freigeben, dann warten, bis Windows den Ordner loslässt
        _gallery?.Post(new JsonObject { ["type"] = "release", ["id"] = id });
        try
        {
            await WaitUntilFree(full);
            Microsoft.VisualBasic.FileIO.FileSystem.DeleteDirectory(full,
                Microsoft.VisualBasic.FileIO.UIOption.OnlyErrorDialogs,
                Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin);
        }
        catch (Exception ex)
        {
            _gallery?.PostToast(Loc.Get("deleteFailed") + ex.Message);
        }
        Rescan();
        DesktopEmbedder.RefreshSystemWallpaper();
    }

    /// <summary>Wartet höchstens etwa fünf Sekunden, bis keine Datei des Ordners mehr geöffnet ist (Probe: kurz umbenennen).</summary>
    private static async Task WaitUntilFree(string dir)
    {
        var probe = dir + ".delete";
        for (int i = 0; ; i++)
        {
            await Task.Delay(i == 0 ? 150 : 250);
            try { Directory.Move(dir, probe); break; }
            catch (Exception ex) when (i < 20 && (ex is IOException or UnauthorizedAccessException)) { /* noch offen */ }
        }
        for (int i = 0; ; i++)
        {
            try { Directory.Move(probe, dir); return; }
            catch (Exception ex) when (i < 20 && (ex is IOException or UnauthorizedAccessException)) { await Task.Delay(100); }
        }
    }

    // ================================================================== Community

    private bool _communityBusy;

    /// <summary>Wallpaper aus der Community laden. Die Galerie hat vorher gewarnt und eine Bestätigung geholt.</summary>
    public async void InstallCommunity(string slug, string name)
    {
        if (_communityBusy || _import != null) return;
        _communityBusy = true;
        PostImport(name, 0, false);
        try
        {
            var id = "community/" + slug;
            foreach (var (mid, h) in _hosts.ToList()) if (h.WallpaperId == id) { CloseHost(h); _hosts.Remove(mid); } // wird ersetzt
            id = await Features.CommunityStore.InstallAsync(slug, new Progress<int>(p => { if (_communityBusy) PostImport(name, p, false); }), CancellationToken.None);
            _communityBusy = false;
            PostImport("", 100, true);
            Rescan(select: id);
            _gallery?.PostToast(Loc.Get("communityDone"));
        }
        catch (Exception ex)
        {
            WebViewSetup.Log("Community: " + ex);
            PostImport("", 100, true);
            _gallery?.PostToast(Loc.Get("communityFailed"));
            Sync();
        }
        finally { _communityBusy = false; }
    }

    // ================================================================== Clips speichern

    private static string ClipDir => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyVideos), "AsciiLive");
    private FileStream? _clip;

    /// <summary>Die Galerie schickt den fertigen Clip in Stücken: begin, data (Base64) …, end.</summary>
    public void ClipData(string op, string? data, string? name, string? ext)
    {
        try
        {
            switch (op)
            {
                case "begin":
                    _clip?.Dispose();
                    _clip = new FileStream(Path.Combine(Path.GetTempPath(), "AsciiLive-" + Guid.NewGuid().ToString("N") + ".tmp"), FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None, 1 << 16, FileOptions.DeleteOnClose);
                    break;
                case "data" when _clip != null && data != null:
                    _clip.Write(Convert.FromBase64String(data));
                    break;
                case "end" when _clip != null:
                    ext = ext == "gif" ? "gif" : "mp4";
                    foreach (var c in Path.GetInvalidFileNameChars()) name = name?.Replace(c, '-');
                    Directory.CreateDirectory(ClipDir);
                    using (var dlg = new SaveFileDialog { Title = Loc.Get("clipTitle"), Filter = (ext == "gif" ? "GIF" : "MP4") + $" (*.{ext})|*.{ext}", InitialDirectory = ClipDir, FileName = $"AsciiLive {name}.{ext}", DefaultExt = ext })
                    {
                        if (dlg.ShowDialog(_gallery) == DialogResult.OK)
                        {
                            using (var target = File.Create(dlg.FileName)) { _clip.Position = 0; _clip.CopyTo(target); }
                            Process.Start(new ProcessStartInfo(Program.Explorer, $"/select,\"{dlg.FileName}\"") { UseShellExecute = true });
                        }
                    }
                    _clip.Dispose();
                    _clip = null;
                    break;
            }
        }
        catch (Exception ex)
        {
            _clip?.Dispose();
            _clip = null;
            _gallery?.PostToast(Loc.Get("exportFailed") + ex.Message);
        }
    }

    // ================================================================== Playlist

    private static readonly string[] CategoryOrder = { "Neon", "Pixel-Art", "Aufwendig (3D)", "Spiele", "Zeichnungen", "Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Terminal", "Festlich", "Live & Interaktiv", "Maus-Interaktiv", "Animationen", "Community", "Eigene Videos", "Eigene Fotos", "Eigene" };

    /// <summary>Gültige Einträge der Playlist (gelöschte Wallpaper fallen heraus).</summary>
    private List<string> PlaylistItems() =>
        Settings.Playlist.Items.Where(id => Library.Find(id) != null).Distinct().ToList();

    /// <summary>In der Playlist weiterschalten. dir: +1 nächstes, -1 vorheriges, 0 aktuelles erneut anwenden.</summary>
    public void PlaylistStep(int dir, bool sync = true)
    {
        var items = PlaylistItems();
        if (items.Count == 0) return;
        var pl = Settings.Playlist;
        int n = items.Count;
        int cur = ((pl.Position % n) + n) % n;
        if (dir > 0 && pl.Shuffle && n > 1)
        {
            int next;
            do next = _rng.Next(n); while (next == cur);
            pl.Position = next;
        }
        else pl.Position = ((cur + dir) % n + n) % n;

        var monitors = Monitors();
        Settings.MonitorWallpapers.Clear();
        Settings.DefaultWallpaper = items[pl.Position];
        if (pl.PerMonitor && monitors.Count > 1)
            for (int i = 0; i < monitors.Count; i++)
                Settings.MonitorWallpapers[monitors[i].Screen.DeviceName] = items[(pl.Position + i) % n];
        Settings.Save();
        if (!sync) return;
        _restartAttempts = 0;
        Sync();
        RestartPlaylistTimer();
        ScheduleLockScreen();
    }

    private void RestartPlaylistTimer()
    {
        _playlistTimer.Stop();
        var pl = Settings.Playlist;
        if (_exiting || !pl.Enabled || pl.Interval <= 0 || PlaylistItems().Count < 2) return;
        _playlistTimer.Interval = (int)Math.Min(int.MaxValue, pl.Interval * 60_000L);
        _playlistTimer.Start();
    }

    /// <summary>Playlist-Einstellungen aus der Galerie übernehmen.</summary>
    public void SetPlaylist(JsonObject o)
    {
        var pl = Settings.Playlist;
        bool wasOn = pl.Enabled;
        if (o["items"] is JsonArray arr) pl.Items = arr.Select(x => x?.GetValue<string>()).Where(x => !string.IsNullOrEmpty(x)).Cast<string>().Distinct().ToList();
        if (o["enabled"] is JsonValue en) pl.Enabled = en.GetValue<bool>();
        if (o["interval"] is JsonValue iv) pl.Interval = Math.Max(0, iv.GetValue<int>());
        if (o["shuffle"] is JsonValue sh) pl.Shuffle = sh.GetValue<bool>();
        if (o["perMonitor"] is JsonValue pm) pl.PerMonitor = pm.GetValue<bool>();
        Settings.Save();
        // Beim Einschalten sofort mit der Playlist beginnen
        if (pl.Enabled && !wasOn && Settings.DayNight.Enabled)
        {
            Settings.DayNight.Enabled = false; // nur eines von beiden kann das Wallpaper bestimmen
            _dayNightTimer.Stop();
            Settings.Save();
            _gallery?.PostState();
        }
        if (pl.Enabled && !wasOn && PlaylistItems().Count > 0) PlaylistStep(0);
        else RestartPlaylistTimer();
    }

    /// <summary>
    /// Nächstes / vorheriges Wallpaper (Tastenkürzel, Tray): mit mindestens zwei Einträgen durch die Playlist,
    /// sonst durch die ganze Bibliothek in der Reihenfolge der Galerie.
    /// </summary>
    public void NextWallpaper(int dir)
    {
        if (PlaylistItems().Count > 1) { PlaylistStep(dir); return; }
        int Rank(string c) { int i = Array.IndexOf(CategoryOrder, c); return i < 0 ? 100 : i; }
        var list = Library.Items
            .OrderBy(w => Rank(w.Manifest["category"]?.GetValue<string>() ?? "Eigene"))
            .ThenBy(w => w.Manifest["category"]?.GetValue<string>() ?? "")
            .ThenBy(w => w.LocalName(Loc.Lang), StringComparer.CurrentCultureIgnoreCase)
            .Select(w => w.Id).ToList();
        if (list.Count == 0) return;
        var current = Settings.DefaultWallpaper ?? Monitors().Select(m => Settings.WallpaperFor(m.Screen.DeviceName)).FirstOrDefault(x => x != null);
        int idx = current == null ? -1 : list.IndexOf(current);
        int next = idx < 0 ? (dir > 0 ? 0 : list.Count - 1) : ((idx + dir) % list.Count + list.Count) % list.Count;
        Apply(list[next], null, "all");
    }

    // ================================================================== Tastenkürzel

    private void ApplyHotkeys() => _hotkeys.Apply(Settings.Hotkeys, Settings.HotkeysEnabled);

    public void SetHotkey(string action, string combo)
    {
        Settings.Hotkeys[action] = combo.Trim();
        Settings.Save();
        ApplyHotkeys();
        PostHotkeys();
    }

    /// <summary>Während der Aufnahme eines neuen Kürzels in der Galerie alle Kürzel kurz abmelden.</summary>
    public void PauseHotkeys(bool paused)
    {
        if (paused) _hotkeys.Apply(new Dictionary<string, string>(), enabled: false);
        else { ApplyHotkeys(); PostHotkeys(); }
    }

    public void ResetHotkeys()
    {
        Settings.Hotkeys = AppSettings.DefaultHotkeys();
        Settings.Save();
        ApplyHotkeys();
        PostHotkeys();
    }

    private void PostHotkeys() => _gallery?.Post(new JsonObject
    {
        ["type"] = "hotkeys",
        ["hotkeys"] = HotkeysJson(),
        ["hotkeyStatus"] = HotkeyStatusJson(),
        ["hotkeysEnabled"] = Settings.HotkeysEnabled,
    });

    private JsonObject HotkeysJson()
    {
        var o = new JsonObject();
        foreach (var (k, v) in AppSettings.DefaultHotkeys()) o[k] = Settings.Hotkeys.TryGetValue(k, out var c) ? c : v;
        return o;
    }

    private JsonObject HotkeyStatusJson()
    {
        var o = new JsonObject();
        foreach (var (k, v) in _hotkeys.Status) o[k] = v;
        return o;
    }

    private void OnHotkey(string action)
    {
        if (_exiting) return;
        switch (action)
        {
            case "next": NextWallpaper(1); break;
            case "prev": NextWallpaper(-1); break;
            case "pause": SetPaused(!Settings.Paused); break;
            case "gallery": ShowGallery(); break;
            case "lockscreen": _ = SetLockScreen(manual: true); break;
            case "pomodoro": PomodoroAction("toggle"); break;
        }
    }

    // ================================================================== Leistungsanzeige

    /// <summary>Messung nur, solange die Einstellungen der Galerie offen sind.</summary>
    public void WatchPerf(bool on)
    {
        if (on && !_exiting) { _perf.Read(); _perfTimer.Start(); PumpPerf(); }
        else _perfTimer.Stop();
    }

    private void PumpPerf()
    {
        if (_gallery == null || _gallery.IsDisposed) { _perfTimer.Stop(); return; }
        Features.PerfMonitor.Sample s;
        try { s = _perf.Read(); } catch (Exception ex) { WebViewSetup.Log("Performance: " + ex.Message); return; }
        static double R(double v) => Math.Round(v, 1);
        _gallery.Post(new JsonObject
        {
            ["type"] = "perf",
            ["cpu"] = R(s.Cpu),
            ["appCpu"] = R(s.AppCpu),
            ["webCpu"] = R(s.WebCpu),
            ["ram"] = R(s.RamBytes / 1048576.0),
            ["appRam"] = R(s.AppRamBytes / 1048576.0),
            ["webRam"] = R(s.WebRamBytes / 1048576.0),
            ["procs"] = s.Processes,
            ["running"] = _hosts.Values.Count(h => !h.IsDisposed && !h.IsPaused),
            ["total"] = _hosts.Count,
            ["fps"] = Settings.FpsMax,
        });
    }

    // ================================================================== Debug-Protokoll und Support-Datei

    private readonly System.Windows.Forms.Timer _sampleTimer = new() { Interval = 60_000 };
    private readonly Features.PerfMonitor _samplePerf = new(); // eigener Zähler: der andere misst von Anzeige zu Anzeige

    /// <summary>Mit Debug-Protokoll einmal pro Minute CPU und Speicher mitschreiben.</summary>
    private void UpdateSample()
    {
        if (Settings.DebugLog && !_exiting) { if (!_sampleTimer.Enabled) { _samplePerf.Read(); _sampleTimer.Start(); } }
        else _sampleTimer.Stop();
    }

    private void Sample() => Features.Support.Debug(() =>
    {
        var s = _samplePerf.Read();
        return FormattableString.Invariant($"CPU {s.Cpu:0.0} % (app {s.AppCpu:0.0}, WebView2 {s.WebCpu:0.0}), memory {s.RamBytes / 1048576} MB (app {s.AppRamBytes / 1048576}), {s.Processes} processes, {_hosts.Values.Count(h => !h.IsDisposed && !h.IsPaused)} of {_hosts.Count} wallpapers running");
    });

    /// <summary>Support-Datei auf den Desktop legen (Einstellungen oder Menü am Tray-Symbol).</summary>
    public void CreateSupportFile()
    {
        var live = new List<string>
        {
            "Embedding: " + (_target?.Description ?? "none") + ", setting: " + AppSettings.EmbedModeToString(Settings.EmbedMode) + ", brought back " + _repair.Repaired + " time(s)",
            "Paused by hand: " + Settings.Paused + ", hidden monitors: " + (_hiddenMonitors.Count == 0 ? "none" : string.Join(", ", _hiddenMonitors)),
            "Hotkeys taken by other programs: " + (string.Join(", ", _hotkeys.Status.Where(x => !x.Value).Select(x => x.Key)) is { Length: > 0 } taken ? taken : "none"),
        };
        foreach (var (key, h) in _hosts)
            live.Add($"{key}: {h.WallpaperId}, {(h.IsDisposed ? "closed" : !h.Ready ? "starting" : h.IsPaused ? "paused" : "running")}, {h.EmbedState switch { EmbedState.Ok => "embedded", EmbedState.Covered => "embedded, but COVERED by Explorer", EmbedState.Hidden => "embedded, but HIDDEN by Explorer", _ => "NOT embedded" }}, {h.Area.Width}x{h.Area.Height} at {h.Area.X},{h.Area.Y}");
        try
        {
            var s = _samplePerf.Read();
            live.Add(FormattableString.Invariant($"Memory: {s.RamBytes / 1048576} MB in {s.Processes} processes"));
        }
        catch { /* dann ohne */ }
        if (Program.WriteSupportFile(Settings, live)) Notify(Loc.Get("supportDone"));
    }

    // ================================================================== Sperrbildschirm

    private void ScheduleLockScreen()
    {
        if (!Settings.LockScreenAuto || _exiting) return;
        _lockTimer.Stop();
        _lockTimer.Start(); // kurz warten, bis das neue Wallpaper gezeichnet ist
    }

    /// <summary>Standbild des Wallpapers auf dem Hauptmonitor als Sperrbildschirm setzen.</summary>
    public async Task SetLockScreen(bool manual)
    {
        if (_lockBusy || _exiting) return;
        var primary = Monitors().Select(m => m.Screen).FirstOrDefault(sc => sc.Primary);
        WallpaperHostForm? host = null;
        if (primary != null && (_hosts.TryGetValue(primary.DeviceName, out var h) || _hosts.TryGetValue(SpanKey, out h)) && !h.IsDisposed && h.Ready) host = h;
        host ??= _hosts.Values.FirstOrDefault(x => !x.IsDisposed && x.Ready);
        if (host == null)
        {
            if (manual) Notify(Loc.Get("lockNoWallpaper"));
            return;
        }
        _lockBusy = true;
        try
        {
            var path = Features.LockScreenSetter.NewPath();
            if (!await host.CaptureAsync(path)) throw new InvalidOperationException("leeres Bild");
            await Features.LockScreenSetter.SetAsync(path);
            if (manual) Notify(Loc.Get("lockDone"));
        }
        catch (Exception ex)
        {
            WebViewSetup.Log("Lock screen: " + ex.Message);
            if (manual) Notify(Loc.Get("lockFailed") + ex.Message);
        }
        finally { _lockBusy = false; }
    }

    // ================================================================== Zustand für die Galerie

    public JsonArray BuildMonitors()
    {
        var arr = new JsonArray();
        foreach (var (s, label) in Monitors())
        {
            arr.Add(new JsonObject
            {
                ["id"] = s.DeviceName,
                ["label"] = label,
                ["primary"] = s.Primary,
                ["x"] = s.Bounds.X,
                ["y"] = s.Bounds.Y,
                ["w"] = s.Bounds.Width,
                ["h"] = s.Bounds.Height,
                ["wallpaper"] = Library.Find(Settings.WallpaperFor(s.DeviceName))?.Id,
                ["paused"] = Settings.Paused || _hiddenMonitors.Contains(s.DeviceName),
            });
        }
        return arr;
    }

    public JsonObject BuildState(string? select = null)
    {
        var arr = new JsonArray();
        foreach (var w in Library.Items)
        {
            arr.Add(new JsonObject
            {
                ["id"] = w.Id,
                ["source"] = w.Source,
                ["url"] = w.Url,
                ["manifest"] = w.Manifest.DeepClone(),
                ["values"] = Settings.GetValues(w.Id).DeepClone(),
            });
        }
        return new JsonObject
        {
            ["type"] = "state",
            ["wallpapers"] = arr,
            ["monitors"] = BuildMonitors(),
            ["paused"] = Settings.Paused,
            ["span"] = Settings.Span,
            ["select"] = select,
            ["version"] = typeof(TrayApp).Assembly.GetName().Version?.ToString(3) ?? "1.0.0",
            ["lang"] = Loc.Lang,
            ["settings"] = new JsonObject
            {
                ["autostart"] = SafeAutostart(),
                ["pauseOnFullscreen"] = Settings.PauseOnFullscreen,
                ["pauseWhenCovered"] = Settings.PauseWhenCovered,
                ["pauseOnBattery"] = Settings.PauseOnBattery,
                ["performance"] = Settings.Performance,
                ["language"] = Settings.Language,
                ["theme"] = Settings.Theme,
                ["checkUpdates"] = Settings.CheckUpdates,
                ["embedMode"] = AppSettings.EmbedModeToString(Settings.EmbedMode),
                ["hotkeysEnabled"] = Settings.HotkeysEnabled,
                ["lockScreenAuto"] = Settings.LockScreenAuto,
                ["colorTheme"] = Settings.ColorTheme,
                ["pet"] = Settings.Pet,
                ["depth"] = Settings.Depth.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture),
                ["trueBlack"] = Settings.TrueBlack,
                ["seasonAll"] = Settings.SeasonAll,
                ["weatherAll"] = Settings.WeatherAll,
                ["weatherAuto"] = Settings.WeatherAuto,
                ["weatherCity"] = Settings.WeatherCity,
                ["focus"] = Settings.Focus?.ToJson(),
                ["focusWork"] = Settings.FocusWork,
                ["focusRest"] = Settings.FocusRest,
                ["userNetwork"] = Settings.UserNetwork,
                ["debugLog"] = Settings.DebugLog,
                ["saverOn"] = SafeSaver(),
                ["saverMinutes"] = Features.ScreenSaver.Minutes.ToString(),
                ["saverWallpaper"] = Settings.SaverWallpaper,
            },
            ["store"] = Features.StoreApp.IsPackaged,
            ["accent"] = AccentColor(),
            ["loc"] = LocationParam(),
            ["dayNight"] = new JsonObject
            {
                ["enabled"] = Settings.DayNight.Enabled,
                ["day"] = Settings.DayNight.Day,
                ["night"] = Settings.DayNight.Night,
                ["bySun"] = Settings.DayNight.BySun,
                ["dayStart"] = Settings.DayNight.DayStart,
                ["nightStart"] = Settings.DayNight.NightStart,
            },
            ["hotkeys"] = HotkeysJson(),
            ["hotkeyStatus"] = HotkeyStatusJson(),
            ["playlist"] = new JsonObject
            {
                ["enabled"] = Settings.Playlist.Enabled,
                ["items"] = new JsonArray(PlaylistItems().Select(x => (JsonNode?)JsonValue.Create(x)).ToArray()),
                ["interval"] = Settings.Playlist.Interval,
                ["shuffle"] = Settings.Playlist.Shuffle,
                ["perMonitor"] = Settings.Playlist.PerMonitor,
            },
        };
    }

    private static bool SafeSaver()
    {
        try { return Features.ScreenSaver.IsEnabled; } catch { return false; }
    }

    private static bool SafeAutostart()
    {
        try { return Autostart.IsEnabled; } catch { return false; }
    }

    private void NotifyStatus()
    {
        var names = Monitors().Select(m => Library.Find(Settings.WallpaperFor(m.Screen.DeviceName))?.LocalName(Loc.Lang)).Where(n => n != null).Distinct().ToList();
        var text = names.Count == 0 ? "AsciiLive" : $"AsciiLive – {string.Join(", ", names)}{(Settings.Paused ? " (" + Loc.Get("paused") + ")" : "")}";
        _tray.Text = text.Length > 63 ? text[..63] : text;
        _gallery?.PostStatus();
    }

    // ================================================================== Fenster & Menü

    /// <summary>
    /// Fragt GitHub nach dem neuesten Release. Automatisch: still, nur bei neuer, nicht übersprungener Version ein Fenster.
    /// Von Hand (Galerie / Tray): zeigt auch "aktuell" und Fehler an und fragt übersprungene Versionen trotzdem.
    /// </summary>
    public async Task CheckForUpdates(bool manual)
    {
        if (_updateBusy || _exiting || Features.StoreApp.IsPackaged) return;
        if (_updateForm != null && !_updateForm.IsDisposed) { _updateForm.Activate(); return; }
        _updateBusy = true;
        Updates.ReleaseInfo? rel;
        try { rel = await Updates.UpdateChecker.GetLatestAsync(); }
        catch (Exception ex)
        {
            WebViewSetup.Log("Update check: " + ex.Message);
            if (manual) Notify(Loc.Get("updateFailed"));
            return;
        }
        finally { _updateBusy = false; }

        if (rel == null || rel.Version <= Updates.UpdateChecker.Current)
        {
            if (manual) Notify(Loc.Get("upToDate", Updates.UpdateChecker.Current.ToString(3)));
            return;
        }
        if (!manual && (rel.Tag == Settings.SkippedVersion || rel.Tag == _snoozedTag)) return;
        if (_exiting) return;

        _updateForm = new Updates.UpdateForm(rel, Settings.Theme);
        _updateForm.FormClosed += (_, _) =>
        {
            var choice = _updateForm?.Choice ?? Updates.UpdateChoice.Later;
            _updateForm = null;
            switch (choice)
            {
                case Updates.UpdateChoice.Download:
                    if (Updates.UpdateChecker.CanSelfUpdate(rel))
                    {
                        try { Updates.UpdateChecker.StartSelfUpdate(rel); break; }
                        catch (Exception ex) { WebViewSetup.Log("Starting the update: " + ex.Message); } // dann eben über den Browser
                    }
                    try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Updates.UpdateChecker.SafeUrl(rel.DownloadUrl ?? rel.PageUrl)) { UseShellExecute = true }); }
                    catch (Exception ex) { WebViewSetup.Log("Opening the download: " + ex.Message); }
                    break;
                case Updates.UpdateChoice.Skip:
                    Settings.SkippedVersion = rel.Tag;
                    Settings.Save();
                    break;
                default:
                    _snoozedTag = rel.Tag;
                    break;
            }
        };
        _updateForm.Show();
    }

    /// <summary>Kurze Meldung: in der Galerie als Hinweis, sonst als Sprechblase am Tray-Symbol.</summary>
    private void Notify(string text)
    {
        if (_gallery != null && !_gallery.IsDisposed && _gallery.Visible) _gallery.PostToast(text);
        else _tray.ShowBalloonTip(4000, "AsciiLive", text, ToolTipIcon.Info);
    }

    /// <summary>Browser-Prozess weg: Wallpaper-Fenster neu aufbauen, Galerie neu öffnen.</summary>
    private void RecoverFromBrowserCrash()
    {
        if (_exiting) return;
        bool reopen = _gallery != null && !_gallery.IsDisposed && _gallery.Visible;
        _gallery?.Close();
        Sync(rebuild: true);
        if (reopen) ShowGallery();
    }

    public void ShowGallery()
    {
        if (_gallery == null || _gallery.IsDisposed)
        {
            _gallery = new GalleryForm(this);
            _gallery.FormClosed += (_, _) => _gallery = null;
            _gallery.Show();
        }
        else
        {
            if (_gallery.WindowState == FormWindowState.Minimized) _gallery.WindowState = FormWindowState.Normal;
            _gallery.Show();
            _gallery.Activate();
        }
    }

    private void BuildMenu()
    {
        _menu.Items.Clear();
        _menu.Items.Add(new ToolStripMenuItem(Loc.Get("openGallery"), null, (_, _) => ShowGallery()) { Font = new Font(_menu.Font, FontStyle.Bold) });
        bool anyActive = Monitors().Any(m => Settings.WallpaperFor(m.Screen.DeviceName) != null);
        _menu.Items.Add(new ToolStripMenuItem(Settings.Paused ? Loc.Get("resume") : Loc.Get("pause"), null, (_, _) => SetPaused(!Settings.Paused)) { Enabled = anyActive, ShortcutKeyDisplayString = HotkeyText("pause") });
        _menu.Items.Add(new ToolStripMenuItem(Loc.Get("nextWallpaper"), null, (_, _) => NextWallpaper(1)) { Enabled = Library.Items.Count > 0, ShortcutKeyDisplayString = HotkeyText("next") });
        if (Settings.Playlist.Items.Count > 0)
            _menu.Items.Add(new ToolStripMenuItem(Loc.Get("playlist"), null, (_, _) =>
            {
                SetPlaylist(new JsonObject { ["enabled"] = !Settings.Playlist.Enabled });
                _gallery?.PostState();
            }) { Checked = Settings.Playlist.Enabled });

        if (PomodoroWallpaper() != null || _pomodoro.Started)
        {
            _menu.Items.Add(new ToolStripMenuItem(Loc.Get(_pomodoro.Running ? "pomodoroPause" : "pomodoroStart"), null, (_, _) => PomodoroAction("toggle")) { ShortcutKeyDisplayString = HotkeyText("pomodoro") });
            if (_pomodoro.Started) _menu.Items.Add(new ToolStripMenuItem(Loc.Get("pomodoroReset"), null, (_, _) => PomodoroAction("reset")));
        }

        // Fokus-Modus: starten und beenden ohne Umweg über die Galerie
        _menu.Items.Add(new ToolStripMenuItem(Loc.Get(Settings.Focus == null ? "focusStart" : "focusStop"), null, (_, _) =>
        {
            SetSetting("focus", Settings.Focus != null ? null : new JsonObject { ["start"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(), ["work"] = Settings.FocusWork, ["rest"] = Settings.FocusRest });
            _gallery?.PostState();
        }) { Enabled = anyActive || Settings.Focus != null });

        var monitors = Monitors();
        if (monitors.Count <= 1)
        {
            _menu.Items.Add(WallpaperMenu(Loc.Get("wallpaper"), "all"));
        }
        else
        {
            _menu.Items.Add(WallpaperMenu(Loc.Get("allMonitors"), "all"));
            _menu.Items.Add(WallpaperMenu(Loc.Get("spanMonitors"), "span"));
            foreach (var (s, label) in monitors)
                _menu.Items.Add(WallpaperMenu(label + (s.Primary ? " (" + Loc.Get("primary") + ")" : ""), s.DeviceName));
        }

        _menu.Items.Add(new ToolStripMenuItem(Loc.Get("setLockScreen"), null, async (_, _) => await SetLockScreen(manual: true)) { Enabled = _hosts.Count > 0, ShortcutKeyDisplayString = HotkeyText("lockscreen") });
        _menu.Items.Add(new ToolStripMenuItem(Loc.Get("reembed"), null, (_, _) => Sync(rebuild: true)));
        if (!Features.StoreApp.IsPackaged) _menu.Items.Add(new ToolStripMenuItem(Loc.Get("checkUpdates"), null, async (_, _) => await CheckForUpdates(manual: true)));
        _menu.Items.Add(new ToolStripMenuItem(Loc.Get("supportFile"), null, (_, _) => CreateSupportFile())); // auch hier, falls sich die Galerie nicht öffnet
        _menu.Items.Add(new ToolStripSeparator());
        _menu.Items.Add(new ToolStripMenuItem(Loc.Get("exit"), null, (_, _) => ExitApp()));
    }

    /// <summary>Kürzel fürs Menü, z. B. "Strg+Alt+Rechts" (nur wenn aktiv).</summary>
    private string? HotkeyText(string action)
    {
        if (!Settings.HotkeysEnabled || !_hotkeys.Status.TryGetValue(action, out var ok) || !ok) return null;
        return Settings.Hotkeys.TryGetValue(action, out var c) && !string.IsNullOrEmpty(c) ? c.Replace("Ctrl", Loc.Lang == "de" ? "Strg" : "Ctrl") : null;
    }

    private ToolStripMenuItem WallpaperMenu(string title, string monitor)
    {
        var sub = new ToolStripMenuItem(title);
        string? current = monitor == "all" ? (Settings.Span ? null : Settings.DefaultWallpaper) : monitor == "span" ? (Settings.Span ? Settings.DefaultWallpaper : null) : Settings.Span ? null : Settings.WallpaperFor(monitor);
        string? lastCat = null;
        foreach (var w in Library.Items.OrderBy(w => w.Manifest["category"]?.GetValue<string>() ?? "").ThenBy(w => w.Name))
        {
            var cat = w.Manifest["category"]?.GetValue<string>() ?? "";
            if (lastCat != null && cat != lastCat) sub.DropDownItems.Add(new ToolStripSeparator());
            lastCat = cat;
            var id = w.Id;
            sub.DropDownItems.Add(new ToolStripMenuItem(w.LocalName(Loc.Lang), null, (_, _) => Apply(id, null, monitor)) { Checked = id == current });
        }
        if (Library.Items.Count > 0) sub.DropDownItems.Add(new ToolStripSeparator());
        sub.DropDownItems.Add(new ToolStripMenuItem(Loc.Get("off"), null, (_, _) => StopWallpaper(monitor)) { Checked = current == null });
        return sub;
    }

    private void ExitApp()
    {
        _exiting = true;
        _health.Stop();
        _layers.Dispose();
        _watcher.Stop();
        Settings.Save();
        _gallery?.Close();
        _audioTimer.Stop();
        _mouseTimer.Stop();
        _systemTimer.Stop();
        _updateTimer.Stop();
        _playlistTimer.Stop();
        _perfTimer.Stop();
        _lockTimer.Stop();
        _mediaTimer.Stop();
        _pomodoroTimer.Stop();
        _focusTimer.Stop();
        _weatherTimer.Stop();
        _dayNightTimer.Stop();
        _sampleTimer.Stop();
        _hotkeys.Dispose();
        _updateForm?.Close();
        _audio.Stop();
        CloseAllHosts();
        DesktopEmbedder.RefreshSystemWallpaper();
        _tray.Visible = false;
        ExitThread();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _exiting = true;
            SystemEvents.DisplaySettingsChanged -= OnDisplayChanged;
            SystemEvents.UserPreferenceChanged -= OnUserPreferenceChanged;
            try { _showEvent.Set(); } catch { /* Listener-Thread beenden */ }
            _showEvent.Dispose();
            try { _exitEvent.Set(); } catch { /* Listener-Thread beenden */ }
            _exitEvent.Dispose();
            _health.Dispose();
            _layers.Dispose();
            _displayDebounce.Dispose();
            _watcher.Dispose();
            _audioTimer.Dispose();
            _mouseTimer.Dispose();
            _wheel.Dispose();
            _systemTimer.Dispose();
            _updateTimer.Dispose();
            _playlistTimer.Dispose();
            _perfTimer.Dispose();
            _lockTimer.Dispose();
            _mediaTimer.Dispose();
            _pomodoroTimer.Dispose();
            _focusTimer.Dispose();
            _weatherTimer.Dispose();
            _dayNightTimer.Dispose();
            _sampleTimer.Dispose();
            _hotkeys.Dispose();
            _audio.Dispose();
            _tray.Dispose();
            _menu.Dispose();
        }
        base.Dispose(disposing);
    }
}
