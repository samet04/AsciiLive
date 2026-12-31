using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using AsciiLive.Desktop;

namespace AsciiLive.Settings;

/// <summary>Einstellungen, gespeichert unter %APPDATA%\AsciiLive\settings.json.</summary>
public sealed class AppSettings
{
    /// <summary>Wallpaper für alle Monitore ohne eigene Zuordnung (null = aus).</summary>
    public string? DefaultWallpaper { get; set; } = "builtin/kirschbluete";

    /// <summary>Zuordnung pro Monitor (Gerätename wie \\.\DISPLAY1 → Wallpaper-Id; "" = auf diesem Monitor aus).</summary>
    public Dictionary<string, string> MonitorWallpapers { get; set; } = new();

    public bool Paused { get; set; }
    public bool PauseOnFullscreen { get; set; } = true;
    public bool PauseWhenCovered { get; set; } = true;
    public bool PauseOnBattery { get; set; } = true;

    /// <summary>"auto" oder de/en/tr/es/fr.</summary>
    public string Language { get; set; } = "auto";

    /// <summary>"system", "dark" oder "light".</summary>
    public string Theme { get; set; } = "system";

    /// <summary>Beim Start und alle 6 Stunden auf GitHub nach einer neuen Version suchen.</summary>
    public bool CheckUpdates { get; set; } = true;

    /// <summary>Version, die der Nutzer überspringen möchte (Tag, z. B. "v1.2.0").</summary>
    public string? SkippedVersion { get; set; }

    /// <summary>Leistungsprofil: "sparsam" (15 FPS), "ausgewogen" (24), "fluessig" (30), "maximal" (60).</summary>
    public string Performance { get; set; } = "ausgewogen";

    /// <summary>Playlist: wechselt das Wallpaper automatisch.</summary>
    public PlaylistSettings Playlist { get; set; } = new();

    /// <summary>Systemweite Tastenkürzel ein/aus.</summary>
    public bool HotkeysEnabled { get; set; } = true;

    /// <summary>Aktion → Tastenkombination (z. B. "Ctrl+Alt+Right"); leer = keine.</summary>
    public Dictionary<string, string> Hotkeys { get; set; } = DefaultHotkeys();

    public static Dictionary<string, string> DefaultHotkeys() => new()
    {
        ["next"] = "Ctrl+Alt+Right",
        ["prev"] = "Ctrl+Alt+Left",
        ["pause"] = "Ctrl+Alt+P",
        ["gallery"] = "Ctrl+Alt+G",
        ["lockscreen"] = "",
        ["pomodoro"] = "Ctrl+Alt+T",
    };

    /// <summary>Nach jedem Wallpaper-Wechsel ein Standbild als Sperrbildschirm setzen.</summary>
    public bool LockScreenAuto { get; set; }

    /// <summary>Farbthema für alle Wallpaper: "" (Originalfarben), "accent" (Windows-Akzentfarbe), ein Name wie "amber" oder "#rrggbb".</summary>
    public string ColorTheme { get; set; } = "";

    /// <summary>Haustier über den Wallpapern: "" (keins), z. B. "cat-orange" oder "fish-gold".</summary>
    public string Pet { get; set; } = "";

    /// <summary>Räumliche Tiefe: Die Szene folgt der Maus. 0 = aus, bis 1.5.</summary>
    public double Depth { get; set; }

    /// <summary>„Echtes Schwarz (AMOLED)“: Neon-Szenen bekommen einen ganz schwarzen Hintergrund.</summary>
    public bool TrueBlack { get; set; }

    /// <summary>„Echte Jahreszeit“: Szenen mit wechselnden Jahreszeiten folgen dem heutigen Datum.</summary>
    public bool SeasonAll { get; set; }

    /// <summary>„Wetter in jeder Szene“: Ort als Name oder, mit WeatherAuto, der Standort von Windows.</summary>
    public bool WeatherAll { get; set; }
    public bool WeatherAuto { get; set; }
    public string WeatherCity { get; set; } = "";

    /// <summary>Laufender Fokus-Modus (null = aus) und die zuletzt gewählten Minuten.</summary>
    public Features.FocusTimer? Focus { get; set; }
    public int FocusWork { get; set; } = 25;
    public int FocusRest { get; set; } = 5;

    /// <summary>Ein einziges Bild über alle Monitore statt eines Bildes pro Monitor.</summary>
    public bool Span { get; set; }

    /// <summary>Wallpaper für den Bildschirmschoner: "" = das aktuelle, "random" = jedes Mal ein anderes, sonst eine Id.</summary>
    public string SaverWallpaper { get; set; } = "";

    /// <summary>Wallpaper aus dem eigenen Ordner dürfen ins Internet. Standard: aus.</summary>
    public bool UserNetwork { get; set; }

    /// <summary>Debug-Protokoll: schreibt genau mit, was die App tut.</summary>
    public bool DebugLog { get; set; }

    /// <summary>Tag/Nacht-Wechsel.</summary>
    public DayNightSettings DayNight { get; set; } = new();

    /// <summary>Zuletzt ermittelter Standort (auf 0,1 Grad gerundet), nur wenn der Nutzer die Erkennung eingeschaltet hat.</summary>
    public double? LocationLat { get; set; }
    public double? LocationLon { get; set; }

    public int FpsMax => Performance switch { "sparsam" => 15, "fluessig" => 30, "maximal" => 60, _ => 24 };

    /// <summary>Nur zum Einlesen alter Einstellungen (Version 1.0).</summary>
    [JsonPropertyName("currentWallpaper")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? LegacyCurrentWallpaper { get; set; }

    [JsonConverter(typeof(JsonStringEnumConverter<EmbedMode>))]
    public EmbedMode EmbedMode { get; set; } = EmbedMode.Auto;

    /// <summary>Pro Wallpaper die vom Benutzer geänderten Eigenschaften.</summary>
    public Dictionary<string, JsonObject> Values { get; set; } = new();

    // ------------------------------------------------------------------
    public static string AppDataDir { get; } = Features.StoreApp.IsPackaged
        ? Features.StoreApp.DataDir
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AsciiLive");
    private static string FilePath => Path.Combine(AppDataDir, "settings.json");

    internal static readonly JsonSerializerOptions Options = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    public static AppSettings Load()
    {
        try
        {
            if (File.Exists(FilePath))
            {
                var s = JsonSerializer.Deserialize<AppSettings>(File.ReadAllText(FilePath), Options) ?? new AppSettings();
                if (s.LegacyCurrentWallpaper != null)
                {
                    s.DefaultWallpaper = s.LegacyCurrentWallpaper;
                    s.LegacyCurrentWallpaper = null;
                }
                foreach (var (k, v) in DefaultHotkeys()) s.Hotkeys.TryAdd(k, v); // neue Kürzel nach einem Update
                return s;
            }
        }
        catch (Exception ex)
        {
            Features.Support.Error("Settings could not be read, using defaults: " + ex.Message);
        }
        return new AppSettings();
    }

    public void Save()
    {
        try
        {
            Directory.CreateDirectory(AppDataDir);
            var tmp = FilePath + ".tmp";
            File.WriteAllText(tmp, JsonSerializer.Serialize(this, Options));
            File.Move(tmp, FilePath, overwrite: true);
        }
        catch (Exception ex)
        {
            Features.Support.Error("Settings could not be saved: " + ex.Message);
        }
    }

    /// <summary>Welches Wallpaper soll auf diesem Monitor laufen?</summary>
    public string? WallpaperFor(string monitor) =>
        MonitorWallpapers.TryGetValue(monitor, out var id) ? (string.IsNullOrEmpty(id) ? null : id) : DefaultWallpaper;

    public JsonObject GetValues(string id) => Values.TryGetValue(id, out var v) ? v : new JsonObject();

    public static string EmbedModeToString(EmbedMode m) => m switch
    {
        EmbedMode.Classic => "classic",
        EmbedMode.Raised => "raised",
        EmbedMode.RaisedLayered => "raisedLayered",
        EmbedMode.Window => "window",
        _ => "auto",
    };

    public static EmbedMode EmbedModeFromString(string? s) => s switch
    {
        "classic" => EmbedMode.Classic,
        "raised" => EmbedMode.Raised,
        "raisedLayered" => EmbedMode.RaisedLayered,
        "window" => EmbedMode.Window,
        _ => EmbedMode.Auto,
    };
}

/// <summary>Tag/Nacht-Wechsel: zwei Wallpaper, umgeschaltet nach Uhrzeit oder Sonnenstand.</summary>
public sealed class DayNightSettings
{
    public bool Enabled { get; set; }
    public string Day { get; set; } = "builtin/bergsee";
    public string Night { get; set; } = "builtin/polarlicht";

    /// <summary>Nach Sonnenauf- und -untergang am Standort statt nach Uhrzeit.</summary>
    public bool BySun { get; set; }

    /// <summary>Uhrzeiten als "HH:mm".</summary>
    public string DayStart { get; set; } = "07:00";
    public string NightStart { get; set; } = "19:00";
}

/// <summary>Einstellungen der Playlist.</summary>
public sealed class PlaylistSettings
{
    public bool Enabled { get; set; }

    /// <summary>Wallpaper-Ids in der gewünschten Reihenfolge.</summary>
    public List<string> Items { get; set; } = new();

    /// <summary>Minuten bis zum nächsten Wechsel; 0 = bei jedem Start von AsciiLive.</summary>
    public int Interval { get; set; } = 30;

    public bool Shuffle { get; set; }

    /// <summary>Bei mehreren Monitoren auf jedem ein anderes Wallpaper der Playlist zeigen.</summary>
    public bool PerMonitor { get; set; }

    /// <summary>Aktuelle Position in der Playlist.</summary>
    public int Position { get; set; }
}
