namespace AsciiLive.Features;

/// <summary>
/// Setzt ein Bild als Windows-Sperrbildschirm (Windows.System.UserProfile.LockScreen, ohne Adminrechte).
/// Die Bilder liegen unter %APPDATA%\AsciiLive\lockscreen; ältere werden aufgeräumt.
/// </summary>
public static class LockScreenSetter
{
    public static string Folder => Path.Combine(Settings.AppSettings.AppDataDir, "lockscreen");

    /// <summary>Neuen Dateinamen anlegen (Windows merkt sich Bilder pro Pfad, daher jedes Mal ein neuer Name).</summary>
    public static string NewPath()
    {
        Directory.CreateDirectory(Folder);
        return Path.Combine(Folder, $"lock-{DateTime.Now:yyyyMMdd-HHmmss-fff}.png");
    }

    public static async Task SetAsync(string path)
    {
        var file = await Windows.Storage.StorageFile.GetFileFromPathAsync(path);
        await Windows.System.UserProfile.LockScreen.SetImageFileAsync(file);
        Cleanup(keep: path);
    }

    private static void Cleanup(string keep)
    {
        try
        {
            foreach (var f in Directory.GetFiles(Folder, "lock-*.png").OrderByDescending(f => f).Skip(1))
                if (!string.Equals(f, keep, StringComparison.OrdinalIgnoreCase)) File.Delete(f);
        }
        catch { /* nicht schlimm */ }
    }
}
