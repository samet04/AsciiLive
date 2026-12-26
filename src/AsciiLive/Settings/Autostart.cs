using Microsoft.Win32;

namespace AsciiLive.Settings;

/// <summary>Autostart über HKCU\...\Run (keine Adminrechte nötig), in der Store-Version über die StartupTask von Windows.</summary>
public static class Autostart
{
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ValueName = "AsciiLive";

    public static bool IsEnabled
    {
        get
        {
            if (Features.StoreApp.IsPackaged) return Features.StoreApp.AutostartEnabled;
            using var key = Registry.CurrentUser.OpenSubKey(RunKey);
            return key?.GetValue(ValueName) is string;
        }
    }

    public static void Set(bool enabled)
    {
        if (Features.StoreApp.IsPackaged) { Features.StoreApp.SetAutostart(enabled); return; }
        using var key = Registry.CurrentUser.OpenSubKey(RunKey, writable: true) ?? Registry.CurrentUser.CreateSubKey(RunKey);
        if (enabled)
            key.SetValue(ValueName, $"\"{Environment.ProcessPath}\" --tray");
        else if (key.GetValue(ValueName) != null)
            key.DeleteValue(ValueName);
    }
}
