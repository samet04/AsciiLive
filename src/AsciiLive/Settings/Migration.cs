using Microsoft.Win32;

namespace AsciiLive.Settings;

/// <summary>
/// Übernimmt Daten aus der Zeit, als das Programm noch "AsciiWall" hieß:
/// Einstellungen, eigene Wallpaper und den Autostart-Eintrag.
/// </summary>
public static class Migration
{
    private const string OldName = "AsciiWall";

    public static void Run()
    {
        if (Features.StoreApp.IsPackaged) { CopySettings(); return; }
        MoveFolder(Environment.SpecialFolder.ApplicationData);   // settings.json, error.log
        MoveFolder(Environment.SpecialFolder.MyDocuments);       // eigene Wallpaper
        DeleteFolder(Environment.SpecialFolder.LocalApplicationData); // alter WebView2-Cache
        MoveAutostart();
    }

    /// <summary>Erster Start der Store-Version: Einstellungen der Version von GitHub übernehmen (dort bleiben sie unverändert).</summary>
    private static void CopySettings()
    {
        try
        {
            var old = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AsciiLive", "settings.json");
            var target = Path.Combine(AppSettings.AppDataDir, "settings.json");
            if (!File.Exists(old) || File.Exists(target)) return;
            Directory.CreateDirectory(AppSettings.AppDataDir);
            File.Copy(old, target);
        }
        catch { /* dann eben mit den Standardwerten */ }
    }

    private static void MoveFolder(Environment.SpecialFolder root)
    {
        try
        {
            var baseDir = Environment.GetFolderPath(root);
            var oldDir = Path.Combine(baseDir, OldName);
            var newDir = Path.Combine(baseDir, "AsciiLive");
            if (Directory.Exists(oldDir) && !Directory.Exists(newDir)) Directory.Move(oldDir, newDir);
        }
        catch { /* z. B. Datei gesperrt – dann eben nicht */ }
    }

    private static void DeleteFolder(Environment.SpecialFolder root)
    {
        try
        {
            var oldDir = Path.Combine(Environment.GetFolderPath(root), OldName);
            if (Directory.Exists(oldDir)) Directory.Delete(oldDir, recursive: true);
        }
        catch { /* in Benutzung – nicht schlimm */ }
    }

    private static void MoveAutostart()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", writable: true);
            if (key?.GetValue(OldName) == null) return;
            key.DeleteValue(OldName);
            key.SetValue("AsciiLive", $"\"{Environment.ProcessPath}\" --tray");
        }
        catch { /* ignorieren */ }
    }
}
