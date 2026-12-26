using System.Runtime.InteropServices;
using Windows.ApplicationModel;
using Windows.ApplicationModel.Activation;

namespace AsciiLive.Features;

/// <summary>
/// Läuft AsciiLive als Paket aus dem Microsoft Store? Dann gilt:
/// Updates kommen vom Store, der Autostart läuft über Windows (StartupTask) und die Daten liegen im Ordner des Pakets.
/// </summary>
public static class StoreApp
{
    /// <summary>Muss zur TaskId in store/AppxManifest.xml passen.</summary>
    private const string TaskId = "AsciiLiveStartup";

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetCurrentPackageFullName(ref int length, char[]? name);

    public static bool IsPackaged { get; } = Detect();

    private static bool Detect()
    {
        const int NoPackage = 15700; // APPMODEL_ERROR_NO_PACKAGE
        int n = 0;
        try { return GetCurrentPackageFullName(ref n, null) != NoPackage; } catch { return false; }
    }

    /// <summary>Echte Pfade des Pakets. %APPDATA% wird bei Paketen umgeleitet und wäre für den Explorer nicht auffindbar.</summary>
    public static string DataDir => Windows.Storage.ApplicationData.Current.LocalFolder.Path;
    public static string CacheDir => Windows.Storage.ApplicationData.Current.LocalCacheFolder.Path;

    /// <summary>Von Windows beim Anmelden gestartet (dann ohne Galerie, nur in der Taskleiste).</summary>
    public static bool StartedAtLogin
    {
        get { try { return IsPackaged && AppInstance.GetActivatedEventArgs()?.Kind == ActivationKind.StartupTask; } catch { return false; } }
    }

    public static bool AutostartEnabled =>
        Task.Run(async () => (await StartupTask.GetAsync(TaskId)).State is StartupTaskState.Enabled or StartupTaskState.EnabledByPolicy).GetAwaiter().GetResult();

    public static void SetAutostart(bool enabled)
    {
        var state = Task.Run(async () =>
        {
            var task = await StartupTask.GetAsync(TaskId);
            if (enabled) return await task.RequestEnableAsync();
            task.Disable();
            return task.State;
        }).GetAwaiter().GetResult();
        // In den Windows-Einstellungen abgeschaltet: Nur der Benutzer selbst darf das dort wieder einschalten
        if (enabled && state is StartupTaskState.DisabledByUser) Program.OpenUrl("ms-settings:startupapps");
    }
}
